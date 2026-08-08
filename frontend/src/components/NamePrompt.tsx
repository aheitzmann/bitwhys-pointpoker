import { useState } from 'react';
import { setCookie } from '../utils/cookies';

interface NamePromptProps {
  onNameSet: (name: string) => void;
}

const NamePrompt = ({ onNameSet }: NamePromptProps) => {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      setCookie('poker_name', name.trim());
      onNameSet(name.trim());
    }
  };

  return (
    <div className="bg-surface-container-low min-h-screen flex items-center justify-center p-margin font-body-base text-on-surface fixed inset-0 z-50">
      <main className="w-full max-w-md bg-surface border border-outline-variant rounded-xl p-xl flex flex-col items-center">
        {/* Brand / Identity */}
        <div className="mb-lg flex flex-col items-center gap-sm">
          <span className="material-symbols-outlined text-[48px] text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
            grid_view
          </span>
          <span className="font-headline-md text-headline-md text-primary font-bold">PointPoker</span>
        </div>

        {/* Heading */}
        <h1 className="font-display-lg text-display-lg text-on-surface text-center mb-xl">
          Join Session
        </h1>

        {/* Form Area */}
        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-lg">
          <div className="relative w-full transition-transform duration-200 focus-within:-translate-y-[2px]">
            <input 
              autoComplete="name"
              type="text" 
              value={name} 
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name" 
              className="w-full bg-surface border border-outline-variant rounded-lg p-md text-center font-headline-md text-headline-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors" 
              autoFocus
            />
          </div>
          
          <button type="submit" className="w-full bg-on-surface text-surface rounded-lg py-md font-headline-md text-headline-md hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-sm">
            <span>Join</span>
            <span className="material-symbols-outlined">arrow_forward</span>
          </button>
        </form>

        {/* Subtext */}
        <p className="mt-lg font-body-base text-body-base text-on-surface-variant text-center max-w-[250px]">
          Your name will be saved for future sessions.
        </p>
      </main>
    </div>
  );
};

export default NamePrompt;
