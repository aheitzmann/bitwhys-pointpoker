import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { wsClient } from '../utils/websocket';
import { getCookie, getOrCreateUserId } from '../utils/cookies';
import NamePrompt from './NamePrompt';
import VotingCards from './VotingCards';
import Results from './Results';
import { SchemeType } from '../utils/schemes';

export default function SessionRoom() {
  const { id: sessionId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const scheme = (searchParams.get('scheme') as SchemeType) || 'fibonacci';
  const numChoices = parseInt(searchParams.get('choices') || '5');

  const [name, setName] = useState<string | null>(getCookie('poker_name'));
  const [userId] = useState<string>(getOrCreateUserId());
  const [sessionState, setSessionState] = useState<any>(null);

  const [issueInput, setIssueInput] = useState('');
  const [localVote, setLocalVote] = useState<{ vote: string; issueKey: string | null } | null>(null);

  // Optimistic vote is tagged with the voting round it was cast in, so a
  // state_update that starts a new round naturally stops displaying it
  // without any setState-in-effect reset. Uses the server-issued issue id
  // so re-voting on the same issue text still clears; falls back to the
  // issue text for servers that predate currentIssueId.
  const currentIssueKey = sessionState?.currentIssueId ?? sessionState?.currentIssue ?? null;

  useEffect(() => {
    if (name && sessionId) {
      wsClient.onInactivityTimeout = () => {
        alert('You were disconnected due to inactivity.');
        navigate('/');
      };

      wsClient.connect();
      wsClient.send({ type: 'join_session', payload: { sessionId, name, userId } });

      const unsubscribe = wsClient.subscribe((message) => {
        if (message.type === 'state_update') {
          setSessionState(message.payload);
        }
      });

      return () => {
        wsClient.onInactivityTimeout = null;
        unsubscribe();
        wsClient.disconnect();
      };
    }
  }, [name, sessionId, userId]);

  if (!name) {
    return <NamePrompt onNameSet={setName} />;
  }

  if (!sessionState) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-container-low text-on-surface">
        <div className="flex flex-col items-center gap-sm">
          <span className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin"></span>
          <span className="font-mono-label">Connecting to session...</span>
        </div>
      </div>
    );
  }

  const { users, currentIssue, votes, isRevealed } = sessionState;
  const myUser = users.find((u: any) => u.id === userId);

  const handlePropose = () => {
    if (issueInput.trim()) {
      wsClient.send({ type: 'propose_issue', payload: { issue: issueInput } });
      setIssueInput('');
    }
  };

  const handleVote = (vote: string) => {
    if (!currentIssue || isRevealed) return;
    setLocalVote({ vote, issueKey: currentIssueKey });
    wsClient.send({ type: 'submit_vote', payload: { vote, issueId: sessionState.currentIssueId ?? undefined } });
  };

  const selectedVote = localVote && localVote.issueKey === currentIssueKey ? localVote.vote : null;

  const handleReveal = () => {
    wsClient.send({ type: 'reveal_votes' });
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('Link copied to clipboard!');
  };

  const handleExit = () => {
    wsClient.send({ type: 'leave_session' });
    navigate('/');
  };

  // -------------------------------------------------------------
  // RESULTS VIEW
  // -------------------------------------------------------------
  if (isRevealed) {
    return (
      <div className="bg-background text-on-background min-h-screen flex flex-col pt-16">
        <div className="fixed top-5 right-5 z-50 flex gap-4">
          <button onClick={handleCopyLink} aria-label="Copy Invite Link" title="Copy Invite Link" className="flex items-center gap-2 px-4 py-1.5 rounded-lg border-2 border-outline-variant hover:bg-surface-container transition-colors top-action-btn bg-surface text-on-surface">
            <span className="material-symbols-outlined text-sm">share</span>
            <span className="font-headline-md-mobile text-sm">SHARE</span>
          </button>
          <button onClick={handleExit} aria-label="Exit Session" title="Exit Session" className="flex items-center gap-2 px-4 py-1.5 rounded-lg border-2 border-outline-variant hover:bg-surface-container transition-colors top-action-btn bg-surface text-on-surface">
            <span className="material-symbols-outlined text-sm">logout</span>
            <span className="font-headline-md-mobile text-sm">EXIT</span>
          </button>
        </div>

        <Results
          votes={votes}
          scheme={scheme}
          numChoices={numChoices}
          currentIssue={currentIssue}
          users={users}
          currentUserName={name}
          onNewIssue={(issue) => {
            wsClient.send({ type: 'propose_issue', payload: { issue } });
          }}
          onRevote={() => {
            // To re-vote, we can just propose the same issue again to clear votes
            wsClient.send({ type: 'propose_issue', payload: { issue: currentIssue } });
          }}
        />
      </div>
    );
  }

  // -------------------------------------------------------------
  // ACTIVE VOTING / IDLE VIEW
  // -------------------------------------------------------------
  return (
    <div className="bg-background text-on-background min-h-screen flex flex-col">
      {/* TopAppBar */}
      <div className="fixed top-5 right-5 z-50 flex gap-4">
        <button onClick={handleCopyLink} aria-label="Copy Invite Link" title="Copy Invite Link" className="flex items-center gap-2 px-4 py-1.5 rounded-lg border-2 border-outline-variant hover:bg-surface-container transition-colors top-action-btn bg-surface text-on-surface">
          <span className="material-symbols-outlined text-sm">share</span>
          <span className="font-headline-md-mobile text-sm">SHARE</span>
        </button>
        <button onClick={handleExit} aria-label="Exit Session" title="Exit Session" className="flex items-center gap-2 px-4 py-1.5 rounded-lg border-2 border-outline-variant hover:bg-surface-container transition-colors top-action-btn bg-surface text-on-surface">
          <span className="material-symbols-outlined text-sm">logout</span>
          <span className="font-headline-md-mobile text-sm">EXIT</span>
        </button>
      </div>

      {/* Main Layout Container */}
      <div className="flex flex-1 pt-4 h-screen overflow-hidden">

        {/* Main Content Area ("The Stage") */}
        <main className="flex-1 flex flex-col overflow-y-auto relative bg-surface-container-lowest">

          {/* Voting Topic / Story Area */}
          <div className="w-full flex justify-center pt-24 pb-8 z-10 px-margin">
            <div className="issue-container w-full max-w-[800px] min-h-[96px] bg-surface-bright border border-outline-variant rounded-xl flex items-center justify-between p-6 shadow-sm">
              {currentIssue ? (
                <>
                  <div className="max-w-xl flex flex-col gap-2 items-start">
                    <div className="status-pill-issue font-mono-label text-xs uppercase tracking-wider">
                      VOTING IN PROGRESS
                    </div>
                    <h1 className="font-display-lg text-display-lg text-on-surface tracking-tight leading-tight uppercase">{currentIssue}</h1>
                  </div>
                  <div className="flex-shrink-0">
                    <button onClick={handleReveal} className="bg-on-surface text-surface-bright font-headline-md text-headline-md-mobile py-2 px-6 rounded-lg hover:opacity-90 transition-colors flex items-center gap-sm shadow-md issue-action-btn">
                      End Voting
                    </button>
                  </div>
                </>
              ) : (
                <div className="w-full flex gap-4 items-center">
                  <input
                    type="text"
                    value={issueInput}
                    onChange={(e) => setIssueInput(e.target.value)}
                    placeholder="Enter an issue title..."
                    className="flex-1 bg-surface border border-outline-variant rounded-lg px-4 py-3 font-headline-md text-headline-md-mobile text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary issue-input"
                    onKeyDown={(e) => e.key === 'Enter' && handlePropose()}
                  />
                  <button onClick={handlePropose} className="bg-primary text-on-primary px-8 py-3 rounded-lg font-headline-md text-headline-md-mobile hover:bg-primary-container hover:text-on-primary-container transition-colors whitespace-nowrap issue-action-btn">
                    Start Vote
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* The Voting Table (Participants) */}
          <div className="flex-1 p-margin flex flex-col items-center justify-center relative min-h-[300px]">
            <div className="flex flex-wrap justify-center gap-xl">
              {users.map((u: any) => {
                const isMe = u.id === myUser?.id;
                const hasVoted = votes[u.id] !== undefined;

                return (
                  <div key={u.id} className={`participant-card w-[180px] h-[140px] bg-surface border border-outline-variant rounded-xl flex flex-col items-center justify-center relative shadow-sm ${hasVoted ? 'voted' : (currentIssue ? 'thinking' : 'idle')}`}>

                    {/* Casino Theme: Top Indices */}
                    <div className={`absolute top-3 left-3 right-3 justify-between items-start leading-none theme-card-only text-[#111111]`}>
                      <span className="text-sm font-bold">?</span>
                    </div>

                    {/* Casino Theme: Center Dots */}
                    <div className={`flex gap-1 my-auto theme-card-only`}>
                      <span className="w-2 h-2 rounded-full thinking-dot bg-surface-variant"></span>
                      <span className="w-2 h-2 rounded-full thinking-dot bg-surface-variant"></span>
                      <span className="w-2 h-2 rounded-full thinking-dot bg-surface-variant"></span>
                    </div>

                    <div className="flex flex-col items-center">
                      <div className="font-headline-md text-headline-md text-on-surface">
                        {isMe ? `${u.name} (You)` : u.name}
                      </div>

                      {/* Casino Theme: Status Text */}
                      <div className="theme-card-only font-mono-label text-[10px] mt-1" style={{ color: hasVoted ? '#6da278' : '#a4001c' }}>
                        {hasVoted ? 'Voted' : (currentIssue ? 'Thinking' : 'Idle')}
                      </div>
                    </div>

                    {/* Standard Theme: Status Pill */}
                    <div className="absolute bottom-4 participant-pill">
                      {hasVoted ? (
                        <div className="voted bg-surface-container border border-outline-variant rounded-md px-3 py-1 flex items-center justify-center shadow-sm min-w-[62px] gap-2">
                          <span className="font-mono-label text-[10px] uppercase whitespace-nowrap">● Voted</span>
                        </div>
                      ) : (
                        currentIssue ? (
                          <div className="thinking bg-surface-container border border-outline-variant rounded-md px-3 py-1 flex items-center justify-center shadow-sm min-w-[62px] gap-2">
                            <span className="font-mono-label text-[10px] uppercase whitespace-nowrap">● • • Thinking</span>
                          </div>
                        ) : (
                          <div className="idle bg-surface-container border border-outline-variant rounded-md px-3 py-1 flex items-center justify-center shadow-sm min-w-[62px]">
                            <span className="font-mono-label text-[10px] text-on-surface-variant uppercase">Idle</span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* The Deck (Bottom Cards Area) */}
          {currentIssue && (
            <div className="border-t border-outline-variant bg-surface p-margin flex-shrink-0 z-20 pb-24 md:pb-margin relative overflow-x-auto">
              <VotingCards
                scheme={scheme}
                numChoices={numChoices}
                selectedVote={selectedVote}
                onSelectVote={handleVote}
                disabled={isRevealed}
              />
              <div className="text-center mt-sm font-mono-label text-[12px] text-on-surface-variant uppercase tracking-wider">[ SELECT YOUR ESTIMATE ]</div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
