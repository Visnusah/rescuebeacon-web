import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { ICON, IconButton } from './ui';

export function ThemeButton() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? 'light');
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <IconButton
      label={`Switch to ${next} theme`}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        setTheme(next);
        try {
          localStorage.setItem('rb.theme', next);
        } catch {
          // Some browsers refuse storage to a page opened from a file. The theme then lasts until it closes.
        }
      }}
    >
      {theme === 'dark' ? <Sun {...ICON} /> : <Moon {...ICON} />}
    </IconButton>
  );
}
