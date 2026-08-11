import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const CreateSession = () => {
  const navigate = useNavigate();
  const [scheme, setScheme] = useState('fibonacci');
  const [choices, setChoices] = useState(5);
  const [theme, setTheme] = useState('minimalist');

  const handleCreate = () => {
    const sessionId = Math.random().toString(36).substring(2, 9);
    navigate(`/session/${sessionId}?scheme=${scheme}&choices=${choices}&theme=${theme}`);
  };

  return (
    <>
      <header className="flex justify-between items-center w-full px-margin py-md h-16 fixed top-0 left-0 z-50 bg-surface border-b border-outline-variant">
        <div className="text-headline-md font-headline-md font-extrabold text-primary">
          PointPoker
        </div>
      </header>

      <main className="pt-24 pb-xl px-margin max-w-4xl mx-auto flex flex-col md:flex-row gap-xl items-start">
        {/* Hero Left */}
        <div className="w-full md:w-1/2 flex flex-col gap-md md:sticky md:top-32">
          <h1 className="font-display-lg text-display-lg text-on-background">PointPoker</h1>
          <p className="font-headline-md text-headline-md text-on-surface-variant max-w-md">
            Simple, real-time planning poker. No login required & no data saved.
          </p>
          <div className="mt-lg hidden md:block">
            <div className="p-lg bg-surface-container-low rounded-xl border border-outline-variant/30 flex flex-col gap-sm">
              <div className="flex items-center gap-sm">
                <span className="material-symbols-outlined text-primary">bolt</span>
                <span className="font-mono-label text-mono-label text-on-surface">Synchronous</span>
              </div>
              <div className="flex items-center gap-sm">
                <span className="material-symbols-outlined text-primary">visibility_off</span>
                <span className="font-mono-label text-mono-label text-on-surface">Anonymous Voting</span>
              </div>
              <div className="flex items-center gap-sm">
                <span className="material-symbols-outlined text-primary">speed</span>
                <span className="font-mono-label text-mono-label text-on-surface">Instant Setup</span>
              </div>
            </div>
          </div>
        </div>

        {/* Configuration Right */}
        <div className="w-full md:w-1/2 bg-surface-bright p-lg rounded-xl shadow-sm border border-outline-variant flex flex-col gap-lg">
          <div className="flex flex-col gap-sm">
            <h2 className="font-headline-md text-headline-md text-on-surface">Create Session</h2>
            <p className="font-body-base text-body-base text-on-surface-variant">Configure your room settings below.</p>
          </div>

          {/* Numbering Scheme */}
          <div className="flex flex-col gap-sm">
            <label className="font-mono-label text-mono-label text-on-surface-variant uppercase tracking-wider">Numbering Scheme</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
              <label className="cursor-pointer relative">
                <input
                  type="radio" name="scheme" value="fibonacci"
                  checked={scheme === 'fibonacci'} onChange={(e) => setScheme(e.target.value)}
                  className="peer sr-only radio-custom"
                />
                <div className="p-md rounded-lg border border-outline-variant transition-colors hover:bg-surface-container flex flex-col gap-xs">
                  <span className="font-headline-md-mobile text-headline-md-mobile text-on-surface">Fibonacci</span>
                  <span className="font-body-base text-body-base text-on-surface-variant text-sm">1, 2, 3, 5, 8, 13...</span>
                </div>
              </label>

              <label className="cursor-pointer relative">
                <input
                  type="radio" name="scheme" value="integers"
                  checked={scheme === 'integers'} onChange={(e) => setScheme(e.target.value)}
                  className="peer sr-only radio-custom"
                />
                <div className="p-md rounded-lg border border-outline-variant transition-colors hover:bg-surface-container flex flex-col gap-xs">
                  <span className="font-headline-md-mobile text-headline-md-mobile text-on-surface">Integers</span>
                  <span className="font-body-base text-body-base text-on-surface-variant text-sm">1, 2, 3, 4, 5, 6...</span>
                </div>
              </label>

              <label className="cursor-pointer relative">
                <input
                  type="radio" name="scheme" value="powersOf2"
                  checked={scheme === 'powersOf2'} onChange={(e) => setScheme(e.target.value)}
                  className="peer sr-only radio-custom"
                />
                <div className="p-md rounded-lg border border-outline-variant transition-colors hover:bg-surface-container flex flex-col gap-xs">
                  <span className="font-headline-md-mobile text-headline-md-mobile text-on-surface">Powers of 2</span>
                  <span className="font-body-base text-body-base text-on-surface-variant text-sm">1, 2, 4, 8, 16...</span>
                </div>
              </label>

              <label className="cursor-pointer relative">
                <input
                  type="radio" name="scheme" value="tshirt"
                  checked={scheme === 'tshirt'} onChange={(e) => setScheme(e.target.value)}
                  className="peer sr-only radio-custom"
                />
                <div className="p-md rounded-lg border border-outline-variant transition-colors hover:bg-surface-container flex flex-col gap-xs">
                  <span className="font-headline-md-mobile text-headline-md-mobile text-on-surface">T-Shirt Sizes</span>
                  <span className="font-body-base text-body-base text-on-surface-variant text-sm">XS, S, M, L, XL</span>
                </div>
              </label>
            </div>
          </div>

          {/* Number of Choices */}
          <div className="flex flex-col gap-sm">
            <label className="font-mono-label text-mono-label text-on-surface-variant uppercase tracking-wider flex justify-between">
              <span>Number of Choices</span>
              <span className="text-primary font-bold">{choices}</span>
            </label>
            <input
              type="range" min="3" max="7"
              value={choices} onChange={(e) => setChoices(parseInt(e.target.value))}
              className="w-full accent-primary"
            />
          </div>

          {/* Theme Selection */}
          <div className="flex flex-col gap-sm">
            <label className="font-mono-label text-mono-label text-on-surface-variant uppercase tracking-wider">Interface Theme</label>
            <div className="grid grid-cols-2 gap-sm">
              <label className="cursor-pointer">
                <input
                  type="radio" name="theme" value="minimalist"
                  checked={theme === 'minimalist'} onChange={(e) => setTheme(e.target.value)}
                  className="sr-only theme-radio"
                />
                <div className="rounded-lg overflow-hidden minimalist-theme-preview h-24 flex items-center justify-center transition-transform hover:scale-[1.02]">
                  <span className="font-headline-md-mobile text-headline-md-mobile text-[#151c27]">Minimalist</span>
                </div>
              </label>

              <label className="cursor-pointer">
                <input
                  type="radio" name="theme" value="cards"
                  checked={theme === 'cards'} onChange={(e) => setTheme(e.target.value)}
                  className="sr-only theme-radio"
                />
                <div className="rounded-lg overflow-hidden cards-theme-preview h-24 flex items-center justify-center transition-transform hover:scale-[1.02]">
                  <span className="font-headline-md-mobile text-headline-md-mobile text-[#d4af37]">Cards</span>
                </div>
              </label>

              <label className="cursor-pointer">
                <input
                  type="radio" name="theme" value="retro"
                  checked={theme === 'retro'} onChange={(e) => setTheme(e.target.value)}
                  className="sr-only theme-radio"
                />
                <div className="rounded-lg overflow-hidden retro-theme-preview h-24 flex items-center justify-center transition-transform hover:scale-[1.02]">
                  <span className="font-headline-md-mobile text-headline-md-mobile text-[#71fcb6]">Retro</span>
                </div>
              </label>

              <label className="cursor-pointer">
                <input
                  type="radio" name="theme" value="terminal"
                  checked={theme === 'terminal'} onChange={(e) => setTheme(e.target.value)}
                  className="sr-only theme-radio"
                />
                <div className="rounded-lg overflow-hidden terminal-theme-preview h-24 flex items-center justify-center transition-transform hover:scale-[1.02]">
                  <span className="font-terminal-text text-terminal-text">[Terminal]</span>
                </div>
              </label>
            </div>
          </div>

          {/* Action */}
          <div className="mt-sm">
            <button
              onClick={handleCreate}
              className="w-full bg-primary text-on-primary font-headline-md-mobile text-headline-md-mobile py-md rounded-xl hover:bg-primary-container hover:text-on-primary-container transition-colors flex items-center justify-center gap-sm"
            >
              Start Session
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>arrow_forward</span>
            </button>
          </div>
        </div>
      </main>
    </>
  );
};

export default CreateSession;
