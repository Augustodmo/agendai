import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CustomerDto } from '../appointments/appointments.dto.js';

export class AvailabilityQueryDto {
  @ApiProperty() @IsUUID('4') serviceId: string;

  @ApiProperty({ example: '2026-11-03' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date deve estar no formato AAAA-MM-DD' })
  date: string;

  @ApiPropertyOptional({ description: 'Sem ele, considera qualquer profissional' })
  @IsOptional()
  @IsUUID('4')
  professionalId?: string;
}

export class PublicBookingDto {
  @ApiProperty() @IsUUID('4') serviceId: string;

  @ApiPropertyOptional({ description: 'Sem ele, o sistema escolhe quem estiver livre' })
  @IsOptional()
  @IsUUID('4')
  professionalId?: string;

  @ApiProperty({ example: '2026-11-03T17:00:00.000Z' }) @IsISO8601() startsAt: string;

  @ApiProperty({ type: CustomerDto })
  @ValidateNested()
  @Type(() => CustomerDto)
  customer: CustomerDto;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) notes?: string;
}
