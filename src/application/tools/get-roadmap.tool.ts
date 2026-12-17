import { z } from 'zod';
import { NotFoundError } from '../../domain/errors/domain-errors.js';
import { defineTool } from './tool.types.js';

const GetRoadmapArgsSchema = z
  .object({
    student_id: z
      .string()
      .trim()
      .min(1, 'student_id is required')
      .describe('Target student ID (e.g. "ST001").'),
  })
  .strict();

export const getRoadmapTool = defineTool({
  name: 'get_roadmap',
  description:
    'Retrieve the personal roadmap (goals, milestones, statuses, and due dates) for an accessible student. Errors: not_found (student does not exist, caller lacks access, or student has no roadmap yet), invalid_request (missing or malformed student_id).',
  argsSchema: GetRoadmapArgsSchema,
  requiredAccess: {
    kind: 'student_scoped',
    resolveStudentId: (_ctx, args) => args.student_id,
  },
  handler: (ctx, args) => {
    const roadmap = ctx.repos.roadmaps.findByStudentId(args.student_id);
    if (!roadmap) {
      throw new NotFoundError(`No roadmap found for student ${args.student_id.toUpperCase()}.`);
    }
    return roadmap;
  },
});
