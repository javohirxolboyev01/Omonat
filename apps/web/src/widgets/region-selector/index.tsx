import { useTranslation } from 'react-i18next';
import { districtsOf, topLevelRegions, useRegions } from '@/entities/location';
import { FormField, Select, Skeleton } from '@/shared/ui';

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
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  }
  const districts = districtsOf(regions, regionId);
  return (
    <div className="space-y-3">
      <FormField label={t('common:region')} error={regionError} required={required}>
        {(p) => (
          <Select
            {...p}
            value={regionId ?? ''}
            onChange={(e) => onChange({ regionId: e.target.value || null, districtId: null })}
          >
            <option value="">{t('common:selectRegion')}</option>
            {topLevelRegions(regions).map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        )}
      </FormField>
      {districts.length ? (
        <FormField label={t('common:district')} error={districtError}>
          {(p) => (
            <Select
              {...p}
              value={districtId ?? ''}
              onChange={(e) => onChange({ regionId: regionId ?? null, districtId: e.target.value || null })}
            >
              <option value="">{allowAnyDistrict ? t('common:anyDistrict') : t('common:selectDistrict')}</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          )}
        </FormField>
      ) : null}
    </div>
  );
}
