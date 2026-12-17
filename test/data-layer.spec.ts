import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/infrastructure/data/loader.js';
import { canonicalizeDatetime, hasExplicitOffset } from '../src/infrastructure/data/normalizer.js';
import { buildIndex } from '../src/infrastructure/data/indexer.js';
import { SnapshotStore } from '../src/infrastructure/data/snapshot.js';
import {
  InMemoryProgressRepository,
  InMemorySessionRepository,
  InMemoryStudentRepository,
} from '../src/infrastructure/data/in-memory-repos.js';

const DATA_DIR = join(process.cwd(), 'data');

describe('Phase 1 — Data layer', () => {
  it('loads and normalizes all real dataset files without crashing', () => {
    const dataset = loadDataset(DATA_DIR);
    expect(dataset.students).toHaveLength(15);
    expect(dataset.parents).toHaveLength(15);
    expect(dataset.coaches).toHaveLength(3);
    expect(dataset.roadmaps).toHaveLength(14);
    expect(dataset.sessions).toHaveLength(69);
    expect(dataset.progressLogs).toHaveLength(57);
    expect(dataset.faqs).toHaveLength(24);
    expect(dataset.meta.now).toBe('2026-12-21T10:00:00+05:30');
  });

  it('normalizes ST011 name whitespace, st003 id casing, and DD/MM/YYYY progress dates', () => {
    const dataset = loadDataset(DATA_DIR);
    const st011 = dataset.students.find((s) => s.student_id === 'ST011');
    expect(st011?.name).toBe('aarav khanna');

    const l010 = dataset.progressLogs.find((p) => p.log_id === 'L010');
    expect(l010?.student_id).toBe('ST003');

    const l006 = dataset.progressLogs.find((p) => p.log_id === 'L006');
    expect(l006?.date).toBe('2026-12-17');
  });

  it('indexes known ids with zero dangling refs on the clean normalized dataset', () => {
    const dataset = loadDataset(DATA_DIR);
    const store = buildIndex(dataset);
    expect(store.danglingRefs).toEqual([]);
    expect(store.studentsById.get('ST001')?.name).toBe('Ishaan Verma');
    expect(store.progressByStudent.get('ST003')?.some((p) => p.log_id === 'L010')).toBe(true);
  });

  it('detects dangling refs without throwing', () => {
    const dataset = loadDataset(DATA_DIR);
    dataset.progressLogs.push({
      log_id: 'L999',
      student_id: 'ST999',
      date: '2026-12-01',
      text: 'orphan',
      logged_by: 'C01',
    });
    const store = buildIndex(dataset);
    expect(store.danglingRefs).toContain('progress:L999->student:ST999');
  });

  it('keeps frozen snapshot independent of mutable store on reset', () => {
    const dataset = loadDataset(DATA_DIR);
    const snapshot = new SnapshotStore(dataset);
    const sessionRepo = new InMemorySessionRepository(snapshot);
    const studentRepo = new InMemoryStudentRepository(snapshot);
    const progressRepo = new InMemoryProgressRepository(snapshot);

    const originalStart = sessionRepo.findById('S005')?.start;
    expect(originalStart).toBeDefined();

    sessionRepo.updateStart('S005', '2027-01-01T10:00:00+05:30');
    expect(sessionRepo.findById('S005')?.start).toBe('2027-01-01T10:00:00+05:30');

    snapshot.resetStore();
    expect(sessionRepo.findById('S005')?.start).toBe(originalStart);
    expect(studentRepo.findById('st001')?.student_id).toBe('ST001');
    expect(progressRepo.findByStudentId('ST015')).toEqual([]);
  });

  it('hasExplicitOffset requires a full date-time with explicit offset (Z, +05:30, +0530, +05)', () => {
    expect(hasExplicitOffset('2026-12-28T17:30:00Z')).toBe(true);
    expect(hasExplicitOffset('2026-12-28T17:30:00+05:30')).toBe(true);
    expect(hasExplicitOffset('2026-12-28T17:30:00+0530')).toBe(true);
    expect(hasExplicitOffset('2026-12-28T17:30:00+05')).toBe(true);
    expect(hasExplicitOffset('2026-12-28T17:30+05:30')).toBe(true);
    expect(hasExplicitOffset('2026-12-28T17:30:00')).toBe(false);
    expect(hasExplicitOffset('2026-12-28')).toBe(false);
    expect(hasExplicitOffset('2026-12')).toBe(false);
    expect(hasExplicitOffset('2026-12-28T17:30')).toBe(false);
    expect(hasExplicitOffset('not-a-date')).toBe(false);
  });

  it('canonicalizeDatetime normalizes +0530 -> +05:30 and +05 -> +05:00 while preserving Z and +05:30', () => {
    expect(canonicalizeDatetime('2026-12-28T17:30:00+0530')).toBe('2026-12-28T17:30:00+05:30');
    expect(canonicalizeDatetime('2026-12-28T17:30:00+05')).toBe('2026-12-28T17:30:00+05:00');
    expect(canonicalizeDatetime('2026-12-28T17:30:00+05:30')).toBe('2026-12-28T17:30:00+05:30');
    expect(canonicalizeDatetime('2026-12-28T12:00:00Z')).toBe('2026-12-28T12:00:00Z');
  });
});
