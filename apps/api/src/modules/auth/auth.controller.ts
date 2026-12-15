import { Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { refreshTokenSchema, telegramAuthSchema, z, type RefreshTokenInput, type TelegramAuthInput } from '@omonat/validation';
import type { Request } from 'express';
import { Public } from '../../common/decorators/auth.decorators';
import { ZodBody } from '../../common/decorators/zod.decorators';
import { requestMeta } from '../../common/utils/request';
import { AuthService } from './auth.service';

const logoutSchema = z.object({ refreshToken: z.string().max(256).optional() });

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Exchange Telegram Mini App initData for access + refresh tokens. */
  @Public()
  @Post('telegram')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  telegram(@ZodBody(telegramAuthSchema) body: TelegramAuthInput, @Req() req: Request) {
    return this.auth.loginWithTelegram(body.initData, requestMeta(req));
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  refresh(@ZodBody(refreshTokenSchema) body: RefreshTokenInput, @Req() req: Request) {
    return this.auth.refresh(body.refreshToken, requestMeta(req));
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@ZodBody(logoutSchema) body: { refreshToken?: string }) {
    await this.auth.logout(body.refreshToken);
  }
}
