import { useState } from 'react';
import { generateChoices, SchemeType } from '../utils/schemes';

interface ResultsProps {
  votes: Record<string, string>;
  scheme: SchemeType;
  numChoices: number;
  currentIssue: string;
  users: any[];
  onNewIssue: (issue: string) => void;
  onRevote: () => void;
}

const Results = ({ votes, scheme, numChoices, currentIssue, users, onNewIssue, onRevote }: ResultsProps) => {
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
        <div className="md:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-lg flex flex-col h-full shadow-sm">
          <h2 className="font-headline-md text-headline-md text-on-surface mb-lg border-b border-outline-variant pb-xs">Vote Distribution</h2>
          <div className="flex-grow flex items-end justify-center h-[280px] mt-auto gap-xs pb-sm">
            {sortedChoices.map(choice => {
              const count = counts[choice] || 0;
              // Reserve 20% of height for the labels by scaling the bar height
              const heightPercent = count === 0 ? '5px' : `${(count / maxCount) * 85}%`;

              return (
                <div key={choice} className="flex flex-col items-center justify-end flex-grow group h-full">
                  <div className={`mb-xs font-mono-label text-xs font-bold transition-opacity ${count > 0 ? 'text-on-surface' : 'opacity-0'}`}>
                    {count}
                  </div>
                  <div
                    className="w-full bg-primary rounded-t-md transition-all duration-500 ease-out opacity-90 group-hover:opacity-100 shadow-sm"
                    style={{ height: heightPercent }}
                  />
                  <div className={`mt-sm font-mono-label text-xs ${count > 0 ? 'font-bold text-on-surface' : 'text-on-surface-variant'}`}>
                    {choice}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Participant Grid */}
        <div className="md:col-span-5 bg-surface-container-low border border-outline-variant rounded-xl p-lg flex flex-col h-full shadow-sm">
          <div className="flex justify-between items-center mb-md border-b border-outline-variant pb-xs">
            <h2 className="font-headline-md text-headline-md text-on-surface">Participants</h2>
            <span className="bg-primary-container text-on-primary-container px-sm py-1 rounded-full font-mono-label text-xs font-bold">
              {users.length} TOTAL
            </span>
          </div>
          <div className="flex flex-col gap-unit overflow-y-auto max-h-[600px] pr-xs">
            {users.map(u => {
              const userVote = votes[u.id];
              if (userVote === undefined) return null; // Only show voted users

              const isHighOutlier = highOutliers.has(userVote);
              const isLowOutlier = lowOutliers.has(userVote);

              let rowClass = "flex items-center justify-between py-sm px-xs rounded-lg hover:bg-surface-container transition-colors border-b border-outline-variant/30";
              let badgeClass = "bg-surface border border-outline-variant rounded-md w-10 h-10 flex items-center justify-center font-card-value text-lg text-on-surface";

              if (isHighOutlier) {
                rowClass = "flex items-center justify-between py-sm px-xs rounded-lg bg-error-container/20 border border-error shadow-sm";
                badgeClass = "bg-surface border-2 border-error rounded-md w-10 h-10 flex items-center justify-center font-card-value text-lg text-error";
              } else if (isLowOutlier) {
                rowClass = "flex items-center justify-between py-sm px-xs rounded-lg bg-primary-container/10 border border-primary-container shadow-sm";
                badgeClass = "bg-surface border-2 border-primary rounded-md w-10 h-10 flex items-center justify-center font-card-value text-lg text-primary";
              }

              return (
                <div key={u.id} className={rowClass}>
                  <div className="flex flex-col">
                    <span className="font-body-base text-body-base text-on-surface">{u.name}</span>
                    {isHighOutlier && <span className="text-xs text-error font-medium flex items-center gap-xs"><span className="material-symbols-outlined text-xs">trending_up</span> High Outlier</span>}
                    {isLowOutlier && <span className="text-xs text-primary font-medium flex items-center gap-xs"><span className="material-symbols-outlined text-xs">trending_down</span> Low Outlier</span>}
                  </div>
                  <div className={badgeClass}>{userVote}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="w-full flex flex-col sm:flex-row justify-center items-center gap-md pt-lg border-t border-outline-variant mt-md">
        <button onClick={onRevote} className="w-full sm:w-auto px-xl py-3 rounded-full border-2 border-on-surface text-on-surface font-headline-md text-headline-md-mobile hover:bg-surface-container-highest transition-colors flex items-center justify-center gap-sm">
          Re-vote
        </button>

        <div className="w-full sm:w-auto flex flex-col sm:flex-row gap-sm items-center">
          <input
            type="text"
            value={newIssueInput}
            onChange={(e) => setNewIssueInput(e.target.value)}
            placeholder="Next issue title..."
            className="w-full bg-surface border border-outline-variant rounded-full px-md py-3 font-headline-md text-headline-md-mobile text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            onKeyDown={(e) => e.key === 'Enter' && handleNewIssue()}
          />
          <button onClick={handleNewIssue} className="w-full sm:w-auto px-xl py-3 rounded-full bg-on-surface text-surface font-headline-md text-headline-md-mobile hover:bg-on-surface-variant transition-colors flex items-center justify-center gap-sm whitespace-nowrap">
            New Issue
          </button>
        </div>
      </div>
    </main>
  );
};

export default Results;
