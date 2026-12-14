import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ListingDetails } from '@topdim/shared-types';
import type { CreateListingInput, UpdateListingInput } from '@topdim/validation';
import { api, qk } from '@/shared/api';

/** Owner actions on a listing. Status changes are explicit server actions, never a raw "status" field. */
export function useListingAction(id: string) {
  const qc = useQueryClient();
  const onSuccess = (listing: ListingDetails | void) => {
    if (listing) qc.setQueryData(qk.listings.detail(id), listing);
    void qc.invalidateQueries({ queryKey: qk.listings.all });
  };
  return {
    submit: useMutation({ mutationFn: () => api.listings.submit(id), onSuccess }),
    markMatched: useMutation({ mutationFn: () => api.listings.markMatched(id), onSuccess }),
    unmatch: useMutation({ mutationFn: () => api.listings.unmatch(id), onSuccess }),
    resolve: useMutation({ mutationFn: () => api.listings.resolve(id), onSuccess }),
    renew: useMutation({ mutationFn: () => api.listings.renew(id), onSuccess }),
    archive: useMutation({ mutationFn: () => api.listings.archive(id), onSuccess }),
    remove: useMutation({
      mutationFn: () => api.listings.remove(id),
      onSuccess: () => {
        qc.removeQueries({ queryKey: qk.listings.detail(id) });
        void qc.invalidateQueries({ queryKey: qk.listings.all });
      },
    }),
  };
}

/**
 * Creates a DRAFT and submits it. If a previous attempt already created the draft
 * (e.g. submit failed on a flaky connection), the draft is updated instead of duplicated.
 */
export function useSaveAndSubmitListing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ input, draftId, onDraftCreated }: { input: CreateListingInput; draftId: string | null; onDraftCreated: (id: string) => void }) => {
      let id = draftId;
      if (id) {
        const { type: _type, ...update } = input;
        await api.listings.update(id, update as UpdateListingInput);
      } else {
        const draft = await api.listings.create(input);
        id = draft.id;
        onDraftCreated(id);
      }
      return api.listings.submit(id);
    },
    onSuccess: (listing) => {
      qc.setQueryData(qk.listings.detail(listing.id), listing);
      void qc.invalidateQueries({ queryKey: qk.listings.all });
    },
  });
}

/** Saves edits; when the listing is awaiting (re)submission, submits it as well. */
export function useUpdateListing(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ input, resubmit }: { input: UpdateListingInput; resubmit: boolean }) => {
      const saved = await api.listings.update(id, input);
      return resubmit ? api.listings.submit(id) : saved;
    },
    onSuccess: (listing) => {
      qc.setQueryData(qk.listings.detail(id), listing);
      void qc.invalidateQueries({ queryKey: qk.listings.all });
    },
  });
}
