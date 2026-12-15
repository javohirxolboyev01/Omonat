import { HttpStatus, Injectable, PipeTransform } from '@nestjs/common';
import { ErrorCode } from '@omonat/constants';
import type { ZodError, ZodType } from 'zod';
import { AppException } from '../exceptions/app.exception';

/** Map Zod issues to `{ "dotted.path": "i18n:key" }`. Messages from shared schemas are already i18n keys. */
export function zodIssuesToFields(error: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join('.') || '_';
    if (fields[path]) continue;
    fields[path] = issue.message.includes(':') ? issue.message : `validation:${issue.code}`;
  }
  return fields;
}

/** Validates and transforms input with a shared Zod schema. The parsed output replaces the raw input. */
@Injectable()
export class ZodValidationPipe<T extends ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new AppException(ErrorCode.VALIDATION_FAILED, HttpStatus.BAD_REQUEST, 'Validation failed', zodIssuesToFields(result.error));
    }
    return result.data;
  }
}
