import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const email = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class SignupDto {
  @ApiProperty({ example: 'Augusto Eduardo' })
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  name: string;

  @ApiProperty({ example: 'Barbearia Navalha' })
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  businessName: string;

  @ApiProperty({ example: 'augusto@navalha.com.br' })
  @Transform(email)
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'uma-senha-forte', minLength: 8 })
  @IsString()
  @Length(8, 128)
  password: string;
}

export class LoginDto {
  @ApiProperty({ example: 'demo@agendai.dev' })
  @Transform(email)
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'agendai123' })
  @IsString()
  @MaxLength(128)
  password: string;
}

export interface SessionResponse {
  accessToken: string;
  expiresIn: number;
  user: { id: string; name: string; email: string; role: string };
  organization: { id: string; name: string; slug: string };
}
