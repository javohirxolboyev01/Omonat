import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import type { Language } from '@omonat/constants';
import { paginationSchema, type PaginationQuery } from '@omonat/validation';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { ZodQuery } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { FavoritesService } from './favorites.service';

@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @ZodQuery(paginationSchema) query: PaginationQuery, @Lang() lang: Language) {
    return this.favorites.list(user, query, lang);
  }

  @Post(':listingId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async add(@CurrentUser() user: AuthenticatedUser, @Param('listingId', UuidPipe) listingId: string) {
    await this.favorites.add(user, listingId);
  }

  @Delete(':listingId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('listingId', UuidPipe) listingId: string) {
    await this.favorites.remove(user, listingId);
  }
}
