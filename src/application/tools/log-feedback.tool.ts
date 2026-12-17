import { z } from 'zod';
import { NotFoundError } from '../../domain/errors/domain-errors.js';
import { defineTool } from './tool.types.js';

const LogFeedbackArgsSchema = z
  .object({
    student_id: z
      .string()
      .trim()
      .min(1, 'student_id is required')
      .describe('Target student ID (e.g. "ST010").'),
    text: z
      .string()
      .trim()
      .min(1, 'text is required')
      .describe('Feedback or complaint text to record.'),
  })
  .strict();

export const logFeedbackTool = defineTool({
  name: 'log_feedback',
  description:
    'Record feedback or a complaint for an accessible student and append the action to actions_log.jsonl. Errors: not_found (student missing or inaccessible), invalid_request (blank text or malformed args).',
  argsSchema: LogFeedbackArgsSchema,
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
      const feedbackId = ctx.ids.nextFeedbackId();
      ctx.repos.actions.addFeedback({
        feedback_id: feedbackId,
        student_id: student.student_id,
        text: args.text,
        created_by: ctx.caller.id,
        created_at: ctx.clock.nowIso(),
      });

      ctx.actionLog.append({
        timestamp: ctx.clock.nowIso(),
        tool: 'log_feedback',
        caller_id: ctx.caller.id,
        role: ctx.caller.role,
        args: { student_id: student.student_id, text: args.text },
        result_id: feedbackId,
      });

      return {
        feedback: {
          feedback_id: feedbackId,
          student_id: student.student_id,
        },
      };
    });
  },
});
