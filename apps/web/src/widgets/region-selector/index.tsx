import { useTranslation } from 'react-i18next';
import { districtsOf, topLevelRegions, useRegions } from '@/entities/location';
import { FormField, MapPinIcon, PickerField, Skeleton } from '@/shared/ui';

/** Region → district/city cascade. Changing the region clears the district. */
export function RegionSelector({
  regionId,
  districtId,
  onChange,
  regionError,
  districtError,
  required,
  allowAnyDistrict = true,
}: {
  regionId: string | null | undefined;
  districtId: string | null | undefined;
  onChange: (value: { regionId: string | null; districtId: string | null }) => void;
  regionError?: string;
  districtError?: string;
  required?: boolean;
  allowAnyDistrict?: boolean;
}) {
  const { t } = useTranslation();
  const { data: regions, isLoading } = useRegions();
  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-[52px] w-full rounded-2xl" />
        <Skeleton className="h-[52px] w-full rounded-2xl" />
      </div>
    );
  }
  const districts = districtsOf(regions, regionId);
  return (
    <div className="space-y-3">
      <FormField label={t('common:region')} error={regionError} required={required}>
        {(p) => (
          <PickerField
            a11y={p}
            title={t('common:selectRegion')}
            placeholder={t('common:selectRegion')}
            icon={<MapPinIcon size={18} />}
            value={regionId}
            options={topLevelRegions(regions).map((r) => ({ value: r.id, label: r.name }))}
            onChange={(v) => onChange({ regionId: v, districtId: null })}
          />
        )}
      </FormField>
      {districts.length ? (
        <FormField label={t('common:district')} error={districtError}>
          {(p) => (
            <PickerField
              a11y={p}
              title={t('common:selectDistrict')}
              placeholder={t('common:selectDistrict')}
              value={districtId}
              emptyLabel={allowAnyDistrict ? t('common:anyDistrict') : undefined}
              options={districts.map((d) => ({ value: d.id, label: d.name }))}
              onChange={(v) => onChange({ regionId: regionId ?? null, districtId: v })}
            />
          )}
        </FormField>
      ) : null}
    </div>
  );
}
