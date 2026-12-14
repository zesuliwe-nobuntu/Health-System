import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';

interface ErrorEnvelope {
  code: string;
  message: string;
  details?: unknown;
  requestId: string;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse();
    const req = ctx.getRequest();

    const requestId = req.headers['x-request-id'] ?? randomUUID();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    // #2 — never log exception.message / String(exception): they can carry
    // patient data (Prisma echoes field values, user strings may contain
    // names/IDs). Correlate via requestId instead.
    if (exception instanceof Error) {
      this.logger.error(
        `${req.method} ${req.url} -> ${status} reqId=${requestId} name=${exception.name}`,
        exception.stack,
      );
    } else {
      this.logger.error(
        `${req.method} ${req.url} -> ${status} reqId=${requestId} name=${typeof exception}`,
      );
    }

    const envelope = this.toEnvelope(exception, status, requestId);
    res.status(status).json({ error: envelope });
  }

  private toEnvelope(
    exception: unknown,
    status: number,
    requestId: string,
  ): ErrorEnvelope {
    if (!(exception instanceof HttpException)) {
      return { code: 'INTERNAL', message: 'Internal error', requestId };
    }

    const body = exception.getResponse() as
      | string
      | { code?: string; message?: unknown; error?: string; details?: unknown };

    // #3 — ValidationPipe yields { message: string[] }; reshape into envelope.
    if (typeof body === 'object' && body !== null) {
      const message = body.message;
      if (Array.isArray(message)) {
        return {
          code: body.code ?? 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: message,
          requestId,
        };
      }
      return {
        code: body.code ?? this.defaultCodeFor(status),
        message:
          typeof message === 'string'
            ? message
            : (body.error ?? 'Request failed'),
        details: body.details,
        requestId,
      };
    }

    return {
      code: this.defaultCodeFor(status),
      message: typeof body === 'string' ? body : 'Request failed',
      requestId,
    };
  }

  private defaultCodeFor(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'UNPROCESSABLE_ENTITY';
      default:
        return 'ERROR';
    }
  }
}