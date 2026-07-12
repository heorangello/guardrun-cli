#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { evaluateSample, parseRules } from './rules.ts';

interface Sample {
  id: string;
  output: string;
}

function readSamples(path: string): Sample[] {
  const text = readFileSync(path, 'utf8');
  const lines = text.split('\n');
  const samples: Sample[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].endsWith('\r') ? lines[index].slice(0, -1) : lines[index];
    if (!line.trim()) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch (error) {
      throw new Error(`bad sample line ${index + 1}: ${(error as Error).message}`);
    }
    if (typeof parsed !== 'object' || parsed === null || !('output' in parsed)) {
      throw new Error(`sample line ${index + 1} needs an output field`);
    }
    const record = parsed as { id?: unknown; output: unknown };
    if (typeof record.output !== 'string') {
      throw new Error(`sample line ${index + 1} has a non-string output`);
    }
    samples.push({
      id: typeof record.id === 'string' ? record.id : `sample-${index + 1}`,
      output: record.output,
    });
  }
  if (samples.length === 0) throw new Error('no samples found');
  return samples;
}

function printUsage(): void {
  console.error('usage: guardrun samples.jsonl --rules rules.ini [--json] [--quiet]');
}

function main(argv: string[]): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      rules: { type: 'string' },
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
    },
  });
  if (positionals.length !== 1 || !values.rules) {
    printUsage();
    return 2;
  }
  const samples = readSamples(positionals[0]);
  const rules = parseRules(readFileSync(resolve(values.rules), 'utf8'));
  let failures = 0;
  for (const sample of samples) {
    const results = evaluateSample(rules, sample.output);
    const failed = results.filter((result) => !result.ok);
    failures += failed.length;
    if (values.json) {
      console.log(JSON.stringify({ sample: sample.id, results }));
      continue;
    }
    if (!values.quiet) {
      console.log(`${sample.id}: ${results.length - failed.length}/${results.length} passed`);
      for (const result of failed) {
        console.log(`  ${result.rule}: ${result.detail}`);
      }
    }
  }
  if (!values.json && !values.quiet) {
    console.log(`${failures} failing check${failures === 1 ? '' : 's'}`);
  }
  return failures > 0 ? 1 : 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(`guardrun: ${(error as Error).message}`);
  process.exitCode = 2;
}
