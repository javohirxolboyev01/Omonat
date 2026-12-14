import { Body, Query } from '@nestjs/common';
import type { ZodType } from 'zod';
import { ZodValidationPipe } from '../pipes/zod-validation.pipe';

/** Request body validated with a shared Zod schema. */
export const ZodBody = (schema: ZodType) => Body(new ZodValidationPipe(schema));

/** Query string validated with a shared Zod schema. */
export const ZodQuery = (schema: ZodType) => Query(new ZodValidationPipe(schema));
