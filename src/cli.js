#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { scanProject, compareSnapshots } from './scanner.js';
import { analyzeProject } from './report.js';

function usage() {
  console.error(`Usage:\n  node src/cli.js scan <project.eprj3-directory> [--out report.json]\n  node src/cli.js analyze <project.eprj3-directory> --out report.json\n  node src/cli.js diff <before-report.json> <after-report.json> [--out diff.json]`);
}

async function saveOrPrint(report, out) {
  const text = JSON.stringify(report, null, 2) + '\n';
  if (!out) { process.stdout.write(text); return; }
  await mkdir(path.dirname(path.resolve(out)), { recursive: true });
  await writeFile(out, text, { flag: 'wx' });
}

async function main(argv) {
  const [command, ...args] = argv;
  try {
    const outIndex = args.indexOf('--out');
    const out = outIndex >= 0 ? args[outIndex + 1] : null;
    if (outIndex >= 0 && !out) throw new Error('OUTPUT_PATH_REQUIRED');
    if (command === 'scan' && args[0]) {
      await saveOrPrint(await scanProject(args[0]), out);
      return;
    }
    if (command === 'analyze' && args[0]) {
      if (!out) throw new Error('ANALYZE_REQUIRES_OUTPUT_PATH');
      await mkdir(path.dirname(path.resolve(out)), { recursive: true });
      const report = await analyzeProject(scanProject, args[0], out);
      process.stdout.write(JSON.stringify({ mode: report.mode, rootName: report.rootName, checks: report.checks.map((check) => ({ id: check.id, status: check.status })), ambiguity: report.projectAmbiguity }, null, 2) + '\n');
      return;
    }
    if (command === 'diff' && args[0] && args[1]) {
      const before = JSON.parse(await readFile(args[0], 'utf8'));
      const after = JSON.parse(await readFile(args[1], 'utf8'));
      await saveOrPrint(compareSnapshots(before, after), out);
      return;
    }
    usage();
    process.exitCode = 2;
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 1;
  }
}

await main(process.argv.slice(2));
