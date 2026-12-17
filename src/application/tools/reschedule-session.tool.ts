import { z } from 'zod';
import { InvalidRequestError, NotFoundError } from '../../domain/errors/domain-errors.js';
import {
  canonicalizeDatetime,
  hasExplicitOffset,
  parseTimestampMs,
} from '../../infrastructure/data/normalizer.js';
import { presentSession } from './session-presenter.js';
import { defineTool } from './tool.types.js';

const RescheduleSessionArgsSchema = z
  .object({
    session_id: z
      .string()
      .trim()
      .min(1, 'session_id is required')
      .describe('ID of the scheduled upcoming session to reschedule (e.g. "S005").'),
    new_datetime: z
      .string()
      .trim()
      .min(1, 'new_datetime is required')
      .describe(
        'New ISO-8601 date-time with timezone offset (e.g. "2026-12-28T17:30:00+05:30"). Must be in the future.',
      ),
  })
  .strict();

export const rescheduleSessionTool = defineTool({
  name: 'reschedule_session',
  description:
    'Reschedule an upcoming scheduled session for an accessible student to a future ISO-8601 datetime. Refuses past, completed, or cancelled sessions, and refuses target times in the past. Updates state and logs to actions_log.jsonl. Errors: not_found (session missing or inaccessible), invalid_request (past/cancelled/completed session or invalid/past new_datetime).',
  argsSchema: RescheduleSessionArgsSchema,
  requiredAccess: {
    kind: 'student_scoped',
    resolveStudentId: (ctx, args) => {
      const session = ctx.repos.sessions.findById(args.session_id);
      if (!session) {
        throw new NotFoundError(`Session ${args.session_id.toUpperCase()} was not found.`);
      }
      return session.student_id;
    },
  },
  handler: async (ctx, args) => {
    const newMs = parseTimestampMs(args.new_datetime);
    if (newMs === null) {
      throw new InvalidRequestError('new_datetime must be a valid ISO-8601 datetime.');
    }
    if (!hasExplicitOffset(args.new_datetime)) {
      throw new InvalidRequestError(
        'new_datetime must be a full ISO-8601 date-time with an explicit timezone offset (e.g. "+05:30" or "Z").',
      );
    }

    const nowMs = ctx.clock.nowMs();
    if (newMs <= nowMs) {
      throw new InvalidRequestError('new_datetime must be in the future.');
    }

    return ctx.actionLog.runExclusive(() => {
      const session = ctx.repos.sessions.findById(args.session_id);
      if (!session) {
        throw new NotFoundError(`Session ${args.session_id.toUpperCase()} was not found.`);
      }
      if (session.status === 'cancelled') {
        throw new InvalidRequestError('Cannot reschedule a cancelled session.');
      }
      if (session.status === 'completed') {
        throw new InvalidRequestError('Cannot reschedule a completed session.');
      }
      const currentStartMs = parseTimestampMs(session.start);
      if (currentStartMs === null || currentStartMs <= nowMs) {
        throw new InvalidRequestError('Cannot reschedule a session that has already started or passed.');
      }

      const canonicalStart = canonicalizeDatetime(args.new_datetime);
      const updated = ctx.repos.sessions.updateStart(session.session_id, canonicalStart);
      if (!updated) {
        throw new NotFoundError(`Session ${args.session_id.toUpperCase()} was not found.`);
      }

      ctx.actionLog.append({
        timestamp: ctx.clock.nowIso(),
        tool: 'reschedule_session',
        caller_id: ctx.caller.id,
        role: ctx.caller.role,
        args: { session_id: updated.session_id, new_datetime: canonicalStart },
        result_id: updated.session_id,
      });

      return { session: presentSession(updated, ctx.caller.role) };
    });
  },
});
