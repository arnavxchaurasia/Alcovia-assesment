import { z } from 'zod';
import { InvalidRequestError } from '../../domain/errors/domain-errors.js';
import { defineTool } from './tool.types.js';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

const GetProgressArgsSchema = z
  .object({
    student_id: z
      .string()
      .trim()
      .min(1, 'student_id is required')
      .describe('Target student ID (e.g. "ST012").'),
    from: z
      .string()
      .trim()
      .refine(isValidIsoDate, 'from must be a valid YYYY-MM-DD date')
      .optional()
      .describe('Optional inclusive start date in YYYY-MM-DD format.'),
    to: z
      .string()
      .trim()
      .refine(isValidIsoDate, 'to must be a valid YYYY-MM-DD date')
      .optional()
      .describe('Optional inclusive end date in YYYY-MM-DD format.'),
  })
  .strict();

export const getProgressTool = defineTool({
  name: 'get_progress',
  description:
    'Retrieve dated progress log entries for an accessible student, sorted earliest-first. Optionally filter with inclusive "from" and "to" dates (YYYY-MM-DD). Errors: not_found (student missing or inaccessible), invalid_request (invalid date format or from > to).',
  argsSchema: GetProgressArgsSchema,
  requiredAccess: {
    kind: 'student_scoped',
    resolveStudentId: (_ctx, args) => args.student_id,
  },
  handler: (ctx, args) => {
    if (args.from && args.to && args.from > args.to) {
      throw new InvalidRequestError("'from' date must not be after 'to' date.");
    }

    const entries = ctx.repos.progress.findByStudentId(args.student_id);
    const filtered = entries.filter((entry) => {
      if (args.from && entry.date < args.from) {
        return false;
      }
      if (args.to && entry.date > args.to) {
        return false;
      }
      return true;
    });

    filtered.sort((a, b) => a.date.localeCompare(b.date));

    return {
      entries: filtered.map((e) => ({
        log_id: e.log_id,
        student_id: e.student_id,
        date: e.date,
        text: e.text,
      })),
    };
  },
});
