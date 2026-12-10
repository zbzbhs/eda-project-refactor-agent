import { access, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

async function parseIfJson(file) {
  if (path.extname(file).toLowerCase() !== '.json' && !file.toLowerCase().endsWith('.eprj3')) return null;
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (error) { return { _parseError: error.message }; }
}

function manifestReferences(parsed) {
  const profile = parsed.profile ?? {};
  const sheets = Object.values(profile.sheets ?? {});
  const results = [];
  for (const schematic of Object.values(profile.schematics ?? {})) {
    for (const sheet of sheets.filter((item) => item.schematic_uuid === schematic.uuid)) {
      results.push({ kind: 'schematic-sheet', declared: `${schematic.name}/${sheet.title}.esch2`, path: path.posix.join('sch', schematic.name ?? '', `${sheet.title}.esch2`) });
    }
  }
  for (const pcb of Object.values(profile.pcbs ?? {})) results.push({ kind: 'pcb', declared: `${pcb.title}.epcb2`, path: path.posix.join('pcb', `${pcb.title}.epcb2`) });
  for (const panel of Object.values(profile.panels ?? {})) results.push({ kind: 'panel', declared: `${panel.title}.epan2`, path: path.posix.join('panel', `${panel.title}.epan2`) });
  return results;
}

function analyzeManifest(scan, parsed) {
  if (!parsed) return { status: 'unknown', reason: 'No readable .eprj3 JSON manifest found' };
  if (parsed._parseError) return { status: 'fail', reason: `Manifest JSON parse failed: ${parsed._parseError}` };
  const profile = parsed.profile ?? {};
  const refs = manifestReferences(parsed);
  const available = new Set(scan.files.filter((f) => f.type === 'file').map((f) => f.path));
  const resolved = refs.map((ref) => ({ ...ref, status: available.has(ref.path) ? 'resolved' : 'missing' }));
  const boardIds = new Set(Object.keys(profile.boards ?? {}));
  const schematicIds = new Set(Object.values(profile.schematics ?? {}).map((item) => item.uuid));
  const relationships = [];
  for (const [group, records] of [['schematics', profile.schematics ?? {}], ['pcbs', profile.pcbs ?? {}]]) for (const item of Object.values(records)) {
    if (item.board) relationships.push({ kind: `${group}-to-board`, source: item.uuid, target: item.board, status: boardIds.has(item.board) ? 'resolved' : 'missing' });
  }
  for (const sheet of Object.values(profile.sheets ?? {})) if (sheet.schematic_uuid) relationships.push({ kind: 'sheet-to-schematic', source: sheet.uuid, target: sheet.schematic_uuid, status: schematicIds.has(sheet.schematic_uuid) ? 'resolved' : 'missing' });
  const allFolders = new Set(scan.files.filter((f) => f.type === 'file').map((f) => f.path.split('/')[0]));
  const declaredFolders = [...new Set(refs.map((ref) => ref.path.split('/')[0]))];
  const missing = resolved.filter((ref) => ref.status === 'missing');
  const broken = relationships.filter((ref) => ref.status === 'missing');
  return {
    status: missing.length || broken.length ? 'review' : 'pass', name: parsed.name ?? null, format: parsed.format ?? null,
    declaredCounts: { schematics: Object.keys(profile.schematics ?? {}).length, sheets: Object.keys(profile.sheets ?? {}).length, pcbs: Object.keys(profile.pcbs ?? {}).length, panels: Object.keys(profile.panels ?? {}).length },
    declaredFoldersPresent: Object.fromEntries(declaredFolders.map((folder) => [folder, allFolders.has(folder)])),
    documentReferences: resolved, internalReferences: relationships,
    missingDocumentCount: missing.length, brokenInternalReferenceCount: broken.length,
    note: 'Checks declared filenames and UUID relationships only; does not validate document semantics, electrical function, DRC or manufacturability.',
  };
}

export async function analyzeProject(scanProject, inputPath, outFile) {
  try { await access(outFile); throw new Error(`OUTPUT_ALREADY_EXISTS:${outFile}`); }
  catch (error) { if (error.message.startsWith('OUTPUT_ALREADY_EXISTS:')) throw error; }
  const scan = await scanProject(inputPath);
  const jsonFiles = [];
  let manifest = null;
  for (const entry of scan.files.filter((file) => file.type === 'file')) {
    if (!entry.path.toLowerCase().endsWith('.json') && !entry.path.toLowerCase().endsWith('.eprj3')) continue;
    const parsed = await parseIfJson(path.join(inputPath, ...entry.path.split('/')));
    if (entry.path.toLowerCase().endsWith('.eprj3')) manifest = parsed;
    jsonFiles.push({ path: entry.path, status: parsed?._parseError ? 'invalid-json' : 'valid-json' });
  }
  const metadata = analyzeManifest(scan, manifest);
  const invalidJsonCount = jsonFiles.filter((file) => file.status !== 'valid-json').length;
  const manifests = scan.files.filter((file) => file.type === 'file' && file.path.toLowerCase().endsWith('.eprj3'));
  const legacyProjects = scan.files.filter((file) => file.type === 'file' && file.path.toLowerCase().endsWith('.eprj2'));
  const duplicateGroups = new Map();
  for (const file of scan.files.filter((item) => item.type === 'file')) {
    const paths = duplicateGroups.get(file.sha256) ?? [];
    paths.push(file.path);
    duplicateGroups.set(file.sha256, paths);
  }
  const exactDuplicates = [...duplicateGroups.values()].filter((paths) => paths.length > 1);
  const projectAmbiguity = {
    manifestPaths: manifests.map((file) => file.path), legacyProjectPaths: legacyProjects.map((file) => file.path),
    exactDuplicateGroups: exactDuplicates, exactDuplicates,
    status: manifests.length > 1 || legacyProjects.length > 0 ? 'review' : 'pass',
    note: 'Multiple manifests or legacy containers can indicate retained backup material; this tool does not decide which copy is authoritative.',
  };
  const report = {
    schemaVersion: 1, mode: 'read-only-analysis', rootName: scan.rootName,
    fileCount: scan.fileCount, totalBytes: scan.totalBytes, symlinkCount: scan.symlinkCount,
    manifest: metadata, projectAmbiguity, jsonFiles,
    checks: [
      { id: 'P001', status: scan.symlinkCount ? 'review' : 'pass', message: scan.symlinkCount ? 'Symbolic links were listed but not followed.' : 'No symbolic links were followed.' },
      { id: 'P002', status: metadata.status, message: `Manifest file and UUID reference check: ${metadata.missingDocumentCount ?? 0} missing document(s), ${metadata.brokenInternalReferenceCount ?? 0} broken internal reference(s).` },
      { id: 'P003', status: projectAmbiguity.status, message: `${projectAmbiguity.manifestPaths.length} current-format manifest(s), ${projectAmbiguity.legacyProjectPaths.length} legacy project container(s), ${projectAmbiguity.exactDuplicateGroups.length} exact duplicate group(s) observed; choose authoritative copy manually.` },
      { id: 'P004', status: invalidJsonCount ? 'review' : 'not-covered', message: invalidJsonCount ? `${invalidJsonCount} JSON-like file(s) could not be parsed.` : 'Electrical semantics, PCB DRC, manufacturing and physical operation are not established by this report.' },
    ],
    scan,
  };
  await writeFile(outFile, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  return report;
}
