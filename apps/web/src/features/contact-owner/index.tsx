import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ConversationStatus } from '@topdim/constants';
import type { ConversationActionInput } from '@topdim/validation';
import { useTranslation } from 'react-i18next';
import { api, errorMessage, qk } from '@/shared/api';
import { haptic } from '@/shared/lib/telegram';
import { Button, FormField, Notice, ShieldIcon, Sheet, Textarea, toast } from '@/shared/ui';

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
export function ContactRequestSheet({ open, onClose, listingId }: { open: boolean; onClose: () => void; listingId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const create = useMutation({
    mutationFn: () => api.conversations.create({ listingId, message: message.trim() }),
    onSuccess: (conv) => {
      haptic.success();
      void qc.invalidateQueries({ queryKey: qk.listings.detail(listingId) });
      void qc.invalidateQueries({ queryKey: qk.conversations });
      onClose();
      navigate(`/conversations/${conv.id}`);
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('conversations:contactTitle')}
      footer={
        <Button block disabled={!message.trim()} loading={create.isPending} onClick={() => create.mutate()}>
          {t('conversations:sendRequest')}
        </Button>
      }
    >
      <div className="space-y-4">
        <Notice icon={<ShieldIcon size={18} />}>{t('conversations:contactIntro')}</Notice>
        <FormField label={t('conversations:yourMessage')} hint={t('conversations:contactHint')} required>
          {(p) => <Textarea {...p} rows={4} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />}
        </FormField>
      </div>
    </Sheet>
  );
}

export const CLOSED_CONVERSATION_STATUSES: readonly ConversationStatus[] = [
  ConversationStatus.DECLINED,
  ConversationStatus.CLOSED,
  ConversationStatus.BLOCKED,
];
