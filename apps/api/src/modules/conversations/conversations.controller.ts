import { Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Language } from '@omonat/constants';
import {
  conversationActionSchema,
  createConversationSchema,
  sendMessageSchema,
  sharePhoneSchema,
  type ConversationActionInput,
  type CreateConversationInput,
  type SendMessageInput,
} from '@omonat/validation';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { Lang } from '../../common/decorators/lang.decorator';
import { ZodBody } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { ConversationsService } from './conversations.service';

@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.conversations.list(user);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  create(@CurrentUser() user: AuthenticatedUser, @ZodBody(createConversationSchema) body: CreateConversationInput, @Lang() lang: Language) {
    return this.conversations.create(user, body, lang);
  }

  @Get(':id')
  details(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @Lang() lang: Language) {
    return this.conversations.details(user, id, lang);
  }

  @Post(':id/messages')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  send(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(sendMessageSchema) body: SendMessageInput) {
    return this.conversations.send(user, id, body.body);
  }

  @Post(':id/action')
  @HttpCode(HttpStatus.OK)
  action(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', UuidPipe) id: string,
    @ZodBody(conversationActionSchema) body: ConversationActionInput,
    @Lang() lang: Language,
  ) {
    return this.conversations.action(user, id, body, lang);
  }

  @Post(':id/share-phone')
  @HttpCode(HttpStatus.OK)
  sharePhone(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string, @ZodBody(sharePhoneSchema) body: { share: boolean }, @Lang() lang: Language) {
    return this.conversations.sharePhone(user, id, body.share, lang);
  }
}
