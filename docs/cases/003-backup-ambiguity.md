# Case 003: Mixed backup copies need human selection

## Goal
Detect when an extracted folder contains more than one plausible project copy, old project containers, or byte-identical files from retained backups. The tool reports the evidence and asks the user to select the authoritative copy; it never guesses or deletes files.

## Inputs
- Baseline folder: local `555-breathing-led/backup-v1/BreathingLED555`
- Mixed-copy folder: local `555-breathing-led/backup-v2-broken`
- This repository contains report JSON only, not the user's EDA project files.

## Command

```bash
node src/cli.js analyze /path/to/backup-v2-broken --out artifacts/backup-ambiguity.json
```

## Observed result
- Baseline: 1 current `.eprj3` manifest, no legacy `.eprj2` container; no ambiguity flag.
- Mixed copy: 2 current `.eprj3` manifests, 1 legacy `.eprj2` container, and 4 exact duplicate groups. Check `P003` returns `review` and enumerates the manifest paths and duplicate groups.
- Manifest document paths and UUID links resolve in both folders. This example does not establish that either backup is corrupt; it establishes that the folder contains multiple plausible copies and needs human selection.

## Acceptance
- Report includes paths for all current and legacy project containers.
- Byte-identical files are grouped by SHA-256; differing files are not called duplicates.
- The tool leaves the input tree unchanged and never picks a winner automatically.
- `node --test` covers clean projects, mixed backup copies and missing declared files.

## Limits
Hash equality only proves byte equality. It does not prove which copy is authoritative or whether the EDA project is electrically correct, manufacturable or safe to power.
