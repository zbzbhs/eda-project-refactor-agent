import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { analyzeProject } from '../src/report.js';
import { scanProject } from '../src/scanner.js';

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'eda-report-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

async function createProject(root, { backupCopies = false } = {}) {
  await mkdir(path.join(root, 'sch', 'Schematic1'), { recursive: true });
  await mkdir(path.join(root, 'pcb'), { recursive: true });
  await mkdir(path.join(root, 'panel'), { recursive: true });
  const manifest = {
    name: 'Fixture', format: 'folder', profile: {
      boards: { b1: { uuid: 'b1' } },
      schematics: { s1: { uuid: 's1', name: 'Schematic1', board: 'b1' } },
      sheets: { p1: { uuid: 'p1', title: 'P1', schematic_uuid: 's1' } },
      pcbs: { c1: { uuid: 'c1', title: 'PCB1', board: 'b1' } },
      panels: { a1: { uuid: 'a1', title: 'Panel1' } },
    },
  };
  const text = JSON.stringify(manifest);
  await writeFile(path.join(root, 'Fixture.eprj3'), text);
  await writeFile(path.join(root, 'sch', 'Schematic1', 'P1.esch2'), 'fixture sch');
  await writeFile(path.join(root, 'pcb', 'PCB1.epcb2'), 'fixture pcb');
  await writeFile(path.join(root, 'panel', 'Panel1.epan2'), 'fixture panel');
  if (backupCopies) {
    await mkdir(path.join(root, 'disk-leftover', 'Fixture-copy'), { recursive: true });
    await writeFile(path.join(root, 'disk-leftover', 'Fixture-copy', 'Fixture.eprj3'), text);
    await writeFile(path.join(root, 'Fixture-old.eprj2'), 'legacy');
    await writeFile(path.join(root, 'duplicate.txt'), 'same bytes');
    await writeFile(path.join(root, 'disk-leftover', 'Fixture-copy', 'duplicate.txt'), 'same bytes');
  }
}

test('analysis resolves manifest file and UUID references', async (t) => {
  const root = await fixture(t);
  await createProject(root);
  const report = await analyzeProject(scanProject, root, path.join(root, 'report.json'));
  assert.equal(report.manifest.status, 'pass');
  assert.equal(report.manifest.missingDocumentCount, 0);
  assert.equal(report.manifest.brokenInternalReferenceCount, 0);
  assert.equal(report.projectAmbiguity.status, 'pass');
});

test('analysis flags mixed legacy project copies for human review', async (t) => {
  const root = await fixture(t);
  await createProject(root, { backupCopies: true });
  const report = await analyzeProject(scanProject, root, path.join(root, 'report.json'));
  assert.equal(report.projectAmbiguity.status, 'review');
  assert.equal(report.projectAmbiguity.manifestPaths.length, 2);
  assert.equal(report.projectAmbiguity.legacyProjectPaths.length, 1);
  assert.equal(report.projectAmbiguity.exactDuplicates.length, 1);
});

test('analysis reports missing declared document paths', async (t) => {
  const root = await fixture(t);
  await createProject(root);
  await rm(path.join(root, 'pcb', 'PCB1.epcb2'));
  const report = await analyzeProject(scanProject, root, path.join(root, 'report.json'));
  assert.equal(report.manifest.status, 'review');
  assert.equal(report.manifest.missingDocumentCount, 1);
});
