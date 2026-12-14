import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { FavoritesController } from './favorites.controller';
import { FavoritesService } from './favorites.service';

@Module({ imports: [MediaModule], controllers: [FavoritesController], providers: [FavoritesService] })
export class FavoritesModule {}
