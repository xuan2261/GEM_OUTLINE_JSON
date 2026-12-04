import { describe, it, expect } from 'vitest';
import {
  cleanJson,
  cleanAndParse,
  cleanCitations,
  stripBomAndFences,
  stripCommentsAndTrailingCommas,
} from '../../src/json-cleaner.js';

describe('json-cleaner', () => {
  it('preserves multiple spaces and JSON-like tokens inside string values', () => {
    const raw = JSON.stringify({
      spaced: 'a    b   c',
      commaBrace: ', }',
      commaBracket: ', ]',
      url: 'https://example.com//double/slash',
      blockLike: '/* keep me intact */',
    });

    const parsed = cleanAndParse<Record<string, string>>(raw);
    expect(parsed.spaced).toBe('a    b   c');
    expect(parsed.commaBrace).toBe(', }');
    expect(parsed.commaBracket).toBe(', ]');
    expect(parsed.url).toBe('https://example.com//double/slash');
    expect(parsed.blockLike).toBe('/* keep me intact */');
  });

  it('preserves spaces and comma-brace inside strings even when repairing real trailing commas', () => {
    const dirty = `{
      // leading comment
      "spaced": "a    b",
      "tricky": "value with , } and , ] and \\"escaped\\"",
      "url": "https://example.com//foo", /* inline comment */
      "items": [1, 2, 3, ],
    }`;

    const parsed = cleanAndParse<{
      spaced: string;
      tricky: string;
      url: string;
      items: number[];
    }>(dirty);

    expect(parsed.spaced).toBe('a    b');
    expect(parsed.tricky).toBe('value with , } and , ] and "escaped"');
    expect(parsed.url).toBe('https://example.com//foo');
    expect(parsed.items).toEqual([1, 2, 3]);
  });

  it('strips UTF-8 BOM and markdown json code fences', () => {
    const fenced = '\uFEFF```json\n{\n  "title": "Hello    World",\n  "list": [1, 2,]\n}\n```\n';
    const parsed = cleanAndParse<{ title: string; list: number[] }>(fenced);
    expect(parsed.title).toBe('Hello    World');
    expect(parsed.list).toEqual([1, 2]);
  });

  it('does not strip backticks inside valid JSON string values', () => {
    const raw = JSON.stringify({ code: '```ts\nconst x = 1;\n```' });
    expect(stripBomAndFences(raw)).toBe(raw);
    expect(cleanAndParse<{ code: string }>(raw).code).toBe('```ts\nconst x = 1;\n```');
  });

  it('removes Gemini citation artifacts', () => {
    const raw = '{"text": "[cite_start]Important fact[cite_end] [cite: 1] and [cite: 2, 3]"}';
    const parsed = cleanAndParse<{ text: string }>(raw);
    expect(parsed.text).toBe('Important fact  and ');
    expect(cleanCitations('a[cite: 42]b')).toBe('ab');
  });

  it('cleanJson returns valid JSON untouched without mangling strings', () => {
    const raw = '{"a": "x    y", "b": ", }"}';
    expect(cleanJson(raw)).toBe(raw);
    expect(stripCommentsAndTrailingCommas('{"a": ", }", }')).toBe('{"a": ", }" }');
  });
});
