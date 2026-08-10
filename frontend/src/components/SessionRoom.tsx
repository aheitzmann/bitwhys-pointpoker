import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { wsClient } from '../utils/websocket';
import { getCookie } from '../utils/cookies';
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
  const [sessionState, setSessionState] = useState<any>(null);

  const [issueInput, setIssueInput] = useState('');
  const [localVote, setLocalVote] = useState<string | null>(null);

  useEffect(() => {
    if (name && sessionId) {
      wsClient.onInactivityTimeout = () => {
        alert('You were disconnected due to inactivity.');
        navigate('/');
      };

      wsClient.connect();
      wsClient.send({ type: 'join_session', payload: { sessionId, name } });

      const unsubscribe = wsClient.subscribe((message) => {
        if (message.type === 'state_update') {
          setSessionState((prev: any) => {
            // If a new issue started, reset local vote
            if (prev && message.payload.currentIssue !== prev.currentIssue) {
              setLocalVote(null);
            }
            return message.payload;
          });
        }
      });

      return () => {
        wsClient.onInactivityTimeout = null;
        unsubscribe();
        wsClient.disconnect();
      };
    }
  }, [name, sessionId, navigate]);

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
  const myUser = users.find((u: any) => u.name === name);

  const handlePropose = () => {
    if (issueInput.trim()) {
      wsClient.send({ type: 'propose_issue', payload: { issue: issueInput } });
      setIssueInput('');
    }
  };

  const handleVote = (vote: string) => {
    setLocalVote(vote);
    wsClient.send({ type: 'submit_vote', payload: { vote } });
  };

  const handleReveal = () => {
    wsClient.send({ type: 'reveal_votes' });
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('Link copied to clipboard!');
  };

  const handleExit = () => {
    navigate('/');
  };

  // -------------------------------------------------------------
  // RESULTS VIEW
  // -------------------------------------------------------------
  if (isRevealed) {
    return (
      <div className="bg-background text-on-background min-h-screen flex flex-col pt-16">
        <header className="bg-surface text-primary border-b border-outline-variant flex justify-between items-center w-full px-margin py-md h-16 fixed top-0 left-0 z-50">
          <div className="text-headline-md font-headline-md font-extrabold text-primary">PointPoker</div>
          <div className="flex gap-sm">
            <button onClick={handleCopyLink} title="Copy Invite Link" className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container transition-colors text-on-surface-variant">
            </button>
            <button onClick={handleExit} title="Exit Session" className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container transition-colors text-on-surface-variant">
            </button>
          </div>
        </header>

        <Results
          votes={votes}
          scheme={scheme}
          numChoices={numChoices}
          currentIssue={currentIssue}
          users={users}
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
      <header className="bg-surface flex justify-between items-center w-full px-margin py-md h-16 fixed top-0 left-0 z-50 border-b border-outline-variant">
        <div className="flex items-center gap-sm">
          <span className="text-headline-md font-headline-md font-extrabold text-primary">PointPoker</span>
        </div>
        <div className="flex items-center gap-md">
          {currentIssue && (
            <div className="flex items-center gap-xs bg-surface-container-high px-sm py-xs rounded-full border border-outline-variant">
              <span className="w-2 h-2 rounded-full bg-error animate-pulse"></span>
              <span className="font-mono-label text-mono-label text-error hidden sm:inline">Voting in Progress</span>
            </div>
          )}
          <div className="flex gap-sm">
            <button onClick={handleCopyLink} aria-label="Copy Invite Link" title="Copy Invite Link" className="text-on-surface-variant hover:bg-surface-container p-xs rounded-full transition-colors">
              <span className="material-symbols-outlined">Share</span>
            </button>
            <button onClick={handleExit} aria-label="Exit Session" title="Exit Session" className="text-on-surface-variant hover:bg-surface-container p-xs rounded-full transition-colors">
              <span className="material-symbols-outlined">Exit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout Container */}
      <div className="flex flex-1 pt-16 h-[calc(100vh-64px)] overflow-hidden">

        {/* Main Content Area ("The Stage") */}
        <main className="flex-1 flex flex-col overflow-y-auto relative bg-surface-container-lowest">

          {/* Voting Topic / Story Area */}
          <div className="p-xl border-b border-outline-variant bg-surface-bright shadow-sm relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-md min-h-[120px]">
            {currentIssue ? (
              <>
                <div className="max-w-3xl">
                  <h1 className="font-display-lg text-display-lg text-on-surface mb-sm tracking-tight leading-tight">{currentIssue}</h1>
                </div>
                <div className="flex-shrink-0">
                  <button onClick={handleReveal} className="bg-on-surface text-surface-bright font-headline-md text-headline-md-mobile py-sm px-xl rounded-full hover:opacity-90 transition-colors flex items-center gap-sm shadow-md">
                    <span className="material-symbols-outlined">visibility</span>
                    Reveal Votes
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full max-w-2xl mx-auto flex flex-col sm:flex-row gap-sm items-center">
                <input
                  type="text"
                  value={issueInput}
                  onChange={(e) => setIssueInput(e.target.value)}
                  placeholder="Enter an issue title or Jira link to start voting..."
                  className="flex-1 bg-surface border border-outline-variant rounded-full px-md py-3 font-headline-md text-headline-md-mobile text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  onKeyDown={(e) => e.key === 'Enter' && handlePropose()}
                />
                <button onClick={handlePropose} className="w-full sm:w-auto bg-primary text-on-primary px-xl py-3 rounded-full font-headline-md text-headline-md-mobile hover:bg-primary-container hover:text-on-primary-container transition-colors whitespace-nowrap">
                  Start Vote
                </button>
              </div>
            )}
          </div>

          {/* The Voting Table (Participants) */}
          <div className="flex-1 p-margin flex flex-col items-center justify-center relative min-h-[300px]">
            <div className="flex flex-wrap justify-center gap-xl">
              {users.map((u: any) => {
                const isMe = u.id === myUser?.id;
                const hasVoted = votes[u.id] !== undefined;

                return (
                  <div key={u.id} className="flex flex-col items-center gap-xs">
                    <span className="font-mono-label text-xs mt-1 text-on-surface">{isMe ? 'You' : u.name}</span>

                    {/* Status Pill */}
                    {hasVoted ? (
                      <div className="bg-surface border border-outline-variant rounded-full px-sm py-[2px] flex items-center gap-1 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-secondary-fixed-dim"></span>
                        <span className="font-mono-label text-[10px] text-on-surface-variant">Voted</span>
                      </div>
                    ) : (
                      currentIssue ? (
                        <div className="bg-surface border border-outline-variant rounded-full px-sm py-[2px] flex items-center gap-1 shadow-sm">
                          <div className="flex gap-[2px]">
                            <span className="w-1 h-1 rounded-full bg-outline thinking-dot"></span>
                            <span className="w-1 h-1 rounded-full bg-outline thinking-dot"></span>
                            <span className="w-1 h-1 rounded-full bg-outline thinking-dot"></span>
                          </div>
                          <span className="font-mono-label text-[10px] text-on-surface-variant">Thinking</span>
                        </div>
                      ) : (
                        <div className="bg-surface border border-outline-variant rounded-full px-sm py-[2px] flex items-center gap-1 shadow-sm">
                          <span className="font-mono-label text-[10px] text-on-surface-variant">Idle</span>
                        </div>
                      )
                    )}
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
                selectedVote={localVote}
                onSelectVote={handleVote}
                disabled={isRevealed}
              />
              <div className="text-center mt-sm font-mono-label text-[12px] text-on-surface-variant uppercase tracking-wider">Your Hand</div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
