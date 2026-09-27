# PointPoker Architecture

## Overview
PointPoker is a real-time planning poker application designed for fast, seamless estimation sessions.
- **Frontend**: React Single Page Application (SPA), built with Vite and React Router.
- **Backend**: Fastify Node.js server with `@fastify/websocket` managing in-memory session states.
- **Deployment**: Deployed on Google Cloud Run.

## Sync Model (State Management)
The application uses a simple but effective authoritative server model. 
1. **Client Action**: When a user performs an action (e.g., joins, votes, proposes an issue), the client sends a small mutation message to the server via WebSocket.
2. **Server State Mutates**: The Fastify server processes the action, updates the in-memory `SessionState` object, and immediately triggers a `broadcastSessionState`.
3. **Full State Replacement**: The server broadcasts the entire updated session state to all clients in the room. The React frontend blindly replaces its local session state with the incoming payload.

This ensures there are no divergent states across clients—the server is always the single source of truth.

## Network Architecture & Connection Maintenance
Because Cloud Run uses a request-based scaling model and load balancers that frequently drop idle connections, maintaining robust WebSockets requires multiple layers of defense.

### 1. Persistent Identity
To survive inevitable network drops, the frontend generates a stable UUID (`userId`) stored in a cookie. When the WebSocket reconnects, it sends this `userId`. The server recognizes the returning user, cleans up their old socket, and transfers their session context (votes, state) to the new socket transparently.

### 2. Bidirectional Keep-Alives
- **Server Pings**: The Fastify server sends protocol-level TCP ping frames every 20 seconds. This is critical for keeping the connection alive through Cloud Run's load balancer and proxies.
- **Client Pings**: The React client sends application-level JSON `{ type: 'ping' }` messages every 15 seconds to ensure upstream routing remains active.

### 3. Server-side TTL and Auto-Scale to Zero
If a session sees no human interaction (votes, joins, etc.) for 20 minutes, the server actively terminates all WebSockets in that room and clears the memory. To prevent the client's automatic reconnect logic from immediately re-establishing the connection (which would recreate the session and prevent scale-to-zero), the server terminates the socket with a specific Custom Close Code (`4000`). The client explicitly catches this `4000` code, aborts its reconnect loop, and navigates the user back to the homepage. This guarantees that completely idle rooms drop their connections permanently, allowing Cloud Run to scale the container down to 0 instances to save costs.

## Diagram

```d2
direction: right

Cloud Run Load Balancer: {
  shape: cylinder
}

Frontend Client: {
  shape: browser
  Cookie -> WebSocket Client: userId
  WebSocket Client -> React UI: Full State Updates
}

Fastify Server: {
  shape: component
  SessionManager -> In-Memory State: Mutations
  In-Memory State -> SessionManager: Broadcast
}

Frontend Client.WebSocket Client <-> Cloud Run Load Balancer: wss:// traffic\n(JSON Actions & State)
Cloud Run Load Balancer <-> Fastify Server.SessionManager: TCP WebSocket

Fastify Server.SessionManager -> Frontend Client.WebSocket Client: TCP Ping (20s)
Frontend Client.WebSocket Client -> Fastify Server.SessionManager: App Ping (15s)
```
