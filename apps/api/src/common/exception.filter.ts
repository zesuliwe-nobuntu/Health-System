
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';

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

    const body: any =
      exception instanceof HttpException
        ? exception.getResponse()
        : { code: 'INTERNAL', message: 'Internal error' };

    if (exception instanceof Error) {
      this.logger.error(
        `${req.method} ${req.url} -> ${status} reqId=${requestId}: ${exception.message}`,
        exception.stack,
      );
    } else {
      this.logger.error(
        `${req.method} ${req.url} -> ${status} reqId=${requestId}: ${String(exception)}`,
      );
    }

    res.status(status).json({
      error: {
        code: body?.code ?? 'ERROR',
        message: typeof body === 'string' ? body : body?.message,
        details: body?.details,
        requestId,
      },
    });
  }
}
