import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ConversationStatus } from '@omonat/constants';
import type { ConversationActionInput } from '@omonat/validation';
import { api, qk } from '@/shared/api';
import { haptic } from '@/shared/lib/telegram';

export function useConversations() {
  return useQuery({ queryKey: qk.conversations, queryFn: () => api.conversations.list(), refetchInterval: 30_000 });
}

/** Polls the open thread every 5 seconds while the page is visible. */
export function useConversation(id: string | undefined) {
  return useQuery({
    queryKey: qk.conversation(id ?? ''),
    queryFn: () => api.conversations.byId(id!),
    enabled: Boolean(id),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });
}

export function useSendMessage(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.conversations.send(id, { body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.conversation(id) });
      void qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });
}

export function useConversationAction(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (action: ConversationActionInput['action']) => api.conversations.action(id, { action }),
    onSuccess: (conv) => {
      qc.setQueryData(qk.conversation(id), conv);
      void qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });
}

export function useSharePhone(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (share: boolean) => api.conversations.sharePhone(id, share),
    onSuccess: (conv) => qc.setQueryData(qk.conversation(id), conv),
  });
}

/** "I found it" / "Contact" request for a listing. Phone numbers are never exposed automatically. */
/** Starts a chat with a listing's author by sending the first message; the chat is active at once. */
export function useStartChat(listingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (message: string) => api.conversations.create({ listingId, message }),
    onSuccess: () => {
      haptic.success();
      void qc.invalidateQueries({ queryKey: qk.listings.detail(listingId) });
      void qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });
}

export const CLOSED_CONVERSATION_STATUSES: readonly ConversationStatus[] = [
  ConversationStatus.DECLINED,
  ConversationStatus.CLOSED,
  ConversationStatus.BLOCKED,
];
