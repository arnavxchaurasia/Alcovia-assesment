import { z } from 'zod';
import { parseTimestampMs } from '../../infrastructure/data/normalizer.js';
import { presentSession } from './session-presenter.js';
import { defineTool } from './tool.types.js';

const ListSessionsArgsSchema = z
  .object({
    student_id: z
      .string()
      .trim()
      .min(1, 'student_id is required')
      .describe('Target student ID (e.g. "ST001").'),
    status: z
      .enum(['upcoming', 'past'])
      .optional()
      .describe(
        'Optional filter: "upcoming" for non-cancelled sessions at or after now, "past" for everything else (before now or cancelled). Omit to return all sessions.',
      ),
  })
  .strict();

export const listSessionsTool = defineTool({
  name: 'list_sessions',
  description:
    'List mentor sessions for an accessible student, sorted earliest-first by start time. Filter with status="upcoming" (non-cancelled sessions at/after now) or status="past" (everything else: before now plus cancelled), or omit status for all sessions. Errors: not_found (student missing or inaccessible), invalid_request (invalid status or args).',
  argsSchema: ListSessionsArgsSchema,
  requiredAccess: {
    kind: 'student_scoped',
    resolveStudentId: (_ctx, args) => args.student_id,
  },
  handler: (ctx, args) => {
    const nowMs = ctx.clock.nowMs();
    const all = ctx.repos.sessions.findByStudentId(args.student_id);

    const filtered = all.filter((s) => {
      const startMs = parseTimestampMs(s.start);
      // Unparseable start timestamps are excluded in all branches
      if (startMs === null) {
        return false;
      }
      const isUpcoming = startMs >= nowMs && s.status !== 'cancelled';
      if (args.status === 'upcoming') {
        return isUpcoming;
      }
      if (args.status === 'past') {
        return !isUpcoming;
      }
      return true;
    });

    filtered.sort((a, b) => (parseTimestampMs(a.start) ?? 0) - (parseTimestampMs(b.start) ?? 0));

    return {
      sessions: filtered.map((s) => presentSession(s, ctx.caller.role)),
    };
  },
});
