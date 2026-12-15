import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Controller, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '@omonat/api-client';
import { ListingType, type Language } from '@omonat/constants';
import type { Category, ListingDetails, MediaItem } from '@omonat/shared-types';
import {
  createListingSchema,
  type CreateListingData,
  type CreateListingInput,
} from '@omonat/validation';
import { useTranslation } from 'react-i18next';
import { buildCategoryTree, findCategory, useCategories } from '@/entities/category';
import { regionName, usePreferredRegion, useRegions } from '@/entities/location';
import { useSaveAndSubmitListing, useUpdateListing } from '@/entities/listing';
import { FOUND_LISTING_FLOW } from '@/features/create-found-listing';
import { LOST_LISTING_FLOW } from '@/features/create-lost-listing';
import { RewardFields } from '@/features/offer-reward';
import { PhotoUploader } from '@/features/upload-media';
import { CategoryGrid } from '@/widgets/category-grid';
import { RegionSelector } from '@/widgets/region-selector';
import { applyFieldErrors, errorMessage } from '@/shared/api';
import { cn } from '@/shared/lib/cn';
import { formatDate, formatMoney, todayIso } from '@/shared/lib/format';
import { getCurrentLocation, haptic, useMainButton } from '@/shared/lib/telegram';
import {
  ArrowLeftIcon,
  Button,
  Card,
  ChipGroup,
  DateField,
  FormField,
  Input,
  MapPinIcon,
  Notice,
  PhoneInput,
  ShieldIcon,
  formatUzPhone,
  Textarea,
  toast,
} from '@/shared/ui';
import { useDraftStore } from '../model/draft-store';
import { buildSteps, STEP_FIELDS, stepForFields } from '../model/steps';

type Form = UseFormReturn<CreateListingInput, unknown, CreateListingData>;

function valuesFromListing(l: ListingDetails): CreateListingInput {
  return {
    type: l.type,
    categoryId: l.category.id,
    title: l.title,
    description: l.description,
    privateDetails: l.privateDetails ?? null,
    // Listings made before the phone field existed: the author fills it in when editing.
    contactPhone: l.contactPhone ?? '',
    regionId: l.region.id,
    districtId: l.district?.id ?? null,
    addressDescription: l.addressDescription,
    latitude: l.latitude,
    longitude: l.longitude,
    eventDate: l.eventDate.slice(0, 10),
    mediaIds: l.media.map((m) => m.id),
    rewardEnabled: l.rewardEnabled,
    rewardAmount: l.rewardAmount,
  };
}

/**
 * Multi-step listing form shared by "I lost something", "I found something" and "Edit listing".
 * Validation uses the same Zod schema as the API; the API remains the authority.
 */
export function ListingWizard({ type, listing }: { type: ListingType; listing?: ListingDetails }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const editing = Boolean(listing);
  const flow = type === ListingType.LOST ? LOST_LISTING_FLOW : FOUND_LISTING_FLOW;
  const steps = useMemo(() => buildSteps(flow.withReward), [flow.withReward]);

  const draft = useDraftStore((s) => s.drafts[type]);
  const saveDraft = useDraftStore((s) => s.save);
  const clearDraft = useDraftStore((s) => s.clear);

  const [step, setStep] = useState(() =>
    editing ? 0 : Math.min(draft?.step ?? 0, steps.length - 1),
  );
  const [media, setMedia] = useState<MediaItem[]>(() =>
    listing ? listing.media : (draft?.media ?? []),
  );

  const form: Form = useForm<CreateListingInput, unknown, CreateListingData>({
    resolver: zodResolver(createListingSchema),
    mode: 'onTouched',
    defaultValues: listing
      ? valuesFromListing(listing)
      : {
          type,
          rewardEnabled: false,
          mediaIds: [],
          eventDate: todayIso(),
          ...draft?.values,
        },
  });

  // Keep the session draft in sync (create mode only).
  useEffect(() => {
    if (editing) return;
    const sub = form.watch((values) =>
      saveDraft(type, { values: values as Partial<CreateListingInput> }),
    );
    return () => sub.unsubscribe();
  }, [editing, form, saveDraft, type]);

  useEffect(() => {
    form.setValue(
      'mediaIds',
      media.map((m) => m.id),
      { shouldDirty: true },
    );
    if (!editing) saveDraft(type, { media });
  }, [media, editing, form, saveDraft, type]);

  useEffect(() => {
    if (!editing) saveDraft(type, { step });
    window.scrollTo({ top: 0 });
  }, [step, editing, saveDraft, type]);

  const create = useSaveAndSubmitListing();
  const update = useUpdateListing(listing?.id ?? '');
  const submitting = create.isPending || update.isPending;

  const onServerError = (e: unknown) => {
    haptic.error();
    if (applyFieldErrors(e, form.setError) && e instanceof ApiError) {
      const target = stepForFields(steps, Object.keys(e.fields ?? {}));
      if (target >= 0) setStep(target);
    }
    toast.error(errorMessage(e, t));
  };

  const submit = form.handleSubmit(
    (data) => {
      if (listing) {
        const { type: _type, ...input } = data;
        const resubmit = Boolean(listing.ownerView?.allowedActions.includes('submit'));
        update.mutate(
          { input, resubmit },
          {
            onSuccess: (saved) => {
              haptic.success();
              toast.success(t('create:saved'));
              navigate(
                saved.status === 'PENDING_PAYMENT'
                  ? `/listings/${saved.id}/pay`
                  : `/listings/${saved.id}`,
                { replace: true },
              );
            },
            onError: onServerError,
          },
        );
        return;
      }
      create.mutate(
        {
          input: data,
          draftId: draft?.draftId ?? null,
          onDraftCreated: (id) => saveDraft(type, { draftId: id }),
        },
        {
          onSuccess: (saved) => {
            haptic.success();
            clearDraft(type);
            toast.success(
              t(saved.status === 'PENDING_PAYMENT' ? 'create:submittedPay' : 'create:submitted'),
            );
            navigate(flow.afterSubmit(saved.id, saved.status), { replace: true });
          },
          onError: onServerError,
        },
      );
    },
    (errors) => {
      const target = stepForFields(steps, Object.keys(errors));
      if (target >= 0) setStep(target);
      haptic.error();
    },
  );

  const current = steps[step]!;
  const isLast = step === steps.length - 1;

  const next = async () => {
    if (isLast) return void submit();
    const ok = await form.trigger(STEP_FIELDS[current] as Array<keyof CreateListingInput>);
    if (!ok) return haptic.error();
    haptic.selection();
    setStep((s) => s + 1);
  };

  const mainText = !isLast
    ? t('create:next')
    : editing
      ? t('create:saveChanges')
      : type === ListingType.LOST
        ? t('create:continueToPayment')
        : t('create:publishFree');
  const native = useMainButton({ text: mainText, onClick: () => void next(), loading: submitting });

  return (
    <div className="space-y-4 pb-6">
      <div className="space-y-2 px-1">
        <p className="text-xs font-medium text-hint">
          {t('create:stepOf', { step: step + 1, total: steps.length })} ·{' '}
          {t(`create:steps.${current}`)}
        </p>
        <div className="flex gap-1" aria-hidden="true">
          {steps.map((s, i) => (
            <span
              key={s}
              className={cn('h-1 flex-1 rounded-full', i <= step ? 'bg-brand' : 'bg-separator')}
            />
          ))}
        </div>
      </div>

      <Card className="space-y-4">
        {current === 'category' && <CategoryStep form={form} />}
        {current === 'details' && <DetailsStep form={form} type={type} />}
        {current === 'location' && <LocationStep form={form} type={type} />}
        {current === 'photos' && (
          <div className="space-y-3">
            <h2 className="font-semibold">{t('create:photosTitle')}</h2>
            <p className="text-sm text-hint">
              {t(type === ListingType.FOUND ? 'create:photosFoundHint' : 'create:photosLostHint')}
            </p>
            <PhotoUploader value={media} onChange={setMedia} />
          </div>
        )}
        {current === 'reward' && <RewardStep form={form} />}
        {current === 'review' && (
          <ReviewStep form={form} type={type} media={media} editing={editing} />
        )}
      </Card>

      <div className="flex gap-2">
        {step > 0 ? (
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => setStep((s) => s - 1)}
            disabled={submitting}
            leftIcon={<ArrowLeftIcon size={18} />}
          >
            {t('create:back')}
          </Button>
        ) : null}
        {!native ? (
          <Button className="flex-[2]" onClick={() => void next()} loading={submitting}>
            {mainText}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function CategoryStep({ form }: { form: Form }) {
  const { t } = useTranslation();
  const { data } = useCategories();
  const categoryId = useWatch({ control: form.control, name: 'categoryId' });
  const tree = buildCategoryTree(data ?? []);
  const root = tree.find(
    (c) => c.id === categoryId || c.children?.some((ch) => ch.id === categoryId),
  );
  const error = form.formState.errors.categoryId?.message;

  const select = (c: Category) =>
    form.setValue('categoryId', c.id, { shouldValidate: true, shouldDirty: true });

  return (
    <div className="space-y-4">
      <h2 className="font-semibold">{t('create:categoryTitle')}</h2>
      <CategoryGrid columns={3} selectedId={categoryId ?? null} onSelect={select} />
      {root?.children?.length ? (
        <div className="space-y-2">
          <p className="px-1 text-sm font-medium">{t('create:subcategory')}</p>
          <ChipGroup
            ariaLabel={t('create:subcategory')}
            value={categoryId}
            onChange={(v) => form.setValue('categoryId', v ?? root.id, { shouldValidate: true })}
            options={[
              { value: root.id, label: t('create:generalCategory') },
              ...root.children.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </div>
      ) : null}
      {root?.isSensitive ? (
        <Notice tone="warning" icon={<ShieldIcon size={18} />}>
          {t('create:sensitiveCategory')}
        </Notice>
      ) : null}
      {error ? (
        <p className="text-xs text-danger" role="alert">
          {t(error, { defaultValue: t('validation:required') })}
        </p>
      ) : null}
    </div>
  );
}

function DetailsStep({ form, type }: { form: Form; type: ListingType }) {
  const { t } = useTranslation();
  const { errors } = form.formState;
  const { data: categories } = useCategories();
  const categoryId = useWatch({ control: form.control, name: 'categoryId' });
  // A subcategory takes its root's example; unknown categories fall back to the generic one.
  const picked = categories?.find((c) => c.id === categoryId);
  const rootSlug = (picked?.parentId ? categories?.find((c) => c.id === picked.parentId) : picked)
    ?.slug;
  const titlePlaceholder = t(`create:titlePlaceholderByCategory.${rootSlug}.${type}`, {
    defaultValue: t(`create:titlePlaceholder.${type}`),
  });
  const titleExample = t(`create:titleExampleByCategory.${rootSlug}.${type}`, {
    defaultValue: t(`create:titleExample.${type}`),
  });
  return (
    <div className="space-y-4">
      <h2 className="font-semibold">{t('create:detailsTitle')}</h2>
      <FormField
        label={t('create:title')}
        error={errors.title?.message}
        hint={t(`create:titleHint.${type}`, { example: titleExample })}
        required
      >
        {(p) => (
          <Input
            {...p}
            {...form.register('title')}
            maxLength={120}
            placeholder={titlePlaceholder}
          />
        )}
      </FormField>
      <FormField
        label={t('create:description')}
        error={errors.description?.message}
        hint={t('create:descriptionHint')}
        required
      >
        {(p) => <Textarea {...p} {...form.register('description')} rows={5} maxLength={3000} />}
      </FormField>
      <FormField
        label={t('create:contactPhone')}
        error={errors.contactPhone?.message}
        hint={t(`create:contactPhoneHint.${type}`)}
        required
      >
        {(p) => (
          <Controller
            control={form.control}
            name="contactPhone"
            render={({ field }) => (
              <PhoneInput
                {...p}
                ref={field.ref}
                name={field.name}
                value={field.value}
                onBlur={field.onBlur}
                onValueChange={(v) => field.onChange(v ?? '')}
              />
            )}
          />
        )}
      </FormField>
      <FormField
        label={t('create:privateDetails')}
        error={errors.privateDetails?.message}
        hint={t(`create:privateDetailsHint.${type}`)}
      >
        {(p) => <Textarea {...p} {...form.register('privateDetails')} rows={3} maxLength={1000} />}
      </FormField>
      <Notice icon={<ShieldIcon size={18} />}>{t('create:privacyNote')}</Notice>
    </div>
  );
}

function LocationStep({ form, type }: { form: Form; type: ListingType }) {
  const { t } = useTranslation();
  const setPreferredRegion = usePreferredRegion((s) => s.setRegionId);
  const [locating, setLocating] = useState(false);
  const { errors } = form.formState;
  const [regionId, districtId, latitude] = useWatch({
    control: form.control,
    name: ['regionId', 'districtId', 'latitude'],
  });

  const locate = async () => {
    setLocating(true);
    const pos = await getCurrentLocation();
    setLocating(false);
    if (!pos) return toast.error(t('create:locationUnavailable'));
    form.setValue('latitude', Math.round(pos.latitude * 1e6) / 1e6, { shouldDirty: true });
    form.setValue('longitude', Math.round(pos.longitude * 1e6) / 1e6, { shouldDirty: true });
    toast.success(t('create:locationAdded'));
  };

  return (
    <div className="space-y-4">
      <h2 className="font-semibold">{t(`create:locationTitle.${type}`)}</h2>
      <RegionSelector
        required
        regionId={regionId}
        districtId={districtId}
        regionError={errors.regionId?.message}
        districtError={errors.districtId?.message}
        onChange={(v) => {
          form.setValue('regionId', v.regionId ?? '', { shouldValidate: true, shouldDirty: true });
          form.setValue('districtId', v.districtId, { shouldDirty: true });
          if (v.regionId) setPreferredRegion(v.regionId);
        }}
      />
      <FormField
        label={t('create:address')}
        error={errors.addressDescription?.message}
        hint={t('create:addressHint')}
      >
        {(p) => (
          <Input
            {...p}
            {...form.register('addressDescription')}
            maxLength={300}
            placeholder={t('create:addressPlaceholder')}
          />
        )}
      </FormField>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          leftIcon={<MapPinIcon size={16} />}
          loading={locating}
          onClick={() => void locate()}
        >
          {latitude != null ? t('create:updateLocation') : t('create:useMyLocation')}
        </Button>
        {latitude != null ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              form.setValue('latitude', null);
              form.setValue('longitude', null);
            }}
          >
            {t('create:removeLocation')}
          </Button>
        ) : null}
      </div>
      <FormField label={t(`create:eventDate.${type}`)} error={errors.eventDate?.message} required>
        {(p) => (
          <Controller
            control={form.control}
            name="eventDate"
            render={({ field }) => (
              <DateField
                a11y={p}
                title={t(`create:eventDate.${type}`)}
                max={todayIso()}
                value={field.value}
                onChange={(v) => field.onChange(v ?? '')}
              />
            )}
          />
        )}
      </FormField>
    </div>
  );
}

function RewardStep({ form }: { form: Form }) {
  const { t } = useTranslation();
  const [enabled, amount] = useWatch({
    control: form.control,
    name: ['rewardEnabled', 'rewardAmount'],
  });
  return (
    <div className="space-y-4">
      <h2 className="font-semibold">{t('create:rewardTitle')}</h2>
      <RewardFields
        enabled={Boolean(enabled)}
        amount={amount}
        error={form.formState.errors.rewardAmount?.message}
        onEnabledChange={(v) => {
          form.setValue('rewardEnabled', v, { shouldDirty: true });
          if (!v) form.setValue('rewardAmount', null);
        }}
        onAmountChange={(v) =>
          form.setValue('rewardAmount', v, { shouldDirty: true, shouldValidate: true })
        }
      />
    </div>
  );
}

function ReviewStep({
  form,
  type,
  media,
  editing,
}: {
  form: Form;
  type: ListingType;
  media: MediaItem[];
  editing: boolean;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const { data: categories } = useCategories();
  const { data: regions } = useRegions();
  const v = useWatch({ control: form.control });
  const fee = type === ListingType.LOST ? LOST_LISTING_FLOW.feeUzs : FOUND_LISTING_FLOW.feeUzs;

  const rows: Array<[string, string | undefined | null]> = [
    [t('common:category'), findCategory(categories, v.categoryId)?.name],
    [t('create:title'), v.title],
    [t('create:description'), v.description],
    [t('create:contactPhone'), v.contactPhone ? formatUzPhone(v.contactPhone) : null],
    [
      t('common:region'),
      [regionName(regions, v.districtId), regionName(regions, v.regionId)]
        .filter(Boolean)
        .join(', '),
    ],
    [t('create:address'), v.addressDescription],
    [t(`create:eventDate.${type}`), v.eventDate ? formatDate(v.eventDate, lang) : null],
    [t('create:photosTitle'), t('create:photosCount', { count: media.length })],
  ];
  if (type === ListingType.LOST) {
    rows.push([
      t('listing:reward'),
      v.rewardEnabled
        ? v.rewardAmount
          ? formatMoney(v.rewardAmount, lang)
          : t('listing:rewardNegotiable')
        : t('create:noReward'),
    ]);
  }

  return (
    <div className="space-y-4">
      <h2 className="font-semibold">{t('create:reviewTitle')}</h2>
      <dl className="divide-y divide-separator">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="py-2.5">
              <dt className="text-xs text-hint">{label}</dt>
              <dd className="text-[15px] break-words whitespace-pre-line">{value}</dd>
            </div>
          ))}
        {v.privateDetails ? (
          <div className="py-2.5">
            <dt className="text-xs text-hint">{t('create:privateDetails')}</dt>
            <dd className="text-[15px] whitespace-pre-line">{v.privateDetails}</dd>
            <dd className="mt-1 text-xs text-hint">{t('create:privateDetailsReview')}</dd>
          </div>
        ) : null}
      </dl>
      {!editing ? (
        <div
          className={cn(
            'rounded-xl p-3',
            type === ListingType.LOST ? 'bg-lost-soft' : 'bg-found-soft',
          )}
        >
          <div className="flex items-center justify-between font-semibold">
            <span>{t('create:publicationFee')}</span>
            <span>{fee > 0 ? formatMoney(fee, lang) : t('create:free')}</span>
          </div>
          <p className="mt-1 text-xs text-hint">
            {t(type === ListingType.LOST ? 'create:feeLostNote' : 'create:feeFoundNote')}
          </p>
        </div>
      ) : null}
      <p className="text-xs text-hint">{t('create:agreeRules')}</p>
    </div>
  );
}
