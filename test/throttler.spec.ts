import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/main.js';

describe('Phase G3 — Throttler relaxed under NODE_ENV=test', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows 20 rapid /tools/list_students calls without rate-limiting in test mode', async () => {
    const responses = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app.getHttpServer())
          .post('/tools/list_students')
          .send({ caller_id: 'P001', role: 'parent', args: {} }),
      ),
    );
    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    }
  });
});
