import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../domain/errors/domain-errors.js';
import {
  COACH_REPO,
  PARENT_REPO,
  STUDENT_REPO,
  type CoachRepository,
  type ParentRepository,
  type StudentRepository,
} from '../../domain/ports/repositories.port.js';
import type { Caller, Role } from '../../domain/ports/types.js';
import { normalizeId } from '../../infrastructure/data/normalizer.js';

@Injectable()
export class AuthorizationService {
  constructor(
    @Inject(STUDENT_REPO) private readonly studentRepo: StudentRepository,
    @Inject(PARENT_REPO) private readonly parentRepo: ParentRepository,
    @Inject(COACH_REPO) private readonly coachRepo: CoachRepository,
  ) {}

  /**
   * Authenticates caller_id against its claimed role.
   * Rejects unknown or mismatched role/id with NotFoundError (anti-enumeration).
   */
  authenticate(callerId: string, claimedRole: Role): Caller {
    const id = normalizeId(callerId);
    if (claimedRole === 'teen') {
      const student = this.studentRepo.findById(id);
      if (!student) {
        throw new NotFoundError('Caller not found.');
      }
      return { id: student.student_id, role: 'teen' };
    }
    if (claimedRole === 'parent') {
      const parent = this.parentRepo.findById(id);
      if (!parent) {
        throw new NotFoundError('Caller not found.');
      }
      return { id: parent.parent_id, role: 'parent' };
    }
    const coach = this.coachRepo.findById(id);
    if (!coach) {
      throw new NotFoundError('Caller not found.');
    }
    return { id: coach.coach_id, role: 'coach' };
  }

  /**
   * Returns the set of student IDs this caller is permitted to access.
   */
  getAllowedStudentIds(caller: Caller): string[] {
    if (caller.role === 'teen') {
      return [caller.id];
    }
    if (caller.role === 'parent') {
      const parent = this.parentRepo.findById(caller.id);
      return parent ? [...parent.student_ids] : [];
    }
    const coach = this.coachRepo.findById(caller.id);
    return coach ? [...coach.student_ids] : [];
  }

  /**
   * Single fail-closed choke point for student-scoped access.
   * Throws NotFoundError for both nonexistent and inaccessible students (ADR-002).
   */
  assertCanAccess(caller: Caller, studentId: string): string {
    const normalized = normalizeId(studentId);
    const student = this.studentRepo.findById(normalized);
    if (!student) {
      throw new NotFoundError(`Student ${normalized} was not found.`);
    }

    const allowed = this.getAllowedStudentIds(caller);
    if (!allowed.includes(student.student_id)) {
      throw new NotFoundError(`Student ${normalized} was not found.`);
    }

    return student.student_id;
  }

  canSeeInternalFaqs(caller: Caller): boolean {
    return caller.role === 'coach';
  }
}
