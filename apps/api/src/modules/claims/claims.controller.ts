import { Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { createClaimSchema, decideClaimSchema, type CreateClaimInput, type DecideClaimInput } from '@topdim/validation';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { ZodBody } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { ClaimsService } from './claims.service';

@Controller()
export class ClaimsController {
  constructor(private readonly claims: ClaimsService) {}

  @Post('listings/:id/claims')
  @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  create(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(createClaimSchema) body: CreateClaimInput) {
    return this.claims.create(user, id, body);
  }

  @Get('listings/:id/claims')
  forListing(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string) {
    return this.claims.forListing(user, id);
  }

  @Get('claims/mine')
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.claims.mine(user);
  }

  @Post('claims/:id/decision')
  @HttpCode(HttpStatus.OK)
  decide(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(decideClaimSchema) body: DecideClaimInput) {
    return this.claims.decide(user, id, body);
  }

  @Post('claims/:id/withdraw')
  @HttpCode(HttpStatus.OK)
  withdraw(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string) {
    return this.claims.withdraw(user, id);
  }
}
