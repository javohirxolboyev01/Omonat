import { useEffect, useState } from 'react';
import { ListingType } from '@topdim/constants';
import { SEARCH_SORTS } from '@topdim/validation';
import { useTranslation } from 'react-i18next';
import { buildCategoryTree, useCategories } from '@/entities/category';
import { RegionSelector } from '@/widgets/region-selector';
import { todayIso } from '@/shared/lib/format';
import { Button, ChipGroup, FormField, Input, Select, Sheet, Switch } from '@/shared/ui';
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
            <Select {...p} value={draft.categoryId ?? ''} onChange={(e) => set({ categoryId: e.target.value || undefined })}>
              <option value="">{t('search:anyCategory')}</option>
              {tree.map((c) => (
                <optgroup key={c.id} label={c.name}>
                  <option value={c.id}>{t('search:allIn', { name: c.name })}</option>
                  {c.children?.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          )}
        </FormField>
        <RegionSelector
          regionId={draft.regionId}
          districtId={draft.districtId}
          onChange={({ regionId, districtId }) => set({ regionId: regionId ?? undefined, districtId: districtId ?? undefined })}
        />
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t('search:dateFrom')}>
            {(p) => (
              <Input {...p} type="date" max={todayIso()} value={draft.dateFrom ?? ''} onChange={(e) => set({ dateFrom: e.target.value || undefined })} />
            )}
          </FormField>
          <FormField label={t('search:dateTo')}>
            {(p) => (
              <Input
                {...p}
                type="date"
                min={draft.dateFrom}
                max={todayIso()}
                value={draft.dateTo ?? ''}
                onChange={(e) => set({ dateTo: e.target.value || undefined })}
              />
            )}
          </FormField>
        </div>
        <Switch checked={Boolean(draft.hasReward)} onChange={(v) => set({ hasReward: v || undefined })} label={t('search:withReward')} />
        <div className="space-y-2">
          <p className="px-1 text-sm font-medium">{t('search:status')}</p>
          <ChipGroup
            ariaLabel={t('search:status')}
            value={draft.status}
            onChange={(status) => set({ status })}
            options={(['ACTIVE', 'MATCHED', 'RESOLVED'] as const).map((s) => ({ value: s, label: t(`listing:status.${s}`) }))}
          />
        </div>
        <FormField label={t('search:sort')}>
          {(p) => (
            <Select {...p} value={draft.sort ?? 'relevance'} onChange={(e) => set({ sort: e.target.value as (typeof SEARCH_SORTS)[number] })}>
              {SEARCH_SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`search:sorts.${s}`)}
                </option>
              ))}
            </Select>
          )}
        </FormField>
      </div>
    </Sheet>
  );
}
