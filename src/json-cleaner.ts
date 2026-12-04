/**
 * JSON Cleaner - Remove citation markers and clean JSON content.
 * Handles Gemini output artifacts like [cite_start], [cite_end], [cite: X],
 * UTF-8 BOM, markdown code fences, and trailing commas / comments outside strings.
 */

const CITATION_PATTERNS = [
  /\[cite_start\]/g,
  /\[cite_end\]/g,
  /\[cite:\s*[\d,\s]+\]/g,
];

/**
 * Remove citation markers from JSON string.
 */
export function cleanCitations(jsonStr: string): string {
  let result = jsonStr;
  for (const pattern of CITATION_PATTERNS) {
    result = result.replace(pattern, '');
  }
  return result;
}

/**
 * Strip UTF-8 BOM and outer markdown code fences (```json ... ``` or ``` ... ```).
 */
export function stripBomAndFences(jsonStr: string): string {
  let result = jsonStr.replace(/^\uFEFF/, '');
  const trimmed = result.trim();
  const fenceMatch = trimmed.match(/^```(?:json|JSON)?[ \t]*\r?\n([\s\S]*?)\r?\n?[ \t]*```$/);
  if (fenceMatch) {
    result = fenceMatch[1];
  } else {
    result = trimmed;
  }
  return result;
}

/**
 * String-aware stripper for JSON comments (// and /* *\/) and trailing commas
 * before '}' or ']'. Never mutates characters inside double-quoted JSON strings.
 */
export function stripCommentsAndTrailingCommas(jsonStr: string): string {
  const len = jsonStr.length;
  let out = '';
  let i = 0;
  let inString = false;
  let escaped = false;

  const skipWhitespaceAndComments = (start: number): number => {
    let idx = start;
    while (idx < len) {
      const ch = jsonStr[idx];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        idx++;
        continue;
      }
      if (ch === '/' && idx + 1 < len && jsonStr[idx + 1] === '/') {
        idx += 2;
        while (idx < len && jsonStr[idx] !== '\n') {
          idx++;
        }
        continue;
      }
      if (ch === '/' && idx + 1 < len && jsonStr[idx + 1] === '*') {
        idx += 2;
        while (idx + 1 < len && !(jsonStr[idx] === '*' && jsonStr[idx + 1] === '/')) {
          idx++;
        }
        idx = idx + 1 < len ? idx + 2 : len;
        continue;
      }
      break;
    }
    return idx;
  };

  while (i < len) {
    const ch = jsonStr[i];

    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      i++;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }

    // Single-line comment outside strings
    if (ch === '/' && i + 1 < len && jsonStr[i + 1] === '/') {
      i += 2;
      while (i < len && jsonStr[i] !== '\n') {
        i++;
      }
      continue;
    }

    // Multi-line block comment outside strings
    if (ch === '/' && i + 1 < len && jsonStr[i + 1] === '*') {
      i += 2;
      while (i + 1 < len && !(jsonStr[i] === '*' && jsonStr[i + 1] === '/')) {
        i++;
      }
      i = i + 1 < len ? i + 2 : len;
      continue;
    }

    // Trailing comma outside strings
    if (ch === ',') {
      const nextSig = skipWhitespaceAndComments(i + 1);
      if (nextSig < len && (jsonStr[nextSig] === '}' || jsonStr[nextSig] === ']')) {
        i++;
        continue;
      }
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Remove trailing commas outside JSON strings without altering string values.
 */
export function cleanTrailingCommas(jsonStr: string): string {
  return stripCommentsAndTrailingCommas(jsonStr);
}

/**
 * Full cleaning pipeline for JSON string.
 * Strips BOM, outer markdown fences, and Gemini citations.
 * Preserves valid JSON verbatim (including spaces and commas inside strings),
 * and only runs string-aware comment/trailing-comma repair if initial JSON.parse fails.
 */
export function cleanJson(jsonStr: string): string {
  const candidate = cleanCitations(stripBomAndFences(jsonStr));
  try {
    JSON.parse(candidate);
    return candidate;
  } catch {
    return stripCommentsAndTrailingCommas(candidate);
  }
}

/**
 * Clean JSON string and parse to object.
 * Parses clean JSON first (after stripping BOM, markdown fences, citations),
 * falling back to string-aware trailing-comma/comment repair only on parse failure.
 */
export function cleanAndParse<T = unknown>(jsonStr: string): T {
  const candidate = cleanCitations(stripBomAndFences(jsonStr));
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const repaired = stripCommentsAndTrailingCommas(candidate);
    return JSON.parse(repaired) as T;
  }
}

/**
 * Clean a JSON file content.
 */
export async function cleanFile(inputPath: string): Promise<string> {
  const fs = await import('fs/promises');
  const raw = await fs.readFile(inputPath, 'utf-8');
  return cleanJson(raw);
}
