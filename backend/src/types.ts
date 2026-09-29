export type UserId = string;
export type SessionId = string;

export interface User {
  id: UserId;
  name: string;
}

export interface ClientMessage {
  type: 'join_session' | 'propose_issue' | 'submit_vote' | 'reveal_votes' | 'ping' | 'leave_session';
  payload?: any;
}

export interface JoinSessionPayload {
  sessionId: SessionId;
  name: string;
  userId?: UserId;
}

export interface ProposeIssuePayload {
  issue: string; // The issue being voted on
}

export interface SubmitVotePayload {
  vote: string;
  issueId?: string | null;
}

export interface ServerMessage {
  type: 'state_update' | 'error' | 'pong';
  payload?: any;
}

export interface SessionState {
  id: SessionId;
  users: User[];
  currentIssue: string | null;
  currentIssueId: string | null;
  votes: Record<UserId, string>;
  isRevealed: boolean;
}
