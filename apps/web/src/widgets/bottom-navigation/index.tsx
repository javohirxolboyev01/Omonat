import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { BUSINESS_RULES, type Language } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '@/shared/lib/format';
import { cn } from '@/shared/lib/cn';
import { haptic } from '@/shared/lib/telegram';
import { ChevronRightIcon, HeartIcon, HomeIcon, PlusIcon, SearchIcon, Sheet, UserIcon } from '@/shared/ui';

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
        data-hide-on-keyboard
        className="fixed inset-x-0 bottom-0 z-30 border-t border-separator bg-white/95 backdrop-blur-md pb-safe transition-transform duration-200"
      >
        <ul className="mx-auto grid h-16 max-w-2xl grid-cols-5 px-1">
          {items.map((item, i) =>
            item ? (
              <li key={item.key}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => haptic.selection()}
                  className={({ isActive }) =>
                    cn(
                      'pressable flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold',
                      isActive ? 'text-brand-strong' : 'text-hint',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={cn(
                          'flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200',
                          isActive && 'bg-brand-soft',
                        )}
                      >
                        <item.icon size={23} strokeWidth={isActive ? 2.2 : 1.8} />
                      </span>
                      <span>{t(`common:nav.${item.key}`)}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ) : (
              <li key={`add-${i}`} className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    haptic.impact('medium');
                    setAddOpen(true);
                  }}
                  aria-label={t('common:nav.add')}
                  className="pressable -mt-5 flex h-14 w-14 items-center justify-center rounded-[20px] bg-gradient-to-br from-[#12a06f] to-[#0a6b49] text-white shadow-[0_10px_24px_-10px_rgba(10,107,73,0.9)] ring-4 ring-white outline outline-1 outline-gold/50"
                >
                  <PlusIcon size={28} strokeWidth={2.4} />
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
      onClick={() => {
        haptic.impact('medium');
        onClick();
      }}
      className={cn(
        'pressable group relative flex w-full items-center gap-3.5 overflow-hidden rounded-3xl border p-4 text-left',
        lost ? 'border-lost/15 bg-lost-soft' : 'border-found/15 bg-found-soft',
      )}
    >
      <span aria-hidden className="bg-girih pointer-events-none absolute -right-4 -bottom-4 h-24 w-24 opacity-25" />
      <span
        className={cn(
          'relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-[0_6px_14px_-6px_currentColor]',
          lost ? 'bg-[var(--lost)] text-[var(--lost)]' : 'bg-[var(--found)] text-[var(--found)]',
        )}
      >
        <span className="text-white">{lost ? <SearchIcon /> : <HeartIcon />}</span>
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="block text-[16px] font-bold">{t(lost ? 'common:iLost' : 'common:iFound')}</span>
        {!compact ? (
          <span className="mt-0.5 block text-[13px] leading-snug text-hint">
            {t(lost ? 'common:iLostHint' : 'common:iFoundHint', { fee })}
          </span>
        ) : null}
      </span>
      <ChevronRightIcon size={20} className={cn('relative shrink-0', lost ? 'text-lost' : 'text-found')} />
    </button>
  );
}
