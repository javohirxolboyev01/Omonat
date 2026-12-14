import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { BUSINESS_RULES, type Language } from '@topdim/constants';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '@/shared/lib/format';
import { cn } from '@/shared/lib/cn';
import { haptic } from '@/shared/lib/telegram';
import { HeartIcon, HomeIcon, PlusIcon, SearchIcon, Sheet, UserIcon } from '@/shared/ui';

const items = [
  { to: '/', icon: HomeIcon, key: 'home' },
  { to: '/search', icon: SearchIcon, key: 'search' },
  null,
  { to: '/favorites', icon: HeartIcon, key: 'favorites' },
  { to: '/profile', icon: UserIcon, key: 'profile' },
] as const;

export function BottomNavigation() {
  const { t } = useTranslation();
  const [addOpen, setAddOpen] = useState(false);
  return (
    <>
      <nav
        aria-label={t('common:mainNavigation')}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-separator/60 bg-bg/95 backdrop-blur pb-safe"
      >
        <ul className="mx-auto grid h-16 max-w-2xl grid-cols-5">
          {items.map((item, i) =>
            item ? (
              <li key={item.key}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn('flex h-full flex-col items-center justify-center gap-0.5 text-[11px]', isActive ? 'text-brand' : 'text-hint')
                  }
                >
                  <item.icon size={24} />
                  <span>{t(`common:nav.${item.key}`)}</span>
                </NavLink>
              </li>
            ) : (
              <li key={`add-${i}`} className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    haptic.impact('light');
                    setAddOpen(true);
                  }}
                  aria-label={t('common:nav.add')}
                  className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-white shadow-md transition active:scale-95"
                >
                  <PlusIcon size={26} />
                </button>
              </li>
            ),
          )}
        </ul>
      </nav>
      <AddListingSheet open={addOpen} onClose={() => setAddOpen(false)} />
    </>
  );
}

/** The two clear choices behind the "Add" button. */
export function AddListingSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const go = (to: string) => {
    onClose();
    navigate(to);
  };
  return (
    <Sheet open={open} onClose={onClose} title={t('common:addListing')}>
      <div className="grid gap-3 pb-2">
        <LostFoundChoice kind="lost" onClick={() => go('/create/lost')} />
        <LostFoundChoice kind="found" onClick={() => go('/create/found')} />
      </div>
    </Sheet>
  );
}

export function LostFoundChoice({ kind, onClick, compact }: { kind: 'lost' | 'found'; onClick: () => void; compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const fee = formatMoney(BUSINESS_RULES.LOST_LISTING_FEE_UZS, i18n.language as Language);
  const lost = kind === 'lost';
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-2xl p-4 text-left transition active:scale-[0.99]',
        lost ? 'bg-lost-soft' : 'bg-found-soft',
      )}
    >
      <span
        className={cn(
          'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white',
          lost ? 'bg-[var(--lost)]' : 'bg-[var(--found)]',
        )}
      >
        {lost ? <SearchIcon /> : <HeartIcon />}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">{t(lost ? 'common:iLost' : 'common:iFound')}</span>
        {!compact ? (
          <span className="block text-xs text-hint">{t(lost ? 'common:iLostHint' : 'common:iFoundHint', { fee })}</span>
        ) : null}
      </span>
    </button>
  );
}
