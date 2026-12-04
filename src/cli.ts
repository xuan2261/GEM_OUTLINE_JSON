#!/usr/bin/env node
/**
 * CLI - Command-line interface for json2slides.
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { Pipeline, type PipelineConfig, type PipelineResult } from './pipeline.js';
import { getThemeNames } from './slides/themes.js';
import type { SlideData } from './schema-validator.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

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
  .description('Convert Universal JSON to PowerPoint presentations')
  .version(version);

program
  .command('convert')
  .description('Convert JSON file(s) to PowerPoint')
  .argument('<input>', 'Input JSON file or directory')
  .option('-o, --output <path>', 'Output file or directory')
  .option('-t, --theme <name>', 'Theme name (default: education)')
  .option('--skip-visuals', 'Skip visual generation')
  .option('--cache <dir>', 'Cache directory for visuals')
  .option('--strict', 'Enforce Stage 4A academic quality gates')
  .option('--lenient', 'Warn and continue on validation errors instead of failing')
  .option('-v, --verbose', 'Verbose output')
  .action(async (input: string, options: {
    output?: string;
    theme?: string;
    skipVisuals?: boolean;
    cache?: string;
    strict?: boolean;
    lenient?: boolean;
    verbose?: boolean;
  }) => {
    const inputPath = resolve(input);

    const config: PipelineConfig = {
      theme: options.theme || 'education',
      skipVisuals: options.skipVisuals || false,
      cacheDir: options.cache,
      strict: options.strict || false,
      lenient: options.lenient || false,
      verbose: options.verbose || false,
    };

    const pipeline = new Pipeline(config);

    console.log(chalk.blue('json2slides') + ' - Converting JSON to PowerPoint\n');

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
        console.log(chalk.gray(`    → ${r.outputPath} (${r.slides} slides, ${r.visuals} visuals)`));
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
