import type { z, ZodTypeAny } from 'zod';
import type { Clock } from '../../domain/ports/clock.port.js';
import type { IdGenerator } from '../../domain/ports/id-generator.port.js';
import type {
  ActionRepository,
  CoachRepository,
  FaqRepository,
  ParentRepository,
  ProgressRepository,
  RoadmapRepository,
  SessionRepository,
  StudentRepository,
} from '../../domain/ports/repositories.port.js';
import type { Caller } from '../../domain/ports/types.js';
import type { ActionLogService } from '../../infrastructure/log/action-log.service.js';
import type { AuthorizationService } from '../authz/authorization.service.js';

export interface ToolContext {
  caller: Caller;
  resolvedStudentId?: string;
  clock: Clock;
  ids: IdGenerator;
  authz: AuthorizationService;
  actionLog: ActionLogService;
  repos: {
    students: StudentRepository;
    parents: ParentRepository;
    coaches: CoachRepository;
    roadmaps: RoadmapRepository;
    sessions: SessionRepository;
    progress: ProgressRepository;
    faqs: FaqRepository;
    actions: ActionRepository;
  };
}

export type AccessPolicy<TArgs> =
  | { kind: 'authenticated' }
  | { kind: 'scope_filtered' }
  | { kind: 'student_scoped'; resolveStudentId: (ctx: ToolContext, args: TArgs) => string };

export interface ToolDefinition {
  name: string;
  description: string;
  argsSchema: ZodTypeAny;
  requiredAccess: AccessPolicy<unknown>;
  handler: (ctx: ToolContext, args: unknown) => Promise<unknown> | unknown;
}

export function defineTool<TSchema extends ZodTypeAny, TResult = unknown>(def: {
  name: string;
  description: string;
  argsSchema: TSchema;
  requiredAccess: AccessPolicy<z.infer<TSchema>>;
  handler: (ctx: ToolContext, args: z.infer<TSchema>) => Promise<TResult> | TResult;
}): ToolDefinition {
  return def as unknown as ToolDefinition;
}
