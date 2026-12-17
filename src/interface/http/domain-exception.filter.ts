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
      void reply.status(200).send({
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
      // Preserve transport-level statuses outside the tool contract (413 payload too large, 404 unmatched route)
      if (status === 413 || status === 404) {
        void reply.status(status).send({
          ok: false,
          error: {
            code: status === 404 ? 'not_found' : 'invalid_request',
            message: exception.message,
          },
        });
        return;
      }

      // Malformed JSON (400) and Throttler (429) return HTTP 200 with envelope error
      void reply.status(200).send({
        ok: false,
        error: {
          code: 'invalid_request',
          message: exception.message,
        },
      });
      return;
    }

    this.logger.error(
      'Unhandled exception',
      exception instanceof Error ? exception.stack : String(exception),
    );

    void reply.status(200).send({
      ok: false,
      error: {
        code: 'invalid_request',
        message: 'An unexpected internal error occurred.',
      },
    });
  }
}
