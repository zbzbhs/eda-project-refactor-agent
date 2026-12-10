import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile, symlink, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { scanProject, compareSnapshots } from '../src/scanner.js';

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'eda-agent-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}
test('scan lists stable relative paths and hashes without changing files', async (t) => {
  const root = await fixture(t);
  await mkdir(path.join(root, 'sch'));
  await writeFile(path.join(root, 'project.eprj3'), '{"format":"folder"}');
  await writeFile(path.join(root, 'sch', 'P1.esch2'), 'source');
  const report = await scanProject(root);
  assert.equal(report.mode, 'read-only');
  assert.deepEqual(report.files.map((f) => f.path), ['project.eprj3', 'sch/P1.esch2']);
  assert.equal(report.fileCount, 2);
  assert.equal((await scanProject(root)).files[1].sha256, report.files[1].sha256);
  assert.equal(await readFile(path.join(root, 'sch', 'P1.esch2'), 'utf8'), 'source');
});
test('scan rejects a symlink as the project root', async (t) => {
  const root = await fixture(t), target = await fixture(t);
  try { await symlink(target, path.join(root, 'linked'), 'junction'); }
  catch (error) { if (error.code === 'EPERM') return t.skip('Windows does not permit creating junctions in this environment'); throw error; }
  await assert.rejects(scanProject(path.join(root, 'linked')), /PROJECT_ROOT_MUST_BE_A_DIRECTORY/);
});
test('diff returns added, removed, changed and unchanged paths', () => {
  const before = { files: [ { path: 'a', type: 'file', sha256: '1' }, { path: 'b', type: 'file', sha256: '2' }, { path: 'gone', type: 'file', sha256: '3' } ] };
  const after = { files: [ { path: 'a', type: 'file', sha256: '1' }, { path: 'b', type: 'file', sha256: 'changed' }, { path: 'new', type: 'file', sha256: '4' } ] };
  assert.deepEqual(compareSnapshots(before, after), { schemaVersion: 1, mode: 'read-only', added: ['new'], removed: ['gone'], changed: ['b'], unchangedCount: 1 });
});
