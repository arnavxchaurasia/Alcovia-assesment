import type { Role, Session } from '../../domain/ports/types.js';

export interface PresentedSession {
  session_id: string;
  student_id: string;
  type: string;
  mentor_name: string;
  start: string;
  duration_min: number;
  status: string;
  summary: string | null;
  internal_note?: string | null;
}

export function presentSession(session: Session, role: Role): PresentedSession {
  const familySummary =
    session.summary_for_family && session.summary_for_family.length > 0
      ? session.summary_for_family
      : session.summary && session.summary.length > 0
        ? session.summary
        : null;

  const base: PresentedSession = {
    session_id: session.session_id,
    student_id: session.student_id,
    type: session.type,
    mentor_name: session.mentor_name,
    start: session.start,
    duration_min: session.duration_min,
    status: session.status,
    summary: familySummary,
  };

  if (role === 'coach' && session.internal_note && session.internal_note.length > 0) {
    base.internal_note = session.internal_note;
  }

  return base;
}
