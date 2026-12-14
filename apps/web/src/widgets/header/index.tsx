import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { NotificationBell } from '@/widgets/notification-center';
import { ChatIcon, IconButton, LogoMark } from '@/shared/ui';

export function Header() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b border-separator/60 bg-bg/95 backdrop-blur pt-safe">
      <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-3">
        <Link to="/" className="flex items-center gap-2" aria-label={t('common:home')}>
          <LogoMark size={30} />
          <span className="text-lg font-extrabold tracking-tight">TOPDIM</span>
        </Link>
        <div className="ml-auto flex items-center">
          <IconButton label={t('conversations:title')} onClick={() => navigate('/conversations')}>
            <ChatIcon />
          </IconButton>
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
