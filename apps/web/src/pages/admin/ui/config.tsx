import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DEFAULT_SETTINGS,
  PolicyApprovalStatus,
  POLICY_APPROVAL_STATUSES,
  RegionType,
  type Language,
  type LocalizedText,
  type MatchingWeights,
} from '@omonat/constants';
import type { AdminCategory, AdminPolicy, AdminSetting, Region, VerificationField } from '@omonat/shared-types';
import {
  policyApprovalSchema,
  settingValueSchemas,
  upsertCategorySchema,
  upsertPolicySchema,
  upsertRegionSchema,
  type UpsertCategoryInput,
  type UpsertRegionInput,
} from '@omonat/validation';
import { useTranslation } from 'react-i18next';
import { api, errorMessage, qk } from '@/shared/api';
import { formatDate } from '@/shared/lib/format';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ErrorState,
  FormField,
  Input,
  Notice,
  PageHeader,
  PageSpinner,
  Select,
  Sheet,
  Textarea,
  toast,
} from '@/shared/ui';
import { cleanLocalized, LocalizedTextFields } from './shared';

function useInvalidateAdmin() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: qk.admin.all });
    void qc.invalidateQueries({ queryKey: qk.categories });
    void qc.invalidateQueries({ queryKey: qk.regions });
    void qc.invalidateQueries({ queryKey: qk.policies });
  };
}

/** Validates with the shared schema and reports the first problem as a toast. */
function validateOrToast<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: Array<{ path: PropertyKey[]; message: string }> } } }, value: unknown, t: (k: string, o?: Record<string, unknown>) => string): T | null {
  const res = schema.safeParse(value);
  if (res.success) return res.data;
  const issue = res.error.issues[0];
  const path = issue?.path.join('.') ?? '';
  toast.error(`${path ? `${path}: ` : ''}${issue?.message.includes(':') ? t(issue.message) : (issue?.message ?? '')}`);
  return null;
}

// ------------------------------------------------------------------ Categories

export function AdminCategoriesPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.admin.categories, queryFn: () => api.admin.categories() });
  const [editing, setEditing] = useState<AdminCategory | 'new' | null>(null);
  if (isLoading) return <PageSpinner />;
  if (isError || !data) return <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />;
  const roots = data.filter((c) => !c.parentId).sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.categories')} action={<Button size="sm" onClick={() => setEditing('new')}>{t('admin:add')}</Button>} />
      <div className="space-y-2">
        {roots.map((root) => (
          <Card key={root.id} className="space-y-2">
            <CategoryRow category={root} onEdit={() => setEditing(root)} />
            <div className="space-y-1 border-l border-separator pl-3">
              {data
                .filter((c) => c.parentId === root.id)
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((c) => (
                  <CategoryRow key={c.id} category={c} onEdit={() => setEditing(c)} />
                ))}
            </div>
          </Card>
        ))}
      </div>
      {editing ? <CategoryForm category={editing === 'new' ? null : editing} all={data} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function CategoryRow({ category: c, onEdit }: { category: AdminCategory; onEdit: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{c.name}</p>
        <p className="text-xs text-hint">
          {c.slug} · {t('admin:listingsCountN', { count: c.listingsCount })}
        </p>
      </div>
      {!c.isActive ? <Badge>{t('admin:inactive')}</Badge> : null}
      {c.isSensitive ? <Badge tone="warning">{t('admin:sensitive')}</Badge> : null}
      <Button size="sm" variant="ghost" onClick={onEdit}>
        {t('admin:edit')}
      </Button>
    </div>
  );
}

function CategoryForm({ category, all, onClose }: { category: AdminCategory | null; all: AdminCategory[]; onClose: () => void }) {
  const { t } = useTranslation();
  const invalidate = useInvalidateAdmin();
  const [form, setForm] = useState<UpsertCategoryInput>(() => ({
    name: category?.names ?? { 'uz-Latn': '' },
    slug: category?.slug ?? '',
    parentId: category?.parentId ?? null,
    icon: category?.icon ?? '',
    isActive: category?.isActive ?? true,
    isSensitive: category?.isSensitive ?? false,
    sortOrder: category?.sortOrder ?? 0,
    verificationFields: category?.verificationFields ?? [],
  }));
  const save = useMutation({
    mutationFn: (input: UpsertCategoryInput) => (category ? api.admin.updateCategory(category.id, input) : api.admin.createCategory(input)),
    onSuccess: () => {
      toast.success(t('admin:saved'));
      invalidate();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const set = (patch: Partial<UpsertCategoryInput>) => setForm((f) => ({ ...f, ...patch }));
  const fields = (form.verificationFields ?? []) as VerificationField[];

  const submit = () => {
    const input = validateOrToast(upsertCategorySchema, {
      ...form,
      name: cleanLocalized(form.name),
      icon: form.icon || null,
      verificationFields: fields.map((f) => ({ ...f, label: cleanLocalized(f.label) })),
    }, t);
    if (input) save.mutate(input);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={category ? t('admin:editCategory') : t('admin:newCategory')}
      footer={<Button block loading={save.isPending} onClick={submit}>{t('admin:save')}</Button>}
    >
      <div className="space-y-4">
        <LocalizedTextFields label={t('admin:name')} value={form.name} onChange={(name) => set({ name })} />
        <FormField label={t('admin:slug')} hint={t('admin:slugHint')} required>
          {(p) => <Input {...p} value={form.slug} onChange={(e) => set({ slug: e.target.value.toLowerCase() })} />}
        </FormField>
        <FormField label={t('admin:parent')}>
          {(p) => (
            <Select {...p} value={form.parentId ?? ''} onChange={(e) => set({ parentId: e.target.value || null })}>
              <option value="">{t('admin:noParent')}</option>
              {all
                .filter((c) => !c.parentId && c.id !== category?.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </Select>
          )}
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t('admin:icon')}>{(p) => <Input {...p} value={form.icon ?? ''} onChange={(e) => set({ icon: e.target.value })} />}</FormField>
          <FormField label={t('admin:sortOrder')}>
            {(p) => <Input {...p} type="number" min={0} value={form.sortOrder ?? 0} onChange={(e) => set({ sortOrder: Number(e.target.value) || 0 })} />}
          </FormField>
        </div>
        <Checkbox checked={Boolean(form.isActive)} onChange={(isActive) => set({ isActive })} label={t('admin:active')} />
        <Checkbox checked={Boolean(form.isSensitive)} onChange={(isSensitive) => set({ isSensitive })} label={t('admin:sensitiveHint')} />

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">{t('admin:verificationFields')}</legend>
          <p className="text-xs text-hint">{t('admin:verificationFieldsHint')}</p>
          {fields.map((f, i) => (
            <Card key={i} className="space-y-2 border border-separator">
              <FormField label={t('admin:fieldKey')}>
                {(p) => (
                  <Input
                    {...p}
                    value={f.key}
                    onChange={(e) => set({ verificationFields: fields.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)) })}
                  />
                )}
              </FormField>
              <LocalizedTextFields
                label={t('admin:fieldLabel')}
                value={f.label}
                onChange={(label) => set({ verificationFields: fields.map((x, j) => (j === i ? { ...x, label } : x)) })}
              />
              <Button size="sm" variant="danger" onClick={() => set({ verificationFields: fields.filter((_, j) => j !== i) })}>
                {t('admin:remove')}
              </Button>
            </Card>
          ))}
          {fields.length < 10 ? (
            <Button size="sm" variant="outline" onClick={() => set({ verificationFields: [...fields, { key: '', label: { 'uz-Latn': '' } }] })}>
              {t('admin:addField')}
            </Button>
          ) : null}
        </fieldset>
      </div>
    </Sheet>
  );
}

// ------------------------------------------------------------------ Regions

export function AdminRegionsPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.admin.regions, queryFn: () => api.admin.regions() });
  const [editing, setEditing] = useState<Region | 'new' | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  if (isLoading) return <PageSpinner />;
  if (isError || !data) return <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />;
  const roots = data.filter((r) => !r.parentId).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.regions')} action={<Button size="sm" onClick={() => setEditing('new')}>{t('admin:add')}</Button>} />
      <div className="space-y-2">
        {roots.map((root) => {
          const children = data.filter((r) => r.parentId === root.id);
          return (
            <Card key={root.id} className="space-y-2">
              <div className="flex items-center gap-2">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === root.id ? null : root.id)} aria-expanded={open === root.id}>
                  <p className="truncate font-medium">{root.name}</p>
                  <p className="text-xs text-hint">
                    {t(`admin:regionType.${root.type}`)} · {t('admin:childrenCount', { count: children.length })}
                  </p>
                </button>
                {!root.isActive ? <Badge>{t('admin:inactive')}</Badge> : null}
                <Button size="sm" variant="ghost" onClick={() => setEditing(root)}>
                  {t('admin:edit')}
                </Button>
              </div>
              {open === root.id ? (
                <ul className="divide-y divide-separator border-l border-separator pl-3">
                  {children
                    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
                    .map((r) => (
                      <li key={r.id} className="flex items-center gap-2 py-1.5">
                        <span className="flex-1 text-sm">
                          {r.name} <span className="text-xs text-hint">({t(`admin:regionType.${r.type}`)})</span>
                        </span>
                        {!r.isActive ? <Badge>{t('admin:inactive')}</Badge> : null}
                        <Button size="sm" variant="ghost" onClick={() => setEditing(r)}>
                          {t('admin:edit')}
                        </Button>
                      </li>
                    ))}
                </ul>
              ) : null}
            </Card>
          );
        })}
      </div>
      {editing ? <RegionForm region={editing === 'new' ? null : editing} roots={roots} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function RegionForm({ region, roots, onClose }: { region: Region | null; roots: Region[]; onClose: () => void }) {
  const { t } = useTranslation();
  const invalidate = useInvalidateAdmin();
  const [form, setForm] = useState<UpsertRegionInput>(() => ({
    name: region?.names ?? { 'uz-Latn': '' },
    slug: region?.slug ?? '',
    parentId: region?.parentId ?? null,
    type: region?.type ?? RegionType.DISTRICT,
    isActive: region?.isActive ?? true,
    sortOrder: region?.sortOrder ?? 0,
  }));
  const set = (patch: Partial<UpsertRegionInput>) => setForm((f) => ({ ...f, ...patch }));
  const save = useMutation({
    mutationFn: (input: UpsertRegionInput) => (region ? api.admin.updateRegion(region.id, input) : api.admin.createRegion(input)),
    onSuccess: () => {
      toast.success(t('admin:saved'));
      invalidate();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const submit = () => {
    const input = validateOrToast(upsertRegionSchema, { ...form, name: cleanLocalized(form.name) }, t);
    if (input) save.mutate(input);
  };
  return (
    <Sheet open onClose={onClose} title={region ? t('admin:editRegion') : t('admin:newRegion')} footer={<Button block loading={save.isPending} onClick={submit}>{t('admin:save')}</Button>}>
      <div className="space-y-4">
        <LocalizedTextFields label={t('admin:name')} value={form.name} onChange={(name) => set({ name })} />
        <FormField label={t('admin:slug')} required>
          {(p) => <Input {...p} value={form.slug} onChange={(e) => set({ slug: e.target.value.toLowerCase() })} />}
        </FormField>
        <FormField label={t('admin:type')}>
          {(p) => (
            <Select {...p} value={form.type} onChange={(e) => set({ type: e.target.value as RegionType })}>
              {[RegionType.REGION, RegionType.CITY, RegionType.DISTRICT].map((rt) => (
                <option key={rt} value={rt}>
                  {t(`admin:regionType.${rt}`)}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label={t('admin:parent')}>
          {(p) => (
            <Select {...p} value={form.parentId ?? ''} onChange={(e) => set({ parentId: e.target.value || null })}>
              <option value="">{t('admin:noParent')}</option>
              {roots
                .filter((r) => r.id !== region?.id)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </Select>
          )}
        </FormField>
        <FormField label={t('admin:sortOrder')}>
          {(p) => <Input {...p} type="number" min={0} value={form.sortOrder ?? 0} onChange={(e) => set({ sortOrder: Number(e.target.value) || 0 })} />}
        </FormField>
        <Checkbox checked={Boolean(form.isActive)} onChange={(isActive) => set({ isActive })} label={t('admin:active')} />
      </div>
    </Sheet>
  );
}

// ------------------------------------------------------------------ Policies

export function AdminPoliciesPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.admin.policies, queryFn: () => api.admin.policies() });
  const [creating, setCreating] = useState<AdminPolicy | 'new' | null>(null);
  const [approving, setApproving] = useState<AdminPolicy | null>(null);
  if (isLoading) return <PageSpinner />;
  if (isError || !data) return <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />;
  const sorted = [...data].sort((a, b) => a.key.localeCompare(b.key) || b.version - a.version);
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.policies')} action={<Button size="sm" onClick={() => setCreating('new')}>{t('admin:newPolicy')}</Button>} />
      <Notice tone="warning">{t('admin:scholarReminder')}</Notice>
      <div className="space-y-2">
        {sorted.map((p) => (
          <Card key={p.id} className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{p.title}</p>
              <span className="text-xs text-hint">
                {p.key} · v{p.version}
              </span>
              {p.isReligious ? <Badge tone="brand">{t('admin:religious')}</Badge> : null}
              <Badge tone={p.approvalStatus === PolicyApprovalStatus.APPROVED || p.approvalStatus === PolicyApprovalStatus.PRODUCT_APPROVED ? 'success' : 'warning'}>
                {t(`help:approval.${p.approvalStatus}`)}
              </Badge>
            </div>
            {p.approvedBy ? (
              <p className="text-xs text-hint">
                {t('admin:approvedByLabel')}: {p.approvedBy}
                {p.approvedAt ? ` · ${formatDate(p.approvedAt, lang)}` : ''}
              </p>
            ) : null}
            {p.reviewNotes ? <p className="text-xs whitespace-pre-line">{p.reviewNotes}</p> : null}
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setApproving(p)}>
                {t('admin:setApproval')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCreating(p)}>
                {t('admin:newVersion')}
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {creating ? <PolicyForm base={creating === 'new' ? null : creating} onClose={() => setCreating(null)} /> : null}
      {approving ? <ApprovalForm policy={approving} onClose={() => setApproving(null)} /> : null}
    </div>
  );
}

function PolicyForm({ base, onClose }: { base: AdminPolicy | null; onClose: () => void }) {
  const { t } = useTranslation();
  const invalidate = useInvalidateAdmin();
  const [key, setKey] = useState(base?.key ?? '');
  const [isReligious, setReligious] = useState(base?.isReligious ?? false);
  const [title, setTitle] = useState<Partial<LocalizedText>>(base?.titles ?? { 'uz-Latn': '' });
  const [content, setContent] = useState<Partial<LocalizedText>>(base?.contents ?? { 'uz-Latn': '' });
  const save = useMutation({
    mutationFn: api.admin.createPolicyVersion,
    onSuccess: () => {
      toast.success(t('admin:saved'));
      invalidate();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const submit = () => {
    const input = validateOrToast(upsertPolicySchema, { key, isReligious, title: cleanLocalized(title), content: cleanLocalized(content) }, t);
    if (input) save.mutate(input);
  };
  return (
    <Sheet open onClose={onClose} title={base ? t('admin:newVersionOf', { key: base.key }) : t('admin:newPolicy')} footer={<Button block loading={save.isPending} onClick={submit}>{t('admin:save')}</Button>}>
      <div className="space-y-4">
        <Notice>{t('admin:newVersionNote')}</Notice>
        <FormField label={t('admin:policyKey')} required>
          {(p) => <Input {...p} value={key} disabled={Boolean(base)} onChange={(e) => setKey(e.target.value.toLowerCase())} />}
        </FormField>
        <Checkbox checked={isReligious} onChange={setReligious} label={t('admin:religiousHint')} />
        <LocalizedTextFields label={t('admin:policyTitle')} value={title} onChange={setTitle} />
        <LocalizedTextFields label={t('admin:policyContent')} value={content} onChange={setContent} multiline />
      </div>
    </Sheet>
  );
}

function ApprovalForm({ policy, onClose }: { policy: AdminPolicy; onClose: () => void }) {
  const { t } = useTranslation();
  const invalidate = useInvalidateAdmin();
  const [status, setStatus] = useState<PolicyApprovalStatus>(policy.approvalStatus);
  const [approvedBy, setApprovedBy] = useState(policy.approvedBy ?? '');
  const [notes, setNotes] = useState(policy.reviewNotes ?? '');
  const options = POLICY_APPROVAL_STATUSES.filter((s) =>
    policy.isReligious ? s !== PolicyApprovalStatus.PRODUCT_APPROVED : s !== PolicyApprovalStatus.APPROVED && s !== PolicyApprovalStatus.PENDING_SCHOLAR_REVIEW,
  );
  const save = useMutation({
    mutationFn: (input: Parameters<typeof api.admin.setPolicyApproval>[1]) => api.admin.setPolicyApproval(policy.id, input),
    onSuccess: () => {
      toast.success(t('admin:saved'));
      invalidate();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const submit = () => {
    const input = validateOrToast(
      policyApprovalSchema,
      { approvalStatus: status, approvedBy: approvedBy.trim() || undefined, reviewNotes: notes.trim() || undefined },
      t,
    );
    if (input) save.mutate(input);
  };
  return (
    <Sheet open onClose={onClose} title={t('admin:setApproval')} footer={<Button block loading={save.isPending} onClick={submit}>{t('admin:save')}</Button>}>
      <div className="space-y-4">
        {policy.isReligious ? <Notice tone="warning">{t('admin:scholarReminder')}</Notice> : null}
        <FormField label={t('admin:approvalStatus')}>
          {(p) => (
            <Select {...p} value={status} onChange={(e) => setStatus(e.target.value as PolicyApprovalStatus)}>
              {options.map((s) => (
                <option key={s} value={s}>
                  {t(`help:approval.${s}`)}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField
          label={t('admin:approvedByLabel')}
          hint={t('admin:approvedByHint')}
          required={status === PolicyApprovalStatus.APPROVED || status === PolicyApprovalStatus.PRODUCT_APPROVED}
        >
          {(p) => <Input {...p} value={approvedBy} maxLength={300} onChange={(e) => setApprovedBy(e.target.value)} />}
        </FormField>
        <FormField label={t('admin:reviewNotes')}>
          {(p) => <Textarea {...p} rows={4} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />}
        </FormField>
      </div>
    </Sheet>
  );
}

// ------------------------------------------------------------------ Settings

export function AdminSettingsPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: qk.admin.settings, queryFn: () => api.admin.settings() });
  if (isLoading) return <PageSpinner />;
  if (isError || !data) return <ErrorState message={errorMessage(error, t)} onRetry={() => void refetch()} />;
  return (
    <div className="space-y-4">
      <PageHeader title={t('admin:nav.settings')} subtitle={t('admin:settingsHint')} />
      <Notice>{t('admin:feesNotSettings')}</Notice>
      {data.map((s) => (
        <SettingEditor key={s.key} setting={s} />
      ))}
    </div>
  );
}

function SettingEditor({ setting }: { setting: AdminSetting }) {
  const { t } = useTranslation();
  const invalidate = useInvalidateAdmin();
  const known = setting.key in settingValueSchemas;
  const [raw, setRaw] = useState(() => JSON.stringify(setting.value, null, 2));
  const [weights, setWeights] = useState<MatchingWeights | null>(() =>
    setting.key === 'matching.weights' ? (setting.value as MatchingWeights) : null,
  );
  useEffect(() => {
    setRaw(JSON.stringify(setting.value, null, 2));
    if (setting.key === 'matching.weights') setWeights(setting.value as MatchingWeights);
  }, [setting]);
  const save = useMutation({
    mutationFn: (value: unknown) => api.admin.updateSetting(setting.key, value),
    onSuccess: () => {
      toast.success(t('admin:saved'));
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e, t)),
  });

  const submit = () => {
    let value: unknown;
    if (weights) value = weights;
    else {
      try {
        value = JSON.parse(raw);
      } catch {
        toast.error(t('admin:invalidJson'));
        return;
      }
    }
    if (known) {
      const schema = settingValueSchemas[setting.key as keyof typeof settingValueSchemas];
      const parsed = validateOrToast(schema as unknown as Parameters<typeof validateOrToast>[0], value, t);
      if (parsed === null) return;
    }
    save.mutate(value);
  };

  const sum = weights ? weights.category + weights.text + weights.location + weights.date : 0;
  const defaultValue = setting.defaultValue ?? (DEFAULT_SETTINGS as unknown as Record<string, unknown>)[setting.key];

  return (
    <Card className="space-y-3">
      <div>
        <p className="font-mono text-sm font-semibold">{setting.key}</p>
        <p className="text-xs text-hint">{t(`admin:settingHelp.${setting.key}`, { defaultValue: '' })}</p>
      </div>
      {weights ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(['category', 'text', 'location', 'date'] as const).map((k) => (
            <FormField key={k} label={t(`matching:components.${k}`)}>
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  step="0.05"
                  min={0}
                  max={1}
                  value={weights[k]}
                  onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })}
                />
              )}
            </FormField>
          ))}
          <p className={`col-span-full text-xs ${Math.abs(sum - 1) < 0.001 ? 'text-hint' : 'text-danger'}`}>
            {t('admin:weightsSum', { sum: sum.toFixed(2) })}
          </p>
        </div>
      ) : (
        <Textarea rows={Math.min(6, raw.split('\n').length)} className="font-mono text-sm" value={raw} onChange={(e) => setRaw(e.target.value)} aria-label={setting.key} />
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-hint">
          {t('admin:defaultValue')}: <code>{JSON.stringify(defaultValue)}</code>
        </p>
        <Button size="sm" loading={save.isPending} onClick={submit}>
          {t('admin:save')}
        </Button>
      </div>
    </Card>
  );
}
