import { useQuery } from '@tanstack/react-query';
import { RegionType } from '@omonat/constants';
import type { Region } from '@omonat/shared-types';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, qk } from '@/shared/api';

export function useRegions() {
  const { i18n } = useTranslation();
  return useQuery({
    queryKey: [...qk.regions, i18n.language],
    queryFn: () => api.regions.list(),
    staleTime: 60 * 60_000,
  });
}

/** Top-level regions (viloyatlar, Karakalpakstan, Tashkent city). */
export function topLevelRegions(regions: Region[] | undefined): Region[] {
  return (regions ?? [])
    .filter((r) => r.parentId === null && r.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

/** Districts and cities inside a region. */
export function districtsOf(regions: Region[] | undefined, regionId: string | undefined | null): Region[] {
  if (!regionId) return [];
  return (regions ?? [])
    .filter((r) => r.parentId === regionId && r.isActive && (r.type === RegionType.DISTRICT || r.type === RegionType.CITY))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

export function regionName(regions: Region[] | undefined, id: string | null | undefined): string | undefined {
  return regions?.find((r) => r.id === id)?.name;
}

/** The region the user last chose (used for the "near you" feed). Stored on the device only. */
export const usePreferredRegion = create<{ regionId: string | null; setRegionId: (id: string | null) => void }>()(
  persist((set) => ({ regionId: null, setRegionId: (regionId) => set({ regionId }) }), { name: 'topdim.region' }),
);
