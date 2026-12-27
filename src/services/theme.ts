export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'voiceagent-theme';

/** Reads the saved theme preference. Defaults to crisp Light Mode ("Daylight Desk"). */
export function getSavedTheme(): ThemeMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** Applies the theme to <html> and saves it for future sessions. */
export function applyTheme(mode: ThemeMode): void {
  const root = document.documentElement;
  if (mode === 'dark') {
    root.setAttribute('data-theme', 'dark');
  } else {
    root.removeAttribute('data-theme');
  }
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Storage may be blocked in private browsing; in-memory state still works.
  }
}

/** Called once at app startup before React renders. */
export function initTheme(): ThemeMode {
  const mode = getSavedTheme();
  applyTheme(mode);
  return mode;
}
