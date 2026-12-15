import { Controller, Get, Header } from '@nestjs/common';
import type { Language } from '@omonat/constants';
import { Public } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { CategoriesService } from './categories.service';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @Get()
  @Header('Cache-Control', 'public, max-age=300')
  list(@Lang() lang: Language) {
    return this.categories.tree(lang);
  }
}
