import { Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { paginationSchema, type PaginationQuery } from '@omonat/validation';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { ZodQuery } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @ZodQuery(paginationSchema) query: PaginationQuery) {
    return this.notifications.list(user.id, query);
  }

  @Get('unread-count')
  unread(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.unreadCount(user.id);
  }

  @Patch(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  async read(@CurrentUser() user: AuthenticatedUser, @Param('id', UuidPipe) id: string) {
    await this.notifications.markRead(user.id, id);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  async readAll(@CurrentUser() user: AuthenticatedUser) {
    await this.notifications.markAllRead(user.id);
  }
}
