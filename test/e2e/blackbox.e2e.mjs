import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function getEphemeralPort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Failed to bind ephemeral port')));
        return;
      }
      const { port } = addr;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function waitForHealth(baseUrl, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.status === 200) {
        return;
      }
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${baseUrl}/health`);
}

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function run() {
  const port = await getEphemeralPort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const logDir = mkdtempSync(join(tmpdir(), 'alcovia-e2e-'));

  const child = spawn(process.execPath, ['dist/main.js'], {
    env: {
      ...process.env,
      PORT: String(port),
      LOG_DIR: logDir,
      NODE_ENV: 'test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  try {
    await waitForHealth(baseUrl);

    // 1. GET /tools returns 8 tools
    const toolsRes = await fetch(`${baseUrl}/tools`);
    assert.equal(toolsRes.status, 200);
    const toolsJson = await toolsRes.json();
    assert.equal(toolsJson.tools.length, 8);

    // 2. Success: get_roadmap for ST001
    const roadmap = await postJson(`${baseUrl}/tools/get_roadmap`, {
      caller_id: 'ST001',
      role: 'teen',
      args: { student_id: 'ST001' },
    });
    assert.equal(roadmap.status, 200);
    assert.equal(roadmap.body.ok, true);
    assert.equal(roadmap.body.data.student_id, 'ST001');

    // 3. Refusal: cross-tenant access returns HTTP 200 + not_found
    const denied = await postJson(`${baseUrl}/tools/get_roadmap`, {
      caller_id: 'ST001',
      role: 'teen',
      args: { student_id: 'ST002' },
    });
    assert.equal(denied.status, 200);
    assert.equal(denied.body.ok, false);
    assert.equal(denied.body.error.code, 'not_found');

    // 4. Persistence: reschedule_session -> list_sessions -> /reset -> original restored
    const newStart = '2026-12-28T17:30:00+05:30';
    const resched = await postJson(`${baseUrl}/tools/reschedule_session`, {
      caller_id: 'P014',
      role: 'parent',
      args: { session_id: 'S005', new_datetime: newStart },
    });
    assert.equal(resched.status, 200);
    assert.equal(resched.body.ok, true);
    assert.equal(resched.body.data.session.start, newStart);

    const listed = await postJson(`${baseUrl}/tools/list_sessions`, {
      caller_id: 'P014',
      role: 'parent',
      args: { student_id: 'ST014', status: 'upcoming' },
    });
    const s005 = listed.body.data.sessions.find((s) => s.session_id === 'S005');
    assert.equal(s005.start, newStart);

    const resetRes = await postJson(`${baseUrl}/reset`, {});
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.body.ok, true);

    const listedAfterReset = await postJson(`${baseUrl}/tools/list_sessions`, {
      caller_id: 'P014',
      role: 'parent',
      args: { student_id: 'ST014', status: 'upcoming' },
    });
    const s005Reset = listedAfterReset.body.data.sessions.find((s) => s.session_id === 'S005');
    assert.notEqual(s005Reset.start, newStart);

    console.log(`Black-box E2E passed on ${baseUrl}`);
  } catch (err) {
    console.error('Black-box E2E failed. Server stderr:', stderr);
    throw err;
  } finally {
    child.kill('SIGTERM');
    rmSync(logDir, { recursive: true, force: true });
  }
}

await run();
