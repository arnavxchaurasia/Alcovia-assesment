import { z } from 'zod';
import { NotFoundError } from '../../domain/errors/domain-errors.js';
import { defineTool } from './tool.types.js';

const EscalateToCoachArgsSchema = z
  .object({
    student_id: z
      .string()
      .trim()
      .min(1, 'student_id is required')
      .describe('Target student ID (e.g. "ST009").'),
    reason: z
      .string()
      .trim()
      .min(1, 'reason is required')
      .describe('Short category/reason for the escalation (e.g. "mentor_change", "schedule_conflict").'),
    summary: z
      .string()
      .trim()
      .min(1, 'summary is required')
      .describe('Clear summary of the issue and requested follow-up for the coach.'),
  })
  .strict();

export const escalateToCoachTool = defineTool({
  name: 'escalate_to_coach',
  description:
    "Create an escalation task for the accessible student's assigned coach (the coach is derived automatically from the student record). Appends the action to actions_log.jsonl. Errors: not_found (student missing or inaccessible), invalid_request (blank reason/summary or malformed args).",
  argsSchema: EscalateToCoachArgsSchema,
  requiredAccess: {
    kind: 'student_scoped',
    resolveStudentId: (_ctx, args) => args.student_id,
  },
  handler: async (ctx, args) => {
    const student = ctx.repos.students.findById(args.student_id);
    if (!student) {
      throw new NotFoundError(`Student ${args.student_id.toUpperCase()} was not found.`);
    }

    return ctx.actionLog.runExclusive(() => {
      const taskId = ctx.ids.nextTaskId();
      ctx.repos.actions.addTask({
        task_id: taskId,
        student_id: student.student_id,
        coach_id: student.coach_id,
        reason: args.reason,
        summary: args.summary,
        created_by: ctx.caller.id,
        created_at: ctx.clock.nowIso(),
      });

      ctx.actionLog.append({
        timestamp: ctx.clock.nowIso(),
        tool: 'escalate_to_coach',
        caller_id: ctx.caller.id,
        role: ctx.caller.role,
        args: { student_id: student.student_id, reason: args.reason, summary: args.summary },
        result_id: taskId,
      });

      return {
        task: {
          task_id: taskId,
          student_id: student.student_id,
          coach_id: student.coach_id,
          reason: args.reason,
        },
      };
    });
  },
});
