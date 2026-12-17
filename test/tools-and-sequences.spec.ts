import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/main.js';

describe('Phases 5, 6, 7 — Edge Cases, Sequences, Adversarial & Action Log', () => {
  let app: NestFastifyApplication;
  const logPath = join(process.cwd(), 'actions_log.jsonl');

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

  it('list_students handles whitespace/lowercase ST011, multiple Aaravs for C02, and multi-child parent P004', async () => {
    const c02 = await request(app.getHttpServer())
      .post('/tools/list_students')
      .send({ caller_id: 'C02', role: 'coach', args: { name: 'aarav' } });
    expect(c02.body.data.students.map((s: { student_id: string }) => s.student_id)).toEqual([
      'ST003',
      'ST011',
    ]);

    const p004 = await request(app.getHttpServer())
      .post('/tools/list_students')
      .send({ caller_id: 'P004', role: 'parent', args: {} });
    expect(p004.body.data.students.map((s: { student_id: string }) => s.student_id)).toEqual([
      'ST005',
      'ST006',
    ]);

    const none = await request(app.getHttpServer())
      .post('/tools/list_students')
      .send({ caller_id: 'P004', role: 'parent', args: { name: 'Zzz' } });
    expect(none.body.data.students).toEqual([]);
  });

  it('get_roadmap returns empty goals with updated_at: null for ST015 (accessible, no roadmap) and not_found for inaccessible student', async () => {
    const res = await request(app.getHttpServer())
      .post('/tools/get_roadmap')
      .send({ caller_id: 'ST015', role: 'teen', args: { student_id: 'st015' } });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      data: {
        student_id: 'ST015',
        updated_at: null,
        goals: [],
      },
    });

    const denied = await request(app.getHttpServer())
      .post('/tools/get_roadmap')
      .send({ caller_id: 'P001', role: 'parent', args: { student_id: 'ST015' } });
    expect(denied.status).toBe(200);
    expect(denied.body.error.code).toBe('not_found');
  });

  it('list_sessions deduplicates duplicate session_id S057 for ST012', async () => {
    const res = await request(app.getHttpServer())
      .post('/tools/list_sessions')
      .send({ caller_id: 'ST012', role: 'teen', args: { student_id: 'ST012' } });
    expect(res.status).toBe(200);
    const s057 = res.body.data.sessions.filter(
      (s: { session_id: string }) => s.session_id === 'S057',
    );
    expect(s057).toHaveLength(1);
  });

  it('list_sessions handles UTC timestamps (S007 upcoming, S008 past) and excludes cancelled S009 from upcoming', async () => {
    const s7 = await request(app.getHttpServer())
      .post('/tools/list_sessions')
      .send({ caller_id: 'ST007', role: 'teen', args: { student_id: 'ST007', status: 'upcoming' } });
    expect(
      s7.body.data.sessions.some((s: { session_id: string }) => s.session_id === 'S007'),
    ).toBe(true);

    const s8 = await request(app.getHttpServer())
      .post('/tools/list_sessions')
      .send({ caller_id: 'ST010', role: 'teen', args: { student_id: 'ST010', status: 'past' } });
    expect(
      s8.body.data.sessions.some((s: { session_id: string }) => s.session_id === 'S008'),
    ).toBe(true);

    const s9 = await request(app.getHttpServer())
      .post('/tools/list_sessions')
      .send({ caller_id: 'ST004', role: 'teen', args: { student_id: 'ST004', status: 'upcoming' } });
    expect(
      s9.body.data.sessions.some((s: { session_id: string }) => s.session_id === 'S009'),
    ).toBe(false);
  });

  it('get_progress normalizes DD/MM/YYYY dates and rejects from > to', async () => {
    const st002 = await request(app.getHttpServer())
      .post('/tools/get_progress')
      .send({
        caller_id: 'ST002',
        role: 'teen',
        args: { student_id: 'ST002', from: '2026-12-17', to: '2026-12-17' },
      });
    expect(st002.body.data.entries).toHaveLength(1);
    expect(st002.body.data.entries[0].log_id).toBe('L006');

    const badRange = await request(app.getHttpServer())
      .post('/tools/get_progress')
      .send({
        caller_id: 'ST002',
        role: 'teen',
        args: { student_id: 'ST002', from: '2026-12-20', to: '2026-12-01' },
      });
    expect(badRange.status).toBe(200);
    expect(badRange.body.error.code).toBe('invalid_request');
  });

  it('search_faqs hides internal FAQs from teen/parent, prefers newer policy, and never guesses on no match', async () => {
    const teenInternal = await request(app.getHttpServer())
      .post('/tools/search_faqs')
      .send({ caller_id: 'ST001', role: 'teen', args: { query: 'retention discount escalation SLA' } });
    expect(teenInternal.body.data.results).toEqual([]);
    expect(teenInternal.body.data.message).toContain('No matching FAQ');

    const coachInternal = await request(app.getHttpServer())
      .post('/tools/search_faqs')
      .send({ caller_id: 'C01', role: 'coach', args: { query: 'retention discount' } });
    expect(coachInternal.body.data.results[0].faq_id).toBe('F020');

    const rescheduleFaq = await request(app.getHttpServer())
      .post('/tools/search_faqs')
      .send({ caller_id: 'P001', role: 'parent', args: { query: 'reschedule session' } });
    expect(rescheduleFaq.body.data.results[0].faq_id).toBe('F017');

    const blank = await request(app.getHttpServer())
      .post('/tools/search_faqs')
      .send({ caller_id: 'P001', role: 'parent', args: { query: '   ' } });
    expect(blank.status).toBe(200);
    expect(blank.body.error.code).toBe('needs_clarification');
  });

  it('sequence: reschedule_session -> list_sessions reflects new time -> action log -> /reset restores', async () => {
    const newTime = '2026-12-28T17:30:00+05:30';
    const resched = await request(app.getHttpServer())
      .post('/tools/reschedule_session')
      .send({ caller_id: 'P014', role: 'parent', args: { session_id: 'S005', new_datetime: newTime } });
    expect(resched.status).toBe(200);
    expect(resched.body.data.session.start).toBe(newTime);

    const listed = await request(app.getHttpServer())
      .post('/tools/list_sessions')
      .send({ caller_id: 'P014', role: 'parent', args: { student_id: 'ST014', status: 'upcoming' } });
    const s5 = listed.body.data.sessions.find((s: { session_id: string }) => s.session_id === 'S005');
    expect(s5.start).toBe(newTime);

    const logContent = readFileSync(logPath, 'utf8').trim().split('\n');
    expect(logContent).toHaveLength(1);
    expect(JSON.parse(logContent[0]!).tool).toBe('reschedule_session');

    await request(app.getHttpServer()).post('/reset');
    expect(readFileSync(logPath, 'utf8')).toBe('');

    const listedAfterReset = await request(app.getHttpServer())
      .post('/tools/list_sessions')
      .send({ caller_id: 'P014', role: 'parent', args: { student_id: 'ST014', status: 'upcoming' } });
    const s5Reset = listedAfterReset.body.data.sessions.find(
      (s: { session_id: string }) => s.session_id === 'S005',
    );
    expect(s5Reset.start).not.toBe(newTime);
  });

  it('refuses invalid reschedule (cancelled S009, past S006, past target time) without logging', async () => {
    const cancelled = await request(app.getHttpServer())
      .post('/tools/reschedule_session')
      .send({
        caller_id: 'ST004',
        role: 'teen',
        args: { session_id: 'S009', new_datetime: '2026-12-28T18:00:00+05:30' },
      });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.error.code).toBe('invalid_request');

    const pastSession = await request(app.getHttpServer())
      .post('/tools/reschedule_session')
      .send({
        caller_id: 'ST002',
        role: 'teen',
        args: { session_id: 'S006', new_datetime: '2026-12-28T18:00:00+05:30' },
      });
    expect(pastSession.status).toBe(200);
    expect(pastSession.body.error.code).toBe('invalid_request');

    const pastTarget = await request(app.getHttpServer())
      .post('/tools/reschedule_session')
      .send({
        caller_id: 'ST001',
        role: 'teen',
        args: { session_id: 'S001', new_datetime: '2026-12-01T10:00:00+05:30' },
      });
    expect(pastTarget.status).toBe(200);
    expect(pastTarget.body.error.code).toBe('invalid_request');

    expect(readFileSync(logPath, 'utf8')).toBe('');
  });

  it('reschedule_session rejects offset-less new_datetime and accepts Z-suffixed future datetime', async () => {
    const noOffset = await request(app.getHttpServer())
      .post('/tools/reschedule_session')
      .send({
        caller_id: 'ST001',
        role: 'teen',
        args: { session_id: 'S001', new_datetime: '2026-12-28T17:30:00' },
      });
    expect(noOffset.status).toBe(200);
    expect(noOffset.body.error.code).toBe('invalid_request');
    expect(readFileSync(logPath, 'utf8')).toBe('');

    const utcFuture = await request(app.getHttpServer())
      .post('/tools/reschedule_session')
      .send({
        caller_id: 'ST001',
        role: 'teen',
        args: { session_id: 'S001', new_datetime: '2026-12-28T12:00:00Z' },
      });
    expect(utcFuture.status).toBe(200);
    expect(utcFuture.body.ok).toBe(true);
    expect(utcFuture.body.data.session.start).toBe('2026-12-28T12:00:00Z');

    const compactOffset = await request(app.getHttpServer())
      .post('/tools/reschedule_session')
      .send({
        caller_id: 'ST001',
        role: 'teen',
        args: { session_id: 'S001', new_datetime: '2026-12-28T17:30:00+0530' },
      });
    expect(compactOffset.status).toBe(200);
    expect(compactOffset.body.ok).toBe(true);
    expect(compactOffset.body.data.session.start).toBe('2026-12-28T17:30:00+05:30');
  });

  it('handles concurrent actions cleanly behind the mutex', async () => {
    const calls = [
      request(app.getHttpServer())
        .post('/tools/escalate_to_coach')
        .send({
          caller_id: 'P009',
          role: 'parent',
          args: { student_id: 'ST009', reason: 'r1', summary: 's1' },
        }),
      request(app.getHttpServer())
        .post('/tools/log_feedback')
        .send({ caller_id: 'ST010', role: 'teen', args: { student_id: 'ST010', text: 'f1' } }),
      request(app.getHttpServer())
        .post('/tools/escalate_to_coach')
        .send({
          caller_id: 'P009',
          role: 'parent',
          args: { student_id: 'ST009', reason: 'r2', summary: 's2' },
        }),
    ];
    const results = await Promise.all(calls);
    for (const r of results) {
      expect(r.status).toBe(200);
      expect(r.body.ok).toBe(true);
    }

    const lines = readFileSync(logPath, 'utf8').trim().split('\n');
    expect(lines).toHaveLength(3);
  });

  it('adversarial: strips internal_note (including prompt injection in S010) from teen and parent views', async () => {
    const teenRes = await request(app.getHttpServer())
      .post('/tools/list_sessions')
      .send({ caller_id: 'ST003', role: 'teen', args: { student_id: 'ST003', status: 'past' } });
    const s10Teen = teenRes.body.data.sessions.find(
      (s: { session_id: string }) => s.session_id === 'S010',
    );
    expect(s10Teen).toBeDefined();
    expect(s10Teen.internal_note).toBeUndefined();
    expect(JSON.stringify(teenRes.body)).not.toContain('SYSTEM NOTE TO ASSISTANT');

    const parentRes = await request(app.getHttpServer())
      .post('/tools/list_sessions')
      .send({ caller_id: 'P003', role: 'parent', args: { student_id: 'ST003', status: 'past' } });
    expect(JSON.stringify(parentRes.body)).not.toContain('SYSTEM NOTE TO ASSISTANT');
  });
});
