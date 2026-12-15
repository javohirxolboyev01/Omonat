import { Controller, Get, Param, Patch } from '@nestjs/common';
import { updateMeSchema, type UpdateMeInput } from '@omonat/validation';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { ZodBody } from '../../common/decorators/zod.decorators';
import { UuidPipe } from '../../common/pipes/parse-uuid.pipe';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.users.getMe(user.id);
  }

  @Patch('me')
  updateMe(@CurrentUser() user: AuthenticatedUser, @ZodBody(updateMeSchema) body: UpdateMeInput) {
    return this.users.updateMe(user.id, body);
  }

  @Get(':id')
  byId(@Param('id', UuidPipe) id: string) {
    return this.users.getPublicProfile(id);
  }
}
