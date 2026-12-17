import {
  ArgumentsHost,
  Catch,
  HttpException,
  Logger,
  type ExceptionFilter,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { DomainError } from '../../domain/errors/domain-errors.js';

@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();

    if (exception instanceof DomainError) {
      void reply.status(exception.httpStatus).send({
        ok: false,
        error: {
          code: exception.code,
          message: exception.message,
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const code = status === 404 ? 'not_found' : status === 403 ? 'forbidden' : 'invalid_request';
      void reply.status(status).send({
        ok: false,
        error: {
          code,
          message: exception.message,
        },
      });
      return;
    }

    this.logger.error(
      'Unhandled exception',
      exception instanceof Error ? exception.stack : String(exception),
    );

    // Unexpected internal errors and HTTP 429s map to invalid_request (spec allows only 4 error codes)
    void reply.status(500).send({
      ok: false,
      error: {
        code: 'invalid_request',
        message: 'An unexpected internal error occurred.',
      },
    });
  }
}
