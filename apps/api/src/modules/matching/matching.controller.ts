import { Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import type { Language } from '@topdim/constants';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { MatchingService } from './matching.service';

@Controller()
export class MatchingController {
  constructor(private readonly matching: MatchingService) {}

  @Get('listings/:id/matches')
  forListing(@Param('id', UuidPipe) id: string, @CurrentUser() user: AuthenticatedUser, @Lang() lang: Language) {
    return this.matching.forListing(id, user, lang);
  }

  @Get('matches')
  mine(@CurrentUser() user: AuthenticatedUser, @Lang() lang: Language) {
    return this.matching.mine(user, lang);
  }

  @Post('matches/:id/dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  async dismiss(@Param('id', UuidPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.matching.dismiss(id, user);
  }
}
