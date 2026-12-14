import { Module } from '@nestjs/common';
import { ListingsModule } from '../listings/listings.module';
import { ModerationService } from './moderation.service';

@Module({ imports: [ListingsModule], providers: [ModerationService], exports: [ModerationService] })
export class ModerationModule {}
