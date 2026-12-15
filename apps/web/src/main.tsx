import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { languageFromTelegram } from '@omonat/constants';
import { App } from './app/App';
import { ENV } from './shared/lib/env';
import { initI18n } from './shared/lib/i18n';
import { hideSplash, startSplashHaptics } from './shared/lib/splash';
import { getWebApp, initTelegram } from './shared/lib/telegram';
import './shared/styles/index.css';

async function bootstrap() {
  initTelegram();
  startSplashHaptics(); // heartbeat buzz while the launch splash is on screen
  // Before authentication, use Telegram's language hint; the profile language takes over after login.
  const hint = getWebApp()?.initDataUnsafe?.user?.language_code;
  await initI18n(languageFromTelegram(hint, ENV.defaultLanguage));
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

bootstrap().catch((e) => {
  hideSplash();
  throw e;
});
