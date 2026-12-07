import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, type AuthContext } from '../../common/auth.js';
import {
  CreateAppointmentDto,
  ListAppointmentsQuery,
  UpdateStatusDto,
} from './appointments.dto.js';
import { AppointmentsService } from './appointments.service.js';

@ApiTags('Appointments')
@ApiBearerAuth()
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  @ApiOperation({ summary: 'Agendamentos num intervalo (usado pela agenda semanal)' })
  list(@Auth() auth: AuthContext, @Query() query: ListAppointmentsQuery) {
    return this.appointments.list(auth.organizationId, query);
  }

  @Get(':id')
  get(@Auth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.appointments.get(auth.organizationId, id);
  }

  @Post()
  @ApiOperation({ summary: 'Agendamento feito pelo próprio negócio (telefone, balcão)' })
  create(@Auth() auth: AuthContext, @Body() dto: CreateAppointmentDto) {
    return this.appointments.create(auth.organizationId, dto);
  }

  @Patch(':id/status')
  updateStatus(
    @Auth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.appointments.updateStatus(auth.organizationId, id, dto);
  }
}
