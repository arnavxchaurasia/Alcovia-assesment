import { join } from 'node:path';
import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AuthorizationService } from './application/authz/authorization.service.js';
import { escalateToCoachTool } from './application/tools/escalate-to-coach.tool.js';
import { getProgressTool } from './application/tools/get-progress.tool.js';
import { getRoadmapTool } from './application/tools/get-roadmap.tool.js';
import { listSessionsTool } from './application/tools/list-sessions.tool.js';
import { listStudentsTool } from './application/tools/list-students.tool.js';
import { logFeedbackTool } from './application/tools/log-feedback.tool.js';
import { rescheduleSessionTool } from './application/tools/reschedule-session.tool.js';
import { searchFaqsTool } from './application/tools/search-faqs.tool.js';
import { REGISTERED_TOOLS, ToolRegistry } from './application/tools/tool-registry.js';
import type { ToolDefinition } from './application/tools/tool.types.js';
import { CLOCK_PORT } from './domain/ports/clock.port.js';
import { ID_GENERATOR_PORT } from './domain/ports/id-generator.port.js';
import {
  ACTION_REPO,
  COACH_REPO,
  FAQ_REPO,
  PARENT_REPO,
  PROGRESS_REPO,
  ROADMAP_REPO,
  SESSION_REPO,
  STUDENT_REPO,
} from './domain/ports/repositories.port.js';
import { FixedClock } from './infrastructure/clock/fixed-clock.js';
import {
  InMemoryActionRepository,
  InMemoryCoachRepository,
  InMemoryFaqRepository,
  InMemoryParentRepository,
  InMemoryProgressRepository,
  InMemoryRoadmapRepository,
  InMemorySessionRepository,
  InMemoryStudentRepository,
} from './infrastructure/data/in-memory-repos.js';
import { loadDataset } from './infrastructure/data/loader.js';
import { SnapshotStore } from './infrastructure/data/snapshot.js';
import { SequentialIdGenerator } from './infrastructure/ids/sequential-id-generator.js';
import { ActionLogService } from './infrastructure/log/action-log.service.js';
import { HealthController } from './interface/http/health.controller.js';
import { ToolsController } from './interface/http/tools.controller.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env['NODE_ENV'] === 'test' ? 'silent' : 'info',
        redact: {
          paths: [
            'req.body.args.text',
            'req.body.args.summary',
            'req.body.args.reason',
            'req.body.args.name',
            'req.body.args.query',
            'req.headers.authorization',
          ],
          censor: '[REDACTED]',
        },
      },
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: 60000,
          limit: config.get<string>('NODE_ENV') === 'test' ? 1_000_000 : 300,
        },
      ],
    }),
  ],
  controllers: [HealthController, ToolsController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: SnapshotStore,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const dataDir = config.get<string>('DATA_DIR') ?? join(process.cwd(), 'data');
        const dataset = loadDataset(dataDir);
        const store = new SnapshotStore(dataset);
        const dangling = store.getDanglingRefs();
        if (dangling.length > 0) {
          new Logger('Bootstrap').warn(`Detected dangling references: ${dangling.join(', ')}`);
        }
        return store;
      },
    },
    {
      provide: CLOCK_PORT,
      inject: [SnapshotStore],
      useFactory: (store: SnapshotStore) => new FixedClock(store.getActive().meta.now),
    },
    {
      provide: ID_GENERATOR_PORT,
      useClass: SequentialIdGenerator,
    },
    {
      provide: ActionLogService,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const logDir = config.get<string>('LOG_DIR') ?? process.cwd();
        return new ActionLogService(logDir);
      },
    },
    {
      provide: STUDENT_REPO,
      inject: [SnapshotStore],
      useFactory: (store: SnapshotStore) => new InMemoryStudentRepository(store),
    },
    {
      provide: PARENT_REPO,
      inject: [SnapshotStore],
      useFactory: (store: SnapshotStore) => new InMemoryParentRepository(store),
    },
    {
      provide: COACH_REPO,
      inject: [SnapshotStore],
      useFactory: (store: SnapshotStore) => new InMemoryCoachRepository(store),
    },
    {
      provide: ROADMAP_REPO,
      inject: [SnapshotStore],
      useFactory: (store: SnapshotStore) => new InMemoryRoadmapRepository(store),
    },
    {
      provide: SESSION_REPO,
      inject: [SnapshotStore],
      useFactory: (store: SnapshotStore) => new InMemorySessionRepository(store),
    },
    {
      provide: PROGRESS_REPO,
      inject: [SnapshotStore],
      useFactory: (store: SnapshotStore) => new InMemoryProgressRepository(store),
    },
    {
      provide: FAQ_REPO,
      inject: [SnapshotStore],
      useFactory: (store: SnapshotStore) => new InMemoryFaqRepository(store),
    },
    {
      provide: ACTION_REPO,
      inject: [SnapshotStore],
      useFactory: (store: SnapshotStore) => new InMemoryActionRepository(store),
    },
    AuthorizationService,
    {
      provide: REGISTERED_TOOLS,
      useValue: [
        listStudentsTool,
        getRoadmapTool,
        listSessionsTool,
        getProgressTool,
        searchFaqsTool,
        rescheduleSessionTool,
        escalateToCoachTool,
        logFeedbackTool,
      ] satisfies ToolDefinition[],
    },
    ToolRegistry,
  ],
})
export class AppModule {}
