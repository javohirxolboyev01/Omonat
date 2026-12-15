import { Injectable, PipeTransform } from '@nestjs/common';
import { ErrorCode } from '@omonat/constants';
import { AppException } from '../exceptions/app.exception';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Rejects malformed ids with 404 (not 500 from the database). */
@Injectable()
export class UuidPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (typeof value !== 'string' || !UUID.test(value)) throw AppException.notFound(ErrorCode.NOT_FOUND, 'Invalid id');
    return value.toLowerCase();
  }
}
