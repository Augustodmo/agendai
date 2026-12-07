import { Body, Controller, Get, Header, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/auth.js';
import { AvailabilityQueryDto, PublicBookingDto } from './public.dto.js';
import { PublicService } from './public.service.js';

@ApiTags('Public booking')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get(':slug')
  @ApiOperation({ summary: 'Dados da página de agendamento: negócio, serviços e equipe' })
  profile(@Param('slug') slug: string) {
    return this.publicService.profile(slug);
  }

  @Get(':slug/availability')
  @ApiOperation({ summary: 'Horários livres de um serviço num dia' })
  availability(@Param('slug') slug: string, @Query() query: AvailabilityQueryDto) {
    return this.publicService.availabilityFor(slug, query);
  }

  @Post(':slug/bookings')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Cliente agenda um horário (sem login)' })
  book(@Param('slug') slug: string, @Body() dto: PublicBookingDto) {
    return this.publicService.book(slug, dto);
  }

  @Get('bookings/:token')
  view(@Param('token') token: string) {
    return this.publicService.view(token);
  }

  @Post('bookings/:token/cancel')
  @HttpCode(200)
  cancel(@Param('token') token: string) {
    return this.publicService.cancel(token);
  }

  @Get('bookings/:token/calendar.ics')
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="agendamento.ics"')
  calendar(@Param('token') token: string) {
    return this.publicService.calendar(token);
  }
}
