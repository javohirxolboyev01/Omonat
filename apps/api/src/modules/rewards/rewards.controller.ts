import { Controller, Get } from '@nestjs/common';
import { BUSINESS_RULES } from '@topdim/constants';
import { Public } from '../../common/decorators/auth.decorators';

/**
 * Rewards are optional, agreed and paid directly between the owner and the finder.
 * TOPDIM never collects, processes or takes a share of a reward. This endpoint states the policy
 * (and the publication fees) so every client shows the same numbers.
 */
@Controller('rewards')
export class RewardsController {
  @Public()
  @Get('policy')
  policy() {
    return {
      optional: true,
      handledByPlatform: false,
      commissionPercent: BUSINESS_RULES.REWARD_COMMISSION_PERCENT,
      lostListingFeeUzs: BUSINESS_RULES.LOST_LISTING_FEE_UZS,
      foundListingFeeUzs: BUSINESS_RULES.FOUND_LISTING_FEE_UZS,
    };
  }
}
