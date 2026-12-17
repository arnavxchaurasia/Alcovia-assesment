import { z } from 'zod';
import { defineTool } from './tool.types.js';

const ListStudentsArgsSchema = z
  .object({
    name: z
      .string()
      .optional()
      .describe('Optional case-insensitive substring filter on student name.'),
  })
  .strict();

export const listStudentsTool = defineTool({
  name: 'list_students',
  description:
    'List students the caller is authorized to act for (their own profile for teens, linked children for parents, assigned students for coaches). Optionally filter by a case-insensitive substring of the student name. Returns an empty list if no students match. Errors: invalid_request (malformed args), not_found (unknown caller).',
  argsSchema: ListStudentsArgsSchema,
  requiredAccess: { kind: 'scope_filtered' },
  handler: (ctx, args) => {
    const allowedIds = ctx.authz.getAllowedStudentIds(ctx.caller);
    const students = ctx.repos.students.findByIds(allowedIds);
    const needle = args.name?.trim().toLowerCase();

    const filtered =
      needle && needle.length > 0
        ? students.filter((s) => s.name.toLowerCase().includes(needle))
        : students;

    return {
      students: filtered.map((s) => ({
        student_id: s.student_id,
        name: s.name,
        grade: s.grade,
        coach_id: s.coach_id,
        status: s.status,
      })),
    };
  },
});
