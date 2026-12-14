import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { LocationsModule } from '../locations/locations.module';
import { MediaModule } from '../media/media.module';
import { ListingEventsService } from './listing-events.service';
import { ListingPublicationService } from './listing-publication.service';
import { ListingQueryService } from './listing-query.service';
import { ListingStateService } from './listing-state.service';
import { ListingsController } from './listings.controller';
import { ListingsService } from './listings.service';

@Module({
  imports: [CategoriesModule, LocationsModule, MediaModule],
  controllers: [ListingsController],
  providers: [ListingsService, ListingStateService, ListingPublicationService, ListingEventsService, ListingQueryService],
  exports: [ListingsService, ListingStateService, ListingPublicationService, ListingEventsService, ListingQueryService, MediaModule, CategoriesModule, LocationsModule],
})
export class ListingsModule {}
