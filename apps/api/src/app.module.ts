import { Controller, Get, Global, Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { InjectDataSource, TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { DataSource } from 'typeorm';
import { AuthGuard, Public } from './common/auth.js';
import { AppExceptionFilter } from './common/errors.js';
import { ENV, type Env, loadEnv } from './config/env.js';
import { dataSourceOptions } from './database/data-source.js';
import { AppointmentsController } from './modules/appointments/appointments.controller.js';
import { AppointmentsService } from './modules/appointments/appointments.service.js';
import { BookingService } from './modules/appointments/booking.service.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { AvailabilityService } from './modules/availability/availability.service.js';
import {
  ProfessionalsController,
  ServicesController,
} from './modules/catalog/catalog.controller.js';
import { CatalogService } from './modules/catalog/catalog.service.js';
import { DashboardController } from './modules/dashboard/dashboard.controller.js';
import { DashboardService } from './modules/dashboard/dashboard.service.js';
import { MailService } from './modules/notifications/mail.service.js';
import { NotificationsService } from './modules/notifications/notifications.service.js';
import { OrganizationController } from './modules/organization/organization.controller.js';
import { OrganizationService } from './modules/organization/organization.service.js';
import { PublicController } from './modules/public/public.controller.js';
import { PublicService } from './modules/public/public.service.js';

@Controller('health')
class HealthController {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  @Get()
  @Public()
  async health() {
    await this.dataSource.query('select 1');
    return { status: 'ok' };
  }
}

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: () => loadEnv() }],
  exports: [ENV],
})
class ConfigModule {}

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          transport:
            env.NODE_ENV === 'development'
              ? { target: 'pino-pretty', options: { singleLine: true } }
              : undefined,
          redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
          autoLogging: { ignore: (req) => req.url === '/api/health' },
        },
      }),
    }),
    TypeOrmModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => dataSourceOptions(env.DATABASE_URL),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ ttl: 60_000, limit: 300 }],
        skipIf: () => env.NODE_ENV === 'test',
      }),
    }),
    ScheduleModule.forRoot(),
    AuthModule,
  ],
  controllers: [
    HealthController,
    OrganizationController,
    ServicesController,
    ProfessionalsController,
    AppointmentsController,
    DashboardController,
    PublicController,
  ],
  providers: [
    OrganizationService,
    CatalogService,
    AvailabilityService,
    BookingService,
    AppointmentsService,
    DashboardService,
    PublicService,
    MailService,
    NotificationsService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: AppExceptionFilter },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
export class AppModule {}
