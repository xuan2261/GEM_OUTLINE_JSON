import { describe, it, expect, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
// @ts-expect-error ESM script module without companion .d.ts
import {
  validateSkillDir,
  validateManifests,
  packSkillZip,
  packChatGptPluginZip,
  packChatGptProjectFiles,
  runPack,
  parseFrontmatter,
  CHATGPT_PROJECT_FILES,
} from '../../scripts/pack-skill.mjs';

const REPO_ROOT = resolve(__dirname, '..', '..');
const SAMPLE_SCHEMA = JSON.stringify(
  {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    properties: { slides: { type: 'array' } },
  },
  null,
  2
);

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

interface FixtureOptions {
  name?: string;
  description?: string;
  body?: string;
  referenceCount?: number;
  schemaContent?: string;
  sourceSchemaContent?: string;
  rawSkillMd?: string;
}

async function createSkillFixture(opts: FixtureOptions = {}): Promise<{
  rootDir: string;
  skillDir: string;
  schemaSourcePath: string;
}> {
  const rootDir = await makeTempDir('pack-skill-fixture-');
  const skillDir = join(rootDir, 'skill');
  const refsDir = join(skillDir, 'references');
  const assetsDir = join(skillDir, 'assets');
  const schemaSourcePath = join(rootDir, 'slide-schema.json');

  await mkdir(refsDir, { recursive: true });
  await mkdir(assetsDir, { recursive: true });

  const name = opts.name ?? 'lecture-slide-architect';
  const description =
    opts.description ??
    'Coverage-first university lecture slide architect for outlines, Google Slides prompts, and Stage 4A JSON.';
  const body =
    opts.body ??
    '# Lecture Slide Architect\n\nFollow the 4-stage pipeline to produce lecture outlines, prompts, and JSON.';

  const skillMd =
    opts.rawSkillMd ??
    `---\nname: ${name}\ndescription: "${description}"\n---\n\n${body}\n`;

  await writeFile(join(skillDir, 'SKILL.md'), skillMd, 'utf-8');

  const refCount = opts.referenceCount ?? 5;
  for (let i = 1; i <= refCount; i++) {
    await writeFile(
      join(refsDir, `0${i}-ref-${i}.md`),
      `# Reference ${i}\n\nConcise reference content ${i}.\n`,
      'utf-8'
    );
  }

  const sourceSchema = opts.sourceSchemaContent ?? SAMPLE_SCHEMA;
  const assetSchema = opts.schemaContent ?? sourceSchema;
  await writeFile(schemaSourcePath, sourceSchema, 'utf-8');
  await writeFile(join(assetsDir, 'slide-schema.json'), assetSchema, 'utf-8');

  return { rootDir, skillDir, schemaSourcePath };
}

async function createRepoManifestMirror(): Promise<string> {
  const tempRepo = await makeTempDir('pack-manifest-mirror-');
  await mkdir(join(tempRepo, '.agents', 'plugins'), { recursive: true });
  await mkdir(join(tempRepo, '.claude-plugin'), { recursive: true });
  await mkdir(join(tempRepo, 'skills', 'lecture-slide-architect'), { recursive: true });

  await cp(join(REPO_ROOT, 'plugin.json'), join(tempRepo, 'plugin.json'));
  await cp(join(REPO_ROOT, 'package.json'), join(tempRepo, 'package.json'));
  await cp(
    join(REPO_ROOT, '.agents', 'plugins', 'marketplace.json'),
    join(tempRepo, '.agents', 'plugins', 'marketplace.json')
  );
  await cp(
    join(REPO_ROOT, '.claude-plugin', 'plugin.json'),
    join(tempRepo, '.claude-plugin', 'plugin.json')
  );
  if (existsSync(join(REPO_ROOT, 'assets'))) {
    await cp(join(REPO_ROOT, 'assets'), join(tempRepo, 'assets'), { recursive: true });
  }

  return tempRepo;
}

function inspectZipWithPython(zipPath: string): { entries: string[]; badFile: string | null } {
  const out = execFileSync(
    'python3',
    [
      '-c',
      'import json, sys, zipfile; zf = zipfile.ZipFile(sys.argv[1], "r"); print(json.dumps({"entries": zf.namelist(), "badFile": zf.testzip()})); zf.close()',
      zipPath,
    ],
    { encoding: 'utf-8' }
  );
  return JSON.parse(out.trim());
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe('validateManifests', () => {
  it('passes against the real repository v6.2.0 manifests', () => {
    const result = validateManifests(REPO_ROOT);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.version).toBe('6.2.0');
    expect(result.manifests.plugin?.name).toBe('lecture-slide-architect');
    expect(result.manifests.plugin?.version).toBe('6.2.0');
    expect(result.manifests.packageJson?.version).toBe('6.2.0');
    const iface = result.manifests.plugin?.extensions?.['com.openai']?.interface;
    expect(iface?.category).toBe('Education & Research');
    expect(iface?.shortDescription).toBe('Soạn slide 45p: PPTX & HTML');
    expect(iface?.shortDescription?.length).toBeLessThanOrEqual(30);
    expect(iface?.displayName?.length).toBeLessThanOrEqual(30);
    expect(iface?.longDescription?.length).toBeLessThanOrEqual(4000);
    expect(Array.isArray(iface?.defaultPrompt)).toBe(true);
    expect(iface?.defaultPrompt?.length).toBeLessThanOrEqual(3);
    for (const p of iface?.defaultPrompt ?? []) {
      expect(p.length).toBeLessThanOrEqual(128);
    }
    expect(result.manifests.claudePlugin?.version).toBe('6.2.0');
    expect(result.manifests.claudePlugin?.skills).toContain('./skills/');
    expect(result.manifests.marketplace?.plugins?.[0]?.source?.path).toBe('./');
    expect(result.manifests.marketplace?.plugins?.[0]?.category).toBe('Education & Research');
  });

  it('fails if .claude-plugin/plugin.json version mismatches plugin.json', async () => {
    const tempRepo = await createRepoManifestMirror();
    const claudePath = join(tempRepo, '.claude-plugin', 'plugin.json');
    const claudeJson = JSON.parse(await readFile(claudePath, 'utf-8'));
    claudeJson.version = '5.0.0';
    await writeFile(claudePath, JSON.stringify(claudeJson, null, 2), 'utf-8');

    const result = validateManifests(tempRepo);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('Manifest version mismatch'))).toBe(true);
  });

  it('fails if package.json version mismatches plugin.json', async () => {
    const tempRepo = await createRepoManifestMirror();
    const pkgPath = join(tempRepo, 'package.json');
    const pkgJson = JSON.parse(await readFile(pkgPath, 'utf-8'));
    pkgJson.version = '6.0.0';
    await writeFile(pkgPath, JSON.stringify(pkgJson, null, 2), 'utf-8');

    const result = validateManifests(tempRepo);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some(
        (e: string) => e.includes('Manifest version mismatch') && e.includes('package.json')
      )
    ).toBe(true);
  });

  it('fails if a manifest uses "../" path traversal', async () => {
    const tempRepo = await createRepoManifestMirror();
    const claudePath = join(tempRepo, '.claude-plugin', 'plugin.json');
    const claudeJson = JSON.parse(await readFile(claudePath, 'utf-8'));
    claudeJson.skills = ['../skills/'];
    await writeFile(claudePath, JSON.stringify(claudeJson, null, 2), 'utf-8');

    const result = validateManifests(tempRepo);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('path traversal'))).toBe(true);
  });

  it('fails if a manifest references mcp.json or mcpServers in Skills-only v5.x', async () => {
    const tempRepo = await createRepoManifestMirror();
    const pluginPath = join(tempRepo, 'plugin.json');
    const pluginJson = JSON.parse(await readFile(pluginPath, 'utf-8'));
    pluginJson.mcpServers = './mcp.json';
    await writeFile(pluginPath, JSON.stringify(pluginJson, null, 2), 'utf-8');

    const result = validateManifests(tempRepo);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => /mcp/i.test(e))).toBe(true);
  });

  it('fails if marketplace source.path points to dist/ instead of ./', async () => {
    const tempRepo = await createRepoManifestMirror();
    await mkdir(join(tempRepo, 'dist'), { recursive: true });
    const mpPath = join(tempRepo, '.agents', 'plugins', 'marketplace.json');
    const mpJson = JSON.parse(await readFile(mpPath, 'utf-8'));
    mpJson.plugins[0].source.path = './dist/';
    await writeFile(mpPath, JSON.stringify(mpJson, null, 2), 'utf-8');

    const result = validateManifests(tempRepo);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('dist/'))).toBe(true);
  });

  it('fails if a referenced relative path (./skills/) does not exist', async () => {
    const tempRepo = await createRepoManifestMirror();
    await rm(join(tempRepo, 'skills'), { recursive: true, force: true });

    const result = validateManifests(tempRepo);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('./skills/'))).toBe(true);
  });

  it('rejects non-official OpenAI category ("Education") in plugin.json and marketplace.json', async () => {
    const tempRepo = await createRepoManifestMirror();
    const pluginPath = join(tempRepo, 'plugin.json');
    const pluginJson = JSON.parse(await readFile(pluginPath, 'utf-8'));
    pluginJson.extensions['com.openai'].interface.category = 'Education';
    await writeFile(pluginPath, JSON.stringify(pluginJson, null, 2), 'utf-8');

    const pluginResult = validateManifests(tempRepo);
    expect(pluginResult.valid).toBe(false);
    expect(
      pluginResult.errors.some(
        (e: string) => e.includes('category') && e.includes('Education')
      )
    ).toBe(true);

    // Fix plugin.json and test bare "Education" in marketplace.json
    pluginJson.extensions['com.openai'].interface.category = 'Education & Research';
    await writeFile(pluginPath, JSON.stringify(pluginJson, null, 2), 'utf-8');

    const mpPath = join(tempRepo, '.agents', 'plugins', 'marketplace.json');
    const mpJson = JSON.parse(await readFile(mpPath, 'utf-8'));
    mpJson.plugins[0].category = 'Education';
    await writeFile(mpPath, JSON.stringify(mpJson, null, 2), 'utf-8');

    const mpResult = validateManifests(tempRepo);
    expect(mpResult.valid).toBe(false);
    expect(
      mpResult.errors.some(
        (e: string) => e.includes('marketplace.json') && e.includes('category')
      )
    ).toBe(true);
  });

  it('rejects OpenAI shortDescription > 30 chars and displayName > 30 chars', async () => {
    const tempRepo = await createRepoManifestMirror();
    const pluginPath = join(tempRepo, 'plugin.json');
    const pluginJson = JSON.parse(await readFile(pluginPath, 'utf-8'));
    pluginJson.extensions['com.openai'].interface.shortDescription = 'A'.repeat(31);
    pluginJson.extensions['com.openai'].interface.displayName = 'B'.repeat(31);
    await writeFile(pluginPath, JSON.stringify(pluginJson, null, 2), 'utf-8');

    const result = validateManifests(tempRepo);
    expect(result.valid).toBe(false);
    expect(
      result.errors.some((e: string) => e.includes('shortDescription') && e.includes('30'))
    ).toBe(true);
    expect(
      result.errors.some((e: string) => e.includes('displayName') && e.includes('30'))
    ).toBe(true);
  });

  it('rejects OpenAI defaultPrompt > 128 chars, > 3 items, empty/non-array, and longDescription > 4000 chars', async () => {
    const tempRepo = await createRepoManifestMirror();
    const pluginPath = join(tempRepo, 'plugin.json');
    const baseJson = JSON.parse(await readFile(pluginPath, 'utf-8'));

    // 1. Entry > 128 chars + > 3 items + longDescription > 4000 chars
    const tooLongJson = structuredClone(baseJson);
    tooLongJson.extensions['com.openai'].interface.defaultPrompt = [
      'P'.repeat(129),
      'Valid 2',
      'Valid 3',
      'Extra 4',
    ];
    tooLongJson.extensions['com.openai'].interface.longDescription = 'L'.repeat(4001);
    await writeFile(pluginPath, JSON.stringify(tooLongJson, null, 2), 'utf-8');

    const res1 = validateManifests(tempRepo);
    expect(res1.valid).toBe(false);
    expect(
      res1.errors.some((e: string) => e.includes('defaultPrompt[0]') && e.includes('128'))
    ).toBe(true);
    expect(
      res1.errors.some((e: string) => e.includes('defaultPrompt') && e.includes('3 items'))
    ).toBe(true);
    expect(
      res1.errors.some((e: string) => e.includes('longDescription') && e.includes('4000'))
    ).toBe(true);

    // 2. Non-array defaultPrompt
    const nonArrJson = structuredClone(baseJson);
    nonArrJson.extensions['com.openai'].interface.defaultPrompt = 'not-an-array';
    await writeFile(pluginPath, JSON.stringify(nonArrJson, null, 2), 'utf-8');

    const res2 = validateManifests(tempRepo);
    expect(res2.valid).toBe(false);
    expect(
      res2.errors.some((e: string) => e.includes('defaultPrompt') && e.includes('array'))
    ).toBe(true);

    // 3. Empty string inside defaultPrompt array
    const emptyItemJson = structuredClone(baseJson);
    emptyItemJson.extensions['com.openai'].interface.defaultPrompt = ['   '];
    await writeFile(pluginPath, JSON.stringify(emptyItemJson, null, 2), 'utf-8');

    const res3 = validateManifests(tempRepo);
    expect(res3.valid).toBe(false);
    expect(
      res3.errors.some((e: string) => e.includes('defaultPrompt[0]') && e.includes('non-empty'))
    ).toBe(true);
  });

  it('rejects symlinked composerIcon in validateManifests', async () => {
    const tempRepo = await createRepoManifestMirror();
    const iconPath = join(tempRepo, 'assets', 'icon.png');
    await rm(iconPath, { force: true });
    await symlink('/etc/hostname', iconPath);

    const result = validateManifests(tempRepo);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('symlink'))).toBe(true);
  });
});

describe('validateSkillDir', () => {
  it('passes a valid minimal skill with 5 references, synced schema, and <= 1024-char description', async () => {
    const { skillDir, schemaSourcePath } = await createSkillFixture({
      description: 'a'.repeat(1024),
    });

    const result = validateSkillDir(skillDir, schemaSourcePath);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.stats.referenceCount).toBe(5);
    expect(result.stats.schemaSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('supports folded YAML multiline descriptions (> / >-)', async () => {
    const rawSkillMd = [
      '---',
      'name: lecture-slide-architect',
      'description: >-',
      '  Coverage-first university lecture slide architect',
      '  supporting Vietnamese and English workflows.',
      'metadata:',
      '  version: "5.1.1"',
      '  name: nested-should-not-overwrite-top-level',
      '---',
      '',
      '# Body content',
      '',
    ].join('\n');

    const parsed = parseFrontmatter(rawSkillMd);
    expect(parsed.frontmatter.name).toBe('lecture-slide-architect');
    expect(parsed.frontmatter.description).toBe(
      'Coverage-first university lecture slide architect supporting Vietnamese and English workflows.'
    );

    const { skillDir, schemaSourcePath } = await createSkillFixture({ rawSkillMd });
    const result = validateSkillDir(skillDir, schemaSourcePath);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('fails if a Gemini-banned .ts file exists inside the skill directory', async () => {
    const { skillDir, schemaSourcePath } = await createSkillFixture();
    await writeFile(join(skillDir, 'helper.ts'), 'export const x = 1;\n', 'utf-8');

    const result = validateSkillDir(skillDir, schemaSourcePath);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('.ts') && e.includes('helper.ts'))).toBe(
      true
    );
  });

  it('fails if .DS_Store exists inside the skill directory', async () => {
    const { skillDir, schemaSourcePath } = await createSkillFixture();
    await writeFile(join(skillDir, 'references', '.DS_Store'), 'junk', 'utf-8');

    const result = validateSkillDir(skillDir, schemaSourcePath);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('.DS_Store'))).toBe(true);
  });

  it('fails if description exceeds 1,024 characters (Gemini Skills cap)', async () => {
    const { skillDir, schemaSourcePath } = await createSkillFixture({
      description: 'd'.repeat(1025),
    });

    const result = validateSkillDir(skillDir, schemaSourcePath);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('1024'))).toBe(true);
  });

  it('fails if name is not lowercase kebab-case', async () => {
    const { skillDir, schemaSourcePath } = await createSkillFixture({
      name: 'Lecture_Slide_Architect',
    });

    const result = validateSkillDir(skillDir, schemaSourcePath);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('kebab-case'))).toBe(true);
  });

  it('fails if references/ has more than 5 files (protects ChatGPT Free 5-file cap)', async () => {
    const { skillDir, schemaSourcePath } = await createSkillFixture({
      referenceCount: 6,
    });

    const result = validateSkillDir(skillDir, schemaSourcePath);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('exactly 5'))).toBe(true);
  });

  it('fails if references/ has fewer than 5 files', async () => {
    const { skillDir, schemaSourcePath } = await createSkillFixture({
      referenceCount: 4,
    });

    const result = validateSkillDir(skillDir, schemaSourcePath);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('exactly 5'))).toBe(true);
  });

  it('fails if assets/slide-schema.json SHA-256 is out of sync with source schema', async () => {
    const { skillDir, schemaSourcePath } = await createSkillFixture({
      sourceSchemaContent: SAMPLE_SCHEMA,
      schemaContent: JSON.stringify({ stale: true }),
    });

    const result = validateSkillDir(skillDir, schemaSourcePath);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e: string) => e.includes('out of sync'))).toBe(true);
  });

  it('warns above 2,900 estimated tokens and fails above 3,000 estimated tokens', async () => {
    // 2,950 tokens * 3.2 chars/token = 9,440 chars -> warning only
    const warnFixture = await createSkillFixture({
      body: 'x'.repeat(Math.floor(2950 * 3.2)),
    });
    const warnResult = validateSkillDir(warnFixture.skillDir, warnFixture.schemaSourcePath);
    expect(warnResult.valid).toBe(true);
    expect(warnResult.warnings.length).toBe(1);

    // 3,010 tokens * 3.2 chars/token = 9,632 chars -> error
    const errFixture = await createSkillFixture({
      body: 'x'.repeat(Math.ceil(3010 * 3.2)),
    });
    const errResult = validateSkillDir(errFixture.skillDir, errFixture.schemaSourcePath);
    expect(errResult.valid).toBe(false);
    expect(errResult.errors.some((e: string) => e.includes('3000') || e.includes('3,000'))).toBe(
      true
    );
  });
});

describe('packSkillZip and runPack', () => {
  it('creates a valid deterministic ZIP with SKILL.md at the ZIP root (no extra wrapper folder)', async () => {
    const { rootDir, skillDir } = await createSkillFixture();
    const zip1 = join(rootDir, 'out', 'skill-1.zip');
    const zip2 = join(rootDir, 'out', 'skill-2.zip');

    const packed1 = packSkillZip(skillDir, zip1);
    const packed2 = packSkillZip(skillDir, zip2);

    expect(existsSync(zip1)).toBe(true);
    expect(packed1.entries[0]).toBe('SKILL.md');
    expect(packed1.entries).toContain('assets/slide-schema.json');
    expect(packed1.entries.filter((e: string) => e.startsWith('references/')).length).toBe(5);
    expect(packed1.entries.every((e: string) => !e.startsWith('skill/'))).toBe(true);

    // Deterministic archive bytes & SHA-256
    expect(packed1.sha256).toBe(packed2.sha256);

    // Verify archive integrity with Python zipfile
    const inspected = inspectZipWithPython(zip1);
    expect(inspected.badFile).toBeNull();
    expect(inspected.entries[0]).toBe('SKILL.md');
    expect(inspected.entries).toEqual(packed1.entries);
  });

  it('runPack syncs schema in pack mode, generates ChatGPT-Project-Files, and skips writes in checkOnly mode', async () => {
    const tempRepo = await createRepoManifestMirror();
    const skillDir = join(tempRepo, 'skills', 'lecture-slide-architect');
    const schemaSrcDir = join(tempRepo, 'src', 'schemas');
    await mkdir(join(skillDir, 'references'), { recursive: true });
    await mkdir(join(skillDir, 'assets'), { recursive: true });
    await mkdir(join(skillDir, 'scripts'), { recursive: true });
    await mkdir(schemaSrcDir, { recursive: true });

    await writeFile(join(schemaSrcDir, 'slide-schema.json'), SAMPLE_SCHEMA, 'utf-8');
    await writeFile(
      join(skillDir, 'SKILL.md'),
      '---\nname: lecture-slide-architect\ndescription: "Valid test skill"\n---\n\n# Body\n',
      'utf-8'
    );
    for (const refName of [
      '01-stage1-analysis-and-sizing.md',
      '02-stage2-pedagogy-and-outline.md',
      '03-stage3-design-and-visual-prompts.md',
      '04a-stage4a-json-pptx.md',
      '04b-stage4b-banana-google-slides.md',
    ]) {
      await writeFile(join(skillDir, 'references', refName), `# ${refName}\n`, 'utf-8');
    }
    await writeFile(join(skillDir, 'scripts', 'build_pptx_mini.py'), 'print("ok")\n', 'utf-8');
    // Intentionally stale schema first
    await writeFile(join(skillDir, 'assets', 'slide-schema.json'), '{"stale":true}', 'utf-8');

    // --check-only must fail without mutating assets/slide-schema.json or writing ChatGPT-Project-Files
    const checkFail = runPack(tempRepo, { checkOnly: true });
    expect(checkFail.ok).toBe(false);
    expect(checkFail.zip).toBeNull();
    expect(checkFail.projectFiles).toBeNull();
    expect(existsSync(join(tempRepo, 'dist', 'releases', 'ChatGPT-Project-Files'))).toBe(false);
    expect(await readFile(join(skillDir, 'assets', 'slide-schema.json'), 'utf-8')).toBe(
      '{"stale":true}'
    );

    // Normal pack mode syncs schema and produces ZIPs + ChatGPT-Project-Files
    const outZip = join(tempRepo, 'dist', 'releases', 'test-pack.zip');
    const packRes = runPack(tempRepo, { outZipPath: outZip });
    expect(packRes.errors).toEqual([]);
    expect(packRes.ok).toBe(true);
    expect(packRes.schemaSynced).toBe(true);
    expect(packRes.zip?.outZipPath).toBe(outZip);
    expect(existsSync(outZip)).toBe(true);
    const projectDir = join(tempRepo, 'dist', 'releases', 'ChatGPT-Project-Files');
    expect(packRes.projectFiles?.outDir).toBe(projectDir);
    expect(packRes.projectFiles?.fileCount).toBe(6);
    expect((await readdir(projectDir)).sort()).toEqual(
      CHATGPT_PROJECT_FILES.map((f: { destName: string }) => f.destName).sort()
    );

    // Subsequent --check-only passes cleanly and does NOT write ChatGPT-Project-Files
    await rm(projectDir, { recursive: true, force: true });
    const checkPass = runPack(tempRepo, { checkOnly: true });
    expect(checkPass.errors).toEqual([]);
    expect(checkPass.ok).toBe(true);
    expect(checkPass.zip).toBeNull();
    expect(checkPass.projectFiles).toBeNull();
    expect(existsSync(projectDir)).toBe(false);
  });

  it('runPack reads version dynamically from plugin.json, enforces SKILL.md metadata.version parity and 7500 total-char cap, and names ZIP dynamically', async () => {
    const tempRepo = await createRepoManifestMirror();
    const skillDir = join(tempRepo, 'skills', 'lecture-slide-architect');
    const schemaSrcDir = join(tempRepo, 'src', 'schemas');
    await mkdir(join(skillDir, 'references'), { recursive: true });
    await mkdir(join(skillDir, 'assets'), { recursive: true });
    await mkdir(join(skillDir, 'scripts'), { recursive: true });
    await mkdir(schemaSrcDir, { recursive: true });

    await writeFile(join(schemaSrcDir, 'slide-schema.json'), SAMPLE_SCHEMA, 'utf-8');
    await writeFile(join(skillDir, 'assets', 'slide-schema.json'), SAMPLE_SCHEMA, 'utf-8');
    for (const refName of [
      '01-stage1-analysis-and-sizing.md',
      '02-stage2-pedagogy-and-outline.md',
      '03-stage3-design-and-visual-prompts.md',
      '04a-stage4a-json-pptx.md',
      '04b-stage4b-banana-google-slides.md',
    ]) {
      await writeFile(join(skillDir, 'references', refName), `# ${refName}\n`, 'utf-8');
    }
    await writeFile(join(skillDir, 'scripts', 'build_pptx_mini.py'), 'print("ok")\n', 'utf-8');

    // Bump tempRepo manifests (including package.json) to dynamic version 5.2.0
    for (const rel of ['plugin.json', 'package.json', join('.claude-plugin', 'plugin.json')]) {
      const p = join(tempRepo, rel);
      const j = JSON.parse(await readFile(p, 'utf-8'));
      j.version = '5.2.0';
      await writeFile(p, JSON.stringify(j, null, 2), 'utf-8');
    }

    // Mismatched SKILL.md metadata.version must fail
    await writeFile(
      join(skillDir, 'SKILL.md'),
      '---\nname: lecture-slide-architect\ndescription: "Dynamic version test"\nmetadata:\n  version: "5.0.0"\n---\n\n# Body\n',
      'utf-8'
    );
    const mismatchRes = runPack(tempRepo, { checkOnly: true });
    expect(mismatchRes.ok).toBe(false);
    expect(mismatchRes.errors.some((e: string) => e.includes('SKILL.md metadata.version'))).toBe(
      true
    );

    // SKILL.md > 7500 total chars (including frontmatter) must fail runPack
    await writeFile(
      join(skillDir, 'SKILL.md'),
      `---\nname: lecture-slide-architect\ndescription: "Dynamic version test"\nmetadata:\n  version: "5.2.0"\n---\n\n${'a'.repeat(7450)}\n`,
      'utf-8'
    );
    const overCapRes = runPack(tempRepo, { checkOnly: true });
    expect(overCapRes.ok).toBe(false);
    expect(overCapRes.errors.some((e: string) => e.includes('7500'))).toBe(true);

    // Matching SKILL.md metadata.version passes and writes dist/releases/lecture-slide-architect-v5.2.0.zip
    await writeFile(
      join(skillDir, 'SKILL.md'),
      '---\nname: lecture-slide-architect\ndescription: "Dynamic version test"\nmetadata:\n  version: "5.2.0"\n---\n\n# Body\n',
      'utf-8'
    );

    // Mismatched package.json version must also fail runPack
    const pkgPath = join(tempRepo, 'package.json');
    const pkgOrig = JSON.parse(await readFile(pkgPath, 'utf-8'));
    await writeFile(pkgPath, JSON.stringify({ ...pkgOrig, version: '5.1.0' }, null, 2), 'utf-8');
    const pkgMismatchRes = runPack(tempRepo, { checkOnly: true });
    expect(pkgMismatchRes.ok).toBe(false);
    expect(pkgMismatchRes.errors.some((e: string) => e.includes('package.json'))).toBe(true);
    await writeFile(pkgPath, JSON.stringify(pkgOrig, null, 2), 'utf-8');

    const packRes = runPack(tempRepo);
    expect(packRes.errors).toEqual([]);
    expect(packRes.ok).toBe(true);
    expect(packRes.version).toBe('5.2.0');
    const expectedZip = join(tempRepo, 'dist', 'releases', 'lecture-slide-architect-v5.2.0.zip');
    expect(packRes.zip?.outZipPath).toBe(expectedZip);
    expect(existsSync(expectedZip)).toBe(true);

    const expectedPluginZip = join(
      tempRepo,
      'dist',
      'releases',
      'chatgpt-plugin-lecture-slide-architect-v5.2.0.zip'
    );
    expect(packRes.pluginZip?.outZipPath).toBe(expectedPluginZip);
    expect(existsSync(expectedPluginZip)).toBe(true);
    const inspectedPlugin = inspectZipWithPython(expectedPluginZip);
    expect(inspectedPlugin.badFile).toBeNull();
    expect(inspectedPlugin.entries[0]).toBe('plugin.json');
    expect(inspectedPlugin.entries).toContain('assets/icon.png');
    expect(inspectedPlugin.entries).toContain('assets/logo.png');
    expect(inspectedPlugin.entries).toContain('skills/lecture-slide-architect/SKILL.md');
  });

  it('packSkillZip rejects symlinked skillDir and symlinked files inside skillDir (Security F8)', async () => {
    const { rootDir, skillDir } = await createSkillFixture();
    const outZip = join(rootDir, 'out', 'symlink-skill.zip');

    // 1. Symlinked skillDir root
    const linkedSkillDir = join(rootDir, 'linked-skill');
    await symlink(skillDir, linkedSkillDir);
    expect(() => packSkillZip(linkedSkillDir, outZip)).toThrow(/symlink/i);
    expect(existsSync(outZip)).toBe(false);

    // 2. Symlinked file inside skillDir
    await symlink('/etc/hostname', join(skillDir, 'references', '99-evil.md'));
    expect(() => packSkillZip(skillDir, outZip)).toThrow(/symlink/i);
    expect(existsSync(outZip)).toBe(false);
  });

  it('packChatGptPluginZip produces byte-for-byte deterministic archives across repeated runs', async () => {
    const tempRepo = await createRepoManifestMirror();
    const { skillDir } = await createSkillFixture();
    const zip1 = join(tempRepo, 'dist', 'releases', 'plugin-1.zip');
    const zip2 = join(tempRepo, 'dist', 'releases', 'plugin-2.zip');

    const packed1 = packChatGptPluginZip(tempRepo, skillDir, zip1);
    const packed2 = packChatGptPluginZip(tempRepo, skillDir, zip2);

    expect(packed1.entries).toEqual(packed2.entries);
    expect(packed1.uncompressedBytes).toBe(packed2.uncompressedBytes);
    expect(packed1.zipBytes).toBe(packed2.zipBytes);
    expect(packed1.sha256).toBe(packed2.sha256);

    const inspected = inspectZipWithPython(zip1);
    expect(inspected.badFile).toBeNull();
    expect(inspected.entries).toEqual(packed1.entries);
  });

  it('packChatGptPluginZip rejects Zip-Slip traversal (POSIX, Windows backslashes, and absolute paths)', async () => {
    const tempRepo = await createRepoManifestMirror();
    const { skillDir } = await createSkillFixture();
    const pluginPath = join(tempRepo, 'plugin.json');
    const outZip = join(tempRepo, 'dist', 'releases', 'evil.zip');

    for (const maliciousPath of [
      'assets/../../../etc/hostname',
      'assets\\..\\..\\..\\etc\\hostname',
      '/etc/hostname',
    ]) {
      const pluginJson = JSON.parse(await readFile(pluginPath, 'utf-8'));
      pluginJson.extensions['com.openai'].interface.composerIcon = maliciousPath;
      await writeFile(pluginPath, JSON.stringify(pluginJson, null, 2), 'utf-8');

      expect(() => packChatGptPluginZip(tempRepo, skillDir, outZip)).toThrow(
        /path traversal|absolute path/i
      );
      expect(existsSync(outZip)).toBe(false);
    }
  });

  it('packChatGptPluginZip rejects symlinked icon files and symlinked asset directories', async () => {
    const tempRepo = await createRepoManifestMirror();
    const { skillDir } = await createSkillFixture();
    const outZip = join(tempRepo, 'dist', 'releases', 'symlink-icon.zip');

    // 1. Symlinked icon file
    const iconPath = join(tempRepo, 'assets', 'icon.png');
    await rm(iconPath, { force: true });
    await symlink('/etc/hostname', iconPath);

    expect(() => packChatGptPluginZip(tempRepo, skillDir, outZip)).toThrow(/symlink/i);
    expect(existsSync(outZip)).toBe(false);

    // 2. Symlinked parent directory (assets -> external dir)
    const externalDir = await makeTempDir('pack-external-assets-');
    await writeFile(join(externalDir, 'icon.png'), 'fake-png', 'utf-8');
    await writeFile(join(externalDir, 'logo.png'), 'fake-png', 'utf-8');
    await rm(join(tempRepo, 'assets'), { recursive: true, force: true });
    await symlink(externalDir, join(tempRepo, 'assets'));

    expect(() => packChatGptPluginZip(tempRepo, skillDir, outZip)).toThrow(/symlink/i);
    expect(existsSync(outZip)).toBe(false);
  });

  it('packChatGptPluginZip rejects uncompressed payload >= 1 MB even when ZIP is highly compressible', async () => {
    const tempRepo = await createRepoManifestMirror();
    const { skillDir } = await createSkillFixture();
    const outZip = join(tempRepo, 'dist', 'releases', 'oversized.zip');

    // 1.05 MB of repeated 'A' compresses to ~2 KB, but exceeds uncompressed 1 MB cap
    await writeFile(join(tempRepo, 'assets', 'logo.png'), 'A'.repeat(1024 * 1024 + 50_000), 'utf-8');

    expect(() => packChatGptPluginZip(tempRepo, skillDir, outZip)).toThrow(
      /uncompressed size.*1 MB/i
    );
    expect(existsSync(outZip)).toBe(false);
  });

  it('real repo dual-ZIP and ChatGPT-Project-Files: exact 6 byte-identical files, Gemini excludes scripts/, ChatGPT Plugin includes build_pptx_mini.py', async () => {
    const outDir = await makeTempDir('pack-v6-real-repo-');
    const geminiZipPath = join(outDir, 'lecture-slide-architect-v6.2.0.zip');
    const pluginZipPath = join(outDir, 'chatgpt-plugin-lecture-slide-architect-v6.2.0.zip');
    const projectFilesDir = join(outDir, 'ChatGPT-Project-Files');

    // Verify skill directory passes strict budget (<= 7500 total chars, <= 7000 body chars, <= 2750 est. tokens / <= 8800 chars)
    const skillDir = join(REPO_ROOT, 'skills', 'lecture-slide-architect');
    const schemaSrc = join(REPO_ROOT, 'src', 'schemas', 'slide-schema.json');
    const skillCheck = validateSkillDir(skillDir, schemaSrc);
    const rawSkillMd = await readFile(join(skillDir, 'SKILL.md'), 'utf-8');
    expect(skillCheck.errors).toEqual([]);
    expect(skillCheck.valid).toBe(true);
    expect(skillCheck.stats.referenceCount).toBe(5);
    expect(skillCheck.stats.estimatedTokens).toBeLessThanOrEqual(2750);
    expect(skillCheck.stats.bodyChars).toBeLessThanOrEqual(8800);
    expect(skillCheck.stats.bodyChars).toBeLessThanOrEqual(7000);
    expect(rawSkillMd.length).toBeLessThanOrEqual(7500);

    // Pack Gemini App Skills ZIP directly (excludes scripts/ and *.py)
    const geminiPacked = packSkillZip(skillDir, geminiZipPath);
    const inspectedGemini = inspectZipWithPython(geminiZipPath);
    expect(inspectedGemini.badFile).toBeNull();
    expect(inspectedGemini.entries[0]).toBe('SKILL.md');
    expect(inspectedGemini.entries.filter((e: string) => e.startsWith('references/')).length).toBe(5);
    expect(inspectedGemini.entries).toContain('assets/slide-schema.json');
    expect(
      inspectedGemini.entries.some(
        (e: string) => e.startsWith('scripts/') || e.toLowerCase().endsWith('.py')
      )
    ).toBe(false);
    expect(geminiPacked.uncompressedBytes).toBeLessThan(1024 * 1024);

    // Pack ChatGPT Plugin ZIP directly (includes skills/lecture-slide-architect/scripts/build_pptx_mini.py)
    const pluginPacked = packChatGptPluginZip(REPO_ROOT, skillDir, pluginZipPath);
    const inspectedPlugin = inspectZipWithPython(pluginZipPath);
    expect(inspectedPlugin.badFile).toBeNull();
    expect(inspectedPlugin.entries[0]).toBe('plugin.json');
    expect(inspectedPlugin.entries).toContain('skills/lecture-slide-architect/SKILL.md');
    expect(inspectedPlugin.entries).toContain(
      'skills/lecture-slide-architect/scripts/build_pptx_mini.py'
    );
    expect(pluginPacked.uncompressedBytes).toBeLessThan(1024 * 1024);

    // Seed stale file first to confirm deterministic cleanup of ChatGPT-Project-Files/
    await mkdir(projectFilesDir, { recursive: true });
    await writeFile(join(projectFilesDir, '04b-stage4b-banana-google-slides.md'), 'stale', 'utf-8');

    const checkOnlyRes = runPack(REPO_ROOT, {
      checkOnly: true,
      outZipPath: geminiZipPath,
      outPluginZipPath: pluginZipPath,
      outProjectFilesDir: projectFilesDir,
    });
    expect(checkOnlyRes.ok).toBe(true);
    expect(checkOnlyRes.projectFiles).toBeNull();
    expect(existsSync(join(projectFilesDir, '04b-stage4b-banana-google-slides.md'))).toBe(true);

    const projectPacked = packChatGptProjectFiles(skillDir, projectFilesDir);
    expect(projectPacked.fileCount).toBe(6);
    const actualFiles = (await readdir(projectFilesDir)).sort();
    const expectedFiles = [
      '01-stage1-analysis-and-sizing.md',
      '02-stage2-pedagogy-and-outline.md',
      '03-stage3-design-and-visual-prompts.md',
      '04a-stage4a-json-pptx.md',
      'SKILL.md',
      'build_pptx_mini.py',
    ].sort();
    expect(actualFiles).toEqual(expectedFiles);
    expect(actualFiles).not.toContain('04b-stage4b-banana-google-slides.md');
    expect(actualFiles).not.toContain('slide-schema.json');

    for (const item of CHATGPT_PROJECT_FILES as Array<{ srcRel: string; destName: string }>) {
      const srcBytes = await readFile(join(skillDir, item.srcRel));
      const dstBytes = await readFile(join(projectFilesDir, item.destName));
      expect(dstBytes.equals(srcBytes)).toBe(true);
    }

    // Extract packaged build_pptx_mini.py from the ZIP and verify syntax via Python py_compile
    const extractedPy = join(outDir, 'extracted_build_pptx_mini.py');
    execFileSync(
      'python3',
      [
        '-c',
        'import py_compile, sys, zipfile; zf = zipfile.ZipFile(sys.argv[1], "r"); open(sys.argv[2], "wb").write(zf.read("skills/lecture-slide-architect/scripts/build_pptx_mini.py")); zf.close(); py_compile.compile(sys.argv[2], doraise=True)',
        pluginZipPath,
        extractedPy,
      ],
      { encoding: 'utf-8' }
    );
    expect(existsSync(extractedPy)).toBe(true);
  });
});
