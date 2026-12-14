import { Module } from '@nestjs/common';
import { ListingsModule } from '../listings/listings.module';
import { ClaimsController } from './claims.controller';
import { ClaimsService } from './claims.service';

@Module({ imports: [ListingsModule], controllers: [ClaimsController], providers: [ClaimsService] })
export class ClaimsModule {}
