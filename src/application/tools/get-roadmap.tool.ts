import { z } from 'zod';
import { normalizeId } from '../../infrastructure/data/normalizer.js';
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
    'Retrieve the personal roadmap (goals, milestones, statuses, and due dates) for an accessible student. Returns an empty goals array if the student is accessible but has no roadmap yet. Errors: not_found (student does not exist or caller lacks access), invalid_request (missing or malformed student_id).',
  argsSchema: GetRoadmapArgsSchema,
  requiredAccess: {
    kind: 'student_scoped',
    resolveStudentId: (_ctx, args) => args.student_id,
  },
  handler: (ctx, args) => {
    const canonicalId =
      ctx.repos.students.findById(args.student_id)?.student_id ?? normalizeId(args.student_id);
    const roadmap = ctx.repos.roadmaps.findByStudentId(canonicalId);
    if (!roadmap) {
      return { student_id: canonicalId, updated_at: null, goals: [] };
    }
    return roadmap;
  },
});
