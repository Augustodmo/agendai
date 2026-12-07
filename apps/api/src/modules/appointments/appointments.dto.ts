import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import type { Appointment, AppointmentStatus } from '../../database/entities.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CustomerDto {
  @ApiProperty({ example: 'Maria Oliveira' })
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  name: string;

  @ApiProperty({ example: '(44) 99876-5432' })
  @IsString()
  @MaxLength(30)
  phone: string;

  @ApiPropertyOptional({ example: 'maria@exemplo.com' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() || undefined : value,
  )
  @IsEmail()
  email?: string;
}

export class CreateAppointmentDto {
  @ApiProperty() @IsUUID('4') professionalId: string;
  @ApiProperty() @IsUUID('4') serviceId: string;
  @ApiProperty({ example: '2026-11-03T14:00:00-03:00' }) @IsISO8601() startsAt: string;

  @ApiProperty({ type: CustomerDto })
  @ValidateNested()
  @Type(() => CustomerDto)
  customer: CustomerDto;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) notes?: string;
}

export class ListAppointmentsQuery {
  @ApiProperty({ example: '2026-11-02T00:00:00-03:00' }) @IsISO8601() from: string;
  @ApiProperty({ example: '2026-11-09T00:00:00-03:00' }) @IsISO8601() to: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID('4') professionalId?: string;
}

export const SETTABLE_STATUSES = ['confirmed', 'completed', 'canceled', 'no_show'] as const;

export class UpdateStatusDto {
  @ApiProperty({ enum: SETTABLE_STATUSES })
  @IsIn(SETTABLE_STATUSES)
  status: (typeof SETTABLE_STATUSES)[number];
}

const TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  scheduled: ['confirmed', 'completed', 'canceled', 'no_show'],
  confirmed: ['completed', 'canceled', 'no_show'],
  completed: [],
  canceled: [],
  no_show: [],
};

export function canChangeStatus(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function presentAppointment(appointment: Appointment) {
  return {
    id: appointment.id,
    startsAt: appointment.startsAt,
    endsAt: appointment.endsAt,
    status: appointment.status,
    priceCents: appointment.priceCents,
    notes: appointment.notes,
    source: appointment.source,
    professional: appointment.professional && {
      id: appointment.professional.id,
      name: appointment.professional.name,
      color: appointment.professional.color,
    },
    service: appointment.service && {
      id: appointment.service.id,
      name: appointment.service.name,
      color: appointment.service.color,
      durationMinutes: appointment.service.durationMinutes,
    },
    customer: appointment.customer && {
      id: appointment.customer.id,
      name: appointment.customer.name,
      phone: appointment.customer.phone,
      email: appointment.customer.email,
    },
    createdAt: appointment.createdAt,
  };
}
