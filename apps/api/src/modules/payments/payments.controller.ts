import { Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Language } from '@omonat/constants';
import { createPaymentSchema, submitPaymentProofSchema, type CreatePaymentInput, type SubmitPaymentProofInput } from '@omonat/validation';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { ZodBody } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { PaymentsService } from './payments.service';

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('payments/providers')
  providers() {
    return this.payments.providers();
  }

  @Post('payments/create')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(@CurrentUser() user: AuthenticatedUser, @ZodBody(createPaymentSchema) body: CreatePaymentInput, @Lang() lang: Language) {
    return this.payments.create(user, body, lang);
  }

  @Get('payments')
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.payments.mine(user);
  }

  @Get('payments/:id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.payments.get(user, id, lang);
  }

  /** Card transfer receipt → PROCESSING. An admin must still confirm the money arrived. */
  @Post('payments/:id/proof')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  proof(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', UuidPipe) id: string,
    @ZodBody(submitPaymentProofSchema) body: SubmitPaymentProofInput,
    @Lang() lang: Language,
  ) {
    return this.payments.submitProof(user, id, body, lang);
  }

  /** Development only — 404 when the sandbox provider is disabled (always in production). */
  @Post('payments/:id/sandbox-complete')
  @HttpCode(HttpStatus.OK)
  sandbox(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.payments.sandboxComplete(user, id, lang);
  }

  @Get('listings/:id/payments')
  forListing(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string) {
    return this.payments.forListing(user, id);
  }
}
