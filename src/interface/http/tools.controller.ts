import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { ToolRegistry, type ToolSchemaDescriptor } from '../../application/tools/tool-registry.js';
import { InvalidRequestError } from '../../domain/errors/domain-errors.js';
import { ID_GENERATOR_PORT, type IdGenerator } from '../../domain/ports/id-generator.port.js';
import { SnapshotStore } from '../../infrastructure/data/snapshot.js';
import { ActionLogService } from '../../infrastructure/log/action-log.service.js';
import { DomainExceptionFilter } from './domain-exception.filter.js';
import { ToolCallEnvelopeSchema } from './envelope.dto.js';
import { EnvelopeInterceptor } from './envelope.interceptor.js';

@Controller()
@UseFilters(DomainExceptionFilter)
export class ToolsController {
  constructor(
    @Inject(ToolRegistry) private readonly registry: ToolRegistry,
    @Inject(SnapshotStore) private readonly snapshotStore: SnapshotStore,
    @Inject(ActionLogService) private readonly actionLog: ActionLogService,
    @Inject(ID_GENERATOR_PORT) private readonly ids: IdGenerator,
  ) {}

  @Get('tools')
  getTools(): { tools: ToolSchemaDescriptor[] } {
    return { tools: this.registry.listSchemas() };
  }

  @Post('tools/:name')
  @HttpCode(200)
  @UseInterceptors(EnvelopeInterceptor)
  async callTool(
    @Param('name') name: string,
    @Body() body: unknown,
  ): Promise<unknown> {
    const parsed = ToolCallEnvelopeSchema.safeParse(body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path = issue?.path.length ? `${issue.path.join('.')}: ` : '';
      throw new InvalidRequestError(`${path}${issue?.message ?? 'Malformed request envelope.'}`);
    }

    return this.registry.dispatch(
      name,
      parsed.data.caller_id,
      parsed.data.role,
      parsed.data.args,
    );
  }

  @Post('reset')
  @HttpCode(200)
  async reset(): Promise<{ ok: true }> {
    await this.actionLog.runExclusive(() => {
      this.snapshotStore.resetStore();
      this.actionLog.reset();
      this.ids.reset();
    });
    return { ok: true };
  }
}
