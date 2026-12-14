import { Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Language } from '@topdim/constants';
import { Internal } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { ZodBody } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { botContactSchema, botStatusSchema, botSyncSchema, type BotContactInput, type BotStatusInput, type BotSyncInput } from './internal.schemas';
import { InternalService } from './internal.service';

/**
 * Bot → API endpoints, authenticated with X-Internal-Token. Not part of the public API:
 * nginx does not route /api/v1/internal from the internet (see infrastructure/nginx).
 */
@Internal()
@SkipThrottle()
@Controller('internal/bot')
export class InternalController {
  constructor(private readonly internal: InternalService) {}

  @Post('users/sync')
  @HttpCode(HttpStatus.OK)
  sync(@ZodBody(botSyncSchema) body: BotSyncInput) {
    return this.internal.syncUser(body);
  }

  @Post('users/contact')
  @HttpCode(HttpStatus.OK)
  contact(@ZodBody(botContactSchema) body: BotContactInput) {
    return this.internal.saveContact(body);
  }

  @Post('users/bot-status')
  @HttpCode(HttpStatus.OK)
  status(@ZodBody(botStatusSchema) body: BotStatusInput) {
    return this.internal.setBotStatus(body);
  }

  @Get('listings/:id/preview')
  preview(@Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.internal.listingPreview(id, lang);
  }
}
