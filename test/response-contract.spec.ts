import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/main.js';

describe('Phase G1 — Response Contract (HTTP 200 for all well-formed tool calls)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await request(app.getHttpServer()).post('/reset');
  });

  it('returns HTTP 200 with ok:false and not_found for inaccessible student', async () => {
    const res = await request(app.getHttpServer())
      .post('/tools/get_roadmap')
      .send({ caller_id: 'ST001', role: 'teen', args: { student_id: 'ST002' } });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('not_found');
  });

  it('returns HTTP 200 with ok:false and invalid_request for offset-less new_datetime', async () => {
    const res = await request(app.getHttpServer())
      .post('/tools/reschedule_session')
      .send({
        caller_id: 'ST001',
        role: 'teen',
        args: { session_id: 'S001', new_datetime: '2026-12-28T17:30:00' },
      });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('invalid_request');
  });

  it('returns HTTP 200 with ok:false and invalid_request for malformed JSON body', async () => {
    const res = await request(app.getHttpServer())
      .post('/tools/list_students')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('invalid_request');
  });

  it('returns HTTP 200 with ok:false and not_found for unknown tool', async () => {
    const res = await request(app.getHttpServer())
      .post('/tools/does_not_exist')
      .send({ caller_id: 'P001', role: 'parent', args: {} });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('not_found');
  });
});
