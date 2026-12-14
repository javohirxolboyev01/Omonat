import { Controller, Get, Header } from '@nestjs/common';
import type { Language } from '@topdim/constants';
import { Public } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { LocationsService } from './locations.service';

@Controller('regions')
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}

  @Public()
  @Get()
  @Header('Cache-Control', 'public, max-age=300')
  list(@Lang() lang: Language) {
    return this.locations.list(lang);
  }
}
