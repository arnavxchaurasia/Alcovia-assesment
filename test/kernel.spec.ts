import { Controller, Get, Module, UseFilters, UseInterceptors } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ForbiddenError,
  InvalidRequestError,
  NeedsClarificationError,
  NotFoundError,
} from '../src/domain/errors/domain-errors.js';
import { FixedClock } from '../src/infrastructure/clock/fixed-clock.js';
import { SequentialIdGenerator } from '../src/infrastructure/ids/sequential-id-generator.js';
import { DomainExceptionFilter } from '../src/interface/http/domain-exception.filter.js';
import { EnvelopeInterceptor } from '../src/interface/http/envelope.interceptor.js';

@Controller('kernel-test')
@UseFilters(DomainExceptionFilter)
@UseInterceptors(EnvelopeInterceptor)
class KernelTestController {
  @Get('ok')
  ok() {
    return { hello: 'world' };
  }

  @Get('forbidden')
  forbidden() {
    throw new ForbiddenError('nope');
  }

  @Get('not-found')
  notFound() {
    throw new NotFoundError('missing');
  }

  @Get('invalid')
  invalid() {
    throw new InvalidRequestError('bad');
  }

  @Get('clarify')
  clarify() {
    throw new NeedsClarificationError('which one');
  }

  @Get('crash')
  crash() {
    throw new Error('sensitive db secret leaked');
  }
}

@Module({ controllers: [KernelTestController] })
class KernelTestModule {}

describe('Phase 2 — Kernel (clock, ids, errors, envelope)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await NestFactory.create<NestFastifyApplication>(
      KernelTestModule,
      new FastifyAdapter(),
      { logger: false },
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('FixedClock returns exact time from meta.json', () => {
    const clock = new FixedClock('2026-12-21T10:00:00+05:30');
    expect(clock.nowIso()).toBe('2026-12-21T10:00:00+05:30');
    expect(clock.nowMs()).toBe(Date.parse('2026-12-21T10:00:00+05:30'));
    expect(clock.now().toISOString()).toBe('2026-12-21T04:30:00.000Z');
  });

  it('SequentialIdGenerator produces deterministic ids and resets cleanly', () => {
    const ids = new SequentialIdGenerator();
    expect(ids.nextTaskId()).toBe('T-0001');
    expect(ids.nextTaskId()).toBe('T-0002');
    expect(ids.nextFeedbackId()).toBe('FB-0001');
    ids.reset();
    expect(ids.nextTaskId()).toBe('T-0001');
    expect(ids.nextFeedbackId()).toBe('FB-0001');
  });

  it('EnvelopeInterceptor wraps handler output in { ok: true, data }', async () => {
    const res = await request(app.getHttpServer()).get('/kernel-test/ok');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, data: { hello: 'world' } });
  });

  it('DomainExceptionFilter maps every DomainError to { ok: false, error }', async () => {
    const cases: Array<[string, number, string, string]> = [
      ['/kernel-test/forbidden', 403, 'forbidden', 'nope'],
      ['/kernel-test/not-found', 404, 'not_found', 'missing'],
      ['/kernel-test/invalid', 400, 'invalid_request', 'bad'],
      ['/kernel-test/clarify', 400, 'needs_clarification', 'which one'],
    ];
    for (const [path, status, code, message] of cases) {
      const res = await request(app.getHttpServer()).get(path);
      expect(res.status).toBe(status);
      expect(res.body).toEqual({ ok: false, error: { code, message } });
    }
  });

  it('DomainExceptionFilter hides stack traces and internal messages on unknown errors', async () => {
    const res = await request(app.getHttpServer()).get('/kernel-test/crash');
    expect(res.status).toBe(500);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.message).not.toContain('sensitive db secret');
  });
});
