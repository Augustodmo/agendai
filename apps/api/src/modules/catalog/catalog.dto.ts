import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsHexColor,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateServiceDto {
  @ApiProperty({ example: 'Corte + barba' })
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  name: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) description?: string | null;

  @ApiProperty({ example: 45 })
  @IsInt()
  @Min(5)
  @Max(600)
  durationMinutes: number;

  @ApiProperty({ example: 6500, description: 'Em centavos' })
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  priceCents: number;

  @ApiPropertyOptional({ example: '#9DB4FF' }) @IsOptional() @IsHexColor() color?: string;
}

export class UpdateServiceDto {
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @Length(2, 80) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) description?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(5) @Max(600) durationMinutes?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(10_000_000) priceCents?: number;
  @ApiPropertyOptional() @IsOptional() @IsHexColor() color?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class WorkingHoursDto {
  @ApiProperty({ minimum: 0, maximum: 6, description: '0 = domingo' })
  @IsInt()
  @Min(0)
  @Max(6)
  weekday: number;

  @ApiProperty({ example: 540, description: 'Minutos desde 00:00 (540 = 09:00)' })
  @IsInt()
  @Min(0)
  @Max(1439)
  startMinute: number;

  @ApiProperty({ example: 1080 })
  @IsInt()
  @Min(1)
  @Max(1440)
  endMinute: number;
}

export class CreateProfessionalDto {
  @ApiProperty({ example: 'Rafael Souza' })
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  name: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) bio?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsHexColor() color?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  serviceIds?: string[];

  @ApiPropertyOptional({ type: [WorkingHoursDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => WorkingHoursDto)
  workingHours?: WorkingHoursDto[];
}

export class UpdateProfessionalDto extends PartialType(CreateProfessionalDto) {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class CreateTimeOffDto {
  @ApiProperty() @IsISO8601() startsAt: string;
  @ApiProperty() @IsISO8601() endsAt: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) reason?: string;
}
