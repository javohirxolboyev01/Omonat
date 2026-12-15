import { Controller, Get, Param } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Language } from '@omonat/constants';
import { searchListingsSchema, suggestionsQuerySchema, type SearchListingsQuery } from '@omonat/validation';
import { OptionalUser, Public } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { ZodQuery } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { SearchService } from './search.service';

@Controller()
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Public()
  @Get('search')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  find(@ZodQuery(searchListingsSchema) query: SearchListingsQuery, @OptionalUser() user: AuthenticatedUser | undefined, @Lang() lang: Language) {
    return this.search.search(query, user, lang);
  }

  /** Public listing feed (same filters as /search). */
  @Public()
  @Get('listings')
  list(@ZodQuery(searchListingsSchema) query: SearchListingsQuery, @OptionalUser() user: AuthenticatedUser | undefined, @Lang() lang: Language) {
    return this.search.search(query, user, lang);
  }

  @Public()
  @Get('search/suggestions')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  suggestions(@ZodQuery(suggestionsQuerySchema) query: { q: string }, @Lang() lang: Language) {
    return this.search.suggestions(query.q, lang);
  }

  @Public()
  @Get('listings/:id/similar')
  similar(@Param('id', UuidPipe) id: string, @OptionalUser() user: AuthenticatedUser | undefined, @Lang() lang: Language) {
    return this.search.similar(id, user, lang);
  }
}
