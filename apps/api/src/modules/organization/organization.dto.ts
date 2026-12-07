import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateOrganizationDto {
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @Length(2, 80) name?: string;

  @ApiPropertyOptional({ example: 'barbearia-navalha' })
  @IsOptional()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug deve ter só letras minúsculas, números e hífens',
  })
  @Length(3, 48)
  slug?: string;

  @ApiPropertyOptional({ example: 'America/Sao_Paulo' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) phone?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) address?: string | null;

  @ApiPropertyOptional({ enum: [5, 10, 15, 20, 30, 60] })
  @IsOptional()
  @IsIn([5, 10, 15, 20, 30, 60])
  slotIntervalMinutes?: number;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(10_080) minNoticeMinutes?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(365) bookingWindowDays?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(168) cancellationNoticeHours?: number;
}

export class CreateMemberDto {
  @ApiPropertyOptional() @Transform(trim) @IsString() @Length(2, 80) name: string;

  @ApiPropertyOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  email: string;

  @ApiPropertyOptional() @IsString() @Length(8, 128) password: string;

  @ApiPropertyOptional({ enum: ['admin', 'staff'] })
  @IsIn(['admin', 'staff'])
  role: 'admin' | 'staff';
}
