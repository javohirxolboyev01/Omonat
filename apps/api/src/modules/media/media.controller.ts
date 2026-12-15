import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ErrorCode, MEDIA_SIZES, type MediaSize } from '@omonat/constants';
import type { Response } from 'express';
import { CurrentUser, OptionalUser, Public, RawResponse } from '../../common/decorators/auth.decorators';
import { AppException } from '../../common/exceptions/app.exception';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { MediaService } from './media.service';

@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('upload')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file'))
  upload(@CurrentUser() user: AuthenticatedUser, @UploadedFile() file: Express.Multer.File | undefined) {
    return this.media.upload(user.id, file);
  }

  @Public()
  @Get(':id')
  byId(@Param('id', UuidPipe) id: string, @OptionalUser() user?: AuthenticatedUser) {
    return this.media.getItem(id, user);
  }

  /** Image bytes for a signed URL (see MediaUrlSigner). */
  @Public()
  @RawResponse()
  @Get(':id/content')
  @Throttle({ default: { limit: 300, ttl: 60_000 } })
  async content(
    @Param('id', UuidPipe) id: string,
    @Query('size') size: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ) {
    if (!(MEDIA_SIZES as readonly string[]).includes(size) || typeof sig !== 'string') {
      throw AppException.notFound(ErrorCode.MEDIA_NOT_FOUND);
    }
    const expNum = Number(exp);
    const file = await this.media.content(id, size as MediaSize, expNum, sig);
    const maxAge = Math.max(0, expNum - Math.floor(Date.now() / 1000));
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Cache-Control', `private, max-age=${maxAge}, immutable`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.send(file.body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', UuidPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.media.remove(id, user);
  }
}
