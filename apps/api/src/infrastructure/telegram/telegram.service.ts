import { Injectable } from '@nestjs/common';
import { buildDeepLinkParam, type DeepLink } from '@topdim/constants';
import { AppConfig } from '../../config/app-config.service';
import { TelegramBotApiClient, type InlineButton, type TgMessage } from './telegram-bot-api.client';

/** High-level Telegram operations used by business modules (notifications). */
@Injectable()
export class TelegramService {
  constructor(
    private readonly api: TelegramBotApiClient,
    private readonly config: AppConfig,
  ) {}

  /** A button that opens the Mini App at the given deep link. */
  miniAppButton(text: string, link: DeepLink): InlineButton {
    const param = buildDeepLinkParam(link);
    const base = this.config.get('WEB_APP_URL');
    return { text, web_app: { url: param ? `${base}?startapp=${param}` : base } };
  }

  sendMessage(telegramId: bigint, html: string, buttons?: InlineButton[][]): Promise<TgMessage> {
    return this.api.sendMessage(telegramId, html, buttons);
  }
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
