import { Link } from 'react-router';
import { BUSINESS_RULES, type Language } from '@topdim/constants';
import { useTranslation } from 'react-i18next';
import { ENV } from '@/shared/lib/env';
import { formatMoney } from '@/shared/lib/format';
import { openTelegramLink } from '@/shared/lib/telegram';
import { Button, Card, ChatIcon, PageHeader, Section, ShieldIcon } from '@/shared/ui';

const FAQ = ['howLost', 'howFound', 'fees', 'reward', 'verify', 'contact', 'matches', 'moderation', 'privacy'] as const;
const SAFETY = ['publicPlace', 'verifyFirst', 'noPrepay', 'noSecrets', 'documents', 'report'] as const;

export function HelpPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const params = {
    lostFee: formatMoney(BUSINESS_RULES.LOST_LISTING_FEE_UZS, lang),
    commission: BUSINESS_RULES.REWARD_COMMISSION_PERCENT,
  };
  return (
    <div className="space-y-5">
      <PageHeader title={t('help:title')} subtitle={t('help:subtitle')} />

      <Card className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-lg font-bold">{params.lostFee}</p>
          <p className="text-xs text-hint">{t('help:summaryLost')}</p>
        </div>
        <div>
          <p className="text-lg font-bold">{t('create:free')}</p>
          <p className="text-xs text-hint">{t('help:summaryFound')}</p>
        </div>
        <div>
          <p className="text-lg font-bold">0%</p>
          <p className="text-xs text-hint">{t('help:summaryReward')}</p>
        </div>
      </Card>

      <Section title={t('help:faqTitle')}>
        <div className="divide-y divide-separator overflow-hidden rounded-2xl bg-surface">
          {FAQ.map((key) => (
            <details key={key} className="group px-4 py-3">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 font-medium">
                {t(`help:faq.${key}.q`)}
                <span className="text-hint transition group-open:rotate-180" aria-hidden="true">
                  ▾
                </span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-hint">{t(`help:faq.${key}.a`, params)}</p>
            </details>
          ))}
        </div>
      </Section>

      <Section title={t('help:safetyTitle')}>
        <Card>
          <ul className="space-y-3">
            {SAFETY.map((key) => (
              <li key={key} className="flex gap-3 text-sm">
                <ShieldIcon size={18} className="mt-0.5 shrink-0 text-brand" />
                <span>{t(`help:safety.${key}`)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </Section>

      <Card className="space-y-2">
        <h2 className="font-semibold">{t('help:valuesTitle')}</h2>
        <p className="text-sm text-hint">{t('help:valuesText')}</p>
        <Link to="/policies" className="inline-flex min-h-9 items-center text-sm text-link">
          {t('help:policies')}
        </Link>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">{t('help:supportTitle')}</h2>
        <p className="text-sm text-hint">{t('help:supportText')}</p>
        <Button leftIcon={<ChatIcon size={18} />} onClick={() => openTelegramLink(`https://t.me/${ENV.supportUsername}`)}>
          {t('help:contactSupport')}
        </Button>
      </Card>
    </div>
  );
}
