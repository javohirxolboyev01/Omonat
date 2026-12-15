import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ConversationStatus, type Language } from '@omonat/constants';
import type { ConversationDetails } from '@omonat/shared-types';
import { useTranslation } from 'react-i18next';
import { useListing } from '@/entities/listing';
import { useCurrentUser } from '@/entities/user';
import {
  CLOSED_CONVERSATION_STATUSES,
  useConversation,
  useConversationAction,
  useConversations,
  useSendMessage,
  useSharePhone,
  useStartChat,
} from '@/features/contact-owner';
import { ReportDialog } from '@/features/report-listing';
import { errorMessage } from '@/shared/api';
import { cn } from '@/shared/lib/cn';
import { formatRelative } from '@/shared/lib/format';
import { confirmDialog, openTelegramLink } from '@/shared/lib/telegram';
import {
  Avatar,
  Badge,
  Button,
  ChatIcon,
  EmptyState,
  ErrorState,
  ImageWithFallback,
  Notice,
  PageHeader,
  PageSpinner,
  PhoneIcon,
  ShieldIcon,
  Textarea,
  toast,
} from '@/shared/ui';

const STATUS_TONE: Record<ConversationStatus, 'warning' | 'success' | 'neutral' | 'danger'> = {
  PENDING: 'warning',
  ACTIVE: 'success',
  DECLINED: 'neutral',
  CLOSED: 'neutral',
  BLOCKED: 'danger',
};

export function ConversationsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const { data, isLoading, isError, error, refetch } = useConversations();
  return (
    <div className="space-y-4">
      <PageHeader title={t('conversations:title')} />
      {isLoading ? (
        <PageSpinner />
      ) : isError ? (
        <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <EmptyState icon={<ChatIcon />} title={t('conversations:empty')} description={t('conversations:emptyHint')} />
      ) : (
        <ul className="divide-y divide-separator overflow-hidden rounded-2xl bg-surface">
          {data.map((c) => (
            <li key={c.id}>
              <Link to={`/conversations/${c.id}`} className="flex gap-3 px-4 py-3 hover:bg-muted">
                <ImageWithFallback src={c.listing.coverImage?.thumbUrl} alt={c.listing.title} className="h-12 w-12 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{c.counterpart.firstName}</span>
                    <Badge tone={STATUS_TONE[c.status]}>{t(`conversations:status.${c.status}`)}</Badge>
                    {c.unreadCount ? (
                      <span className="ml-auto rounded-full bg-brand px-1.5 text-xs leading-5 font-semibold text-white">{c.unreadCount}</span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-hint">{c.listing.title}</p>
                  {c.lastMessage ? (
                    <p className="truncate text-sm text-hint">
                      {c.lastMessage.isMine ? `${t('conversations:you')}: ` : ''}
                      {c.lastMessage.body} · {formatRelative(c.lastMessage.createdAt, lang)}
                    </p>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Message box pinned above the tab bar. */
function Composer({ text, onText, onSubmit, sending }: { text: string; onText: (v: string) => void; onSubmit: () => void; sending: boolean }) {
  const { t } = useTranslation();
  return (
    <form
      className="sticky bottom-[calc(4.5rem+var(--app-safe-bottom))] flex items-end gap-2 rounded-2xl bg-surface p-2 shadow"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <Textarea
        rows={1}
        value={text}
        maxLength={2000}
        onChange={(e) => onText(e.target.value)}
        placeholder={t('conversations:messagePlaceholder')}
        aria-label={t('conversations:messagePlaceholder')}
        className="max-h-32 min-h-11 resize-none border-0 focus:ring-0"
      />
      <Button type="submit" loading={sending} disabled={!text.trim()}>
        {t('conversations:send')}
      </Button>
    </form>
  );
}

/**
 * "Write" on a listing: an empty chat with its author. The chat is created by the first message,
 * then the user lands in the normal conversation. An existing chat opens directly.
 */
export function NewChatPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const listing = useListing(id);
  const start = useStartChat(id);
  const [text, setText] = useState('');
  const existing = listing.data?.viewerConversationId;

  useEffect(() => {
    if (existing) navigate(`/conversations/${existing}`, { replace: true });
  }, [existing, navigate]);

  if (listing.isLoading || existing) return <PageSpinner />;
  if (listing.isError || !listing.data) return <ErrorState message={errorMessage(listing.error, t)} onRetry={() => void listing.refetch()} />;
  const l = listing.data;
  if (l.isOwner) return <EmptyState icon={<ChatIcon />} title={t('conversations:ownListing')} />;

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    start.mutate(body, {
      onSuccess: (conv) => navigate(`/conversations/${conv.id}`, { replace: true }),
      onError: (e) => toast.error(errorMessage(e, t)),
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-surface p-3">
        <Avatar name={l.author.firstName} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{l.author.firstName}</p>
          <Link to={`/listings/${l.id}`} className="block truncate text-xs text-link">
            {l.title}
          </Link>
        </div>
      </div>
      <Notice icon={<ShieldIcon size={18} />}>{t('conversations:safetyTip')}</Notice>
      <div className="py-8 text-center">
        <ChatIcon size={36} className="mx-auto text-hint" />
        <p className="mt-2 font-medium">{t('conversations:firstMessageTitle')}</p>
        <p className="mt-1 text-sm text-hint">{t(`conversations:firstMessageHint.${l.type}`)}</p>
      </div>
      <Composer text={text} onText={setText} onSubmit={submit} sending={start.isPending} />
    </div>
  );
}

export function ConversationPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useConversation(id);
  if (isLoading) return <PageSpinner />;
  if (isError || !data) return <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />;
  return <Thread conversation={data} />;
}

function Thread({ conversation: c }: { conversation: ConversationDetails }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const navigate = useNavigate();
  const me = useCurrentUser();
  const send = useSendMessage(c.id);
  const action = useConversationAction(c.id);
  const sharePhone = useSharePhone(c.id);
  const [text, setText] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const closed = CLOSED_CONVERSATION_STATUSES.includes(c.status);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [c.messages.length]);

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    send.mutate(body, { onSuccess: () => setText(''), onError: (e) => toast.error(errorMessage(e, t)) });
  };

  const doAction = async (a: 'ACCEPT' | 'DECLINE' | 'CLOSE' | 'BLOCK') => {
    if (a !== 'ACCEPT' && !(await confirmDialog(t(`conversations:confirm.${a}`)))) return;
    action.mutate(a, { onError: (e) => toast.error(errorMessage(e, t)) });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-surface p-3">
        <Avatar name={c.counterpart.firstName} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{c.counterpart.firstName}</p>
          <Link to={`/listings/${c.listing.id}`} className="block truncate text-xs text-link">
            {c.listing.title}
          </Link>
        </div>
        <Badge tone={STATUS_TONE[c.status]}>{t(`conversations:status.${c.status}`)}</Badge>
      </div>

      {c.counterpart.phoneNumber || c.counterpart.telegramUsername ? (
        <div className="flex flex-wrap gap-2">
          {c.counterpart.phoneNumber ? (
            <a href={`tel:${c.counterpart.phoneNumber}`} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-found-soft px-3 text-sm font-medium">
              <PhoneIcon size={16} /> {c.counterpart.phoneNumber}
            </a>
          ) : null}
          {c.counterpart.telegramUsername ? (
            <button
              type="button"
              onClick={() => openTelegramLink(`https://t.me/${c.counterpart.telegramUsername}`)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-soft px-3 text-sm font-medium"
            >
              @{c.counterpart.telegramUsername}
            </button>
          ) : null}
        </div>
      ) : null}

      <Notice icon={<ShieldIcon size={18} />}>{t('conversations:safetyTip')}</Notice>

      {c.status === ConversationStatus.PENDING && c.isListingOwner ? (
        <div className="space-y-2 rounded-2xl bg-surface p-3">
          <p className="text-sm">{t('conversations:pendingOwner')}</p>
          <div className="flex gap-2">
            <Button variant="danger" className="flex-1" disabled={action.isPending} onClick={() => void doAction('DECLINE')}>
              {t('conversations:decline')}
            </Button>
            <Button className="flex-1" loading={action.isPending} onClick={() => void doAction('ACCEPT')}>
              {t('conversations:accept')}
            </Button>
          </div>
        </div>
      ) : null}
      {c.status === ConversationStatus.PENDING && !c.isListingOwner ? (
        <p className="px-1 text-sm text-hint">{t('conversations:pendingRequester')}</p>
      ) : null}

      <ol className="space-y-2 py-2" aria-live="polite">
        {c.messages.map((m) =>
          m.isSystem ? (
            <li key={m.id} className="text-center text-xs text-hint">
              {m.body}
            </li>
          ) : (
            <li key={m.id} className={cn('flex', m.isMine ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[80%] rounded-2xl px-3 py-2 text-[15px] whitespace-pre-line break-words',
                  m.isMine ? 'rounded-br-md bg-brand text-white' : 'rounded-bl-md bg-surface',
                )}
              >
                {m.body}
                <span className={cn('mt-0.5 block text-right text-[11px]', m.isMine ? 'text-white/75' : 'text-hint')}>
                  {formatRelative(m.createdAt, lang)}
                </span>
              </div>
            </li>
          ),
        )}
      </ol>
      <div ref={bottom} />

      {c.canSendMessages ? (
        <Composer text={text} onText={setText} onSubmit={submit} sending={send.isPending} />
      ) : closed ? (
        <p className="text-center text-sm text-hint">{t('conversations:closedNote')}</p>
      ) : null}

      {!closed ? (
        <div className="space-y-2 rounded-2xl bg-surface p-3">
          <p className="text-sm font-medium">{t('conversations:phoneTitle')}</p>
          {c.iSharedPhone ? (
            <>
              <p className="text-xs text-hint">{t('conversations:phoneShared')}</p>
              <Button variant="outline" size="sm" loading={sharePhone.isPending} onClick={() => sharePhone.mutate(false)}>
                {t('conversations:stopSharingPhone')}
              </Button>
            </>
          ) : me?.hasPhoneNumber ? (
            <>
              <p className="text-xs text-hint">{t('conversations:phoneConsent')}</p>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<PhoneIcon size={16} />}
                loading={sharePhone.isPending}
                disabled={c.status !== ConversationStatus.ACTIVE}
                onClick={() => sharePhone.mutate(true, { onError: (e) => toast.error(errorMessage(e, t)) })}
              >
                {t('conversations:sharePhone')}
              </Button>
            </>
          ) : (
            <p className="text-xs text-hint">
              {t('conversations:noPhone')}{' '}
              <Link to="/profile" className="text-link">
                {t('conversations:addPhone')}
              </Link>
            </p>
          )}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {!closed ? (
          <Button variant="ghost" size="sm" onClick={() => void doAction('CLOSE')}>
            {t('conversations:close')}
          </Button>
        ) : null}
        {c.status !== ConversationStatus.BLOCKED ? (
          <Button variant="ghost" size="sm" className="text-danger" onClick={() => void doAction('BLOCK')}>
            {t('conversations:block')}
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>
          {t('listing:report')}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => navigate(`/listings/${c.listing.id}`)}>
          {t('conversations:viewListing')}
        </Button>
      </div>

      <ReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        target={{ conversationId: c.id, reportedUserId: c.counterpart.id }}
      />
    </div>
  );
}
