#!/usr/bin/env node
/**
 * CLI - Command-line interface for json2slides.
 */

import { Command } from 'commander';
import chalk from 'chalk';
import {
  Pipeline,
  type OutputFormat,
  type PipelineConfig,
  type PipelineResult,
} from './pipeline.js';
import { getThemeNames } from './slides/themes.js';
import type { SlideData } from './schema-validator.js';
import type {
  InteractiveSlidesHtmlEngine,
  InteractiveSlidesProfile,
} from './slides/index.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const VALID_OUTPUT_FORMATS = new Set<OutputFormat>(['pptx', 'html', 'both']);
const VALID_EXPORT_TARGETS = new Set<string>(['ppt-master', 'interactive-slides']);
const VALID_HTML_ENGINES = new Set<InteractiveSlidesHtmlEngine>([
  'auto',
  'interactive-slides',
  'builtin',
]);
const VALID_PROFILES = new Set<InteractiveSlidesProfile>(['auto', 'general', 'hvhq']);

// Read version from package.json
let version = '1.0.0';
try {
  const pkgPath = join(__dirname, '..', 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
  version = pkg.version;
} catch {
  // Use default version
}

const program = new Command();

program
  .name('json2slides')
  .description('Convert Universal JSON to PowerPoint and interactive offline HTML presentations')
  .version(version);

program
  .command('convert')
  .description('Convert JSON file(s) to PowerPoint and/or interactive offline HTML')
  .argument('<input>', 'Input JSON file or directory')
  .option('-o, --output <path>', 'Output file or directory')
  .option('-t, --theme <name>', 'Theme name (default: education)')
  .option('-f, --format <format>', 'Output format: pptx, html, or both (default: pptx)', 'pptx')
  .option(
    '--html-engine <engine>',
    'HTML engine: auto (prefer interactive-slides), interactive-slides, or builtin',
    'auto'
  )
  .option(
    '--interactive-slides-dir <dir>',
    'Path to local xuan2261/interactive-slides installation or skill directory'
  )
  .option(
    '--profile <profile>',
    'Interactive-slides pedagogy profile: auto, general, or hvhq',
    'auto'
  )
  .option('--lang <lang>', 'BCP-47 language override for interactive-slides HTML (e.g. vi, en)')
  .option('--skip-visuals', 'Skip visual generation')
  .option('--cache <dir>', 'Cache directory for visuals')
  .option('--strict', 'Enforce Stage 4A academic quality gates')
  .option('--lenient', 'Warn and continue on validation errors instead of failing')
  .option('-v, --verbose', 'Verbose output')
  .action(async (input: string, options: {
    output?: string;
    theme?: string;
    format?: string;
    htmlEngine?: string;
    interactiveSlidesDir?: string;
    profile?: string;
    lang?: string;
    skipVisuals?: boolean;
    cache?: string;
    strict?: boolean;
    lenient?: boolean;
    verbose?: boolean;
  }) => {
    const rawFormat = (options.format || 'pptx').trim().toLowerCase() as OutputFormat;
    if (!VALID_OUTPUT_FORMATS.has(rawFormat)) {
      console.error(
        chalk.red(
          `Error: Invalid format '${options.format}'. Allowed values: pptx, html, both`
        )
      );
      process.exit(1);
    }

    const rawEngine = (options.htmlEngine || 'auto')
      .trim()
      .toLowerCase() as InteractiveSlidesHtmlEngine;
    if (!VALID_HTML_ENGINES.has(rawEngine)) {
      console.error(
        chalk.red(
          `Error: Invalid --html-engine '${options.htmlEngine}'. Allowed values: auto, interactive-slides, builtin`
        )
      );
      process.exit(1);
    }

    const rawProfile = (options.profile || 'auto')
      .trim()
      .toLowerCase() as InteractiveSlidesProfile;
    if (!VALID_PROFILES.has(rawProfile)) {
      console.error(
        chalk.red(
          `Error: Invalid --profile '${options.profile}'. Allowed values: auto, general, hvhq`
        )
      );
      process.exit(1);
    }

    const inputPath = resolve(input);

    const config: PipelineConfig = {
      theme: options.theme,
      themeExplicit: options.theme !== undefined,
      format: rawFormat,
      htmlEngine: rawEngine,
      interactiveSlidesDir: options.interactiveSlidesDir,
      interactiveSlidesProfile: rawProfile,
      interactiveSlidesLang: options.lang,
      skipVisuals: options.skipVisuals || false,
      cacheDir: options.cache,
      strict: options.strict || false,
      lenient: options.lenient || false,
      verbose: options.verbose || false,
    };

    const pipeline = new Pipeline(config);
    const formatLabel =
      rawFormat === 'both' ? 'PowerPoint + HTML' : rawFormat === 'html' ? 'Offline HTML' : 'PowerPoint';

    console.log(chalk.blue('json2slides') + ` - Converting JSON to ${formatLabel}\n`);

    try {
      const stats = await import('fs/promises').then((fs) => fs.stat(inputPath));

      let results: PipelineResult[];

      if (stats.isDirectory()) {
        console.log(chalk.gray(`Batch mode: Processing directory ${inputPath}\n`));
        results = await pipeline.runBatch(inputPath, options.output);
      } else {
        const result = await pipeline.run(inputPath, options.output);
        results = [result];
      }

      // Summary
      console.log('\n' + chalk.blue('Summary:'));

      const successful = results.filter((r) => r.success);
      const failed = results.filter((r) => !r.success);

      console.log(chalk.green(`  ✓ ${successful.length} file(s) converted successfully`));

      if (failed.length > 0) {
        console.error(chalk.red(`  ✗ ${failed.length} file(s) failed`));
        for (const f of failed) {
          console.error(chalk.red(`    - ${f.errors?.join('; ')}`));
        }
      }

      for (const r of successful) {
        const engineTag = r.htmlEngineUsed ? `, engine: ${r.htmlEngineUsed}` : '';
        if (r.htmlOutputPath && r.htmlOutputPath !== r.outputPath) {
          console.log(
            chalk.gray(`    → PPTX: ${r.outputPath} (${r.slides} slides, ${r.visuals} visuals)`)
          );
          console.log(chalk.gray(`    → HTML: ${r.htmlOutputPath}${engineTag ? ` (${engineTag.slice(2)})` : ''}`));
        } else {
          console.log(
            chalk.gray(`    → ${r.outputPath} (${r.slides} slides, ${r.visuals} visuals${engineTag})`)
          );
        }
      }

      process.exit(failed.length > 0 ? 1 : 0);
    } catch (error) {
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : error}`));
      process.exit(1);
    }
  });

program
  .command('validate')
  .description('Validate JSON file without converting')
  .argument('<input>', 'Input JSON file')
  .option('--strict', 'Enforce Stage 4A academic quality gates')
  .option('-v, --verbose', 'Show all errors and warnings')
  .action(async (input: string, options: { strict?: boolean; verbose?: boolean }) => {
    const { readFile } = await import('fs/promises');
    const { cleanAndParse } = await import('./json-cleaner.js');
    const { validateAll } = await import('./schema-validator.js');

    console.log(chalk.blue('Validating:') + ` ${input}\n`);

    try {
      const content = await readFile(resolve(input), 'utf-8');
      const data = cleanAndParse(content);
      const { valid, errors, warnings } = validateAll(data, { strict: options.strict });

      if (valid) {
        console.log(chalk.green('✓ Valid JSON'));
      } else {
        console.error(chalk.red('✗ Invalid JSON'));
      }

      if (errors.length > 0) {
        console.error(chalk.red(`\nErrors (${errors.length}):`));
        const showErrors = options.verbose ? errors : errors.slice(0, 5);
        for (const e of showErrors) {
          console.error(chalk.red(`  - ${e}`));
        }
        if (!options.verbose && errors.length > 5) {
          console.error(chalk.gray(`  ... and ${errors.length - 5} more`));
        }
      }

      if (warnings.length > 0) {
        console.log(chalk.yellow(`\nWarnings (${warnings.length}):`));
        const showWarnings = options.verbose ? warnings : warnings.slice(0, 5);
        for (const w of showWarnings) {
          console.log(chalk.yellow(`  - ${w}`));
        }
      }

      process.exit(valid ? 0 : 1);
    } catch (error) {
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : error}`));
      process.exit(1);
    }
  });

program
  .command('merge')
  .description('Merge multiple Stage 4A batch JSON files into a single deck')
  .argument('<files...>', 'Input JSON batch files in order')
  .requiredOption('-o, --output <path>', 'Output merged JSON file path')
  .option('--name <deckName>', 'Deck name for the merged presentation')
  .option('--strict', 'Validate merged deck with Stage 4A strict quality gates')
  .option('--lenient', 'Write output even if validation reports errors')
  .action(async (files: string[], options: {
    output: string;
    name?: string;
    strict?: boolean;
    lenient?: boolean;
  }) => {
    const { readFile, writeFile, mkdir } = await import('fs/promises');
    const { cleanAndParse } = await import('./json-cleaner.js');
    const { mergeDecks } = await import('./merger.js');
    const { validateAll } = await import('./schema-validator.js');

    try {
      const decks: SlideData[] = [];
      for (const file of files) {
        const content = await readFile(resolve(file), 'utf-8');
        decks.push(cleanAndParse<SlideData>(content));
      }

      const merged = mergeDecks(decks, { deckName: options.name });
      const { valid, errors } = validateAll(merged, { strict: options.strict });

      if (!valid && !options.lenient) {
        console.error(chalk.red(`✗ Merged deck validation failed (${errors.length} error(s)):`));
        for (const err of errors) {
          console.error(chalk.red(`  - ${err}`));
        }
        process.exit(1);
      }

      const outPath = resolve(options.output);
      await mkdir(dirname(outPath), { recursive: true });
      await writeFile(outPath, JSON.stringify(merged, null, 2) + '\n', 'utf-8');

      console.log(
        chalk.green(
          `✓ Merged ${files.length} file(s) into ${merged.totalSlides} slides → ${outPath}`
        )
      );
      process.exit(0);
    } catch (error) {
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : error}`));
      process.exit(1);
    }
  });

program
  .command('export')
  .description('Export a Stage 4A JSON deck to an external handoff specification')
  .argument('<input>', 'Input JSON file')
  .option(
    '--target <target>',
    'Export target (supported: ppt-master, interactive-slides)',
    'ppt-master'
  )
  .option('-o, --output <path>', 'Output handoff Markdown / content.md file path')
  .option(
    '--profile <profile>',
    'Interactive-slides pedagogy profile: auto, general, or hvhq',
    'auto'
  )
  .option('--lang <lang>', 'BCP-47 language override for interactive-slides (e.g. vi, en)')
  .option('-t, --theme <name>', 'Theme name')
  .option(
    '--interactive-slides-dir <dir>',
    'Path to local xuan2261/interactive-slides installation or skill directory'
  )
  .option(
    '--build-html <htmlPath>',
    'Also compile the exported content.md to offline HTML via interactive-slides'
  )
  .option('--strict', 'Enforce Stage 4A academic quality gates')
  .option('--lenient', 'Warn and continue on validation errors instead of failing')
  .option('-v, --verbose', 'Verbose output')
  .action(async (input: string, options: {
    target?: string;
    output?: string;
    profile?: string;
    lang?: string;
    theme?: string;
    interactiveSlidesDir?: string;
    buildHtml?: string;
    strict?: boolean;
    lenient?: boolean;
    verbose?: boolean;
  }) => {
    const target = (options.target || 'ppt-master').trim().toLowerCase();
    if (!VALID_EXPORT_TARGETS.has(target)) {
      console.error(
        chalk.red(
          `Error: Unsupported export target '${options.target}'. Allowed values: ppt-master, interactive-slides`
        )
      );
      process.exit(1);
    }

    const rawProfile = (options.profile || 'auto')
      .trim()
      .toLowerCase() as InteractiveSlidesProfile;
    if (!VALID_PROFILES.has(rawProfile)) {
      console.error(
        chalk.red(
          `Error: Invalid --profile '${options.profile}'. Allowed values: auto, general, hvhq`
        )
      );
      process.exit(1);
    }

    const { readFile } = await import('fs/promises');
    const { cleanAndParse } = await import('./json-cleaner.js');
    const { validateAll } = await import('./schema-validator.js');
    const { normalizeDeck } = await import('./normalizer.js');
    const { exportPptMasterHandoff } = await import('./slides/ppt-master-exporter.js');
    const { exportInteractiveSlidesContent, buildWithInteractiveSlides } = await import(
      './slides/interactive-slides-exporter.js'
    );

    const inputPath = resolve(input);
    const defaultSuffix =
      target === 'interactive-slides' ? '-interactive-slides.content.md' : '-ppt-master-handoff.md';
    const defaultOutput = `${inputPath.replace(/\.json$/i, '')}${defaultSuffix}`;
    const outputPath = options.output ? resolve(options.output) : defaultOutput;

    if (options.verbose) {
      console.log(chalk.blue('json2slides') + ` - Exporting ${inputPath} (target: ${target})\n`);
    }

    try {
      const rawJson = await readFile(inputPath, 'utf-8');
      const data = cleanAndParse<SlideData>(rawJson);
      const { valid, errors, warnings } = validateAll(data, { strict: options.strict });

      if (warnings.length > 0 && options.verbose) {
        console.log(chalk.yellow(`Validation warnings (${warnings.length}):`));
        for (const w of warnings) {
          console.log(chalk.yellow(`  ⚠ ${w}`));
        }
      }

      if (!valid && errors.length > 0) {
        if (!options.lenient) {
          console.error(chalk.red(`✗ Validation failed (${errors.length} error(s)):`));
          for (const err of errors) {
            console.error(chalk.red(`  - ${err}`));
          }
          process.exit(1);
        }
        console.warn(
          chalk.yellow(`⚠ Validation errors bypassed (--lenient): ${errors.length} error(s)`)
        );
        for (const err of errors) {
          console.warn(chalk.yellow(`  - ${err}`));
        }
      }

      const normalized = normalizeDeck(data);

      if (target === 'interactive-slides') {
        const res = await exportInteractiveSlidesContent(normalized, outputPath, {
          profile: rawProfile,
          lang: options.lang,
          theme: options.theme,
          baseDir: dirname(inputPath),
        });
        console.log(
          chalk.green(
            `✓ Exported ${res.slides} slides (${res.sections} sections, ${res.quizzes} quizzes, ${target}) → ${res.path}`
          )
        );
        if (options.buildHtml) {
          const built = await buildWithInteractiveSlides(res.path, resolve(options.buildHtml), {
            interactiveSlidesDir: options.interactiveSlidesDir,
            profile: rawProfile,
            lang: options.lang,
            strict: options.strict,
          });
          console.log(
            chalk.green(
              `✓ Built offline interactive HTML (${built.builderUsed}, validated=${built.validated}, check_logic=${built.logicChecked}) → ${built.htmlPath}`
            )
          );
        }
        process.exit(0);
      }

      const result = await exportPptMasterHandoff(normalized, outputPath);

      console.log(
        chalk.green(
          `✓ Exported ${result.slides} slides (${target}) → ${result.path}`
        )
      );
      process.exit(0);
    } catch (error) {
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : error}`));
      process.exit(1);
    }
  });

program
  .command('themes')
  .description('List available themes')
  .action(() => {
    console.log(chalk.blue('Available themes:\n'));
    for (const theme of getThemeNames()) {
      console.log(`  • ${theme}`);
    }
  });

program
  .command('info')
  .description('Show information about a JSON file')
  .argument('<input>', 'Input JSON file')
  .action(async (input: string) => {
    const { readFile } = await import('fs/promises');
    const { cleanAndParse } = await import('./json-cleaner.js');
    const { normalizeDeck } = await import('./normalizer.js');
    const { getVisualStats } = await import('./visual/index.js');

    try {
      const content = await readFile(resolve(input), 'utf-8');
      const data = cleanAndParse<SlideData>(content);
      const normalized = normalizeDeck(data);

      console.log(chalk.blue('Deck Information:\n'));
      console.log(`  Name:   ${normalized.deckName}`);
      console.log(`  Slides: ${normalized.totalSlides}`);

      const stats = getVisualStats(normalized);
      console.log('\n' + chalk.blue('Visual Types:'));
      for (const [kind, count] of Object.entries(stats)) {
        console.log(`  ${kind}: ${count}`);
      }

      console.log('\n' + chalk.blue('Slide Types:'));
      const typeStats: Record<string, number> = {};
      for (const slide of normalized.slides) {
        typeStats[slide.type] = (typeStats[slide.type] || 0) + 1;
      }
      for (const [type, count] of Object.entries(typeStats)) {
        console.log(`  ${type}: ${count}`);
      }
    } catch (error) {
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : error}`));
      process.exit(1);
    }
  });

// Parse and run
program.parse();
