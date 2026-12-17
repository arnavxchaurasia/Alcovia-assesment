import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AuthorizationService } from '../src/application/authz/authorization.service.js';
import { ToolRegistry } from '../src/application/tools/tool-registry.js';
import type { ToolDefinition } from '../src/application/tools/tool.types.js';
import { FixedClock } from '../src/infrastructure/clock/fixed-clock.js';
import {
  InMemoryActionRepository,
  InMemoryCoachRepository,
  InMemoryFaqRepository,
  InMemoryParentRepository,
  InMemoryProgressRepository,
  InMemoryRoadmapRepository,
  InMemorySessionRepository,
  InMemoryStudentRepository,
} from '../src/infrastructure/data/in-memory-repos.js';
import { loadDataset } from '../src/infrastructure/data/loader.js';
import { SnapshotStore } from '../src/infrastructure/data/snapshot.js';
import { SequentialIdGenerator } from '../src/infrastructure/ids/sequential-id-generator.js';
import { ActionLogService } from '../src/infrastructure/log/action-log.service.js';
import { createApp } from '../src/main.js';
import { join } from 'node:path';

describe('Phase 3 — Tool Registry, GET /tools, POST /reset', () => {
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

  it('Invariant I1: refuses to register a tool without requiredAccess', () => {
    const store = new SnapshotStore(loadDataset(join(process.cwd(), 'data')));
    const students = new InMemoryStudentRepository(store);
    const parents = new InMemoryParentRepository(store);
    const coaches = new InMemoryCoachRepository(store);
    const authz = new AuthorizationService(students, parents, coaches);

    const badTool = {
      name: 'unsafe_tool',
      description: 'missing access policy',
      argsSchema: z.object({}).strict(),
      handler: () => ({}),
    } as unknown as ToolDefinition;

    expect(
      () =>
        new ToolRegistry(
          [badTool],
          new FixedClock(store.getActive().meta.now),
          new SequentialIdGenerator(),
          authz,
          new ActionLogService(),
          students,
          parents,
          coaches,
          new InMemoryRoadmapRepository(store),
          new InMemorySessionRepository(store),
          new InMemoryProgressRepository(store),
          new InMemoryFaqRepository(store),
          new InMemoryActionRepository(store),
        ),
    ).toThrow(/Invariant I1/);

    const validTool: ToolDefinition = {
      name: 'ok_tool',
      description: 'valid tool',
      argsSchema: z.object({}).strict(),
      requiredAccess: { kind: 'authenticated' },
      handler: () => ({}),
    };
    const registry = new ToolRegistry(
      [validTool],
      new FixedClock(store.getActive().meta.now),
      new SequentialIdGenerator(),
      authz,
      new ActionLogService(),
      students,
      parents,
      coaches,
      new InMemoryRoadmapRepository(store),
      new InMemorySessionRepository(store),
      new InMemoryProgressRepository(store),
      new InMemoryFaqRepository(store),
      new InMemoryActionRepository(store),
    );
    expect(() => registry.register(validTool)).toThrow(/Duplicate tool/);
    expect(() => registry.register(badTool)).toThrow(/Invariant I1/);

    // Simulate a tool missing requiredAccess bypassing register() before onModuleInit()
    const internalMap = (registry as unknown as { tools: Map<string, ToolDefinition> }).tools;
    internalMap.set('sneaky', badTool);
    expect(() => registry.onModuleInit()).toThrow(/Invariant I1/);
  });

  it('GET /tools returns all 8 tools with descriptions and JSON schemas', async () => {
    const res = await request(app.getHttpServer()).get('/tools');
    expect(res.status).toBe(200);
    expect(res.body.tools).toHaveLength(8);

    const names = res.body.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual([
      'list_students',
      'get_roadmap',
      'list_sessions',
      'get_progress',
      'search_faqs',
      'reschedule_session',
      'escalate_to_coach',
      'log_feedback',
    ]);

    for (const tool of res.body.tools) {
      expect(typeof tool.description).toBe('string');
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.schema).toMatchObject({ type: 'object' });
    }
  });

  it('POST /tools/unknown_tool returns HTTP 200 with not_found', async () => {
    const res = await request(app.getHttpServer())
      .post('/tools/nonexistent_tool')
      .send({ caller_id: 'P001', role: 'parent', args: {} });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: false,
      error: { code: 'not_found', message: 'Unknown tool "nonexistent_tool".' },
    });
  });

  it('rejects malformed envelope and unknown args keys with invalid_request', async () => {
    const badEnvelope = await request(app.getHttpServer())
      .post('/tools/list_students')
      .send({ caller_id: '', role: 'admin', args: {} });
    expect(badEnvelope.status).toBe(200);
    expect(badEnvelope.body.ok).toBe(false);
    expect(badEnvelope.body.error.code).toBe('invalid_request');

    const extraArg = await request(app.getHttpServer())
      .post('/tools/list_students')
      .send({ caller_id: 'P001', role: 'parent', args: { hack: true } });
    expect(extraArg.status).toBe(200);
    expect(extraArg.body.ok).toBe(false);
    expect(extraArg.body.error.code).toBe('invalid_request');
  });
});
