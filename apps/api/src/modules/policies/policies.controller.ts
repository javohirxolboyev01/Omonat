import { Controller, Get, Param } from '@nestjs/common';
import type { Language } from '@topdim/constants';
import { Public } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { PoliciesService } from './policies.service';

@Controller('policies')
export class PoliciesController {
  constructor(private readonly policies: PoliciesService) {}

  @Public()
  @Get()
  list(@Lang() lang: Language) {
    return this.policies.listPublic(lang);
  }

  @Public()
  @Get(':key')
  byKey(@Param('key') key: string, @Lang() lang: Language) {
    return this.policies.getPublic(key.slice(0, 64), lang);
  }
}
