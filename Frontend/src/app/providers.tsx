import { PropsWithChildren } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { PreferencesProvider } from '../store/preferences';
import { ThemeModeProvider } from '../theme/ThemeModeProvider';

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ThemeModeProvider>
      <PreferencesProvider>
        <BrowserRouter>{children}</BrowserRouter>
      </PreferencesProvider>
    </ThemeModeProvider>
  );
}
