import { BrowserRouter as Router, Routes, Route, useSearchParams } from 'react-router-dom';
import { useEffect } from 'react';
import CreateSession from './components/CreateSession';
import SessionRoom from './components/SessionRoom';

const ThemeManager = ({ children }: { children: React.ReactNode }) => {
  const [searchParams] = useSearchParams();
  const theme = searchParams.get('theme') || 'minimalist';

  useEffect(() => {
    // Remove old theme classes
    const themes = ['theme-minimalist', 'theme-cards', 'theme-retro', 'theme-terminal'];
    themes.forEach(t => document.body.classList.remove(t));
    
    // Add new theme
    document.body.classList.add(`theme-${theme}`);
  }, [theme]);

  return <>{children}</>;
};

function App() {
  return (
    <Router>
      <ThemeManager>
        <Routes>
          <Route path="/" element={<CreateSession />} />
          <Route path="/session/:id" element={<SessionRoom />} />
        </Routes>
      </ThemeManager>
    </Router>
  );
}

export default App;
