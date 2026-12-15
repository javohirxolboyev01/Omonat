import { useEffect, useState } from 'react';
import { ListingType } from '@topdim/constants';
import { SEARCH_SORTS } from '@topdim/validation';
import { useTranslation } from 'react-i18next';
import { buildCategoryTree, useCategories } from '@/entities/category';
import { RegionSelector } from '@/widgets/region-selector';
import { todayIso } from '@/shared/lib/format';
import { Button, ChipGroup, DateField, FormField, PickerField, Sheet, Switch } from '@/shared/ui';
import type { SearchFilters } from './params';

export function FiltersSheet({
  open,
  onClose,
  value,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  value: SearchFilters;
  onApply: (f: SearchFilters) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<SearchFilters>(value);
  const { data: categories } = useCategories();
  useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  const set = (patch: Partial<SearchFilters>) => setDraft((d) => ({ ...d, ...patch }));
  const tree = buildCategoryTree(categories ?? []);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('search:filters')}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setDraft({ q: value.q })}>
            {t('search:reset')}
          </Button>
          <Button
            className="flex-1"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            {t('search:apply')}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="px-1 text-sm font-medium">{t('search:type')}</p>
          <ChipGroup
            ariaLabel={t('search:type')}
            value={draft.type}
            onChange={(type) => set({ type })}
            options={[
              { value: ListingType.LOST, label: t('listing:type.LOST') },
              { value: ListingType.FOUND, label: t('listing:type.FOUND') },
            ]}
          />
        </div>
        <FormField label={t('common:category')}>
          {(p) => (
            <PickerField
              a11y={p}
              title={t('common:category')}
              placeholder={t('search:anyCategory')}
              value={draft.categoryId}
              emptyLabel={t('search:anyCategory')}
              options={tree.flatMap((c) => [
                {
                  value: c.id,
                  label: c.children?.length ? t('search:allIn', { name: c.name }) : c.name,
                },
                ...(c.children ?? []).map((ch) => ({
                  value: ch.id,
                  label: `${c.name} › ${ch.name}`,
                })),
              ])}
              onChange={(v) => set({ categoryId: v ?? undefined })}
            />
          )}
        </FormField>
        <RegionSelector
          regionId={draft.regionId}
          districtId={draft.districtId}
          onChange={({ regionId, districtId }) =>
            set({ regionId: regionId ?? undefined, districtId: districtId ?? undefined })
          }
        />
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t('search:dateFrom')}>
            {(p) => (
              <DateField
                a11y={p}
                clearable
                title={t('search:dateFrom')}
                max={draft.dateTo ?? todayIso()}
                value={draft.dateFrom}
                onChange={(v) => set({ dateFrom: v ?? undefined })}
              />
            )}
          </FormField>
          <FormField label={t('search:dateTo')}>
            {(p) => (
              <DateField
                a11y={p}
                clearable
                title={t('search:dateTo')}
                min={draft.dateFrom}
                max={todayIso()}
                value={draft.dateTo}
                onChange={(v) => set({ dateTo: v ?? undefined })}
              />
            )}
          </FormField>
        </div>
        <Switch
          checked={Boolean(draft.hasReward)}
          onChange={(v) => set({ hasReward: v || undefined })}
          label={t('search:withReward')}
        />
        <div className="space-y-2">
          <p className="px-1 text-sm font-medium">{t('search:status')}</p>
          <ChipGroup
            ariaLabel={t('search:status')}
            value={draft.status}
            onChange={(status) => set({ status })}
            options={(['ACTIVE', 'MATCHED', 'RESOLVED'] as const).map((s) => ({
              value: s,
              label: t(`listing:status.${s}`),
            }))}
          />
        </div>
        <FormField label={t('search:sort')}>
          {(p) => (
            <PickerField
              a11y={p}
              title={t('search:sort')}
              placeholder={t('search:sorts.relevance')}
              value={draft.sort ?? 'relevance'}
              options={SEARCH_SORTS.map((s) => ({ value: s, label: t(`search:sorts.${s}`) }))}
              onChange={(v) => set({ sort: (v ?? 'relevance') as (typeof SEARCH_SORTS)[number] })}
            />
          )}
        </FormField>
      </div>
    </Sheet>
  );
}
