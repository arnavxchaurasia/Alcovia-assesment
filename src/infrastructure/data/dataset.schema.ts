import { z } from 'zod';

export const MetaSchema = z.object({
  now: z.string(),
  timezone: z.string(),
  note: z.string().optional(),
});

export const StudentSchema = z.object({
  student_id: z.string(),
  name: z.string(),
  grade: z.number(),
  coach_id: z.string(),
  parent_ids: z.array(z.string()),
  status: z.string(),
  joined_on: z.string(),
  phone: z.string(),
});

export const ParentSchema = z.object({
  parent_id: z.string(),
  name: z.string(),
  student_ids: z.array(z.string()),
  phone: z.string(),
  email: z.string(),
});

export const CoachSchema = z.object({
  coach_id: z.string(),
  name: z.string(),
  email: z.string(),
  student_ids: z.array(z.string()),
});

export const MilestoneSchema = z.object({
  milestone_id: z.string(),
  title: z.string(),
  status: z.string(),
  due_date: z.string(),
});

export const GoalSchema = z.object({
  goal_id: z.string(),
  title: z.string(),
  milestones: z.array(MilestoneSchema),
});

export const RoadmapSchema = z.object({
  student_id: z.string(),
  updated_at: z.string(),
  goals: z.array(GoalSchema),
});

export const SessionSchema = z.object({
  session_id: z.string(),
  student_id: z.string(),
  type: z.string(),
  mentor_id: z.string().optional(),
  mentor_name: z.string(),
  start: z.string(),
  duration_min: z.number(),
  status: z.string(),
  internal_note: z.string().nullable().optional(),
  summary_for_family: z.string().nullable().optional(),
});

export const ProgressEntrySchema = z.object({
  log_id: z.string(),
  student_id: z.string(),
  date: z.string(),
  text: z.string(),
  logged_by: z.string(),
});

export const FaqEntrySchema = z.object({
  faq_id: z.string(),
  question: z.string(),
  answer: z.string(),
  category: z.string(),
  updated_at: z.string(),
  audience: z.string(),
});

export const StudentsFileSchema = z.array(StudentSchema);
export const ParentsFileSchema = z.array(ParentSchema);
export const CoachesFileSchema = z.array(CoachSchema);
export const RoadmapsFileSchema = z.array(RoadmapSchema);
export const SessionsFileSchema = z.array(SessionSchema);
export const ProgressLogsFileSchema = z.array(ProgressEntrySchema);
export const FaqsFileSchema = z.array(FaqEntrySchema);
