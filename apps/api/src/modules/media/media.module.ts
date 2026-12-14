import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AppConfig } from '../../config/app-config.service';
import { MediaController } from './media.controller';
import { MediaUrlSigner } from './media-url.signer';
import { MediaService } from './media.service';

@Module({
  imports: [
    MulterModule.registerAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        storage: memoryStorage(),
        limits: { fileSize: config.get('MEDIA_MAX_FILE_SIZE_BYTES'), files: 1, fields: 5, parts: 6 },
      }),
    }),
  ],
  controllers: [MediaController],
  providers: [MediaService, MediaUrlSigner],
  exports: [MediaService, MediaUrlSigner],
})
export class MediaModule {}
