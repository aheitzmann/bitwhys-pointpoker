import { useState } from 'react';
import { generateChoices, SchemeType } from '../utils/schemes';

interface ResultsProps {
  votes: Record<string, string>;
  scheme: SchemeType;
  numChoices: number;
  currentIssue: string;
  users: any[];
  currentUserName: string;
  onNewIssue: (issue: string) => void;
  onRevote: () => void;
}

const Results = ({ votes, scheme, numChoices, currentIssue, users, currentUserName, onNewIssue, onRevote }: ResultsProps) => {
  const [newIssueInput, setNewIssueInput] = useState('');

  const voteValues = Object.values(votes);
  const numericVotes = voteValues.map(v => parseFloat(v)).filter(n => !isNaN(n));

  // Histogram Data
  const counts = voteValues.reduce((acc, vote) => {
    acc[vote] = (acc[vote] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Determine which choices should be on the X axis. 
  // It's best to show all valid choices for the scheme, plus any weird votes just in case.
  const allChoices = Array.from(new Set([...generateChoices(scheme, numChoices), ...voteValues]));
  const sortedChoices = allChoices.sort((a, b) => {
    const numA = parseFloat(a);
    const numB = parseFloat(b);
    if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
    return a.localeCompare(b);
  });

  const maxCount = Math.max(...Object.values(counts), 1);

  // Stats calculation
  let average: string | null = null;
  let median: string | null = null;
  let highOutliers: Set<string> = new Set();
  let lowOutliers: Set<string> = new Set();

  if (numericVotes.length > 0) {
    const sortedNums = [...numericVotes].sort((a, b) => a - b);

    // Average
    average = (sortedNums.reduce((a, b) => a + b, 0) / sortedNums.length).toFixed(1);

    // Median
    const mid = Math.floor(sortedNums.length / 2);
    median = sortedNums.length % 2 !== 0
      ? sortedNums[mid].toString()
      : ((sortedNums[mid - 1] + sortedNums[mid]) / 2).toFixed(1);

    // Strict outlier calculation: total votes >= 4, vote is unique, vote is min or max
    if (voteValues.length >= 4) {
      const minNum = sortedNums[0];
      const maxNum = sortedNums[sortedNums.length - 1];

      const minNumStr = minNum.toString();
      const maxNumStr = maxNum.toString();

      if (counts[minNumStr] === 1) {
        lowOutliers.add(minNumStr);
      }

      if (counts[maxNumStr] === 1 && maxNum !== minNum) {
        highOutliers.add(maxNumStr);
      }
    }
  }

  const handleNewIssue = () => {
    if (newIssueInput.trim()) {
      onNewIssue(newIssueInput.trim());
      setNewIssueInput('');
    }
  };

  return (
    <main className="flex-grow flex flex-col items-center px-margin py-xl w-full max-w-[1200px] mx-auto gap-xl">
      {/* Issue Header & Summary Stats */}
      <div className="w-full text-center space-y-md">
        <h1 className="font-display-lg text-display-lg text-on-surface">{currentIssue}</h1>

        {scheme === 'integers' && numericVotes.length > 0 && (
          <div className="flex flex-wrap justify-center gap-lg mt-md">
            <div className="bg-surface-container-low border border-outline-variant rounded-xl px-lg py-md text-center min-w-[180px]">
              <div className="font-mono-label text-mono-label text-on-surface-variant uppercase tracking-wider mb-xs">Median</div>
              <div className="font-card-value text-card-value text-primary">{median}</div>
            </div>
            <div className="bg-surface-container-low border border-outline-variant rounded-xl px-lg py-md text-center min-w-[180px]">
              <div className="font-mono-label text-mono-label text-on-surface-variant uppercase tracking-wider mb-xs">Average</div>
              <div className="font-card-value text-card-value text-on-surface">{average}</div>
            </div>
          </div>
        )}
      </div>

      {/* Layout Grid: Histogram & Participants */}
      <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-lg md:gap-xl items-start">

        {/* Histogram Area */}
        <div className="md:col-span-7 results-panel bg-surface-container-lowest border border-outline-variant rounded-xl p-lg flex flex-col shadow-sm">
          <h2 className="font-mono-label text-primary tracking-wider uppercase mb-8">Distribution</h2>
          <div className="flex-grow flex flex-col justify-center gap-6 pb-sm">
            {sortedChoices
              .filter(choice => (counts[choice] || 0) > 0)
              .map(choice => {
                const count = counts[choice] || 0;
                // Minimum 5% width so the bar is always visible
                const widthPercent = `${Math.max((count / maxCount) * 100, 5)}%`;

                
                let barColorClass = 'result-normal-bg';
                let textColorClass = 'result-normal-text';

                if (highOutliers.has(choice)) {
                  barColorClass = 'result-high-bg';
                  textColorClass = 'result-high-text';
                } else if (lowOutliers.has(choice)) {
                  barColorClass = 'result-low-bg';
                  textColorClass = 'result-low-text';
                }

                return (
                  <div key={choice} className="flex items-center gap-4 w-full">
                    {/* Choice Label */}
                    <div className="w-12 flex-shrink-0 font-mono-label text-on-surface text-lg font-bold">
                      [{choice}]
                    </div>
                    
                    {/* Bar Track & Fill */}
                    <div className="flex-grow result-track-bg rounded-md h-8 border border-outline-variant/30 overflow-hidden">
                      <div
                        className={`h-full ${barColorClass} transition-all duration-500 ease-out`}
                        style={{ width: widthPercent }}
                      />
                    </div>
                    
                    {/* Vote Count */}
                    <div className={`w-16 flex-shrink-0 font-mono-label ${textColorClass}`}>
                      {count} vote{count !== 1 ? 's' : ''}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Participant Grid */}
        <div className="md:col-span-5 results-panel bg-surface-container-low border border-outline-variant rounded-xl p-lg flex flex-col shadow-sm">
          <h2 className="font-mono-label text-on-surface-variant tracking-wider uppercase mb-8">Individual Decisions</h2>
          <div className="flex flex-col overflow-y-auto max-h-[600px]">
            {users.map(u => {
              const userVote = votes[u.id];
              if (userVote === undefined) return null; // Only show voted users

              const isMe = u.name === currentUserName;



              let badgeColorClass = 'result-normal-bg';
              if (highOutliers.has(userVote)) {
                badgeColorClass = 'result-high-bg';
              } else if (lowOutliers.has(userVote)) {
                badgeColorClass = 'result-low-bg';
              }

              return (
                <div key={u.id} className="flex items-center justify-between py-4 border-b border-outline-variant/30 last:border-b-0">
                  <div className="font-mono-label text-on-surface text-lg">
                    {isMe ? `You (${u.name})` : u.name}
                  </div>
                  <div className={`${badgeColorClass} rounded-md px-3 py-1 font-mono-label font-bold text-sm whitespace-nowrap`}>
                    {userVote} SP
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="w-full flex justify-center pt-8 z-10 px-margin">
        <div className="issue-container w-full max-w-[800px] min-h-[96px] bg-surface-bright border border-outline-variant rounded-xl flex flex-col md:flex-row items-center justify-between p-6 shadow-sm gap-4">
          <button onClick={onRevote} className="bg-surface text-on-surface border border-outline-variant px-6 py-3 rounded-lg font-headline-md text-headline-md-mobile hover:bg-surface-container transition-colors whitespace-nowrap">
            Re-vote
          </button>
          
          <div className="flex-1 w-full flex gap-4 items-center">
            <input
              type="text"
              value={newIssueInput}
              onChange={(e) => setNewIssueInput(e.target.value)}
              placeholder="Next issue title..."
              className="flex-1 bg-surface border border-outline-variant rounded-lg px-4 py-3 font-headline-md text-headline-md-mobile text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary issue-input"
              onKeyDown={(e) => e.key === 'Enter' && handleNewIssue()}
            />
            <button onClick={handleNewIssue} className="bg-primary text-on-primary px-8 py-3 rounded-lg font-headline-md text-headline-md-mobile hover:bg-primary-container hover:text-on-primary-container transition-colors whitespace-nowrap issue-action-btn">
              New Issue
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};

export default Results;
