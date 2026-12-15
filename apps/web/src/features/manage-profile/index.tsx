import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LANGUAGE_LABELS, LANGUAGES, type Language } from '@omonat/constants';
import { useTranslation } from 'react-i18next';
import { useCurrentUser, useUpdateMe } from '@/entities/user';
import { api, errorMessage, qk } from '@/shared/api';
import { canRequestContact, requestContact } from '@/shared/lib/telegram';
import { Button, CheckIcon, Notice, PhoneIcon, Switch, toast } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const update = useUpdateMe();
  return (
    <div role="radiogroup" aria-label={t('profile:language')} className="grid grid-cols-2 gap-2">
      {LANGUAGES.map((lang) => {
        const active = i18n.language === lang;
        return (
          <button
            key={lang}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={update.isPending}
            onClick={() =>
              update.mutate({ language: lang }, { onError: (e) => toast.error(errorMessage(e, t)) })
            }
            className={cn(
              'flex min-h-11 items-center justify-between rounded-xl border px-3 text-[15px]',
              active ? 'border-brand bg-brand-soft font-semibold' : 'border-separator bg-surface',
            )}
          >
            <span lang={lang}>{LANGUAGE_LABELS[lang as Language]}</span>
            {active ? <CheckIcon size={18} className="text-brand" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function NotificationsToggle() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const update = useUpdateMe();
  return (
    <Switch
      checked={Boolean(user?.notificationsEnabled)}
      disabled={update.isPending}
      onChange={(v) => update.mutate({ notificationsEnabled: v }, { onError: (e) => toast.error(errorMessage(e, t)) })}
      label={t('profile:telegramNotifications')}
      description={t('profile:telegramNotificationsHint')}
    />
  );
}

/**
 * Asks Telegram to share the user's phone number with the bot. The bot verifies the contact
 * belongs to the sender and stores it server-side; here we only refresh the profile.
 */
export function SharePhoneButton() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const qc = useQueryClient();
  const [waiting, setWaiting] = useState(false);

  if (user?.hasPhoneNumber) {
    return (
      <Notice tone="success" icon={<CheckIcon size={18} />}>
        {t('profile:phoneSaved')}
      </Notice>
    );
  }
  if (!canRequestContact()) return <p className="text-sm text-hint">{t('profile:phoneUnsupported')}</p>;

  const share = async () => {
    setWaiting(true);
    const ok = await requestContact();
    if (!ok) {
      setWaiting(false);
      return;
    }
    // The bot stores the contact asynchronously; poll the profile briefly.
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const me = await api.users.me().catch(() => null);
      if (me?.hasPhoneNumber) {
        qc.setQueryData(qk.me, me);
        toast.success(t('profile:phoneSaved'));
        break;
      }
    }
    setWaiting(false);
  };

  return (
    <div className="space-y-2">
      <p className="text-sm text-hint">{t('profile:phoneExplain')}</p>
      <Button variant="outline" leftIcon={<PhoneIcon size={18} />} loading={waiting} onClick={() => void share()}>
        {t('profile:sharePhone')}
      </Button>
    </div>
  );
}
