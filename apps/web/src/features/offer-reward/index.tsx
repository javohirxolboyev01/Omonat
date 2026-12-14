import { BUSINESS_RULES, LIMITS } from '@topdim/constants';
import { useTranslation } from 'react-i18next';
import { FormField, GiftIcon, Input, Notice, Switch } from '@/shared/ui';

/** Reminder shown wherever a reward is displayed or offered. */
export function RewardNote() {
  const { t } = useTranslation();
  return (
    <Notice icon={<GiftIcon size={18} />}>
      {t('listing:rewardNote', { percent: BUSINESS_RULES.REWARD_COMMISSION_PERCENT })}
    </Notice>
  );
}

/** Optional reward offered by the owner of a LOST item. TOPDIM never processes reward money. */
export function RewardFields({
  enabled,
  amount,
  onEnabledChange,
  onAmountChange,
  error,
}: {
  enabled: boolean;
  amount: number | null | undefined;
  onEnabledChange: (v: boolean) => void;
  onAmountChange: (v: number | null) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <Switch checked={enabled} onChange={onEnabledChange} label={t('create:rewardToggle')} description={t('create:rewardOptional')} />
      {enabled ? (
        <FormField label={t('create:rewardAmount')} hint={t('create:rewardAmountHint')} error={error}>
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              placeholder="100000"
              value={amount ?? ''}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                const n = digits ? Math.min(Number(digits), LIMITS.REWARD_MAX_UZS) : null;
                onAmountChange(n);
              }}
            />
          )}
        </FormField>
      ) : null}
      <RewardNote />
    </div>
  );
}
