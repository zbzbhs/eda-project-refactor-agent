import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, readdir } from 'node:fs/promises';
import path from 'node:path';

const MAX_FILES = 20_000;

async function hashFile(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

export async function scanProject(inputPath) {
  const root = path.resolve(inputPath);
  const rootStat = await lstat(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('PROJECT_ROOT_MUST_BE_A_DIRECTORY');
  const files = [];
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    const entries = await readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const stat = await lstat(full);
      const relative = path.relative(root, full).split(path.sep).join('/');
      if (stat.isSymbolicLink()) {
        files.push({ path: relative, type: 'symlink', status: 'not-followed' });
        continue;
      }
      if (stat.isDirectory()) { stack.push(full); continue; }
      if (!stat.isFile()) continue;
      if (files.length >= MAX_FILES) throw new Error(`PROJECT_FILE_LIMIT_EXCEEDED:${MAX_FILES}`);
      files.push({ path: relative, type: 'file', bytes: stat.size, sha256: await hashFile(full) });
    }
  }
  files.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  return {
    schemaVersion: 1, mode: 'read-only', rootName: path.basename(root),
    fileCount: files.filter((f) => f.type === 'file').length,
    symlinkCount: files.filter((f) => f.type === 'symlink').length,
    totalBytes: files.reduce((sum, f) => sum + (f.bytes ?? 0), 0), files,
  };
}

export function compareSnapshots(before, after) {
  const left = new Map(before.files.filter((f) => f.type === 'file').map((f) => [f.path, f]));
  const right = new Map(after.files.filter((f) => f.type === 'file').map((f) => [f.path, f]));
  const added = [], removed = [], changed = [];
  for (const [name, file] of right) {
    if (!left.has(name)) added.push(name);
    else if (left.get(name).sha256 !== file.sha256) changed.push(name);
  }
  for (const name of left.keys()) if (!right.has(name)) removed.push(name);
  return {
    schemaVersion: 1, mode: 'read-only', added: added.sort(), removed: removed.sort(), changed: changed.sort(),
    unchangedCount: [...left.keys()].filter((name) => right.has(name) && left.get(name).sha256 === right.get(name).sha256).length,
  };
}
