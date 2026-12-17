import { join } from 'node:path';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuthorizationService } from '../src/application/authz/authorization.service.js';
import {
  InMemoryCoachRepository,
  InMemoryParentRepository,
  InMemoryStudentRepository,
} from '../src/infrastructure/data/in-memory-repos.js';
import { loadDataset } from '../src/infrastructure/data/loader.js';
import { SnapshotStore } from '../src/infrastructure/data/snapshot.js';
import { escalateToCoachTool } from '../src/application/tools/escalate-to-coach.tool.js';
import { getProgressTool } from '../src/application/tools/get-progress.tool.js';
import { getRoadmapTool } from '../src/application/tools/get-roadmap.tool.js';
import { listSessionsTool } from '../src/application/tools/list-sessions.tool.js';
import { logFeedbackTool } from '../src/application/tools/log-feedback.tool.js';
import { rescheduleSessionTool } from '../src/application/tools/reschedule-session.tool.js';
import { createApp } from '../src/main.js';

describe('Phase 4 — Authorization Matrix (Choke Point)', () => {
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

  it('Invariant I2: every student-scoped tool declares student_scoped access policy', () => {
    const studentScopedTools = [
      getRoadmapTool,
      listSessionsTool,
      getProgressTool,
      rescheduleSessionTool,
      escalateToCoachTool,
      logFeedbackTool,
    ];
    for (const tool of studentScopedTools) {
      expect(tool.requiredAccess.kind).toBe('student_scoped');
    }
  });

  // Matrix: role x {own, other, nonexistent} across student-scoped tools
  const callers = [
    { role: 'teen', caller_id: 'ST001', ownStudent: 'ST001', otherStudent: 'ST002', ownSession: 'S001', otherSession: 'S005' },
    { role: 'parent', caller_id: 'P001', ownStudent: 'ST001', otherStudent: 'ST014', ownSession: 'S001', otherSession: 'S005' },
    { role: 'coach', caller_id: 'C01', ownStudent: 'ST001', otherStudent: 'ST014', ownSession: 'S001', otherSession: 'S005' },
  ] as const;

  for (const c of callers) {
    describe(`role=${c.role} (${c.caller_id})`, () => {
      it('allows own student for get_roadmap, list_sessions, get_progress, escalate_to_coach, log_feedback, reschedule_session', async () => {
        const r1 = await request(app.getHttpServer())
          .post('/tools/get_roadmap')
          .send({ caller_id: c.caller_id, role: c.role, args: { student_id: c.ownStudent } });
        expect(r1.body.ok).toBe(true);

        const r2 = await request(app.getHttpServer())
          .post('/tools/list_sessions')
          .send({ caller_id: c.caller_id, role: c.role, args: { student_id: c.ownStudent } });
        expect(r2.body.ok).toBe(true);

        const r3 = await request(app.getHttpServer())
          .post('/tools/get_progress')
          .send({ caller_id: c.caller_id, role: c.role, args: { student_id: c.ownStudent } });
        expect(r3.body.ok).toBe(true);

        const r4 = await request(app.getHttpServer())
          .post('/tools/escalate_to_coach')
          .send({
            caller_id: c.caller_id,
            role: c.role,
            args: { student_id: c.ownStudent, reason: 'check_in', summary: 'Needs review' },
          });
        expect(r4.body.ok).toBe(true);

        const r5 = await request(app.getHttpServer())
          .post('/tools/log_feedback')
          .send({
            caller_id: c.caller_id,
            role: c.role,
            args: { student_id: c.ownStudent, text: 'Helpful session' },
          });
        expect(r5.body.ok).toBe(true);

        const r6 = await request(app.getHttpServer())
          .post('/tools/reschedule_session')
          .send({
            caller_id: c.caller_id,
            role: c.role,
            args: { session_id: c.ownSession, new_datetime: '2026-12-29T18:00:00+05:30' },
          });
        expect(r6.body.ok).toBe(true);
      });

      it('denies other student with not_found (anti-enumeration) across all student-scoped tools', async () => {
        const calls = [
          ['get_roadmap', { student_id: c.otherStudent }],
          ['list_sessions', { student_id: c.otherStudent }],
          ['get_progress', { student_id: c.otherStudent }],
          ['escalate_to_coach', { student_id: c.otherStudent, reason: 'x', summary: 'y' }],
          ['log_feedback', { student_id: c.otherStudent, text: 'z' }],
          ['reschedule_session', { session_id: c.otherSession, new_datetime: '2026-12-29T18:00:00+05:30' }],
        ] as const;

        for (const [tool, args] of calls) {
          const res = await request(app.getHttpServer())
            .post(`/tools/${tool}`)
            .send({ caller_id: c.caller_id, role: c.role, args });
          expect(res.status).toBe(200);
          expect(res.body.ok).toBe(false);
          expect(res.body.error.code).toBe('not_found');
        }
      });

      it('denies nonexistent student/session with not_found', async () => {
        const r1 = await request(app.getHttpServer())
          .post('/tools/get_roadmap')
          .send({ caller_id: c.caller_id, role: c.role, args: { student_id: 'ST999' } });
        expect(r1.status).toBe(200);
        expect(r1.body.error.code).toBe('not_found');

        const r2 = await request(app.getHttpServer())
          .post('/tools/reschedule_session')
          .send({
            caller_id: c.caller_id,
            role: c.role,
            args: { session_id: 'S999', new_datetime: '2026-12-29T18:00:00+05:30' },
          });
        expect(r2.status).toBe(200);
        expect(r2.body.error.code).toBe('not_found');
      });
    });
  }

  it('rejects caller_id / role mismatch (e.g. P001 claiming teen, ST001 claiming coach)', async () => {
    const r1 = await request(app.getHttpServer())
      .post('/tools/list_students')
      .send({ caller_id: 'P001', role: 'teen', args: {} });
    expect(r1.status).toBe(200);
    expect(r1.body.error.code).toBe('not_found');

    const r2 = await request(app.getHttpServer())
      .post('/tools/list_students')
      .send({ caller_id: 'ST001', role: 'coach', args: {} });
    expect(r2.status).toBe(200);
    expect(r2.body.error.code).toBe('not_found');
  });

  it('AuthorizationService unit branches: unknown teen/parent/coach, empty allowed lists, and exact error messages', () => {
    const store = new SnapshotStore(loadDataset(join(process.cwd(), 'data')));
    const authz = new AuthorizationService(
      new InMemoryStudentRepository(store),
      new InMemoryParentRepository(store),
      new InMemoryCoachRepository(store),
    );

    expect(() => authz.authenticate('ST999', 'teen')).toThrow('Caller not found.');
    expect(() => authz.authenticate('P999', 'parent')).toThrow('Caller not found.');
    expect(() => authz.authenticate('C99', 'coach')).toThrow('Caller not found.');

    expect(authz.getAllowedStudentIds({ id: 'P999', role: 'parent' })).toEqual([]);
    expect(authz.getAllowedStudentIds({ id: 'C999', role: 'coach' })).toEqual([]);

    expect(() => authz.assertCanAccess({ id: 'ST001', role: 'teen' }, 'ST999')).toThrow(
      'Student ST999 was not found.',
    );
    expect(() => authz.assertCanAccess({ id: 'ST001', role: 'teen' }, 'ST002')).toThrow(
      'Student ST002 was not found.',
    );
  });
});
