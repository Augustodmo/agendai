import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';
import { Auth, type AuthContext } from '../../common/auth.js';
import { DashboardService } from './dashboard.service.js';

class SummaryQuery {
  @ApiPropertyOptional({ example: '2026-11-03' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
}

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  summary(@Auth() auth: AuthContext, @Query() query: SummaryQuery) {
    return this.dashboard.summary(auth.organizationId, query.date);
  }
}
