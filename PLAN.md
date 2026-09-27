# Point Poker Bug Analysis

## Architecture Overview

The application is a WebSocket-based planning poker tool with:

- **Backend**: Fastify server with `@fastify/websocket`, holding all session state in-memory. A single `SessionManager` class manages sessions, connections, and rooms via `Map` data structures.
- **Frontend**: React SPA using `react-router-dom`, with a singleton `WebSocketClient` class that handles connection lifecycle, reconnection, and message dispatch.
- **Deployment**: Cloud Run (Google), which is significant to several of the bugs below.

The core data flow is: every mutation (join, vote, propose issue, reveal) triggers a `broadcastSessionState()` that sends the **entire session state** to every connected client. The client blindly replaces its local `sessionState` with whatever the server sends.

---

## Bug 1: Participants Disappearing from the Results Screen After ~30 Seconds

### Symptom

After votes are revealed and the results screen is displayed, participants start dropping off after roughly 30 seconds, even though they're still in the session.

### Root Cause: WebSocket Reconnection Creates Duplicate Identities

This is the central, most damaging bug in the application. The chain of events is:

1. **Every `join_session` generates a new `userId`** — see [`sessionManager.ts:53`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts#L53):
   ```typescript
   const userId = randomUUID();
   ```
   The server has no concept of "this is the same person reconnecting." Every connection is a brand-new user.

2. **The WebSocket client auto-reconnects and re-joins** — see [`websocket.ts:47-49`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/utils/websocket.ts#L47-L49):
   ```typescript
   if (this.currentSessionPayload && !this.messageQueue.some(m => m.type === 'join_session')) {
     this.ws?.send(JSON.stringify({ type: 'join_session', payload: this.currentSessionPayload }));
   }
   ```
   On reconnect, the client re-sends `join_session` with the same name, which creates a **second user entry** with a new UUID on the server.

3. **The old connection fires `handleDisconnect`** — see [`sessionManager.ts:119-143`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts#L119-L143):
   ```typescript
   session.users = session.users.filter(u => u.id !== userId);
   delete session.votes[userId];
   ```
   The old user (and their vote) is **deleted** from the session, and the new state is broadcast to everyone.

4. **The new user has no vote recorded** — the vote was stored under the old UUID, which was just deleted.

### Why ~30 Seconds?

The ping interval is 30 seconds ([`websocket.ts:45`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/utils/websocket.ts#L45)). This is the primary keep-alive mechanism. However, Cloud Run has its own idle connection timeouts and load balancer behaviors. When a WebSocket connection is silently dropped by the infrastructure (which happens frequently on Cloud Run), the client detects it on the next failed ping attempt, triggers reconnection, and the cycle above plays out. The ~30 second timing directly corresponds to the ping interval.

### Why Results Are Especially Affected

On the results screen, the UI is relatively static — no one is sending votes or proposing issues. The only traffic is the 30-second ping. This makes the connection more likely to be identified as "idle" and dropped by Cloud Run's infrastructure. Once reconnection happens, the user gets a **new identity**, their old vote is deleted, and they "disappear" from the results because the new user has no recorded vote.

> [!CAUTION]
> The `Results.tsx` component at [line 151](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/components/Results.tsx#L151) explicitly filters out users without votes: `if (userVote === undefined) return null;`. So a reconnected user (new UUID, no vote) is **invisible** on the results screen.

---

## Bug 2: Members Dropping In and Out of the Session

### Symptom

While sitting in a session (idle or during active voting), participants appear to leave and rejoin.

### Root Cause: Same as Bug 1 — Reconnection = New Identity

Every WebSocket reconnection triggers the same destructive cycle:

1. Old connection closes → `handleDisconnect` removes the old user from `session.users`
2. New connection opens → `join_session` adds a new user with a new UUID
3. `broadcastSessionState` fires twice: once removing the old user, once adding the new one

From other participants' perspectives, they see the user **disappear** and then **reappear** — the classic "dropping in and out."

### Contributing Factor: Cloud Run Connection Instability

Cloud Run's request-based scaling model is not designed for long-lived WebSocket connections. Connections can be silently dropped due to:

- **Instance scaling/recycling**: Cloud Run may scale down the instance serving the WebSocket
- **Load balancer timeouts**: The default HTTP/2 stream timeout
- **Network-level keepalive mismatches**: The 30-second application-level ping may not align with the infrastructure's TCP keepalive expectations

### Contributing Factor: No Server-Side Ping/Pong

The server responds to `ping` with `pong` ([`sessionManager.ts:31-33`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts#L31-L33)), but this is **application-level** only. The server never initiates pings. The `ws` library supports protocol-level WebSocket ping/pong frames that are much more effective at keeping connections alive through load balancers and proxies, but these are not used.

---

## Bug 3: Votes Requiring Multiple Clicks to Register

### Symptom

Some participants report needing to click a voting card more than once for their vote to be registered.

### Root Cause: State Replacement Clobbers Optimistic Local Vote

This is a race condition between the optimistic local state update and the server's broadcast. Here is the sequence of events:

1. **User A clicks a card** → `handleVote` fires ([`SessionRoom.tsx:79-82`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/components/SessionRoom.tsx#L79-L82)):
   ```typescript
   const handleVote = (vote: string) => {
     setLocalVote(vote);  // Optimistic: card appears selected
     wsClient.send({ type: 'submit_vote', payload: { vote } });
   };
   ```

2. **Before User A's vote reaches the server**, a `state_update` arrives from someone else's action (e.g., User B just voted). This state update was computed **before** User A's vote was recorded server-side, so `votes[userA_id]` is either absent or has the old value.

3. **The state_update handler blindly replaces session state** ([`SessionRoom.tsx:36-42`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/components/SessionRoom.tsx#L36-L42)):
   ```typescript
   setSessionState((prev: any) => {
     if (prev && message.payload.currentIssue !== prev.currentIssue) {
       setLocalVote(null);  // Reset vote only on issue change
     }
     return message.payload;  // Full state replacement
   });
   ```
   The `localVote` state is **not** reset here (unless the issue changed), so the card **still appears selected** to the user. But...

4. **The `myUser` lookup uses name matching, not ID** ([`SessionRoom.tsx:70`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/components/SessionRoom.tsx#L70)):
   ```typescript
   const myUser = users.find((u: any) => u.name === name);
   ```
   After a reconnection, the user's ID has changed. If the server-side state hasn't yet processed User A's vote under their **new** ID, the UI may show inconsistent feedback.

5. **The real problem**: when multiple people are voting simultaneously, each person's vote triggers a `broadcastSessionState` to everyone. If User A's vote message and the broadcast from User B's vote cross on the wire, User A receives a state where their own vote doesn't exist yet. While `localVote` preserves the visual selection, the underlying `votes` object in `sessionState` doesn't have their vote — and on the **next** render cycle after another state update arrives, the participant card for User A shows "Thinking" instead of "Voted", creating confusion about whether the vote registered.

> [!IMPORTANT]
> The vote **does** eventually get recorded server-side (assuming the WebSocket didn't reconnect in the meantime). The problem is a **perception issue** caused by stale state broadcasts making it look like the vote didn't stick. Users click again as a result, which works because the second click is processed after the dust settles.

### Compounding Factor: Reconnection During Voting

If the WebSocket silently drops and reconnects **while voting**, the vote is sent under the old connection (which may fail silently since `readyState` could be `CLOSING`) or queued and replayed after reconnect. But after reconnect, the user has a **new UUID**, and the queued `submit_vote` message refers to the new connection's UUID — meaning the vote might actually succeed but be attributed to the new identity while the UI still shows the old identity's state momentarily.

---

## Summary of Root Causes

| Issue | Primary Root Cause | Secondary Contributors |
|---|---|---|
| Results disappearing | `randomUUID()` on every join; disconnect deletes votes | Cloud Run drops idle connections; Results.tsx filters non-voters |
| Users dropping in/out | Same identity problem on reconnect | No server-side WebSocket pings; Cloud Run instability |
| Votes needing multiple clicks | Stale broadcast clobbers perceived vote state | Identity churn on reconnect; full-state replacement pattern |

> [!IMPORTANT]
> **All three bugs share the same fundamental cause**: the server assigns a new identity on every WebSocket connection, and the reconnection logic creates a destroy-then-recreate cycle that loses state. Fixing identity persistence across reconnections would resolve or significantly mitigate all three reported issues.

---

## Appendix: Additional Problems Discovered

### A. Duplicate Users from Name Collision

There is no deduplication of users by name. If a connection drops and reconnects, the `join_session` handler at [`sessionManager.ts:68`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts#L68) simply pushes a new user:

```typescript
session.users.push(user);
```

There is a brief window where **both** the old and new user entries exist simultaneously (before `handleDisconnect` fires for the old socket). During this window, the session has duplicate participants with the same display name. Other users may see "Alex" appear twice in the participant list.

---

### B. `myUser` Lookup by Name is Fragile

At [`SessionRoom.tsx:70`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/components/SessionRoom.tsx#L70):

```typescript
const myUser = users.find((u: any) => u.name === name);
```

If two participants join with the same name, this matches the **first** one found, which may not be the correct user. This could cause one participant to see the other's vote status, or neither to see their own correctly.

---

### C. Memory Leak: Stale Sessions Never Cleaned Up

Sessions are only deleted when `session.users.length === 0` ([`sessionManager.ts:130-131`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts#L130-L131)). If a client disconnects abnormally and `handleDisconnect` is never called (e.g., the server process restarts, or a TCP connection hangs without a close frame), the session and its user entry persist in memory forever. There is no TTL or cleanup sweep for abandoned sessions.

---

### D. Race Condition in `broadcastSessionState` During Disconnect

In [`handleDisconnect`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts#L119-L143), the room cleanup happens **after** the broadcast:

```typescript
// Line 134: broadcasts to all clients in room (including the disconnecting socket)
SessionManager.broadcastSessionState(sessionId);
// ...
// Line 139-141: only then removes the socket from the room
const room = rooms.get(sessionId);
if (room) {
  room.delete(ws);
}
```

This means the disconnecting socket is still in the `room` Set when `broadcastSessionState` iterates over it. While the `readyState` check at [`sessionManager.ts:170`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts#L170) will skip it if it's already `CLOSED`, there's a timing window where it's still `CLOSING` and the send could throw or silently fail.

---

### E. Message Queue Replay After Reconnect Can Cause Duplicate Actions

In [`websocket.ts:47-54`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/utils/websocket.ts#L47-L54), the reconnect logic first re-sends `join_session` and then replays the entire `messageQueue`:

```typescript
if (this.currentSessionPayload && !this.messageQueue.some(m => m.type === 'join_session')) {
  this.ws?.send(JSON.stringify({ type: 'join_session', payload: this.currentSessionPayload }));
}

while (this.messageQueue.length > 0) {
  const msg = this.messageQueue.shift();
  this.ws?.send(JSON.stringify(msg));
}
```

If the queue contains a `propose_issue` message that was queued during the disconnect, it will be replayed after reconnection. This could unexpectedly reset an in-progress voting session that someone else started in the meantime.

---

### F. No Validation or Sanitization of WebSocket Payloads

The server does not validate any incoming payload structure. For example, [`submitVote`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts#L95-L105) trusts `payload.vote` without checking:

- That it's a string
- That it's a valid value for the current scheme
- That it's not excessively long

A malicious or buggy client could inject arbitrary data into the session state, which is then broadcast to all participants.

---

### G. `navigate` in useEffect Dependency Array

At [`SessionRoom.tsx:52`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/components/SessionRoom.tsx#L52), `navigate` is listed as a dependency of the `useEffect`:

```typescript
useEffect(() => {
  // ... setup WebSocket, subscribe, etc.
  return () => {
    wsClient.disconnect();
  };
}, [name, sessionId, navigate]);
```

While `useNavigate()` returns a stable reference in modern `react-router-dom`, this is a code smell. If it ever becomes unstable (or during hot-reload in development), the effect would re-run, causing a full disconnect/reconnect cycle — which, given the identity bug, would drop and re-add the user.

---

# Implementation Plan

The plan is organized into three phases, ordered by impact. Phase 1 alone should resolve all three reported bugs. Phases 2 and 3 address the additional issues from the appendix and add defense in depth.

---

## Phase 1: Fix the Core Identity Problem (Fixes All Three Reported Bugs)

This is the minimum viable fix. It introduces a client-generated, persistent `userId` that survives reconnections, and teaches the server to recognize returning users.

### Step 1.1 — Generate and persist a `userId` on the client

#### [MODIFY] [`cookies.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/utils/cookies.ts)

Add a helper that returns a stable user ID, generating one and storing it in a cookie if none exists:

```typescript
export const getOrCreateUserId = (): string => {
  let userId = getCookie('poker_user_id');
  if (!userId) {
    userId = crypto.randomUUID();
    setCookie('poker_user_id', userId);
  }
  return userId;
};
```

This ensures every browser tab for a given user has a **stable** identity across page reloads and WebSocket reconnections.

### Step 1.2 — Send `userId` with `join_session`

#### [MODIFY] [`SessionRoom.tsx`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/components/SessionRoom.tsx)

Change lines 18 and 32 to include the persistent `userId` in the join payload, and store it in component state for use in the `myUser` lookup:

```diff
+import { getCookie, getOrCreateUserId } from '../utils/cookies';
 
 const [name, setName] = useState<string | null>(getCookie('poker_name'));
+const [userId] = useState<string>(getOrCreateUserId());
 const [sessionState, setSessionState] = useState<any>(null);
```

```diff
-wsClient.send({ type: 'join_session', payload: { sessionId, name } });
+wsClient.send({ type: 'join_session', payload: { sessionId, name, userId } });
```

Also fix the fragile `myUser` lookup at line 70 (Appendix B) to use `userId` instead of `name`:

```diff
-const myUser = users.find((u: any) => u.name === name);
+const myUser = users.find((u: any) => u.id === userId);
```

### Step 1.3 — Server recognizes returning users

#### [MODIFY] [`types.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/types.ts)

Update `JoinSessionPayload` to accept an optional `userId`:

```diff
 export interface JoinSessionPayload {
   sessionId: SessionId;
   name: string;
+  userId?: UserId;
 }
```

#### [MODIFY] [`sessionManager.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts)

Rewrite `joinSession` (lines 51–79) to handle reconnection:

```typescript
private static joinSession(ws: WebSocket, payload: { sessionId: string; name: string; userId?: string }) {
  const { sessionId, name } = payload;
  // Use client-provided userId if present, otherwise generate one (backward compat)
  const userId = payload.userId || randomUUID();

  // Init session if not exists
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {
      id: sessionId,
      users: [],
      currentIssue: null,
      votes: {},
      isRevealed: false,
    });
  }

  const session = sessions.get(sessionId)!;

  // Check if this user already exists in the session (reconnection case)
  const existingUser = session.users.find(u => u.id === userId);
  if (existingUser) {
    // Update name in case it changed
    existingUser.name = name;

    // Clean up any old socket mapping for this userId
    for (const [oldWs, conn] of connections.entries()) {
      if (conn.userId === userId && oldWs !== ws) {
        connections.delete(oldWs);
        const room = rooms.get(sessionId);
        if (room) room.delete(oldWs);
        // Close the old socket if still open (prevent ghost disconnect handler)
        if (oldWs.readyState === WebSocket.OPEN || oldWs.readyState === WebSocket.CONNECTING) {
          oldWs.removeAllListeners('close');
          oldWs.close();
        }
      }
    }
  } else {
    // Brand new user
    session.users.push({ id: userId, name });
  }

  // Save/update connection mapping
  connections.set(ws, { sessionId, userId });

  if (!rooms.has(sessionId)) {
    rooms.set(sessionId, new Set());
  }
  rooms.get(sessionId)!.add(ws);

  SessionManager.broadcastSessionState(sessionId);
}
```

Key behaviors of this rewrite:

- If a user with the same `userId` is already in the session, it's treated as a **reconnection**: the old socket is cleaned up, the user entry and votes are preserved, and the new socket takes over.
- The `removeAllListeners('close')` call on the old socket prevents the ghost `handleDisconnect` from firing and deleting the user after the new connection is established.
- If no `userId` is provided (e.g., an old client), it falls back to `randomUUID()` for backward compatibility.

### Step 1.4 — Also include `userId` in reconnect replay

#### [MODIFY] [`websocket.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/utils/websocket.ts)

No changes needed here — `currentSessionPayload` already stores whatever was passed to `send({ type: 'join_session', payload: ... })`, so the `userId` will be included in the replay automatically since we're adding it to the payload in `SessionRoom.tsx`.

### Step 1.5 — Remove `navigate` from useEffect dependencies

#### [MODIFY] [`SessionRoom.tsx`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/components/SessionRoom.tsx)

```diff
-  }, [name, sessionId, navigate]);
+  }, [name, sessionId, userId]);
```

Use `navigate` via a ref or simply remove it from the dependency array since it's stable in modern react-router-dom. Add `userId` since it's now used in the effect. (It's stable because it comes from `useState` with an initializer, but listing it is correct for the exhaustive-deps rule.)

---

## Phase 2: Stabilize WebSocket Connections (Defense in Depth)

Phase 1 makes reconnections **seamless**, but Phase 2 reduces how often they happen in the first place.

### Step 2.1 — Add server-initiated WebSocket pings

#### [MODIFY] [`sessionManager.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts)

Add protocol-level WebSocket pings in `handleConnection`. These are at the TCP/framing level and are far more effective at keeping connections alive through Cloud Run's load balancer than application-level JSON pings:

```typescript
static handleConnection(ws: WebSocket) {
  // Send a protocol-level ping every 20 seconds
  const pingTimer = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping();
    }
  }, 20_000);

  ws.on('pong', () => {
    // Connection is alive — could track last pong time for stale detection
  });

  ws.on('message', (message: string) => {
    // ... existing handler ...
  });

  ws.on('close', () => {
    clearInterval(pingTimer);
    SessionManager.handleDisconnect(ws);
  });
}
```

### Step 2.2 — Increase client-side ping frequency

#### [MODIFY] [`websocket.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/utils/websocket.ts)

Reduce the application-level ping interval from 30 seconds to 15 seconds. While the server-side protocol pings (Step 2.1) are the primary keep-alive, having the client also ping more frequently ensures bidirectional traffic that keeps the connection alive through any intermediate proxy:

```diff
-      }, 30000);
+      }, 15000);
```

---

## Phase 3: Fix Disconnect Ordering & Session Cleanup (Appendix Items C, D)

### Step 3.1 — Fix broadcast-before-room-cleanup race

#### [MODIFY] [`sessionManager.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts)

In `handleDisconnect`, move the room cleanup **before** the broadcast so that the disconnecting socket is not in the room set when we iterate:

```diff
 private static handleDisconnect(ws: WebSocket) {
   const conn = connections.get(ws);
   if (!conn) return;

   const { sessionId, userId } = conn;
+
+  // Clean up connection tracking first
+  const room = rooms.get(sessionId);
+  if (room) {
+    room.delete(ws);
+  }
+  connections.delete(ws);
+
   const session = sessions.get(sessionId);
   
   if (session) {
     session.users = session.users.filter(u => u.id !== userId);
     delete session.votes[userId];

     if (session.users.length === 0) {
       sessions.delete(sessionId);
       rooms.delete(sessionId);
     } else {
       SessionManager.broadcastSessionState(sessionId);
     }
   }
-
-  const room = rooms.get(sessionId);
-  if (room) {
-    room.delete(ws);
-  }
-  connections.delete(ws);
 }
```

### Step 3.2 — Add session TTL cleanup

#### [MODIFY] [`sessionManager.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts)

Add a `lastActivity` timestamp to each session and run a periodic sweep to clean up stale sessions. This prevents the memory leak described in Appendix C:

```typescript
// Add to module scope
const sessionLastActivity = new Map<SessionId, number>();

// Update timestamp on every mutation (in broadcastSessionState or each handler)
sessionLastActivity.set(sessionId, Date.now());

// Periodic cleanup (e.g., every 5 minutes, evict sessions idle > 2 hours)
setInterval(() => {
  const now = Date.now();
  const TTL = 2 * 60 * 60 * 1000; // 2 hours
  for (const [sessionId, lastActive] of sessionLastActivity.entries()) {
    if (now - lastActive > TTL) {
      sessions.delete(sessionId);
      rooms.delete(sessionId);
      sessionLastActivity.delete(sessionId);
      console.log(`Cleaned up stale session: ${sessionId}`);
    }
  }
}, 5 * 60 * 1000);
```

---

## Files Changed Summary

| Phase | File | Change |
|---|---|---|
| 1 | [`cookies.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/utils/cookies.ts) | Add `getOrCreateUserId()` helper |
| 1 | [`SessionRoom.tsx`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/components/SessionRoom.tsx) | Send `userId` in join payload; fix `myUser` lookup by ID; fix useEffect deps |
| 1 | [`types.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/types.ts) | Add optional `userId` to `JoinSessionPayload` |
| 1 | [`sessionManager.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts) | Rewrite `joinSession` for reconnection; clean up old sockets |
| 2 | [`sessionManager.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts) | Add server-initiated `ws.ping()` every 20s |
| 2 | [`websocket.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/frontend/src/utils/websocket.ts) | Reduce client ping interval to 15s |
| 3 | [`sessionManager.ts`](file:///Users/alex/repo/aheitzmann/bitwhys-pointpoker/backend/src/sessionManager.ts) | Fix disconnect ordering; add session TTL cleanup |

---

## Verification Plan

### Build Verification

```bash
cd frontend && npm run build
cd backend && npm run build
```

### Manual Test Scenarios

1. **Identity persistence**: Open two browser tabs with the same session. Manually close and reopen one tab's DevTools WebSocket connection. Verify the user does **not** appear as a second participant and their vote is preserved.

2. **Results stability**: Start a vote with 3+ participants. Reveal votes. Wait 2+ minutes. Verify all participants and their votes remain visible on the results screen.

3. **Concurrent voting**: Have 3+ participants vote within a 2-second window. Verify all votes register on the first click without needing re-clicks.

4. **Reconnection during voting**: Vote, then simulate a network drop (DevTools → Network → Offline for 3 seconds → back Online). Verify the vote is still registered after reconnection.

### Deployment

After local verification, deploy to Cloud Run and repeat the manual tests in the production environment where the connection instability is most pronounced:

```bash
gcloud builds submit --tag us-central1-docker.pkg.dev/bitwhys-pointpoker/pointpoker-repo/pointpoker-app:latest --project bitwhys-pointpoker
gcloud run deploy pointpoker-app --image us-central1-docker.pkg.dev/bitwhys-pointpoker/pointpoker-repo/pointpoker-app:latest --project bitwhys-pointpoker --region us-central1
```
