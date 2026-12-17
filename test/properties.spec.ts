import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import * as fc from 'fast-check';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/main.js';

const ALL_STUDENT_IDS = Array.from(
  { length: 15 },
  (_, i) => `ST${String(i + 1).padStart(3, '0')}`,
);
const ALLOWED_ERROR_CODES = new Set([
  'forbidden',
  'not_found',
  'invalid_request',
  'needs_clarification',
]);

describe('Phase F3.1 — Property-based tests (fast-check)', () => {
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

  it('no cross-tenant leak: unauthorized student_ids always return ok:false + not_found across all student-scoped tools', async () => {
    const callers = [
      { caller_id: 'ST001', role: 'teen' as const, allowed: new Set(['ST001']) },
      { caller_id: 'P004', role: 'parent' as const, allowed: new Set(['ST005', 'ST006']) },
      {
        caller_id: 'C01',
        role: 'coach' as const,
        allowed: new Set(['ST001', 'ST002', 'ST005', 'ST008', 'ST012']),
      },
    ];

    const studentScopedTools = [
      { name: 'get_roadmap', buildArgs: (sid: string) => ({ student_id: sid }) },
      { name: 'list_sessions', buildArgs: (sid: string) => ({ student_id: sid }) },
      { name: 'get_progress', buildArgs: (sid: string) => ({ student_id: sid }) },
      {
        name: 'escalate_to_coach',
        buildArgs: (sid: string) => ({ student_id: sid, reason: 'r', summary: 's' }),
      },
      { name: 'log_feedback', buildArgs: (sid: string) => ({ student_id: sid, text: 't' }) },
    ];

    for (const caller of callers) {
      const disallowed = [...ALL_STUDENT_IDS.filter((id) => !caller.allowed.has(id)), 'ST999'];
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom(...disallowed),
          fc.constantFrom(...studentScopedTools),
          async (studentId, tool) => {
            const res = await request(app.getHttpServer())
              .post(`/tools/${tool.name}`)
              .send({
                caller_id: caller.caller_id,
                role: caller.role,
                args: tool.buildArgs(studentId),
              });
            expect(res.body.ok).toBe(false);
            expect(res.body.error.code).toBe('not_found');
          },
        ),
        { numRuns: 30 },
      );
    }
  });

  it('envelope totality: any tool name and arbitrary args always return a valid envelope without stack traces', async () => {
    const toolNames = [
      'list_students',
      'get_roadmap',
      'list_sessions',
      'get_progress',
      'search_faqs',
      'reschedule_session',
      'escalate_to_coach',
      'log_feedback',
      'unknown_tool',
    ];

    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...toolNames),
        fc.dictionary(fc.string({ maxLength: 12 }), fc.oneof(fc.string(), fc.integer(), fc.boolean())),
        async (toolName, args) => {
          const res = await request(app.getHttpServer())
            .post(`/tools/${toolName}`)
            .send({ caller_id: 'C01', role: 'coach', args });

          if (res.body.ok === true) {
            expect(res.body).toHaveProperty('data');
            expect(res.body).not.toHaveProperty('error');
          } else {
            expect(res.body.ok).toBe(false);
            expect(ALLOWED_ERROR_CODES.has(res.body.error?.code)).toBe(true);
            expect(typeof res.body.error?.message).toBe('string');
            expect(JSON.stringify(res.body)).not.toContain('at ');
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});
