export type Role = 'teen' | 'parent' | 'coach';

export interface Caller {
  id: string;
  role: Role;
}

export interface Student {
  student_id: string;
  name: string;
  grade: number;
  coach_id: string;
  parent_ids: string[];
  status: string;
  joined_on: string;
  phone: string;
}

export interface Parent {
  parent_id: string;
  name: string;
  student_ids: string[];
  phone: string;
  email: string;
}

export interface Coach {
  coach_id: string;
  name: string;
  email: string;
  student_ids: string[];
}

export interface Milestone {
  milestone_id: string;
  title: string;
  status: string;
  due_date: string;
}

export interface Goal {
  goal_id: string;
  title: string;
  milestones: Milestone[];
}

export interface Roadmap {
  student_id: string;
  updated_at: string;
  goals: Goal[];
}

export interface Session {
  session_id: string;
  student_id: string;
  type: string;
  mentor_id?: string;
  mentor_name: string;
  start: string;
  duration_min: number;
  status: string;
  internal_note?: string | null;
  summary_for_family?: string | null;
  summary?: string | null;
}

export interface ProgressEntry {
  log_id: string;
  student_id: string;
  date: string;
  text: string;
  logged_by: string;
}

export interface FaqEntry {
  faq_id: string;
  question: string;
  answer: string;
  category: string;
  updated_at: string;
  audience: string;
}

export interface EscalationTask {
  task_id: string;
  student_id: string;
  coach_id: string;
  reason: string;
  summary: string;
  created_by: string;
  created_at: string;
}

export interface FeedbackRecord {
  feedback_id: string;
  student_id: string;
  text: string;
  created_by: string;
  created_at: string;
}

export interface MetaData {
  now: string;
  timezone: string;
  note?: string;
}
