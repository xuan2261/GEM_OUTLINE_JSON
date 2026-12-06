/**
 * Media Utilities - Shared security validation and dimension inspection for
 * author-drawn inline `visual.svg` and relative `visual.imageFile` assets.
 */

import { open, realpath, readFile, stat } from 'fs/promises';
import { isAbsolute, resolve, sep } from 'path';

export const MAX_INLINE_SVG_BYTES = 16384;
export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_SVG_USE_REFS = 64;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SVG_USE_RE = /<(?:[A-Za-z_][\w.-]*:)?use\b/gi;
const SVG_OPEN_TAG_RE = /^<svg\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/i;
const VIEWBOX_ATTR_RE = /\bviewBox\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

export interface LoadedImageFile {
  bytes: Buffer;
  mime: 'png' | 'jpeg';
  width?: number;
  height?: number;
  resolvedPath: string;
}

/**
 * Count `<use>` (and namespace-prefixed `<*:use>`) elements in SVG markup.
 */
export function countSvgUseRefs(svg: string): number {
  const matches = svg.match(SVG_USE_RE);
  return matches ? matches.length : 0;
}

/**
 * Validate structural requirements for author-drawn `visual.svg`:
 * - UTF-8 length <= 16384 bytes
 * - trimmed starts with `<svg` (case-insensitive)
 * - declares a valid `viewBox` with positive width & height
 * - <= 64 `<use>` elements
 */
export function validateInlineSvgStructure(
  rawSvg: unknown
): { ok: true; svg: string } | { ok: false; reason: string } {
  if (typeof rawSvg !== 'string') {
    return { ok: false, reason: 'visual.svg is not a string' };
  }
  const utf8Bytes = Buffer.byteLength(rawSvg, 'utf8');
  if (utf8Bytes > MAX_INLINE_SVG_BYTES) {
    return {
      ok: false,
      reason: `visual.svg exceeds ${MAX_INLINE_SVG_BYTES} UTF-8 bytes (${utf8Bytes} bytes)`,
    };
  }
  const trimmed = rawSvg.trim();
  if (!trimmed || !/^<svg(?=[\s>])/i.test(trimmed)) {
    return { ok: false, reason: 'visual.svg must start with <svg' };
  }
  const openTagMatch = SVG_OPEN_TAG_RE.exec(trimmed);
  if (!openTagMatch) {
    return { ok: false, reason: 'visual.svg has malformed opening <svg> tag' };
  }
  const viewBoxMatch = VIEWBOX_ATTR_RE.exec(openTagMatch[1]);
  const viewBoxVal = (viewBoxMatch?.[1] ?? viewBoxMatch?.[2] ?? '').trim();
  if (!viewBoxVal) {
    return { ok: false, reason: 'visual.svg must declare a non-empty viewBox attribute' };
  }
  const nums = viewBoxVal
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((n) => Number(n));
  if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n)) || nums[2] <= 0 || nums[3] <= 0) {
    return { ok: false, reason: 'visual.svg viewBox must contain 4 numbers with positive width and height' };
  }
  if (countSvgUseRefs(trimmed) > MAX_SVG_USE_REFS) {
    return {
      ok: false,
      reason: `visual.svg exceeds maximum ${MAX_SVG_USE_REFS} <use> elements`,
    };
  }
  return { ok: true, svg: trimmed };
}

/**
 * Measure PNG dimensions from a buffer's IHDR chunk (validates signature too).
 */
export function measurePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (
    buf.length >= 24 &&
    buf.subarray(0, 8).equals(PNG_SIGNATURE) &&
    buf.subarray(12, 16).toString('ascii') === 'IHDR'
  ) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width > 0 && height > 0) {
      return { width, height };
    }
  }
  return null;
}

/**
 * Measure JPEG dimensions by scanning SOF markers safely.
 */
export function measureJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
    return null;
  }
  let offset = 2;
  while (offset + 4 <= buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    while (offset < buf.length && buf[offset] === 0xff) {
      offset++;
    }
    if (offset >= buf.length) break;
    const marker = buf[offset];
    offset++;
    if (
      marker === 0xd8 ||
      marker === 0xd9 ||
      marker === 0x00 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      continue;
    }
    if (marker === 0xda) {
      break;
    }
    if (offset + 2 > buf.length) break;
    const segLen = buf.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > buf.length) break;
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && segLen >= 7 && offset + 7 <= buf.length) {
      const height = buf.readUInt16BE(offset + 3);
      const width = buf.readUInt16BE(offset + 5);
      if (width > 0 && height > 0) {
        return { width, height };
      }
    }
    offset += segLen;
  }
  return null;
}

/**
 * Validate `visual.imageFile` relative path syntax before touching the filesystem.
 */
export function validateImageFilePathSyntax(
  imageFile: unknown
): { ok: true; segments: string[]; expectedMime: 'png' | 'jpeg' } | { ok: false; reason: string } {
  if (typeof imageFile !== 'string') {
    return { ok: false, reason: 'imageFile must be a string' };
  }
  if (imageFile.includes('\0') || /[\x00-\x1f\x7f]/.test(imageFile)) {
    return { ok: false, reason: 'imageFile contains illegal control or null characters' };
  }
  const trimmed = imageFile.trim();
  if (!trimmed || trimmed.length > 512) {
    return { ok: false, reason: 'imageFile is empty or exceeds 512 characters' };
  }
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(trimmed) || /^[A-Za-z]:/.test(trimmed)) {
    return { ok: false, reason: 'URI schemes and drive-letter paths are not allowed in imageFile' };
  }
  if (/^[/\\]/.test(trimmed) || isAbsolute(trimmed)) {
    return { ok: false, reason: 'Absolute paths are not allowed in imageFile' };
  }
  const segments = trimmed.split(/[/\\]/);
  if (segments.some((seg) => seg === '..')) {
    return { ok: false, reason: 'Parent traversal (..) is not allowed in imageFile' };
  }
  const extMatch = trimmed.match(/\.(png|jpe?g)$/i);
  if (!extMatch) {
    return { ok: false, reason: 'imageFile must have .png, .jpg, or .jpeg extension' };
  }
  const expectedMime: 'png' | 'jpeg' = extMatch[1].toLowerCase() === 'png' ? 'png' : 'jpeg';
  const cleanSegments = segments.filter((seg) => seg.length > 0 && seg !== '.');
  if (cleanSegments.length === 0) {
    return { ok: false, reason: 'imageFile resolves to empty relative path' };
  }
  return { ok: true, segments: cleanSegments, expectedMime };
}

function hasValidMagicBytes(head: Buffer, expectedMime: 'png' | 'jpeg'): boolean {
  if (expectedMime === 'png') {
    return measurePngDimensions(head) !== null;
  }
  return head.length >= 4 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

async function resolveContainedImagePath(
  imageFile: unknown,
  baseDir: string | undefined
): Promise<
  | { ok: true; resolvedPath: string; expectedMime: 'png' | 'jpeg'; size: number }
  | { ok: false; reason: string }
> {
  const syntax = validateImageFilePathSyntax(imageFile);
  if (!syntax.ok) {
    return syntax;
  }
  if (!baseDir || typeof baseDir !== 'string' || baseDir.trim().length === 0) {
    return { ok: false, reason: 'baseDir is not configured to resolve relative imageFile' };
  }

  let baseReal: string;
  try {
    baseReal = await realpath(resolve(baseDir));
  } catch {
    return { ok: false, reason: `baseDir does not exist: ${baseDir}` };
  }
  const basePrefix = baseReal.endsWith(sep) ? baseReal : baseReal + sep;
  const candidate = resolve(baseReal, ...syntax.segments);
  if (!candidate.startsWith(basePrefix)) {
    return { ok: false, reason: 'imageFile resolves outside baseDir' };
  }

  let targetReal: string;
  try {
    targetReal = await realpath(candidate);
  } catch {
    return { ok: false, reason: `imageFile not found: ${String(imageFile)}` };
  }
  if (!targetReal.startsWith(basePrefix)) {
    return { ok: false, reason: 'imageFile symlink resolves outside baseDir' };
  }

  let st;
  try {
    st = await stat(targetReal);
  } catch {
    return { ok: false, reason: `Unable to stat imageFile: ${String(imageFile)}` };
  }
  if (!st.isFile()) {
    return { ok: false, reason: 'imageFile is not a regular file' };
  }
  if (st.size <= 0 || st.size > MAX_IMAGE_FILE_BYTES) {
    return {
      ok: false,
      reason: `imageFile size (${st.size} bytes) must be between 1 and ${MAX_IMAGE_FILE_BYTES} bytes`,
    };
  }

  return {
    ok: true,
    resolvedPath: targetReal,
    expectedMime: syntax.expectedMime,
    size: st.size,
  };
}

/**
 * Validate and load a relative PNG/JPEG file inside `baseDir`.
 */
export async function loadValidatedImageFile(
  imageFile: unknown,
  baseDir: string | undefined
): Promise<{ ok: true; image: LoadedImageFile } | { ok: false; reason: string }> {
  const located = await resolveContainedImagePath(imageFile, baseDir);
  if (!located.ok) {
    return located;
  }

  let bytes: Buffer;
  try {
    bytes = await readFile(located.resolvedPath);
  } catch {
    return { ok: false, reason: `Unable to read imageFile: ${String(imageFile)}` };
  }

  if (bytes.length <= 0 || bytes.length > MAX_IMAGE_FILE_BYTES) {
    return {
      ok: false,
      reason: `imageFile size (${bytes.length} bytes) exceeds ${MAX_IMAGE_FILE_BYTES} bytes`,
    };
  }
  if (!hasValidMagicBytes(bytes, located.expectedMime)) {
    return {
      ok: false,
      reason: `imageFile magic bytes do not match ${located.expectedMime.toUpperCase()}`,
    };
  }

  const dims =
    located.expectedMime === 'png' ? measurePngDimensions(bytes) : measureJpegDimensions(bytes);

  return {
    ok: true,
    image: {
      bytes,
      mime: located.expectedMime,
      width: dims?.width,
      height: dims?.height,
      resolvedPath: located.resolvedPath,
    },
  };
}

/**
 * Lightweight check (header bytes only) to verify `visual.imageFile` is valid on disk.
 */
export async function isValidImageFile(
  imageFile: unknown,
  baseDir: string | undefined
): Promise<boolean> {
  const located = await resolveContainedImagePath(imageFile, baseDir);
  if (!located.ok) {
    return false;
  }
  try {
    const fh = await open(located.resolvedPath, 'r');
    try {
      const head = Buffer.alloc(24);
      const { bytesRead } = await fh.read(head, 0, 24, 0);
      return hasValidMagicBytes(head.subarray(0, bytesRead), located.expectedMime);
    } finally {
      await fh.close();
    }
  } catch {
    return false;
  }
}
