import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { NotificationBell } from '@/widgets/notification-center';
import { ChatIcon, IconButton, LogoMark } from '@/shared/ui';

export function Header() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-3">
        <Link to="/" className="pressable flex items-center gap-2.5 rounded-xl py-1 pr-2" aria-label={t('common:home')}>
          <LogoMark size={34} />
          <span className="text-[20px] font-black tracking-[-0.03em] text-brand-strong">Omonat</span>
        </Link>
        <div className="ml-auto flex items-center">
          <IconButton label={t('conversations:title')} onClick={() => navigate('/conversations')}>
            <ChatIcon />
          </IconButton>
          <NotificationBell />
        </div>
      </div>
      {/* Hairline with a gold centre: the ornament divider between header and content. */}
      <div aria-hidden className="h-px bg-gradient-to-r from-separator via-gold/50 to-separator" />
    </header>
  );
}
