import { Global, Module } from '@nestjs/common';
import { MEDIA_STORAGE } from '../media-storage/media-storage.interface';
import { TelegramAuthService } from './telegram-auth.service';
import { TelegramBotApiClient } from './telegram-bot-api.client';
import { TelegramMediaStorageService } from './telegram-media-storage.service';
import { TelegramService } from './telegram.service';

@Global()
@Module({
  providers: [
    TelegramBotApiClient,
    TelegramAuthService,
    TelegramService,
    TelegramMediaStorageService,
    { provide: MEDIA_STORAGE, useExisting: TelegramMediaStorageService },
  ],
  exports: [TelegramBotApiClient, TelegramAuthService, TelegramService, MEDIA_STORAGE],
})
export class TelegramModule {}
