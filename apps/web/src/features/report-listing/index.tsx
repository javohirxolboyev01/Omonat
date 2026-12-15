import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ReportReason } from '@omonat/constants';
import type { CreateReportInput } from '@omonat/validation';
import { useTranslation } from 'react-i18next';
import { api, errorMessage } from '@/shared/api';
import { Button, ChipGroup, FormField, Sheet, Textarea, toast } from '@/shared/ui';

export function useCreateReport() {
  return useMutation({ mutationFn: (input: CreateReportInput) => api.reports.create(input) });
}

/** Report a listing, a user or a conversation to moderators. */
export function ReportDialog({
  open,
  onClose,
  target,
}: {
  open: boolean;
  onClose: () => void;
  target: Pick<CreateReportInput, 'listingId' | 'reportedUserId' | 'conversationId'>;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<ReportReason | undefined>();
  const [description, setDescription] = useState('');
  const report = useCreateReport();

  const submit = () => {
    if (!reason) return;
    report.mutate(
      { ...target, reason, description: description.trim() || undefined },
      {
        onSuccess: () => {
          toast.success(t('listing:reportSent'));
          setReason(undefined);
          setDescription('');
          onClose();
        },
        onError: (e) => toast.error(errorMessage(e, t)),
      },
    );
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('listing:reportTitle')}
      footer={
        <Button block onClick={submit} disabled={!reason} loading={report.isPending}>
          {t('listing:reportSubmit')}
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-hint">{t('listing:reportIntro')}</p>
        <ChipGroup
          ariaLabel={t('listing:reportReason')}
          value={reason}
          onChange={setReason}
          options={Object.values(ReportReason).map((r) => ({ value: r, label: t(`listing:reportReasons.${r}`) }))}
        />
        <FormField label={t('listing:reportDetails')}>
          {(p) => <Textarea {...p} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} />}
        </FormField>
      </div>
    </Sheet>
  );
}
