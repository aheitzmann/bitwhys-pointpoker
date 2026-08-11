import { generateChoices, SchemeType } from '../utils/schemes';

interface VotingCardsProps {
  scheme: SchemeType;
  numChoices: number;
  selectedVote: string | null;
  onSelectVote: (vote: string) => void;
  disabled: boolean;
}

const VotingCards = ({ scheme, numChoices, selectedVote, onSelectVote, disabled }: VotingCardsProps) => {
  const choices = generateChoices(scheme, numChoices);
  const midIndex = (choices.length - 1) / 2;

  return (
    <div className="flex gap-md justify-center min-w-max pb-sm voting-deck-container">
      {choices.map((choice, index) => {
        const isSelected = selectedVote === choice;
        const rotation = (index - midIndex) * 8; // 8 degrees per card

        return (
          <button
            key={choice}
            className={`vote-card w-16 h-24 md:w-20 md:h-28 rounded-lg flex flex-col items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 relative ${
              isSelected
                ? 'border-2 border-primary bg-primary-container text-on-primary-container transform -translate-y-3 shadow-lg selected'
                : 'border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-outline'
            }`}
            onClick={() => !disabled && onSelectVote(choice)}
            disabled={disabled}
            style={{ opacity: disabled && !isSelected ? 0.5 : 1, '--card-rotate': `${rotation}deg` } as React.CSSProperties}
          >
            {/* Top Left Index for Casino Theme */}
            <div className={`absolute top-2 left-2 flex-col items-center leading-none theme-card-only text-[#111111]`}>
              <span className="text-sm font-bold">{choice}</span>
            </div>
            
            {/* Center Value */}
            <span className="font-card-value text-card-value z-10">{choice}</span>
          </button>
        );
      })}
    </div>
  );
};

export default VotingCards;
