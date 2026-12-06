/**
 * Media Utilities - Shared security validation and dimension inspection for
 * author-drawn inline `visual.svg` and relative `visual.imageFile` assets.
 */

import { realpath, readFile, stat } from 'fs/promises';
import { isAbsolute, resolve, sep } from 'path';

export const MAX_INLINE_SVG_BYTES = 16384;
export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_SVG_USE_REFS = 64;
export const MAX_IMAGE_DIMENSION = 8192;
export const MAX_IMAGE_PIXELS = 25_000_000;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SVG_USE_RE = /<(?:[A-Za-z_][\w.-]*:)?use\b/gi;
const SVG_NUMBER_TOKEN_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const SVG_POSITIVE_LEN_RE = /^\s*\+?((?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(?:px)?\s*$/i;

export interface LoadedImageFile {
  bytes: Buffer;
  mime: 'png' | 'jpeg';
  width?: number;
  height?: number;
  resolvedPath: string;
}

export interface ParsedXmlTagAttr {
  name: string;
  value: string;
  hasValue: boolean;
  raw: string;
}

function getLocalTagOrAttrName(name: string): string {
  const idx = name.lastIndexOf(':');
  return (idx >= 0 ? name.slice(idx + 1) : name).toLowerCase();
}

function decodeSimpleXmlEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);?/g, (_, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&(amp|lt|gt|quot|apos);/gi, (full, ent: string) => {
      switch (ent.toLowerCase()) {
        case 'amp':
          return '&';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'quot':
          return '"';
        case 'apos':
          return "'";
        default:
          return full;
      }
    });
}

/**
 * Quote-aware XML opening-tag attribute parser.
 */
export function parseXmlTagAttributes(rawAttrs: string): {
  attrs: ParsedXmlTagAttr[];
  selfClosing: boolean;
} {
  const attrs: ParsedXmlTagAttr[] = [];
  let i = 0;
  const len = rawAttrs.length;
  let selfClosing = false;

  while (i < len) {
    while (i < len && (/\s/.test(rawAttrs[i]) || rawAttrs[i] === '/')) {
      if (rawAttrs[i] === '/' && rawAttrs.slice(i + 1).trim().length === 0) {
        selfClosing = true;
        i = len;
        break;
      }
      i++;
    }
    if (i >= len) break;

    const start = i;
    while (i < len && !/[\s=/>"']/.test(rawAttrs[i])) {
      i++;
    }
    const name = rawAttrs.slice(start, i);
    if (!name) {
      i++;
      continue;
    }

    let j = i;
    while (j < len && /\s/.test(rawAttrs[j])) j++;

    if (j < len && rawAttrs[j] === '=') {
      j++;
      while (j < len && /\s/.test(rawAttrs[j])) j++;
      let value = '';
      if (j < len && (rawAttrs[j] === '"' || rawAttrs[j] === "'")) {
        const quote = rawAttrs[j];
        j++;
        const valStart = j;
        while (j < len && rawAttrs[j] !== quote) j++;
        value = rawAttrs.slice(valStart, j);
        if (j < len && rawAttrs[j] === quote) j++;
      } else {
        const valStart = j;
        while (j < len && !/[\s>]/.test(rawAttrs[j])) {
          if (rawAttrs[j] === '/' && rawAttrs.slice(j + 1).trim().length === 0) {
            break;
          }
          j++;
        }
        value = rawAttrs.slice(valStart, j);
      }
      attrs.push({ name, value, hasValue: true, raw: rawAttrs.slice(start, j) });
      i = j;
    } else {
      attrs.push({ name, value: '', hasValue: false, raw: name });
      i = j;
    }
  }

  return { attrs, selfClosing };
}

/**
 * Scan quote-aware for the opening `<svg ...>` tag (either strictly at index 0 or after XML prolog/comments).
 */
export function extractFirstSvgOpenTag(
  svg: string,
  requireAtStart: boolean = false
): {
  tagName: string;
  rawAttrs: string;
  attrs: ParsedXmlTagAttr[];
  selfClosing: boolean;
  start: number;
  end: number;
} | null {
  const len = svg.length;
  let i = 0;

  while (i < len) {
    const lt = requireAtStart ? (svg[0] === '<' ? 0 : -1) : svg.indexOf('<', i);
    if (lt === -1) return null;

    if (!requireAtStart) {
      if (svg.startsWith('<!--', lt)) {
        const end = svg.indexOf('-->', lt + 4);
        if (end === -1) return null;
        i = end + 3;
        continue;
      }
      if (svg.startsWith('<![CDATA[', lt)) {
        const end = svg.indexOf(']]>', lt + 9);
        if (end === -1) return null;
        i = end + 3;
        continue;
      }
      const next = svg[lt + 1];
      if (next === '?') {
        const end = svg.indexOf('?>', lt + 2);
        if (end === -1) return null;
        i = end + 2;
        continue;
      }
      if (next === '!' || next === '/') {
        const end = svg.indexOf('>', lt + 2);
        if (end === -1) return null;
        i = end + 1;
        continue;
      }
    }

    let nameEnd = lt + 1;
    while (nameEnd < len && /[A-Za-z0-9_.:-]/.test(svg[nameEnd])) {
      nameEnd++;
    }
    const tagName = svg.slice(lt + 1, nameEnd);
    if (!tagName) {
      if (requireAtStart) return null;
      i = lt + 1;
      continue;
    }

    let tagEnd = nameEnd;
    let quote: string | null = null;
    while (tagEnd < len) {
      const ch = svg[tagEnd];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      tagEnd++;
    }
    // Malformed unclosed tag or unclosed quote inside opening tag
    if (tagEnd >= len || quote !== null) {
      return null;
    }

    if (tagName.toLowerCase() === 'svg') {
      const rawAttrs = svg.slice(nameEnd, tagEnd);
      const { attrs, selfClosing } = parseXmlTagAttributes(rawAttrs);
      return {
        tagName,
        rawAttrs,
        attrs,
        selfClosing,
        start: lt,
        end: tagEnd + 1,
      };
    }

    if (requireAtStart) return null;
    i = tagEnd + 1;
  }

  return null;
}

/**
 * Parse SVG `viewBox` string supporting whitespace and/or comma separators, `+/-` signs,
 * decimals, and scientific notation.
 */
export function parseSvgViewBoxValue(
  rawViewBox: string
): { minX: number; minY: number; width: number; height: number } | null {
  const trimmed = rawViewBox.trim();
  if (!trimmed) return null;
  const tokens = trimmed.split(/[\s,]+/).filter(Boolean);
  if (tokens.length !== 4) return null;
  const nums: number[] = [];
  for (const tok of tokens) {
    if (!SVG_NUMBER_TOKEN_RE.test(tok)) return null;
    const val = Number(tok);
    if (!Number.isFinite(val)) return null;
    nums.push(val);
  }
  if (nums[2] <= 0 || nums[3] <= 0) return null;
  return { minX: nums[0], minY: nums[1], width: nums[2], height: nums[3] };
}

/**
 * Parse positive numeric SVG `width` / `height` attribute (`"800"`, `"800px"`, `"4e2"`).
 */
export function parseSvgPositiveLength(rawValue: string): number | null {
  const match = SVG_POSITIVE_LEN_RE.exec(rawValue);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : null;
}

/**
 * Count `<use>` (and namespace-prefixed `<*:use>`) elements in SVG markup.
 */
export function countSvgUseRefs(svg: string): number {
  const matches = svg.match(SVG_USE_RE);
  return matches ? matches.length : 0;
}

/**
 * Detect `<use>` DAG amplification ("SVG Billion Laughs"):
 * - Rejects any `<use>` nested inside `<defs>` or `<symbol>` (even with <= 64 total `<use>` tags).
 * - Rejects chained `<use href="#id">` targeting an element that is or contains another `<use>`.
 */
export function hasSvgUseAmplification(svg: string): boolean {
  if (!/<(?:[A-Za-z_][\w.-]*:)?use\b/i.test(svg)) {
    return false;
  }

  const stack: Array<{ localName: string; id: string | null }> = [];
  const idsContainingUse = new Set<string>();
  const referencedTargets = new Set<string>();
  let defsOrSymbolDepth = 0;

  let i = 0;
  const len = svg.length;
  while (i < len) {
    const lt = svg.indexOf('<', i);
    if (lt === -1) break;

    if (svg.startsWith('<!--', lt)) {
      const end = svg.indexOf('-->', lt + 4);
      if (end === -1) break;
      i = end + 3;
      continue;
    }
    if (svg.startsWith('<![CDATA[', lt)) {
      const end = svg.indexOf(']]>', lt + 9);
      if (end === -1) break;
      i = end + 3;
      continue;
    }

    const next = svg[lt + 1];
    if (!next) break;
    if (next === '?') {
      const end = svg.indexOf('?>', lt + 2);
      if (end === -1) break;
      i = end + 2;
      continue;
    }
    if (next === '!') {
      const end = svg.indexOf('>', lt + 2);
      if (end === -1) break;
      i = end + 1;
      continue;
    }
    if (next === '/') {
      const end = svg.indexOf('>', lt + 2);
      if (end === -1) break;
      const rawClose = svg.slice(lt + 2, end).trim();
      const closeLocal = getLocalTagOrAttrName(rawClose);
      for (let s = stack.length - 1; s >= 0; s--) {
        if (stack[s].localName === closeLocal) {
          while (stack.length > s) {
            const popped = stack.pop()!;
            if (popped.localName === 'defs' || popped.localName === 'symbol') {
              defsOrSymbolDepth = Math.max(0, defsOrSymbolDepth - 1);
            }
          }
          break;
        }
      }
      i = end + 1;
      continue;
    }

    if (!/[A-Za-z_]/.test(next)) {
      i = lt + 1;
      continue;
    }

    let nameEnd = lt + 1;
    while (nameEnd < len && /[A-Za-z0-9_.:-]/.test(svg[nameEnd])) {
      nameEnd++;
    }
    const localName = getLocalTagOrAttrName(svg.slice(lt + 1, nameEnd));

    let tagEnd = nameEnd;
    let quote: string | null = null;
    while (tagEnd < len) {
      const ch = svg[tagEnd];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      tagEnd++;
    }

    const rawAttrs = svg.slice(nameEnd, tagEnd < len ? tagEnd : len);
    const { attrs, selfClosing } = parseXmlTagAttributes(rawAttrs);

    let elemId: string | null = null;
    for (const attr of attrs) {
      const attrLocal = getLocalTagOrAttrName(attr.name);
      if (attrLocal === 'id' && attr.value.trim()) {
        elemId = decodeSimpleXmlEntities(attr.value).trim();
      } else if (localName === 'use' && attrLocal === 'href' && attr.value.trim()) {
        const decodedHref = decodeSimpleXmlEntities(attr.value).trim();
        if (decodedHref.startsWith('#') && decodedHref.length > 1) {
          referencedTargets.add(decodedHref.slice(1));
        }
      }
    }

    if (localName === 'use') {
      if (defsOrSymbolDepth > 0) {
        return true;
      }
      if (elemId) {
        idsContainingUse.add(elemId);
      }
      for (const anc of stack) {
        if (anc.id) {
          idsContainingUse.add(anc.id);
        }
      }
    }

    if (!selfClosing && tagEnd < len) {
      stack.push({ localName, id: elemId });
      if (localName === 'defs' || localName === 'symbol') {
        defsOrSymbolDepth++;
      }
    }

    if (tagEnd >= len) break;
    i = tagEnd + 1;
  }

  for (const target of referencedTargets) {
    if (idsContainingUse.has(target)) {
      return true;
    }
  }

  return false;
}

/**
 * Validate structural requirements for author-drawn `visual.svg`:
 * - UTF-8 length <= 16384 bytes
 * - trimmed starts with `<svg` (case-insensitive)
 * - declares a valid `viewBox` with positive width & height
 * - <= 64 `<use>` elements and zero `<use>` DAG amplification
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
  if (!trimmed || !/^<svg(?=[\s/>])/i.test(trimmed)) {
    return { ok: false, reason: 'visual.svg must start with <svg' };
  }
  const openTag = extractFirstSvgOpenTag(trimmed, true);
  if (!openTag) {
    return { ok: false, reason: 'visual.svg has malformed opening <svg> tag' };
  }
  const viewBoxAttr = openTag.attrs.find((a) => a.name.toLowerCase() === 'viewbox');
  if (!viewBoxAttr || !viewBoxAttr.value.trim()) {
    return { ok: false, reason: 'visual.svg must declare a non-empty viewBox attribute' };
  }
  if (!parseSvgViewBoxValue(viewBoxAttr.value)) {
    return {
      ok: false,
      reason: 'visual.svg viewBox must contain 4 numbers with positive width and height',
    };
  }
  if (countSvgUseRefs(trimmed) > MAX_SVG_USE_REFS) {
    return {
      ok: false,
      reason: `visual.svg exceeds maximum ${MAX_SVG_USE_REFS} <use> elements`,
    };
  }
  if (hasSvgUseAmplification(trimmed)) {
    return {
      ok: false,
      reason: 'visual.svg contains disallowed nested <use> inside <defs>/<symbol> or chained <use> references',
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
 * Measure JPEG dimensions by scanning SOF markers safely (halts at EOI/SOS).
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
    if (marker === 0xd9 || marker === 0xda) {
      break;
    }
    if (marker === 0xd8 || marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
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

function isWithinImagePixelBounds(dims: { width: number; height: number }): boolean {
  return (
    Number.isFinite(dims.width) &&
    Number.isFinite(dims.height) &&
    dims.width > 0 &&
    dims.height > 0 &&
    dims.width <= MAX_IMAGE_DIMENSION &&
    dims.height <= MAX_IMAGE_DIMENSION &&
    dims.width * dims.height <= MAX_IMAGE_PIXELS
  );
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
 * Validate and load a relative PNG/JPEG file inside `baseDir` (enforcing valid IHDR/SOF dimensions
 * and max pixel caps `8192x8192` / `25MP`).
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

  const dims =
    located.expectedMime === 'png' ? measurePngDimensions(bytes) : measureJpegDimensions(bytes);
  if (!dims) {
    return {
      ok: false,
      reason: `imageFile is not a valid ${located.expectedMime.toUpperCase()} image with readable dimensions`,
    };
  }
  if (!isWithinImagePixelBounds(dims)) {
    return {
      ok: false,
      reason: `imageFile dimensions (${dims.width}x${dims.height}) exceed maximum ${MAX_IMAGE_DIMENSION}px or ${MAX_IMAGE_PIXELS} pixels`,
    };
  }

  return {
    ok: true,
    image: {
      bytes,
      mime: located.expectedMime,
      width: dims.width,
      height: dims.height,
      resolvedPath: located.resolvedPath,
    },
  };
}

/**
 * Verify `visual.imageFile` is a valid, dimension-bounded PNG/JPEG file inside `baseDir`.
 */
export async function isValidImageFile(
  imageFile: unknown,
  baseDir: string | undefined
): Promise<boolean> {
  const res = await loadValidatedImageFile(imageFile, baseDir);
  return res.ok;
}
