#!/usr/bin/env node
/**
 * Portable Agent Skill Validator & Deterministic Packager (Portable Skills-Only)
 *
 * Zero-dependency Node 22 ESM script for validating and packaging
 * `skills/lecture-slide-architect/` plus the three Portable plugin manifests:
 *   - plugin.json (Portable Agent Plugins 1.0)
 *   - .agents/plugins/marketplace.json (Codex CLI / ChatGPT Desktop)
 *   - .claude-plugin/plugin.json (Claude Code)
 *
 * Target version is read dynamically from `plugin.json` and cross-checked against
 * `.claude-plugin/plugin.json`, `package.json` (if present), and `SKILL.md` `metadata.version` (if present).
 *
 * Usage:
 *   node scripts/pack-skill.mjs [--check-only] [--out <zipPath>]
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
} from 'node:fs';
import {
  dirname,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------
// Constants (Portable Skills-Only Contract)
// ---------------------------------------------------------------------------

export const EXPECTED_PLUGIN_NAME = 'lecture-slide-architect';
export const SEMVER_REGEX = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
export const SKILL_NAME_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const MAX_NAME_LENGTH = 64;
export const MAX_DESCRIPTION_LENGTH = 1024;
export const MAX_OPENAI_DISPLAY_NAME_LENGTH = 30;
export const MAX_OPENAI_SHORT_DESCRIPTION_LENGTH = 30;
export const MAX_OPENAI_DEFAULT_PROMPT_COUNT = 3;
export const MAX_OPENAI_DEFAULT_PROMPT_LENGTH = 128;
export const MAX_OPENAI_LONG_DESCRIPTION_LENGTH = 4000;
export const OPENAI_CATEGORIES = new Set([
  'Education & Research',
  'Productivity',
  'Developer Tools',
  'Business',
  'Design',
  'Data & Analytics',
  'Writing',
  'Communication',
  'Lifestyle',
  'Entertainment',
  'Finance',
  'Marketing',
  'Sales',
  'Support',
]);
export const MAX_BODY_TOKENS = 3000;
export const WARN_BODY_TOKENS = 2900;
export const CHARS_PER_TOKEN = 3.2;
export const MAX_SKILL_TOTAL_CHARS = 7500;
export const REQUIRED_REFERENCE_COUNT = 5;
export const MAX_PACKAGE_BYTES = 1024 * 1024; // 1 MB (< 100 MB Gemini cap)
export const CHATGPT_PROJECT_FILES = [
  { srcRel: 'SKILL.md', destName: 'SKILL.md' },
  { srcRel: 'references/01-stage1-analysis-and-sizing.md', destName: '01-stage1-analysis-and-sizing.md' },
  { srcRel: 'references/02-stage2-pedagogy-and-outline.md', destName: '02-stage2-pedagogy-and-outline.md' },
  { srcRel: 'references/03-stage3-design-and-visual-prompts.md', destName: '03-stage3-design-and-visual-prompts.md' },
  { srcRel: 'references/04a-stage4a-json-pptx.md', destName: '04a-stage4a-json-pptx.md' },
  { srcRel: 'scripts/build_pptx_mini.py', destName: 'build_pptx_mini.py' },
];

export const BANNED_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.jsx',
  '.php',
  '.rb',
  '.swift',
  '.sql',
  '.zip',
  '.rar',
  '.tar',
  '.7z',
  '.gz',
  '.tgz',
  '.doc',
  '.xls',
  '.ppt',
  '.mp3',
  '.mp4',
  '.wav',
  '.mov',
  '.pyc',
  // Additional hidden/executable binary extensions (fail closed)
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.bin',
  '.class',
]);

export const BANNED_FILENAMES_LOWER = new Set(['.ds_store', 'thumbs.db']);

export const DEFAULT_SKILL_REL_DIR = 'skills/lecture-slide-architect';
export const DEFAULT_SCHEMA_REL_PATH = 'src/schemas/slide-schema.json';

/**
 * Read the target plugin version dynamically from `<repoRoot>/plugin.json`.
 * Returns `null` if `plugin.json` is missing, unreadable, or lacks a non-empty string version.
 *
 * @param {string} repoRoot
 * @returns {string | null}
 */
export function readPluginVersion(repoRoot) {
  const pluginPath = join(resolve(repoRoot), 'plugin.json');
  if (!existsSync(pluginPath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(pluginPath, 'utf-8'));
    if (parsed && typeof parsed.version === 'string' && parsed.version.trim() !== '') {
      return parsed.version.trim();
    }
  } catch {
    // Let validateManifests report JSON parse errors
  }
  return null;
}

/**
 * Build the default relative release ZIP path for a given plugin version.
 *
 * @param {string} version
 * @returns {string}
 */
export function getDefaultOutRelZip(version) {
  return `dist/releases/${EXPECTED_PLUGIN_NAME}-v${version}.zip`;
}

export function getDefaultChatGptPluginRelZip(version) {
  return `dist/releases/chatgpt-plugin-${EXPECTED_PLUGIN_NAME}-v${version}.zip`;
}

export function getDefaultChatGptProjectFilesRelDir() {
  return 'dist/releases/ChatGPT-Project-Files';
}

const DEFAULT_REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const EXPECTED_PLUGIN_VERSION = readPluginVersion(DEFAULT_REPO_ROOT) ?? '6.2.1';
export const DEFAULT_OUT_REL_ZIP = getDefaultOutRelZip(EXPECTED_PLUGIN_VERSION);
export const DEFAULT_CHATGPT_PLUGIN_REL_ZIP = getDefaultChatGptPluginRelZip(EXPECTED_PLUGIN_VERSION);
export const DEFAULT_CHATGPT_PROJECT_FILES_REL_DIR = getDefaultChatGptProjectFilesRelDir();

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

/**
 * Compute SHA-256 hex digest of a file.
 * @param {string} filePath
 * @returns {string}
 */
export function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

/**
 * Normalize a relative path to POSIX separators.
 * @param {string} p
 * @returns {string}
 */
function toPosix(p) {
  return p.split(sep).join('/');
}

/**
 * Parse a single YAML scalar line value (double-quoted, single-quoted, or plain).
 * @param {string} raw
 * @returns {string}
 */
function parseYamlScalar(raw) {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return '';

  if (trimmed.startsWith('"')) {
    let out = '';
    for (let i = 1; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === '\\' && i + 1 < trimmed.length) {
        const next = trimmed[++i];
        if (next === 'n') out += '\n';
        else if (next === 'r') out += '\r';
        else if (next === 't') out += '\t';
        else if (next === '"' || next === '\\' || next === '/') out += next;
        else out += `\\${next}`;
      } else if (ch === '"') {
        return out;
      } else {
        out += ch;
      }
    }
    return out;
  }

  if (trimmed.startsWith("'")) {
    let out = '';
    for (let i = 1; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === "'" && trimmed[i + 1] === "'") {
        out += "'";
        i++;
      } else if (ch === "'") {
        return out;
      } else {
        out += ch;
      }
    }
    return out;
  }

  // Strip unquoted inline comment (` #...`)
  const commentIdx = trimmed.search(/\s+#/);
  return (commentIdx >= 0 ? trimmed.slice(0, commentIdx) : trimmed).trim();
}

/**
 * Parse YAML frontmatter (`--- ... ---`) and markdown body from SKILL.md text.
 * Supports single-line quoted/unquoted scalars, multiline folded (`>`/`>-`)
 * and literal (`|`/`|-`) block scalars, plain indented continuations, and
 * nested objects (without letting nested keys shadow top-level keys).
 *
 * @param {string} markdownText
 * @returns {{ frontmatter: Record<string, unknown>, body: string }}
 */
export function parseFrontmatter(markdownText) {
  const normalized = markdownText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  if (lines.length < 3 || lines[0].trim() !== '---') {
    throw new Error('SKILL.md is missing opening YAML frontmatter delimiter "---" on line 1');
  }

  let closingIdx = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') {
      closingIdx = i;
      break;
    }
  }

  if (closingIdx === -1) {
    throw new Error('SKILL.md is missing closing YAML frontmatter delimiter "---"');
  }

  const fmLines = lines.slice(1, closingIdx);
  const body = lines.slice(closingIdx + 1).join('\n');
  /** @type {Record<string, unknown>} */
  const frontmatter = {};

  let i = 0;
  while (i < fmLines.length) {
    const line = fmLines[i];
    const trimmed = line.trim();

    if (trimmed === '' || trimmed.startsWith('#')) {
      i++;
      continue;
    }

    // Ignore unexpected indented lines outside a block
    if (/^\s/.test(line)) {
      i++;
      continue;
    }

    const match = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!match) {
      throw new Error(`Invalid YAML frontmatter line ${i + 2}: "${line}"`);
    }

    const key = match[1];
    const rawVal = match[2];
    const blockMatch = rawVal.trim().match(/^([>|])([+-])?(?:\d+)?(?:\s+#.*)?$/);

    if (blockMatch) {
      const style = blockMatch[1];
      const chomp = blockMatch[2] || '';
      const blockLines = [];
      i++;
      while (i < fmLines.length && (fmLines[i].trim() === '' || /^\s/.test(fmLines[i]))) {
        blockLines.push(fmLines[i]);
        i++;
      }

      const indents = blockLines
        .filter((l) => l.trim() !== '')
        .map((l) => l.match(/^(\s*)/)[1].length);
      const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
      const stripped = blockLines.map((l) => (l.trim() === '' ? '' : l.slice(minIndent)));

      let trailingBlanks = 0;
      while (stripped.length > 0 && stripped[stripped.length - 1] === '') {
        stripped.pop();
        trailingBlanks++;
      }

      let value;
      if (style === '|') {
        value = stripped.join('\n');
      } else {
        // Folded scalar (`>`): join adjacent non-empty lines with a single space,
        // preserve blank lines as paragraph breaks.
        const parts = [];
        let blankRun = 0;
        for (const sl of stripped) {
          if (sl === '') {
            blankRun++;
          } else {
            if (parts.length > 0) {
              parts.push(blankRun > 0 ? '\n'.repeat(blankRun) : ' ');
            }
            parts.push(sl);
            blankRun = 0;
          }
        }
        value = parts.join('');
      }

      if (chomp === '+' && trailingBlanks > 0) {
        value += '\n'.repeat(trailingBlanks);
      }

      frontmatter[key] = value;
      continue;
    }

    if (rawVal.trim() === '') {
      // Collect nested mapping or sequence under this top-level key
      const nestedLines = [];
      i++;
      while (i < fmLines.length && (fmLines[i].trim() === '' || /^\s/.test(fmLines[i]))) {
        if (fmLines[i].trim() !== '' && !fmLines[i].trim().startsWith('#')) {
          nestedLines.push(fmLines[i].trim());
        }
        i++;
      }

      if (nestedLines.length === 0) {
        frontmatter[key] = '';
      } else if (nestedLines.every((l) => l.startsWith('- '))) {
        frontmatter[key] = nestedLines.map((l) => parseYamlScalar(l.slice(2)));
      } else {
        /** @type {Record<string, string>} */
        const nestedObj = {};
        for (const nl of nestedLines) {
          const nm = nl.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
          if (nm) {
            nestedObj[nm[1]] = parseYamlScalar(nm[2]);
          }
        }
        frontmatter[key] = nestedObj;
      }
      continue;
    }

    // Inline scalar (possibly with indented plain continuation lines)
    let value = parseYamlScalar(rawVal);
    const isQuoted = rawVal.trim().startsWith('"') || rawVal.trim().startsWith("'");
    i++;
    if (!isQuoted) {
      while (i < fmLines.length && /^\s+\S/.test(fmLines[i])) {
        const cont = fmLines[i].trim();
        if (!cont.startsWith('#')) {
          value = `${value} ${parseYamlScalar(cont)}`;
        }
        i++;
      }
    }
    frontmatter[key] = value;
  }

  return { frontmatter, body };
}

/**
 * Walk a skill directory recursively, failing closed on symlinks, dotfiles,
 * OS junk files, and Gemini-banned extensions.
 *
 * @param {string} skillDir
 * @returns {{ files: Array<{ absPath: string, relPath: string, size: number }>, errors: string[], totalBytes: number }}
 */
function scanSkillTree(skillDir) {
  const root = resolve(skillDir);
  /** @type {Array<{ absPath: string, relPath: string, size: number }>} */
  const files = [];
  /** @type {string[]} */
  const errors = [];
  let totalBytes = 0;

  /**
   * @param {string} currentDir
   */
  function walk(currentDir) {
    const entries = readdirSync(currentDir).sort();
    for (const name of entries) {
      const absPath = join(currentDir, name);
      const relPath = toPosix(relative(root, absPath));
      const stat = lstatSync(absPath);

      if (stat.isSymbolicLink()) {
        errors.push(`Symlink not allowed in skill directory: ${relPath}`);
        continue;
      }

      const lowerName = name.toLowerCase();
      if (BANNED_FILENAMES_LOWER.has(lowerName)) {
        errors.push(`Banned hidden/OS file found in skill directory: ${relPath}`);
        continue;
      }

      if (name.startsWith('.')) {
        errors.push(`Hidden file or directory not allowed in skill directory: ${relPath}`);
        continue;
      }

      if (stat.isDirectory()) {
        if (name === '__pycache__') {
          continue;
        }
        walk(absPath);
      } else if (stat.isFile()) {
        const ext = extname(name).toLowerCase();
        if (BANNED_EXTENSIONS.has(ext)) {
          errors.push(`Gemini-banned extension "${ext}" found in skill directory: ${relPath}`);
        }
        files.push({ absPath, relPath, size: stat.size });
        totalBytes += stat.size;
      } else {
        errors.push(`Unsupported special file found in skill directory: ${relPath}`);
      }
    }
  }

  walk(root);
  files.sort((a, b) => a.relPath.localeCompare(b.relPath));

  return { files, errors, totalBytes };
}

// ---------------------------------------------------------------------------
// 1. validateSkillDir(skillDir, schemaSourcePath)
// ---------------------------------------------------------------------------

/**
 * Validate a portable Agent Skill directory against Portable Skills-Only and Gemini/ChatGPT/Claude rules.
 *
 * @param {string} skillDir
 * @param {string} [schemaSourcePath]
 */
export function validateSkillDir(skillDir, schemaSourcePath) {
  const root = resolve(skillDir);
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const warnings = [];
  /** @type {Record<string, unknown> | null} */
  let frontmatter = null;
  let totalChars = 0;
  let bodyChars = 0;
  let estimatedTokens = 0;
  /** @type {string[]} */
  let referenceFiles = [];
  /** @type {string | null} */
  let schemaSha256 = null;

  if (!existsSync(root) || !statSync(root).isDirectory()) {
    return {
      valid: false,
      errors: [`Skill directory does not exist: ${root}`],
      warnings,
      frontmatter: null,
      stats: {
        fileCount: 0,
        referenceCount: 0,
        referenceFiles: [],
        totalChars: 0,
        bodyChars: 0,
        estimatedTokens: 0,
        totalBytes: 0,
        schemaSha256: null,
      },
    };
  }

  // 1. Fail-closed directory walk (banned extensions, hidden files, symlinks)
  const scan = scanSkillTree(root);
  errors.push(...scan.errors);

  // 2. SKILL.md frontmatter + token budget checks
  const skillMdPath = join(root, 'SKILL.md');
  if (!existsSync(skillMdPath) || !lstatSync(skillMdPath).isFile()) {
    errors.push('Missing required root file: SKILL.md');
  } else {
    try {
      const rawSkillMd = readFileSync(skillMdPath, 'utf-8');
      totalChars = rawSkillMd.length;
      const parsed = parseFrontmatter(rawSkillMd);
      frontmatter = parsed.frontmatter;

      const name = typeof frontmatter.name === 'string' ? frontmatter.name : '';
      const description =
        typeof frontmatter.description === 'string' ? frontmatter.description : '';

      if (!name) {
        errors.push('SKILL.md frontmatter is missing required string field "name"');
      } else {
        if (!SKILL_NAME_REGEX.test(name)) {
          errors.push(
            `SKILL.md frontmatter "name" must be lowercase kebab-case (/^[a-z0-9]+(-[a-z0-9]+)*$/): got "${name}"`
          );
        }
        if (name.length > MAX_NAME_LENGTH) {
          errors.push(
            `SKILL.md frontmatter "name" exceeds ${MAX_NAME_LENGTH} characters (${name.length} chars)`
          );
        }
      }

      if (!description || description.trim().length === 0) {
        errors.push('SKILL.md frontmatter "description" must be a non-empty string');
      } else if (description.length > MAX_DESCRIPTION_LENGTH) {
        errors.push(
          `SKILL.md frontmatter "description" exceeds Gemini cap of ${MAX_DESCRIPTION_LENGTH} characters (${description.length} chars)`
        );
      }

      bodyChars = parsed.body.trim().length;
      estimatedTokens = Math.ceil(bodyChars / CHARS_PER_TOKEN);

      if (bodyChars === 0) {
        errors.push('SKILL.md body must not be empty');
      } else if (estimatedTokens > MAX_BODY_TOKENS) {
        errors.push(
          `SKILL.md body exceeds ${MAX_BODY_TOKENS} estimated tokens (${estimatedTokens} tokens from ${bodyChars} chars)`
        );
      } else if (estimatedTokens > WARN_BODY_TOKENS) {
        warnings.push(
          `SKILL.md body is approaching the ${MAX_BODY_TOKENS} token limit (${estimatedTokens} tokens from ${bodyChars} chars)`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`Failed to parse SKILL.md frontmatter: ${msg}`);
    }
  }

  // 3. references/ must contain EXACTLY 5 .md files (ChatGPT Free 5-file cap guard)
  const refsDir = join(root, 'references');
  if (!existsSync(refsDir) || !statSync(refsDir).isDirectory()) {
    errors.push('Missing required directory: references/');
  } else {
    const refEntries = scan.files.filter((f) => f.relPath.startsWith('references/'));
    const nonMdRefs = refEntries.filter((f) => extname(f.relPath).toLowerCase() !== '.md');
    const mdRefs = refEntries.filter((f) => extname(f.relPath).toLowerCase() === '.md');
    referenceFiles = mdRefs.map((f) => f.relPath);

    if (nonMdRefs.length > 0) {
      errors.push(
        `references/ must contain only .md files; found: ${nonMdRefs.map((f) => f.relPath).join(', ')}`
      );
    }

    if (mdRefs.length !== REQUIRED_REFERENCE_COUNT) {
      errors.push(
        `references/ must contain exactly ${REQUIRED_REFERENCE_COUNT} .md files (ChatGPT Free 5-file cap); found ${mdRefs.length}`
      );
    }
  }

  // 4. assets/slide-schema.json existence, JSON validity, and SHA-256 sync check
  const assetSchemaPath = join(root, 'assets', 'slide-schema.json');
  if (!existsSync(assetSchemaPath) || !lstatSync(assetSchemaPath).isFile()) {
    errors.push('Missing required schema asset: assets/slide-schema.json');
  } else {
    try {
      JSON.parse(readFileSync(assetSchemaPath, 'utf-8'));
      schemaSha256 = sha256File(assetSchemaPath);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`assets/slide-schema.json is not valid JSON: ${msg}`);
    }

    if (schemaSourcePath) {
      const resolvedSource = resolve(schemaSourcePath);
      if (!existsSync(resolvedSource)) {
        errors.push(`Schema source file does not exist: ${resolvedSource}`);
      } else if (schemaSha256) {
        const sourceSha = sha256File(resolvedSource);
        if (sourceSha !== schemaSha256) {
          errors.push(
            `assets/slide-schema.json is out of sync with ${resolvedSource} (expected SHA-256 ${sourceSha}, got ${schemaSha256})`
          );
        }
      }
    }
  }

  // 5. Total uncompressed size check (< 1 MB)
  if (scan.totalBytes >= MAX_PACKAGE_BYTES) {
    errors.push(
      `Total uncompressed skill size (${scan.totalBytes} bytes) must be < ${MAX_PACKAGE_BYTES} bytes (1 MB)`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    frontmatter,
    stats: {
      fileCount: scan.files.length,
      referenceCount: referenceFiles.length,
      referenceFiles,
      totalChars,
      bodyChars,
      estimatedTokens,
      totalBytes: scan.totalBytes,
      schemaSha256,
    },
  };
}

// ---------------------------------------------------------------------------
// 2. validateManifests(repoRoot)
// ---------------------------------------------------------------------------

/**
 * Recursively check a JSON manifest object for forbidden MCP references
 * (`mcp.json`, `mcpServers`, `mcp`) and `../` path traversal strings.
 *
 * @param {unknown} node
 * @param {string} manifestLabel
 * @param {string} jsonPath
 * @param {string[]} errors
 */
function scanManifestNode(node, manifestLabel, jsonPath, errors) {
  if (typeof node === 'string') {
    if (/(^|[\\/])\.\.([\\/]|$)/.test(node)) {
      errors.push(
        `${manifestLabel} (${jsonPath}): path traversal ("..") is forbidden: "${node}"`
      );
    }
    if (/mcp\.json/i.test(node)) {
      errors.push(
        `${manifestLabel} (${jsonPath}): Skills-only plugin must not reference mcp.json ("${node}")`
      );
    }
    return;
  }

  if (Array.isArray(node)) {
    node.forEach((item, idx) => scanManifestNode(item, manifestLabel, `${jsonPath}[${idx}]`, errors));
    return;
  }

  if (node && typeof node === 'object') {
    for (const [key, val] of Object.entries(node)) {
      const nextPath = jsonPath ? `${jsonPath}.${key}` : key;
      const lowerKey = key.toLowerCase();
      if (lowerKey === 'mcp' || lowerKey === 'mcpservers' || lowerKey === 'mcpconfig') {
        errors.push(
          `${manifestLabel} (${nextPath}): Skills-only plugin manifest must not define "${key}"`
        );
      }
      scanManifestNode(val, manifestLabel, nextPath, errors);
    }
  }
}

/**
 * Validate a relative path referenced by a manifest stays inside repoRoot,
 * contains no `..`, contains no symlinks along any component, does not point
 * to `dist/`, exists on disk, and its realpath stays inside repoRoot.
 *
 * @param {unknown} relPath
 * @param {string} label
 * @param {string} rootResolved
 * @param {string[]} errors
 * @param {{ mustBeFile?: boolean, strictlyInsideRoot?: boolean }} [options]
 */
function validateManifestRelativePath(relPath, label, rootResolved, errors, options = {}) {
  const { mustBeFile = false, strictlyInsideRoot = false } = options;

  if (typeof relPath !== 'string' || relPath.trim() === '') {
    errors.push(`${label}: expected a non-empty relative path string`);
    return;
  }

  if (relPath.includes('\0')) {
    errors.push(`${label}: NUL byte is not allowed in path`);
    return;
  }

  const trimmedRel = relPath.trim();
  const posixRel = trimmedRel.replace(/\\/g, '/');

  if (
    isAbsolute(trimmedRel) ||
    posixRel.startsWith('/') ||
    /^[A-Za-z]:\//.test(posixRel)
  ) {
    errors.push(`${label}: absolute paths are not allowed ("${relPath}")`);
    return;
  }

  const rawSegments = posixRel.split('/').filter((seg) => seg !== '');
  if (rawSegments.includes('..')) {
    errors.push(`${label}: path traversal ("../") is not allowed ("${relPath}")`);
    return;
  }

  const cleanSegments = rawSegments.filter((seg) => seg !== '.');
  const normalizedRel = cleanSegments.join('/');
  if (normalizedRel === 'dist' || normalizedRel.startsWith('dist/')) {
    errors.push(`${label}: manifest path must point to git-tracked sources, never dist/ ("${relPath}")`);
    return;
  }

  const target = resolve(rootResolved, ...cleanSegments);
  if (target !== rootResolved && !target.startsWith(rootResolved + sep)) {
    errors.push(`${label}: resolved path escapes repo root ("${relPath}")`);
    return;
  }

  if (strictlyInsideRoot && target === rootResolved) {
    errors.push(`${label}: path must point to a file strictly inside repo root ("${relPath}")`);
    return;
  }

  // Walk every component inside repoRoot and fail closed on symlinks (including broken symlinks)
  let current = rootResolved;
  for (const seg of cleanSegments) {
    current = join(current, seg);
    let stat;
    try {
      stat = lstatSync(current);
    } catch {
      errors.push(`${label}: referenced path "${relPath}" does not exist inside repo root`);
      return;
    }
    if (stat.isSymbolicLink()) {
      errors.push(`${label}: symlink is not allowed ("${relPath}")`);
      return;
    }
  }

  if (!existsSync(target)) {
    errors.push(`${label}: referenced path "${relPath}" does not exist inside repo root`);
    return;
  }

  if (mustBeFile) {
    const targetStat = lstatSync(target);
    if (!targetStat.isFile()) {
      errors.push(`${label}: referenced path "${relPath}" must be a regular file`);
      return;
    }
  }

  const rootReal = realpathSync(rootResolved);
  const targetReal = realpathSync(target);
  if (
    (strictlyInsideRoot && targetReal === rootReal) ||
    (targetReal !== rootReal && !targetReal.startsWith(rootReal + sep))
  ) {
    errors.push(`${label}: realpath escapes repo root ("${relPath}")`);
  }
}

/**
 * Parse a JSON manifest file safely.
 *
 * @param {string} absPath
 * @param {string} label
 * @param {string[]} errors
 * @returns {Record<string, any> | null}
 */
function readJsonManifest(absPath, label, errors) {
  if (!existsSync(absPath)) {
    errors.push(`Missing required manifest: ${label}`);
    return null;
  }
  try {
    const parsed = JSON.parse(readFileSync(absPath, 'utf-8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      errors.push(`${label}: top-level JSON value must be an object`);
      return null;
    }
    return parsed;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    errors.push(`${label}: invalid JSON (${msg})`);
    return null;
  }
}

/**
 * Validate all 3 Portable Skills-only plugin manifests inside `repoRoot`:
 *   - `plugin.json` (source of truth for target SemVer)
 *   - `.agents/plugins/marketplace.json`
 *   - `.claude-plugin/plugin.json`
 *
 * @param {string} repoRoot
 */
export function validateManifests(repoRoot) {
  const rootResolved = resolve(repoRoot);
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const warnings = [];

  const rootPlugin = readJsonManifest(join(rootResolved, 'plugin.json'), 'plugin.json', errors);
  const marketplace = readJsonManifest(
    join(rootResolved, '.agents', 'plugins', 'marketplace.json'),
    '.agents/plugins/marketplace.json',
    errors
  );
  const claudePlugin = readJsonManifest(
    join(rootResolved, '.claude-plugin', 'plugin.json'),
    '.claude-plugin/plugin.json',
    errors
  );
  const packageJsonPath = join(rootResolved, 'package.json');
  const packageJson = existsSync(packageJsonPath)
    ? readJsonManifest(packageJsonPath, 'package.json', errors)
    : null;

  /** @type {string | null} */
  let targetVersion = null;
  /** @type {string | null} */
  let claudeVersion = null;
  /** @type {string | null} */
  let packageVersion = null;

  // Validate plugin.json (Portable Agent Plugins 1.0)
  if (rootPlugin) {
    scanManifestNode(rootPlugin, 'plugin.json', '$', errors);

    if (rootPlugin.name !== EXPECTED_PLUGIN_NAME) {
      errors.push(
        `plugin.json: expected name "${EXPECTED_PLUGIN_NAME}", got "${String(rootPlugin.name ?? '')}"`
      );
    }
    if (typeof rootPlugin.version === 'string' && SEMVER_REGEX.test(rootPlugin.version)) {
      targetVersion = rootPlugin.version;
    } else {
      errors.push(
        `plugin.json: "version" must be a valid SemVer string (e.g. "6.2.1"), got "${String(rootPlugin.version ?? '')}"`
      );
    }
    if (typeof rootPlugin.description !== 'string' || rootPlugin.description.trim() === '') {
      errors.push('plugin.json: missing non-empty "description"');
    }
    if (typeof rootPlugin.$schema !== 'string' || !rootPlugin.$schema.includes('plugin.schema.json')) {
      warnings.push('plugin.json: missing Portable Agent Plugins $schema URL');
    }
    if (rootPlugin.skills !== undefined) {
      const skillPaths = Array.isArray(rootPlugin.skills) ? rootPlugin.skills : [rootPlugin.skills];
      skillPaths.forEach((p, idx) =>
        validateManifestRelativePath(p, `plugin.json skills[${idx}]`, rootResolved, errors)
      );
    }
    const openaiExt = rootPlugin.extensions?.['com.openai'];
    if (openaiExt && typeof openaiExt === 'object') {
      const iface = openaiExt.interface;
      if (iface && typeof iface === 'object') {
        if (typeof iface.displayName !== 'string' || iface.displayName.trim() === '') {
          errors.push(
            'plugin.json extensions["com.openai"].interface.displayName must be a non-empty string'
          );
        } else if (iface.displayName.length > MAX_OPENAI_DISPLAY_NAME_LENGTH) {
          errors.push(
            `plugin.json extensions["com.openai"].interface.displayName exceeds ${MAX_OPENAI_DISPLAY_NAME_LENGTH} characters (${iface.displayName.length} chars)`
          );
        }

        if (typeof iface.shortDescription !== 'string' || iface.shortDescription.trim() === '') {
          errors.push(
            'plugin.json extensions["com.openai"].interface.shortDescription must be a non-empty string'
          );
        } else if (iface.shortDescription.length > MAX_OPENAI_SHORT_DESCRIPTION_LENGTH) {
          errors.push(
            `plugin.json extensions["com.openai"].interface.shortDescription exceeds ${MAX_OPENAI_SHORT_DESCRIPTION_LENGTH} characters (${iface.shortDescription.length} chars)`
          );
        }

        if (iface.longDescription !== undefined) {
          if (typeof iface.longDescription !== 'string') {
            errors.push(
              'plugin.json extensions["com.openai"].interface.longDescription must be a string'
            );
          } else if (iface.longDescription.length > MAX_OPENAI_LONG_DESCRIPTION_LENGTH) {
            errors.push(
              `plugin.json extensions["com.openai"].interface.longDescription exceeds ${MAX_OPENAI_LONG_DESCRIPTION_LENGTH} characters (${iface.longDescription.length} chars)`
            );
          }
        }

        if (iface.defaultPrompt !== undefined) {
          if (!Array.isArray(iface.defaultPrompt)) {
            errors.push(
              'plugin.json extensions["com.openai"].interface.defaultPrompt must be an array'
            );
          } else {
            if (iface.defaultPrompt.length > MAX_OPENAI_DEFAULT_PROMPT_COUNT) {
              errors.push(
                `plugin.json extensions["com.openai"].interface.defaultPrompt exceeds ${MAX_OPENAI_DEFAULT_PROMPT_COUNT} items (${iface.defaultPrompt.length} items)`
              );
            }
            iface.defaultPrompt.forEach((entry, idx) => {
              if (typeof entry !== 'string' || entry.trim() === '') {
                errors.push(
                  `plugin.json extensions["com.openai"].interface.defaultPrompt[${idx}] must be a non-empty string`
                );
              } else if (entry.length > MAX_OPENAI_DEFAULT_PROMPT_LENGTH) {
                errors.push(
                  `plugin.json extensions["com.openai"].interface.defaultPrompt[${idx}] exceeds ${MAX_OPENAI_DEFAULT_PROMPT_LENGTH} characters (${entry.length} chars)`
                );
              }
            });
          }
        }

        if (typeof iface.category !== 'string' || !OPENAI_CATEGORIES.has(iface.category)) {
          errors.push(
            `plugin.json extensions["com.openai"].interface.category must be an official OpenAI category (got "${String(iface.category ?? '')}")`
          );
        }

        if (iface.composerIcon !== undefined) {
          validateManifestRelativePath(
            iface.composerIcon,
            'plugin.json extensions["com.openai"].interface.composerIcon',
            rootResolved,
            errors,
            { mustBeFile: true, strictlyInsideRoot: true }
          );
        }
        if (iface.logo !== undefined) {
          validateManifestRelativePath(
            iface.logo,
            'plugin.json extensions["com.openai"].interface.logo',
            rootResolved,
            errors,
            { mustBeFile: true, strictlyInsideRoot: true }
          );
        }
      }
    }
  }

  // Validate .agents/plugins/marketplace.json (Codex CLI / ChatGPT Desktop)
  if (marketplace) {
    scanManifestNode(marketplace, '.agents/plugins/marketplace.json', '$', errors);

    if (typeof marketplace.name !== 'string' || marketplace.name.trim() === '') {
      errors.push('.agents/plugins/marketplace.json: missing non-empty "name"');
    }

    if (
      marketplace.interface &&
      typeof marketplace.interface === 'object' &&
      marketplace.interface.displayName !== undefined
    ) {
      if (
        typeof marketplace.interface.displayName !== 'string' ||
        marketplace.interface.displayName.trim() === ''
      ) {
        errors.push(
          '.agents/plugins/marketplace.json interface.displayName must be a non-empty string'
        );
      } else if (marketplace.interface.displayName.length > MAX_OPENAI_DISPLAY_NAME_LENGTH) {
        errors.push(
          `.agents/plugins/marketplace.json interface.displayName exceeds ${MAX_OPENAI_DISPLAY_NAME_LENGTH} characters (${marketplace.interface.displayName.length} chars)`
        );
      }
    }

    if (!Array.isArray(marketplace.plugins) || marketplace.plugins.length === 0) {
      errors.push('.agents/plugins/marketplace.json: "plugins" must be a non-empty array');
    } else {
      const matchingEntry = marketplace.plugins.find(
        (entry) => entry && typeof entry === 'object' && entry.name === EXPECTED_PLUGIN_NAME
      );

      if (!matchingEntry) {
        errors.push(
          `.agents/plugins/marketplace.json: missing plugin entry with name "${EXPECTED_PLUGIN_NAME}"`
        );
      }

      marketplace.plugins.forEach((entry, idx) => {
        if (!entry || typeof entry !== 'object') {
          errors.push(`.agents/plugins/marketplace.json plugins[${idx}]: must be an object`);
          return;
        }
        if (entry.version !== undefined) {
          if (typeof entry.version !== 'string' || !SEMVER_REGEX.test(entry.version)) {
            errors.push(
              `.agents/plugins/marketplace.json plugins[${idx}]: "version" must be a valid SemVer string, got "${String(entry.version)}"`
            );
          } else if (targetVersion && entry.version !== targetVersion) {
            errors.push(
              `.agents/plugins/marketplace.json plugins[${idx}]: expected version "${targetVersion}" (matching plugin.json), got "${String(entry.version)}"`
            );
          }
        }
        if (entry.category !== undefined || entry.name === EXPECTED_PLUGIN_NAME) {
          if (typeof entry.category !== 'string' || !OPENAI_CATEGORIES.has(entry.category)) {
            errors.push(
              `.agents/plugins/marketplace.json plugins[${idx}].category must be an official OpenAI category (got "${String(entry.category ?? '')}")`
            );
          }
        }
        const source = entry.source;
        if (!source || typeof source !== 'object' || source.source !== 'local') {
          errors.push(
            `.agents/plugins/marketplace.json plugins[${idx}].source: expected { source: "local", path: "./" }`
          );
          return;
        }
        validateManifestRelativePath(
          source.path,
          `.agents/plugins/marketplace.json plugins[${idx}].source.path`,
          rootResolved,
          errors
        );
        if (entry.name === EXPECTED_PLUGIN_NAME && source.path !== './') {
          errors.push(
            `.agents/plugins/marketplace.json: plugin "${EXPECTED_PLUGIN_NAME}" source.path must be "./", got "${String(source.path)}"`
          );
        }
      });
    }
  }

  // Validate .claude-plugin/plugin.json (Claude Code)
  if (claudePlugin) {
    scanManifestNode(claudePlugin, '.claude-plugin/plugin.json', '$', errors);

    if (claudePlugin.name !== EXPECTED_PLUGIN_NAME) {
      errors.push(
        `.claude-plugin/plugin.json: expected name "${EXPECTED_PLUGIN_NAME}", got "${String(claudePlugin.name ?? '')}"`
      );
    }
    if (typeof claudePlugin.version === 'string' && SEMVER_REGEX.test(claudePlugin.version)) {
      claudeVersion = claudePlugin.version;
    } else {
      errors.push(
        `.claude-plugin/plugin.json: "version" must be a valid SemVer string (e.g. "6.2.1"), got "${String(claudePlugin.version ?? '')}"`
      );
    }
    if (typeof claudePlugin.description !== 'string' || claudePlugin.description.trim() === '') {
      errors.push('.claude-plugin/plugin.json: missing non-empty "description"');
    }

    const claudeSkills = Array.isArray(claudePlugin.skills)
      ? claudePlugin.skills
      : typeof claudePlugin.skills === 'string'
        ? [claudePlugin.skills]
        : [];

    if (claudeSkills.length === 0) {
      errors.push('.claude-plugin/plugin.json: "skills" must include "./skills/"');
    } else {
      claudeSkills.forEach((p, idx) =>
        validateManifestRelativePath(
          p,
          `.claude-plugin/plugin.json skills[${idx}]`,
          rootResolved,
          errors
        )
      );
      if (!claudeSkills.includes('./skills/')) {
        errors.push(
          `.claude-plugin/plugin.json: "skills" must include "./skills/" (found: ${JSON.stringify(claudeSkills)})`
        );
      }
    }

    if (existsSync(join(rootResolved, '.claude-plugin', 'skills'))) {
      errors.push(
        '.claude-plugin/skills/ must NOT exist; skills belong at repository root ./skills/'
      );
    }
  }

  // Validate package.json version (when present)
  if (packageJson) {
    if (typeof packageJson.version === 'string' && SEMVER_REGEX.test(packageJson.version)) {
      packageVersion = packageJson.version;
    } else {
      errors.push(
        `package.json: "version" must be a valid SemVer string (e.g. "6.2.1"), got "${String(packageJson.version ?? '')}"`
      );
    }
  }

  // Cross-manifest consistency check
  if (rootPlugin && claudePlugin) {
    if (rootPlugin.name !== claudePlugin.name) {
      errors.push(
        `Manifest name mismatch: plugin.json ("${rootPlugin.name}") vs .claude-plugin/plugin.json ("${claudePlugin.name}")`
      );
    }
    if (targetVersion && claudeVersion && targetVersion !== claudeVersion) {
      errors.push(
        `Manifest version mismatch: plugin.json ("${targetVersion}") vs .claude-plugin/plugin.json ("${claudeVersion}")`
      );
    }
  }
  if (targetVersion && packageVersion && targetVersion !== packageVersion) {
    errors.push(
      `Manifest version mismatch: plugin.json ("${targetVersion}") vs package.json ("${packageVersion}")`
    );
  }

  return {
    valid: errors.length === 0,
    version: targetVersion,
    errors,
    warnings,
    manifests: {
      plugin: rootPlugin,
      marketplace,
      claudePlugin,
      packageJson,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. packSkillZip(skillDir, outZipPath)
// ---------------------------------------------------------------------------

const PYTHON_ZIP_BUILDER = `
import json, os, sys, zipfile

skill_dir = os.path.abspath(sys.argv[1])
out_zip = os.path.abspath(sys.argv[2])
skill_dir_real = os.path.realpath(skill_dir)

def is_strictly_inside(parent_real, child_real):
    try:
        return os.path.commonpath([parent_real, child_real]) == parent_real and child_real != parent_real
    except ValueError:
        return False

if os.path.islink(skill_dir) or not os.path.isdir(skill_dir):
    raise ValueError(f"skill_dir must be a regular non-symlink directory: {skill_dir!r}")

entries = []
for dirpath, dirnames, filenames in os.walk(skill_dir, followlinks=False):
    for dname in dirnames:
        abs_dir = os.path.join(dirpath, dname)
        if os.path.islink(abs_dir):
            raise ValueError(f"Symlink directory not allowed in skill_dir: {abs_dir!r}")
        if not is_strictly_inside(skill_dir_real, os.path.realpath(abs_dir)):
            raise ValueError(f"Skill directory realpath escapes skill_dir: {abs_dir!r}")
    # Gemini Safety Valve: exclude scripts/ (*.py) and any Python __pycache__ from Gemini App Skills ZIP
    # (ChatGPT Plugin ZIP includes skills/<name>/scripts/build_pptx_mini.py)
    dirnames[:] = sorted(
        d for d in dirnames if d != '__pycache__' and not (dirpath == skill_dir and d == 'scripts')
    )
    filenames.sort()
    for fname in filenames:
        abs_path = os.path.join(dirpath, fname)
        if os.path.islink(abs_path):
            raise ValueError(f"Symlink file not allowed in skill_dir: {abs_path!r}")
        if not is_strictly_inside(skill_dir_real, os.path.realpath(abs_path)):
            raise ValueError(f"Skill file realpath escapes skill_dir: {abs_path!r}")
        if fname.lower().endswith('.py'):
            continue
        rel_path = os.path.relpath(abs_path, skill_dir).replace(os.sep, '/')
        if rel_path == 'scripts' or rel_path.startswith('scripts/'):
            continue
        entries.append((rel_path, abs_path))

# Deterministic order with SKILL.md guaranteed first at ZIP root
entries.sort(key=lambda item: (0 if item[0] == 'SKILL.md' else 1, item[0]))

os.makedirs(os.path.dirname(out_zip), exist_ok=True)
uncompressed_bytes = 0
with zipfile.ZipFile(out_zip, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for rel_path, abs_path in entries:
        with open(abs_path, 'rb') as f:
            data = f.read()
        uncompressed_bytes += len(data)
        info = zipfile.ZipInfo(filename=rel_path, date_time=(2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        zf.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

print(json.dumps({
    "entries": [rel for rel, _ in entries],
    "uncompressedBytes": uncompressed_bytes,
}))
`.trim();

/**
 * Package `skillDir` into a clean deterministic Gemini App Skills ZIP with
 * `SKILL.md` at ZIP root, excluding `scripts/` (`*.py`) as a Gemini Safety Valve.
 * Uses Python's stdlib `zipfile` via `execFileSync('python3', ['-c', ...])`.
 *
 * @param {string} skillDir
 * @param {string} outZipPath
 */
export function packSkillZip(skillDir, outZipPath) {
  const resolvedSkillDir = resolve(skillDir);
  const resolvedOutZip = resolve(outZipPath);

  let skillDirStat;
  try {
    skillDirStat = lstatSync(resolvedSkillDir);
  } catch {
    throw new Error(`Skill directory does not exist: ${resolvedSkillDir}`);
  }
  if (skillDirStat.isSymbolicLink() || !skillDirStat.isDirectory()) {
    throw new Error(
      `Refusing to pack skill ZIP: skill directory must be a regular non-symlink directory (${resolvedSkillDir})`
    );
  }

  if (!existsSync(join(resolvedSkillDir, 'SKILL.md'))) {
    throw new Error(`Cannot pack skill ZIP: SKILL.md not found at root of ${resolvedSkillDir}`);
  }

  // Fail closed before packing if any banned/hidden/symlink file exists
  const scan = scanSkillTree(resolvedSkillDir);
  if (scan.errors.length > 0) {
    throw new Error(`Refusing to pack skill ZIP due to forbidden files:\n- ${scan.errors.join('\n- ')}`);
  }

  if (scan.totalBytes >= MAX_PACKAGE_BYTES) {
    throw new Error(
      `Refusing to pack skill ZIP: uncompressed size (${scan.totalBytes} bytes) must be < ${MAX_PACKAGE_BYTES} bytes (1 MB)`
    );
  }

  mkdirSync(dirname(resolvedOutZip), { recursive: true });

  const stdout = execFileSync(
    'python3',
    ['-c', PYTHON_ZIP_BUILDER, resolvedSkillDir, resolvedOutZip],
    { encoding: 'utf-8' }
  );

  const parsed = JSON.parse(stdout.trim());
  const zipBytes = statSync(resolvedOutZip).size;

  if (parsed.uncompressedBytes >= MAX_PACKAGE_BYTES) {
    rmSync(resolvedOutZip, { force: true });
    throw new Error(
      `Packed skill uncompressed size (${parsed.uncompressedBytes} bytes) exceeds 1 MB limit`
    );
  }

  if (zipBytes >= MAX_PACKAGE_BYTES) {
    rmSync(resolvedOutZip, { force: true });
    throw new Error(`Packed skill ZIP size (${zipBytes} bytes) exceeds 1 MB limit`);
  }

  const sha256 = sha256File(resolvedOutZip);

  return {
    outZipPath: resolvedOutZip,
    entries: parsed.entries,
    fileCount: parsed.entries.length,
    uncompressedBytes: parsed.uncompressedBytes,
    zipBytes,
    sha256,
  };
}

const PYTHON_PLUGIN_ZIP_BUILDER = `
import json, os, posixpath, re, sys, zipfile

manifest_json_path = os.path.abspath(sys.argv[1])
repo_root = os.path.abspath(sys.argv[2])
skill_dir = os.path.abspath(sys.argv[3])
skill_name = sys.argv[4]
out_zip = os.path.abspath(sys.argv[5])

repo_root_real = os.path.realpath(repo_root)
skill_dir_real = os.path.realpath(skill_dir)

def is_strictly_inside(parent_real, child_real):
    try:
        return os.path.commonpath([parent_real, child_real]) == parent_real and child_real != parent_real
    except ValueError:
        return False

if os.path.islink(manifest_json_path) or not os.path.isfile(manifest_json_path):
    raise ValueError(f"plugin.json must be a regular non-symlink file: {manifest_json_path!r}")

if not is_strictly_inside(repo_root_real, os.path.realpath(manifest_json_path)):
    raise ValueError(f"plugin.json realpath escapes repo root: {manifest_json_path!r}")

if os.path.islink(skill_dir) or not os.path.isdir(skill_dir):
    raise ValueError(f"skill_dir must be a regular non-symlink directory: {skill_dir!r}")

def resolve_safe_asset(rel_raw, label):
    if not isinstance(rel_raw, str) or not rel_raw.strip():
        raise ValueError(f"{label}: expected a non-empty relative path string")
    if chr(0) in rel_raw:
        raise ValueError(f"{label}: NUL byte is not allowed")

    normalized = rel_raw.strip().replace(chr(92), "/")
    if normalized.startswith("/") or re.match(r"^[A-Za-z]:/", normalized) or os.path.isabs(normalized):
        raise ValueError(f"{label}: absolute path is not allowed: {rel_raw!r}")

    raw_parts = [p for p in normalized.split("/") if p != ""]
    if any(p == ".." for p in raw_parts):
        raise ValueError(f"{label}: path traversal ('..') is not allowed: {rel_raw!r}")

    parts = [p for p in raw_parts if p != "."]
    if not parts:
        raise ValueError(f"{label}: empty relative path: {rel_raw!r}")

    zip_rel = posixpath.join(*parts)
    if zip_rel == "dist" or zip_rel.startswith("dist/"):
        raise ValueError(f"{label}: asset path must not reference dist/: {rel_raw!r}")

    # Walk every path component under repo_root and reject any symlink
    cur = repo_root
    for part in parts:
        cur = os.path.join(cur, part)
        if os.path.islink(cur):
            raise ValueError(f"{label}: symlink is not allowed: {rel_raw!r}")

    abs_p = os.path.abspath(os.path.join(repo_root, *parts))
    if not os.path.isfile(abs_p):
        raise ValueError(f"{label}: referenced asset file does not exist: {rel_raw!r}")

    real_p = os.path.realpath(abs_p)
    if not is_strictly_inside(repo_root_real, real_p):
        raise ValueError(f"{label}: realpath escapes repo root: {rel_raw!r}")

    return (zip_rel, abs_p)

entries = [("plugin.json", manifest_json_path)]

# Include declared OpenAI interface icon/logo assets under repo root if declared
with open(manifest_json_path, 'r', encoding='utf-8') as f:
    manifest = json.load(f)

iface = ((manifest.get("extensions") or {}).get("com.openai") or {}).get("interface") or {}
seen_assets = set()
if isinstance(iface, dict):
    for key in ("composerIcon", "logo"):
        if key in iface and iface[key] is not None:
            zip_rel, abs_p = resolve_safe_asset(iface[key], f"extensions['com.openai'].interface.{key}")
            if zip_rel not in seen_assets:
                seen_assets.add(zip_rel)
                entries.append((zip_rel, abs_p))

for dirpath, dirnames, filenames in os.walk(skill_dir, followlinks=False):
    for dname in dirnames:
        abs_dir = os.path.join(dirpath, dname)
        if os.path.islink(abs_dir):
            raise ValueError(f"Symlink directory not allowed in skill_dir: {abs_dir!r}")
    dirnames[:] = sorted(d for d in dirnames if d != '__pycache__')
    filenames.sort()
    for fname in filenames:
        abs_path = os.path.join(dirpath, fname)
        if os.path.islink(abs_path):
            raise ValueError(f"Symlink file not allowed in skill_dir: {abs_path!r}")
        if not is_strictly_inside(skill_dir_real, os.path.realpath(abs_path)):
            raise ValueError(f"Skill file realpath escapes skill_dir: {abs_path!r}")
        rel_path = os.path.relpath(abs_path, skill_dir).replace(os.sep, '/')
        zip_rel = f"skills/{skill_name}/{rel_path}"
        entries.append((zip_rel, abs_path))

entries.sort(key=lambda item: (0 if item[0] == 'plugin.json' else 1, item[0]))

os.makedirs(os.path.dirname(out_zip), exist_ok=True)
uncompressed_bytes = 0
with zipfile.ZipFile(out_zip, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for rel_path, abs_path in entries:
        with open(abs_path, 'rb') as f:
            data = f.read()
        uncompressed_bytes += len(data)
        info = zipfile.ZipInfo(filename=rel_path, date_time=(2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        zf.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

print(json.dumps({
    "entries": [rel for rel, _ in entries],
    "uncompressedBytes": uncompressed_bytes,
}))
`.trim();

/**
 * Package a Portable Agent Plugin / ChatGPT Web Plugin ZIP with `plugin.json`,
 * optional OpenAI icon/logo assets, and `skills/<name>/...` at ZIP root.
 *
 * @param {string} repoRoot
 * @param {string} skillDir
 * @param {string} outPluginZipPath
 */
export function packChatGptPluginZip(repoRoot, skillDir, outPluginZipPath) {
  const resolvedRoot = resolve(repoRoot);
  const resolvedSkillDir = resolve(skillDir);
  const resolvedOutZip = resolve(outPluginZipPath);
  const pluginJsonPath = join(resolvedRoot, 'plugin.json');

  let pluginStat;
  try {
    pluginStat = lstatSync(pluginJsonPath);
  } catch {
    throw new Error(`Cannot pack ChatGPT Plugin ZIP: plugin.json not found at ${pluginJsonPath}`);
  }
  if (pluginStat.isSymbolicLink() || !pluginStat.isFile()) {
    throw new Error(
      `Refusing to pack ChatGPT Plugin ZIP: plugin.json must be a regular non-symlink file (${pluginJsonPath})`
    );
  }

  let manifest;
  try {
    manifest = JSON.parse(readFileSync(pluginJsonPath, 'utf-8'));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Refusing to pack ChatGPT Plugin ZIP: invalid plugin.json (${msg})`);
  }

  // Pre-validate declared OpenAI interface asset paths (defense-in-depth before Python builder)
  const assetErrors = [];
  const iface = manifest?.extensions?.['com.openai']?.interface;
  if (iface && typeof iface === 'object') {
    for (const key of ['composerIcon', 'logo']) {
      if (iface[key] !== undefined && iface[key] !== null) {
        validateManifestRelativePath(
          iface[key],
          `plugin.json extensions["com.openai"].interface.${key}`,
          resolvedRoot,
          assetErrors,
          { mustBeFile: true, strictlyInsideRoot: true }
        );
      }
    }
  }
  if (assetErrors.length > 0) {
    throw new Error(
      `Refusing to pack ChatGPT Plugin ZIP due to unsafe manifest asset path:\n- ${assetErrors.join('\n- ')}`
    );
  }

  let skillDirStat;
  try {
    skillDirStat = lstatSync(resolvedSkillDir);
  } catch {
    throw new Error(`Skill directory does not exist: ${resolvedSkillDir}`);
  }
  if (skillDirStat.isSymbolicLink() || !skillDirStat.isDirectory()) {
    throw new Error(
      `Refusing to pack ChatGPT Plugin ZIP: skill directory must be a regular non-symlink directory (${resolvedSkillDir})`
    );
  }

  const scan = scanSkillTree(resolvedSkillDir);
  if (scan.errors.length > 0) {
    throw new Error(
      `Refusing to pack ChatGPT Plugin ZIP due to forbidden files:\n- ${scan.errors.join('\n- ')}`
    );
  }

  if (scan.totalBytes >= MAX_PACKAGE_BYTES) {
    throw new Error(
      `Refusing to pack ChatGPT Plugin ZIP: uncompressed skill size (${scan.totalBytes} bytes) must be < ${MAX_PACKAGE_BYTES} bytes (1 MB)`
    );
  }

  const skillName = EXPECTED_PLUGIN_NAME;
  mkdirSync(dirname(resolvedOutZip), { recursive: true });
  const stdout = execFileSync(
    'python3',
    ['-c', PYTHON_PLUGIN_ZIP_BUILDER, pluginJsonPath, resolvedRoot, resolvedSkillDir, skillName, resolvedOutZip],
    { encoding: 'utf-8' }
  );
  const parsed = JSON.parse(stdout.trim());
  const zipBytes = statSync(resolvedOutZip).size;

  if (parsed.uncompressedBytes >= MAX_PACKAGE_BYTES) {
    rmSync(resolvedOutZip, { force: true });
    throw new Error(
      `Packed ChatGPT Plugin uncompressed size (${parsed.uncompressedBytes} bytes) exceeds 1 MB limit`
    );
  }

  if (zipBytes >= MAX_PACKAGE_BYTES) {
    rmSync(resolvedOutZip, { force: true });
    throw new Error(`Packed ChatGPT Plugin ZIP size (${zipBytes} bytes) exceeds 1 MB limit`);
  }

  return {
    outZipPath: resolvedOutZip,
    entries: parsed.entries,
    fileCount: parsed.entries.length,
    uncompressedBytes: parsed.uncompressedBytes,
    zipBytes,
    sha256: sha256File(resolvedOutZip),
  };
}

/**
 * Validate and resolve the 6 source files required for `ChatGPT-Project-Files/`.
 * Rejects symlinks and realpath escapes outside `skillDir`.
 *
 * @param {string} skillDir
 * @returns {{ entries: Array<{ srcRel: string, destName: string, absPath: string, size: number }>, errors: string[] }}
 */
function resolveChatGptProjectSources(skillDir) {
  const resolvedSkillDir = resolve(skillDir);
  /** @type {string[]} */
  const errors = [];
  /** @type {Array<{ srcRel: string, destName: string, absPath: string, size: number }>} */
  const entries = [];

  let dirStat;
  try {
    dirStat = lstatSync(resolvedSkillDir);
  } catch {
    return { entries, errors: [`Skill directory does not exist: ${resolvedSkillDir}`] };
  }
  if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
    return {
      entries,
      errors: [`Skill directory must be a regular non-symlink directory: ${resolvedSkillDir}`],
    };
  }

  const skillReal = realpathSync(resolvedSkillDir);
  for (const item of CHATGPT_PROJECT_FILES) {
    const segments = item.srcRel.split('/').filter(Boolean);
    let cur = resolvedSkillDir;
    let failed = false;
    for (const seg of segments) {
      cur = join(cur, seg);
      let st;
      try {
        st = lstatSync(cur);
      } catch {
        errors.push(`Missing ChatGPT Project source file: ${item.srcRel}`);
        failed = true;
        break;
      }
      if (st.isSymbolicLink()) {
        errors.push(`Symlink not allowed for ChatGPT Project source file: ${item.srcRel}`);
        failed = true;
        break;
      }
    }
    if (failed) continue;

    const absPath = join(resolvedSkillDir, ...segments);
    const st = lstatSync(absPath);
    if (!st.isFile()) {
      errors.push(`ChatGPT Project source must be a regular file: ${item.srcRel}`);
      continue;
    }
    const realTarget = realpathSync(absPath);
    if (realTarget !== skillReal && !realTarget.startsWith(skillReal + sep)) {
      errors.push(`ChatGPT Project source escapes skillDir: ${item.srcRel}`);
      continue;
    }
    entries.push({ ...item, absPath, size: st.size });
  }

  return { entries, errors };
}

/**
 * Deterministically populate `outDir` (e.g. `dist/releases/ChatGPT-Project-Files/`)
 * with the exact 6 byte-identical files needed for self-contained ChatGPT Projects.
 *
 * @param {string} skillDir
 * @param {string} outDir
 */
export function packChatGptProjectFiles(skillDir, outDir) {
  const resolvedOutDir = resolve(outDir);
  const { entries, errors } = resolveChatGptProjectSources(skillDir);
  if (errors.length > 0) {
    throw new Error(`Refusing to write ChatGPT Project files:\n- ${errors.join('\n- ')}`);
  }

  rmSync(resolvedOutDir, { recursive: true, force: true });
  mkdirSync(resolvedOutDir, { recursive: true });

  const files = [];
  let totalBytes = 0;
  for (const entry of entries) {
    const outPath = join(resolvedOutDir, entry.destName);
    copyFileSync(entry.absPath, outPath);
    const sha256 = sha256File(outPath);
    totalBytes += entry.size;
    files.push({
      destName: entry.destName,
      srcRel: entry.srcRel,
      outPath,
      size: entry.size,
      sha256,
    });
  }

  return {
    outDir: resolvedOutDir,
    files,
    fileCount: files.length,
    totalBytes,
  };
}

// ---------------------------------------------------------------------------
// 4. runPack(repoRoot, options)
// ---------------------------------------------------------------------------

/**
 * Full pipeline:
 *   1. Sync `src/schemas/slide-schema.json` -> `skills/lecture-slide-architect/assets/slide-schema.json`
 *      (unless `checkOnly`, in which case SHA-256 equality is strictly verified).
 *   2. Validate skill directory (`SKILL.md`, `references/`, banned files, size).
 *   3. Validate all 3 Portable manifests (`plugin.json`, `.agents/plugins/marketplace.json`, `.claude-plugin/plugin.json`)
 *      and verify version parity across `plugin.json`, `.claude-plugin/plugin.json`, and `SKILL.md` `metadata.version` (if present).
 *   4. Pack deterministic ZIPs + ChatGPT Project Files (unless `checkOnly`):
 *      - Gemini App Skills ZIP: `dist/releases/lecture-slide-architect-v<version>.zip` (`SKILL.md` at root)
 *      - ChatGPT Web Plugin ZIP: `dist/releases/chatgpt-plugin-lecture-slide-architect-v<version>.zip` (`plugin.json` + `skills/...` at root)
 *      - ChatGPT Project Files dir: `dist/releases/ChatGPT-Project-Files/` (exact 6 byte-identical files)
 *
 * @param {string} repoRoot
 * @param {{
 *   checkOnly?: boolean,
 *   outZipPath?: string,
 *   out?: string,
 *   outPluginZipPath?: string,
 *   outProjectFilesDir?: string,
 *   skillDir?: string,
 *   schemaSourcePath?: string,
 * }} [options]
 */
export function runPack(repoRoot, options = {}) {
  const root = resolve(repoRoot);
  const checkOnly = Boolean(options.checkOnly);
  const skillDir = resolve(options.skillDir ?? join(root, DEFAULT_SKILL_REL_DIR));
  const schemaSourcePath = resolve(options.schemaSourcePath ?? join(root, DEFAULT_SCHEMA_REL_PATH));

  /** @type {string[]} */
  const preErrors = [];
  let schemaSynced = false;

  // Step 1: Sync schema unless --check-only
  if (!checkOnly) {
    if (!existsSync(schemaSourcePath)) {
      preErrors.push(`Schema source file does not exist: ${schemaSourcePath}`);
    } else if (existsSync(skillDir) && statSync(skillDir).isDirectory()) {
      const assetsDir = join(skillDir, 'assets');
      const assetSchemaPath = join(assetsDir, 'slide-schema.json');
      mkdirSync(assetsDir, { recursive: true });
      const needsCopy =
        !existsSync(assetSchemaPath) || sha256File(schemaSourcePath) !== sha256File(assetSchemaPath);
      if (needsCopy) {
        copyFileSync(schemaSourcePath, assetSchemaPath);
        schemaSynced = true;
      }
    }
  }

  // Step 2-4: Validate skill directory + SKILL.md 7500 total char cap + ChatGPT Project sources
  const skill = validateSkillDir(skillDir, schemaSourcePath);
  /** @type {string[]} */
  const budgetAndProjectErrors = [];
  if (skill.stats.totalChars > MAX_SKILL_TOTAL_CHARS) {
    budgetAndProjectErrors.push(
      `SKILL.md total length (${skill.stats.totalChars} chars incl. frontmatter) exceeds ${MAX_SKILL_TOTAL_CHARS} chars`
    );
  }
  const projectSourcesCheck = resolveChatGptProjectSources(skillDir);
  budgetAndProjectErrors.push(...projectSourcesCheck.errors);

  // Step 5: Validate all 3 plugin manifests (reads target version dynamically from plugin.json)
  const manifests = validateManifests(root);
  const resolvedVersion = manifests.version ?? readPluginVersion(root) ?? EXPECTED_PLUGIN_VERSION;

  // Step 5b: Verify SKILL.md metadata.version (if present) matches plugin.json version
  /** @type {string[]} */
  const parityErrors = [];
  const skillMetadata =
    skill.frontmatter &&
    typeof skill.frontmatter.metadata === 'object' &&
    skill.frontmatter.metadata !== null &&
    !Array.isArray(skill.frontmatter.metadata)
      ? /** @type {Record<string, unknown>} */ (skill.frontmatter.metadata)
      : null;
  const skillMetaVersion =
    skillMetadata && typeof skillMetadata.version === 'string' && skillMetadata.version.trim() !== ''
      ? skillMetadata.version.trim()
      : null;

  const packageVersion =
    typeof manifests.manifests.packageJson?.version === 'string' &&
    manifests.manifests.packageJson.version.trim() !== ''
      ? manifests.manifests.packageJson.version.trim()
      : null;

  if (manifests.version && skillMetaVersion && skillMetaVersion !== manifests.version) {
    parityErrors.push(
      `Version mismatch: plugin.json ("${manifests.version}") vs SKILL.md metadata.version ("${skillMetaVersion}")`
    );
  }
  if (packageVersion && skillMetaVersion && skillMetaVersion !== packageVersion) {
    parityErrors.push(
      `Version mismatch: package.json ("${packageVersion}") vs SKILL.md metadata.version ("${skillMetaVersion}")`
    );
  }

  const outZipPath = resolve(
    options.outZipPath ?? options.out ?? join(root, getDefaultOutRelZip(resolvedVersion))
  );
  const outPluginZipPath = resolve(
    options.outPluginZipPath ??
      (options.outZipPath || options.out
        ? join(dirname(outZipPath), `chatgpt-plugin-${outZipPath.split(sep).pop()}`)
        : join(root, getDefaultChatGptPluginRelZip(resolvedVersion)))
  );
  const outProjectFilesDir = resolve(
    options.outProjectFilesDir ??
      (options.outZipPath || options.out
        ? join(dirname(outZipPath), 'ChatGPT-Project-Files')
        : join(root, getDefaultChatGptProjectFilesRelDir()))
  );

  const errors = [
    ...preErrors,
    ...skill.errors,
    ...budgetAndProjectErrors,
    ...manifests.errors,
    ...parityErrors,
  ];
  const warnings = [...skill.warnings, ...manifests.warnings];

  if (errors.length > 0) {
    return {
      ok: false,
      version: resolvedVersion,
      checkOnly,
      schemaSynced,
      skill,
      manifests,
      zip: null,
      pluginZip: null,
      projectFiles: null,
      errors,
      warnings,
    };
  }

  // Step 6: Build clean deterministic ZIPs + ChatGPT Project Files dir
  let zip = null;
  let pluginZip = null;
  let projectFiles = null;
  if (!checkOnly) {
    try {
      zip = packSkillZip(skillDir, outZipPath);
      pluginZip = packChatGptPluginZip(root, skillDir, outPluginZipPath);
      projectFiles = packChatGptProjectFiles(skillDir, outProjectFilesDir);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(msg);
      return {
        ok: false,
        version: resolvedVersion,
        checkOnly,
        schemaSynced,
        skill,
        manifests,
        zip: null,
        pluginZip: null,
        projectFiles: null,
        errors,
        warnings,
      };
    }
  }

  return {
    ok: true,
    version: resolvedVersion,
    checkOnly,
    schemaSynced,
    skill,
    manifests,
    zip,
    pluginZip,
    projectFiles,
    errors,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// CLI Summary Formatter & Entrypoint
// ---------------------------------------------------------------------------

/**
 * Format bytes as a compact human-readable string.
 * @param {number} bytes
 * @returns {string}
 */
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB (${bytes} B)`;
}

/**
 * Format crisp CLI validation + ZIP summary.
 * @param {ReturnType<typeof runPack>} result
 * @param {string} repoRoot
 * @returns {string}
 */
export function formatSummary(result, repoRoot) {
  const lines = [];
  const status = result.ok ? 'PASS' : 'FAIL';
  const mode = result.checkOnly ? 'check-only' : 'pack';
  const fm = result.skill.frontmatter || {};
  const descLen = typeof fm.description === 'string' ? fm.description.length : 0;
  const displayVersion = result.version ?? readPluginVersion(repoRoot) ?? EXPECTED_PLUGIN_VERSION;

  lines.push(`=== pack-skill v${displayVersion} [${mode}] : ${status} ===`);
  lines.push(
    `Skill      : ${String(fm.name ?? '(unknown)')} | desc ${descLen}/${MAX_DESCRIPTION_LENGTH} chars | total ${result.skill.stats.totalChars}/${MAX_SKILL_TOTAL_CHARS} chars | body ~${result.skill.stats.estimatedTokens}/${MAX_BODY_TOKENS} tokens (${result.skill.stats.bodyChars} chars)`
  );
  lines.push(
    `References : ${result.skill.stats.referenceCount}/${REQUIRED_REFERENCE_COUNT} .md files`
  );
  lines.push(
    `Schema     : ${result.schemaSynced ? 'synced' : 'verified'} (sha256:${result.skill.stats.schemaSha256 ? result.skill.stats.schemaSha256.slice(0, 12) : 'missing'})`
  );
  lines.push(
    `Manifests  : ${result.manifests.valid ? 'OK' : 'INVALID'} (plugin.json, .agents/plugins/marketplace.json, .claude-plugin/plugin.json${result.manifests.manifests.packageJson ? ', package.json' : ''})`
  );

  if (result.zip) {
    const relZip = toPosix(relative(resolve(repoRoot), result.zip.outZipPath));
    lines.push(
      `Gemini ZIP : ${relZip} | ${result.zip.fileCount} files | raw ${formatBytes(result.zip.uncompressedBytes)} -> zip ${formatBytes(result.zip.zipBytes)} | sha256:${result.zip.sha256.slice(0, 12)}`
    );
    lines.push(`ZIP Root   : ${result.zip.entries.join(', ')}`);
  }

  if (result.pluginZip) {
    const relPluginZip = toPosix(relative(resolve(repoRoot), result.pluginZip.outZipPath));
    lines.push(
      `Plugin ZIP : ${relPluginZip} | ${result.pluginZip.fileCount} files | raw ${formatBytes(result.pluginZip.uncompressedBytes)} -> zip ${formatBytes(result.pluginZip.zipBytes)} | sha256:${result.pluginZip.sha256.slice(0, 12)}`
    );
    lines.push(`Plugin Root: ${result.pluginZip.entries.join(', ')}`);
  }

  if (result.projectFiles) {
    const relProj = toPosix(relative(resolve(repoRoot), result.projectFiles.outDir));
    lines.push(
      `ChatGPT Dir: ${relProj}/ | ${result.projectFiles.fileCount} files | ${formatBytes(result.projectFiles.totalBytes)}`
    );
    lines.push(`ChatGPT Set: ${result.projectFiles.files.map((f) => f.destName).join(', ')}`);
  }

  if (result.warnings.length > 0) {
    lines.push(`Warnings (${result.warnings.length}):`);
    for (const w of result.warnings) {
      lines.push(`  [WARN] ${w}`);
    }
  }

  if (result.errors.length > 0) {
    lines.push(`Errors (${result.errors.length}):`);
    for (const e of result.errors) {
      lines.push(`  [FAIL] ${e}`);
    }
  }

  return lines.join('\n');
}

function printUsage(repoRoot = DEFAULT_REPO_ROOT) {
  const version = readPluginVersion(repoRoot) ?? EXPECTED_PLUGIN_VERSION;
  const defaultOutZip = getDefaultOutRelZip(version);
  console.log(
    [
      'Usage: node scripts/pack-skill.mjs [--check-only] [--out <zipPath>]',
      '',
      'Options:',
      '  --check-only      Verify schema SHA-256 sync, SKILL.md, references, and manifests without writing files',
      `  --out <zipPath>   Override output ZIP path (default: ${defaultOutZip})`,
      '  -h, --help        Show this help message',
    ].join('\n')
  );
}

function main() {
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const args = process.argv.slice(2);
  let checkOnly = false;
  /** @type {string | undefined} */
  let outZipPath;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--check-only') {
      checkOnly = true;
    } else if (arg === '--out') {
      const next = args[++i];
      if (!next) {
        console.error('Error: --out requires a file path argument');
        printUsage(repoRoot);
        process.exit(1);
      }
      outZipPath = next;
    } else if (arg.startsWith('--out=')) {
      outZipPath = arg.slice('--out='.length);
      if (!outZipPath) {
        console.error('Error: --out= requires a non-empty file path');
        printUsage(repoRoot);
        process.exit(1);
      }
    } else if (arg === '-h' || arg === '--help') {
      printUsage(repoRoot);
      process.exit(0);
    } else {
      console.error(`Error: unexpected argument "${arg}"`);
      printUsage(repoRoot);
      process.exit(1);
    }
  }

  const result = runPack(repoRoot, { checkOnly, outZipPath });
  console.log(formatSummary(result, repoRoot));
  process.exit(result.ok ? 0 : 1);
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);

if (isDirectRun) {
  main();
}
