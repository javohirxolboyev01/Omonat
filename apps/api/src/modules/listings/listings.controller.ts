import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Language } from '@omonat/constants';
import {
  archiveListingSchema,
  createListingSchema,
  myListingsQuerySchema,
  updateListingSchema,
  type CreateListingData,
  type MyListingsQuery,
  type UpdateListingInput,
} from '@omonat/validation';
import { CurrentUser, OptionalUser, Public } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { ZodBody, ZodQuery } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { ListingsService } from './listings.service';

/**
 * Listing lifecycle. Status changes happen ONLY through these explicit actions — there is no
 * endpoint that sets a status directly. (Public listing search: SearchController, GET /listings.)
 */
@Controller('listings')
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Get('mine')
  mine(@CurrentUser() user: AuthenticatedUser, @ZodQuery(myListingsQuerySchema) query: MyListingsQuery, @Lang() lang: Language) {
    return this.listings.mine(user, query, lang);
  }

  @Public()
  @Get(':id')
  details(@Param('id', UuidPipe) id: string, @OptionalUser() user: AuthenticatedUser | undefined, @Lang() lang: Language) {
    return this.listings.getDetails(id, user, lang);
  }

  @Post()
  @Throttle({ default: { limit: 20, ttl: 3_600_000 } })
  create(@CurrentUser() user: AuthenticatedUser, @ZodBody(createListingSchema) body: CreateListingData, @Lang() lang: Language) {
    return this.listings.create(user, body, lang);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', UuidPipe) id: string,
    @ZodBody(updateListingSchema) body: UpdateListingInput,
    @Lang() lang: Language,
  ) {
    return this.listings.update(user, id, body, lang);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string) {
    await this.listings.remove(user, id);
  }

  /** Lost → PENDING_PAYMENT; found → review/publication (free). */
  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  submit(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.listings.submit(user, id, lang);
  }

  @Post(':id/match')
  @HttpCode(HttpStatus.OK)
  match(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.listings.markMatched(user, id, lang);
  }

  @Post(':id/unmatch')
  @HttpCode(HttpStatus.OK)
  unmatch(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.listings.unmatch(user, id, lang);
  }

  @Post(':id/resolve')
  @HttpCode(HttpStatus.OK)
  resolve(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.listings.resolve(user, id, lang);
  }

  @Post(':id/renew')
  @HttpCode(HttpStatus.OK)
  renew(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.listings.renew(user, id, lang);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', UuidPipe) id: string,
    @ZodBody(archiveListingSchema) body: { reason?: string },
    @Lang() lang: Language,
  ) {
    return this.listings.archive(user, id, body.reason, lang);
  }
}
