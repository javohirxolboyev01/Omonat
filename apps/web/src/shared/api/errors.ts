import { ApiError } from '@omonat/api-client';
import type { TFunction } from 'i18next';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

/** Translates any thrown error into a user-facing message. */
export function errorMessage(error: unknown, t: TFunction): string {
  if (error instanceof ApiError) {
    return t(`errors:${error.code}`, { defaultValue: t('errors:generic') });
  }
  return t('errors:generic');
}

/**
 * Copies server-side field errors (i18n keys such as "validation:tooShort") onto a form.
 * Returns true if at least one field error was applied.
 */
export function applyFieldErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>): boolean {
  if (!(error instanceof ApiError) || !error.fields) return false;
  let applied = false;
  for (const [path, key] of Object.entries(error.fields)) {
    setError(path as Path<T>, { type: 'server', message: key });
    applied = true;
  }
  return applied;
}

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}
