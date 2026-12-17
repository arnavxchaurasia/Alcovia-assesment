import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { InvalidRequestError, NotFoundError } from '../../domain/errors/domain-errors.js';
import { CLOCK_PORT, type Clock } from '../../domain/ports/clock.port.js';
import { ID_GENERATOR_PORT, type IdGenerator } from '../../domain/ports/id-generator.port.js';
import {
  ACTION_REPO,
  COACH_REPO,
  FAQ_REPO,
  PARENT_REPO,
  PROGRESS_REPO,
  ROADMAP_REPO,
  SESSION_REPO,
  STUDENT_REPO,
  type ActionRepository,
  type CoachRepository,
  type FaqRepository,
  type ParentRepository,
  type ProgressRepository,
  type RoadmapRepository,
  type SessionRepository,
  type StudentRepository,
} from '../../domain/ports/repositories.port.js';
import type { Role } from '../../domain/ports/types.js';
import { ActionLogService } from '../../infrastructure/log/action-log.service.js';
import { AuthorizationService } from '../authz/authorization.service.js';
import type { ToolContext, ToolDefinition } from './tool.types.js';

export interface ToolSchemaDescriptor {
  name: string;
  description: string;
  schema: Record<string, unknown>;
}

export const REGISTERED_TOOLS = Symbol('REGISTERED_TOOLS');

@Injectable()
export class ToolRegistry implements OnModuleInit {
  private readonly tools = new Map<string, ToolDefinition>();

  constructor(
    @Inject(REGISTERED_TOOLS) initialTools: ToolDefinition[],
    @Inject(CLOCK_PORT) private readonly clock: Clock,
    @Inject(ID_GENERATOR_PORT) private readonly ids: IdGenerator,
    @Inject(AuthorizationService) private readonly authz: AuthorizationService,
    @Inject(ActionLogService) private readonly actionLog: ActionLogService,
    @Inject(STUDENT_REPO) private readonly students: StudentRepository,
    @Inject(PARENT_REPO) private readonly parents: ParentRepository,
    @Inject(COACH_REPO) private readonly coaches: CoachRepository,
    @Inject(ROADMAP_REPO) private readonly roadmaps: RoadmapRepository,
    @Inject(SESSION_REPO) private readonly sessions: SessionRepository,
    @Inject(PROGRESS_REPO) private readonly progress: ProgressRepository,
    @Inject(FAQ_REPO) private readonly faqs: FaqRepository,
    @Inject(ACTION_REPO) private readonly actions: ActionRepository,
  ) {
    for (const tool of initialTools) {
      this.register(tool);
    }
  }

  onModuleInit(): void {
    // Invariant I1: verify every registered tool has a valid requiredAccess policy
    for (const [name, tool] of this.tools.entries()) {
      if (!tool.requiredAccess) {
        throw new Error(`Invariant I1 violated: tool "${name}" is missing requiredAccess.`);
      }
    }
  }

  register(tool: ToolDefinition): void {
    if (!tool.requiredAccess) {
      throw new Error(`Invariant I1 violated: tool "${tool.name}" must declare requiredAccess.`);
    }
    if (this.tools.has(tool.name)) {
      throw new Error(`Duplicate tool registration: "${tool.name}"`);
    }
    this.tools.set(tool.name, tool);
  }

  listSchemas(): ToolSchemaDescriptor[] {
    return Array.from(this.tools.values()).map((tool) => ({
      name: tool.name,
      description: tool.description,
      schema: zodToJsonSchema(tool.argsSchema, { $refStrategy: 'none' }) as Record<string, unknown>,
    }));
  }

  async dispatch(
    toolName: string,
    callerId: string,
    role: Role,
    rawArgs: Record<string, unknown>,
  ): Promise<unknown> {
    const tool = this.tools.get(toolName);
    if (!tool) {
      throw new NotFoundError(`Unknown tool "${toolName}".`);
    }

    const parsed = tool.argsSchema.safeParse(rawArgs);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path = issue?.path.length ? `${issue.path.join('.')}: ` : '';
      throw new InvalidRequestError(`${path}${issue?.message ?? 'Invalid arguments.'}`);
    }

    const caller = this.authz.authenticate(callerId, role);

    const ctx: ToolContext = {
      caller,
      clock: this.clock,
      ids: this.ids,
      authz: this.authz,
      actionLog: this.actionLog,
      repos: {
        students: this.students,
        parents: this.parents,
        coaches: this.coaches,
        roadmaps: this.roadmaps,
        sessions: this.sessions,
        progress: this.progress,
        faqs: this.faqs,
        actions: this.actions,
      },
    };

    if (tool.requiredAccess.kind === 'student_scoped') {
      const targetStudentId = tool.requiredAccess.resolveStudentId(ctx, parsed.data);
      ctx.resolvedStudentId = this.authz.assertCanAccess(caller, targetStudentId);
    }

    return tool.handler(ctx, parsed.data);
  }
}
