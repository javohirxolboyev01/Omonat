import { Controller, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { createReportSchema, type CreateReportInput } from '@topdim/validation';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { ZodBody } from '../../common/decorators/zod.decorators';
import type { AuthenticatedUser } from '../../common/types/request-context';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Post()
  @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  create(@CurrentUser() user: AuthenticatedUser, @ZodBody(createReportSchema) body: CreateReportInput) {
    return this.reports.create(user, body);
  }
}
