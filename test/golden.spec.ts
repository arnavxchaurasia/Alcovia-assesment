import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/main.js';

interface SampleCall {
  tool: string;
  request: {
    caller_id: string;
    role: string;
    args: Record<string, unknown>;
  };
  response: {
    ok: boolean;
    data: Record<string, unknown>;
  };
}

const sampleCalls = JSON.parse(
  readFileSync(join(process.cwd(), 'data', 'sample_calls.json'), 'utf8'),
) as SampleCall[];

describe('Phase 7 — Golden Tests (data/sample_calls.json)', () => {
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

  for (const sample of sampleCalls) {
    it(`matches sample_calls.json for ${sample.tool}`, async () => {
      const res = await request(app.getHttpServer())
        .post(`/tools/${sample.tool}`)
        .send(sample.request);

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(sample.response.ok);

      if (sample.tool === 'search_faqs') {
        const expectedFirst = (sample.response.data['results'] as Array<{ faq_id: string }>)[0];
        const actualFirst = (res.body.data.results as Array<{ faq_id: string }>)[0];
        expect(actualFirst?.faq_id).toBe(expectedFirst?.faq_id);
      } else {
        expect(res.body).toEqual(sample.response);
      }
    });
  }
});
