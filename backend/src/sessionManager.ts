import { WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import { SessionState, ClientMessage, ServerMessage, User, SessionId, UserId } from './types';

// In-memory state
// SessionId -> SessionState
const sessions = new Map<SessionId, SessionState>();
// Connection tracking: Socket -> { sessionId, userId }
const connections = new Map<WebSocket, { sessionId: SessionId; userId: UserId }>();
// Room tracking: SessionId -> Set<WebSocket>
const rooms = new Map<SessionId, Set<WebSocket>>();
// Last activity tracking for TTL: SessionId -> timestamp
const sessionLastActivity = new Map<SessionId, number>();

// Periodic TTL sweep
setInterval(() => {
  const now = Date.now();
  const TTL = 20 * 60 * 1000; // 20 minutes
  for (const [sessionId, lastActive] of sessionLastActivity.entries()) {
    if (now - lastActive > TTL) {
      const room = rooms.get(sessionId);
      if (room) {
        for (const client of room) {
          if (client.readyState === WebSocket.OPEN || client.readyState === WebSocket.CONNECTING) {
            client.removeAllListeners('close');
            client.close(4000, "Inactivity timeout");
          }
          connections.delete(client);
        }
      }
      sessions.delete(sessionId);
      rooms.delete(sessionId);
      sessionLastActivity.delete(sessionId);
      console.log(`Cleaned up stale session: ${sessionId}`);
    }
  }
}, 5 * 60 * 1000);

export class SessionManager {
  static handleConnection(ws: WebSocket) {
    // Send a protocol-level ping every 20 seconds
    const pingTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }, 20_000);

    ws.on('pong', () => {
      // Connection is alive
    });

    ws.on('message', (message: string) => {
      try {
        const parsed: ClientMessage = JSON.parse(message);
        SessionManager.handleClientMessage(ws, parsed);
      } catch (e) {
        console.error('Failed to parse message', e);
      }
    });

    ws.on('close', () => {
      clearInterval(pingTimer);
      SessionManager.handleDisconnect(ws);
    });
  }

  private static handleClientMessage(ws: WebSocket, message: ClientMessage) {
    switch (message.type) {
      case 'ping':
        ws.send(JSON.stringify({ type: 'pong' }));
        break;
      case 'join_session':
        SessionManager.joinSession(ws, message.payload);
        break;
      case 'propose_issue':
        SessionManager.proposeIssue(ws, message.payload);
        break;
      case 'submit_vote':
        SessionManager.submitVote(ws, message.payload);
        break;
      case 'reveal_votes':
        SessionManager.revealVotes(ws);
        break;
      case 'leave_session':
        SessionManager.leaveSession(ws);
        break;
      default:
        console.warn('Unknown message type', message.type);
    }
  }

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
        currentIssueId: null,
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

    // Save connection
    connections.set(ws, { sessionId, userId });
    
    if (!rooms.has(sessionId)) {
      rooms.set(sessionId, new Set());
    }
    rooms.get(sessionId)!.add(ws);

    SessionManager.broadcastSessionState(sessionId);
  }

  private static proposeIssue(ws: WebSocket, payload: { issue: string }) {
    const conn = connections.get(ws);
    if (!conn) return;

    const session = sessions.get(conn.sessionId);
    if (!session) return;

    session.currentIssue = payload.issue;
    session.currentIssueId = randomUUID();
    session.votes = {}; // reset votes
    session.isRevealed = false; // hide votes

    SessionManager.broadcastSessionState(conn.sessionId);
  }

  private static submitVote(ws: WebSocket, payload: { vote: string; issueId?: string | null }) {
    const conn = connections.get(ws);
    if (!conn) return;

    const session = sessions.get(conn.sessionId);
    if (!session || session.isRevealed) return; // cannot vote if revealed or no session
    if (!session.currentIssue || !session.currentIssueId) return; // no active issue
    // Drop votes that were cast against a previous issue (client clicked before
    // receiving the state_update that started a new issue). Missing issueId is
    // accepted for backward compatibility with older clients.
    if (payload.issueId !== undefined && payload.issueId !== session.currentIssueId) return;

    session.votes[conn.userId] = payload.vote;

    SessionManager.broadcastSessionState(conn.sessionId);
  }

  private static revealVotes(ws: WebSocket) {
    const conn = connections.get(ws);
    if (!conn) return;

    const session = sessions.get(conn.sessionId);
    if (!session) return;

    session.isRevealed = true;

    SessionManager.broadcastSessionState(conn.sessionId);
  }

  private static leaveSession(ws: WebSocket) {
    const conn = connections.get(ws);
    if (!conn) return;

    const { sessionId, userId } = conn;

    const session = sessions.get(sessionId);
    
    if (session) {
      session.users = session.users.filter(u => u.id !== userId);
      delete session.votes[userId];

      if (session.users.length === 0) {
        sessions.delete(sessionId);
        rooms.delete(sessionId);
        sessionLastActivity.delete(sessionId);
      } else {
        SessionManager.broadcastSessionState(sessionId);
      }
    }
  }

  private static handleDisconnect(ws: WebSocket) {
    const conn = connections.get(ws);
    if (!conn) return;

    const { sessionId, userId } = conn;

    // Clean up connection tracking first
    const room = rooms.get(sessionId);
    if (room) {
      room.delete(ws);
    }
    connections.delete(ws);

    // We NO LONGER remove the user from session.users or delete their votes here.
    // This allows users to remain on the results screen and participate in the next vote
    // even if they temporarily disconnect due to browser inactivity throttling or network drops.
    // Real exits are handled by leaveSession, and stale sessions are handled by the 20m TTL.
  }

  private static broadcastSessionState(sessionId: string) {
    sessionLastActivity.set(sessionId, Date.now());
    
    const session = sessions.get(sessionId);
    const room = rooms.get(sessionId);
    if (!session || !room) return;

    // We must scrub votes if they are not revealed
    // We send a boolean or a placeholder string so clients know a vote was cast
    const scrubbedVotes: Record<string, string> = {};
    for (const [uid, vote] of Object.entries(session.votes)) {
      scrubbedVotes[uid] = session.isRevealed ? vote : 'voted';
    }

    const stateToSend = {
      ...session,
      votes: scrubbedVotes
    };

    const message: ServerMessage = {
      type: 'state_update',
      payload: stateToSend
    };

    const strMessage = JSON.stringify(message);

    for (const client of room) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(strMessage);
      }
    }
  }
}
