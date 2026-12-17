import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadDataset } from '../src/infrastructure/data/loader.js';

const DATA_DIR = join(process.cwd(), 'data');

describe('Phase H4 — Fail-loud schema validation at data load', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function makeTempDataDir(): string {
    const dir = mkdtempSync(join(tmpdir(), 'alcovia-loader-'));
    cpSync(DATA_DIR, dir, { recursive: true });
    tempDirs.push(dir);
    return dir;
  }

  it('loads the real data/ directory cleanly', () => {
    const dataset = loadDataset(DATA_DIR);
    expect(dataset.students).toHaveLength(15);
    expect(dataset.sessions).toHaveLength(69);
  });

  it('fails loud with file and field name when sessions.json is missing student_id', () => {
    const dir = makeTempDataDir();
    writeFileSync(
      join(dir, 'sessions.json'),
      JSON.stringify([
        {
          session_id: 'S001',
          type: 'mentor_1on1',
          mentor_name: 'Karan',
          start: '2026-12-22T18:00:00+05:30',
          duration_min: 45,
          status: 'scheduled',
        },
      ]),
      'utf8',
    );
    expect(() => loadDataset(dir)).toThrow(/sessions\.json.*student_id/);
  });

  it('fails loud with file and field name when students.json has non-array parent_ids', () => {
    const dir = makeTempDataDir();
    writeFileSync(
      join(dir, 'students.json'),
      JSON.stringify([
        {
          student_id: 'ST001',
          name: 'Ishaan',
          grade: 8,
          coach_id: 'C01',
          parent_ids: 'P001',
          status: 'active',
          joined_on: '2026-04-12',
          phone: '+91-90000-10001',
        },
      ]),
      'utf8',
    );
    expect(() => loadDataset(dir)).toThrow(/students\.json.*parent_ids/);
  });
});
