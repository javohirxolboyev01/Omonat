import type { ListingType } from '@omonat/constants';
import type { MediaItem } from '@omonat/shared-types';
import type { CreateListingInput } from '@omonat/validation';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface ListingDraft {
  values: Partial<CreateListingInput>;
  media: MediaItem[];
  step: number;
  /** Server id once the DRAFT exists, so a retried submit never creates a duplicate listing. */
  draftId: string | null;
}

interface DraftState {
  drafts: Partial<Record<ListingType, ListingDraft>>;
  save: (type: ListingType, patch: Partial<ListingDraft>) => void;
  clear: (type: ListingType) => void;
}

const EMPTY: ListingDraft = { values: {}, media: [], step: 0, draftId: null };

/** In-progress create-listing input, kept in sessionStorage so a Telegram WebView reload loses nothing. */
export const useDraftStore = create<DraftState>()(
  persist(
    (set) => ({
      drafts: {},
      save: (type, patch) => set((s) => ({ drafts: { ...s.drafts, [type]: { ...EMPTY, ...s.drafts[type], ...patch } } })),
      clear: (type) =>
        set((s) => {
          const drafts = { ...s.drafts };
          delete drafts[type];
          return { drafts };
        }),
    }),
    { name: 'topdim.listing-drafts', storage: createJSONStorage(() => sessionStorage) },
  ),
);
