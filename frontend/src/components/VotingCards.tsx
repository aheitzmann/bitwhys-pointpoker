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

  return (
    <div className="flex gap-md justify-start md:justify-center min-w-max pb-sm">
      {choices.map((choice) => {
        const isSelected = selectedVote === choice;
        return (
          <button
            key={choice}
            className={`vote-card w-16 h-24 md:w-20 md:h-28 rounded-lg flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${
              isSelected
                ? 'border-2 border-primary bg-primary-container text-on-primary-container transform -translate-y-3 shadow-lg selected'
                : 'border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-outline'
            }`}
            onClick={() => !disabled && onSelectVote(choice)}
            disabled={disabled}
            style={{ opacity: disabled && !isSelected ? 0.5 : 1 }}
          >
            <span className="font-card-value text-card-value">{choice}</span>
          </button>
        );
      })}
    </div>
  );
};

export default VotingCards;
