import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

/** Errors the API returns on purpose, with a stable code the frontend can switch on. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static badRequest(code: string, message: string) {
    return new AppError(400, code, message);
  }

  static unauthorized(code: string, message: string) {
    return new AppError(401, code, message);
  }

  static forbidden(message = 'Você não tem permissão para fazer isso.') {
    return new AppError(403, 'forbidden', message);
  }

  static notFound(what: string) {
    return new AppError(404, 'not_found', `${what} não encontrado.`);
  }

  static conflict(code: string, message: string) {
    return new AppError(409, code, message);
  }
}

export interface ErrorBody {
  error: { code: string; message: string; details?: string[] };
}

export function toErrorBody(exception: unknown): { status: number; body: ErrorBody } {
  if (exception instanceof AppError) {
    return {
      status: exception.status,
      body: { error: { code: exception.code, message: exception.message } },
    };
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();
    const message =
      typeof response === 'object' && response !== null && 'message' in response
        ? (response as { message: unknown }).message
        : exception.message;

    if (status === HttpStatus.BAD_REQUEST && Array.isArray(message)) {
      return {
        status,
        body: {
          error: {
            code: 'validation_failed',
            message: 'Alguns campos estão inválidos.',
            details: message.map(String),
          },
        },
      };
    }
    if (status === HttpStatus.TOO_MANY_REQUESTS) {
      return {
        status,
        body: { error: { code: 'rate_limited', message: 'Muitas tentativas. Aguarde um pouco.' } },
      };
    }
    if (status < 500) {
      return { status, body: { error: { code: 'bad_request', message: String(message) } } };
    }
  }

  return {
    status: 500,
    body: { error: { code: 'internal_error', message: 'Algo deu errado do nosso lado.' } },
  };
}

@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('AppExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const { status, body } = toErrorBody(exception);
    if (status >= 500) this.logger.error({ err: exception }, 'Unhandled error');
    res.status(status).json(body);
  }
}

/** Postgres error codes we turn into meaningful answers. */
export const PG = {
  UNIQUE_VIOLATION: '23505',
  EXCLUSION_VIOLATION: '23P01',
} as const;

export function pgCode(error: unknown): string | undefined {
  const driverError = (error as { driverError?: { code?: string } })?.driverError;
  return driverError?.code ?? (error as { code?: string })?.code;
}
