import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ErrorCode, MEDIA_SIZES, type MediaSize } from '@omonat/constants';
import type { Request, Response } from 'express';
import { CurrentUser, OptionalUser, Public, RawResponse } from '../../common/decorators/auth.decorators';
import { AppException } from '../../common/exceptions/app.exception';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { AppConfig } from '../../config/app-config.service';
import { MediaChunkStore } from './media-chunk.store';
import { MediaService } from './media.service';

@Controller('media')
export class MediaController {
  constructor(
    private readonly media: MediaService,
    private readonly chunks: MediaChunkStore,
    private readonly config: AppConfig,
  ) {}

  @Post('upload')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file'))
  upload(@CurrentUser() user: AuthenticatedUser, @UploadedFile() file: Express.Multer.File | undefined) {
    return this.media.upload(user.id, file);
  }

  /** One piece of a chunked upload: raw bytes (application/octet-stream), index from 0. */
  @Put('chunks/:uploadId/:index')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 1500, ttl: 60_000 } })
  putChunk(
    @CurrentUser() user: AuthenticatedUser,
    @Param('uploadId', UuidPipe) uploadId: string,
    @Param('index') index: string,
    @Req() req: Request,
  ) {
    const body: unknown = req.body;
    if (!Buffer.isBuffer(body)) throw AppException.badRequest(ErrorCode.VALIDATION_FAILED, 'Expected application/octet-stream');
    this.chunks.put(user.id, uploadId, Number(index), body, this.config.get('MEDIA_MAX_FILE_SIZE_BYTES'));
  }

  /** Joins the pieces sent with putChunk and stores the photo like POST /media/upload. */
  @Post('chunks/:uploadId/complete')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  completeChunks(
    @CurrentUser() user: AuthenticatedUser,
    @Param('uploadId', UuidPipe) uploadId: string,
    @Req() req: Request,
  ) {
    const { count, filename } = (req.body ?? {}) as { count?: unknown; filename?: unknown };
    const buffer = this.chunks.take(user.id, uploadId, Number(count));
    return this.media.upload(user.id, { buffer, originalname: typeof filename === 'string' ? filename : undefined });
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
