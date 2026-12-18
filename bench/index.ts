/*
 * Performance benchmark comparing the local build (dist/gfm-escape.cjs) with
 * a baseline build and optionally with other builds. The default baseline is
 * a release, installed as the `gfm-escape-baseline` dev dependency.
 * Not part of `npm test`.
 *
 *   npm run bench [-- options]
 *
 *   --baseline=<path>         baseline build: a gfm-escape checkout or a built .cjs file
 *   --compare=[<name>:]<path> another build to compare, can be repeated
 *   --file=<path>             add a text file as a case, can be repeated
 *   --filter=<regexp>         only run cases whose group or name matches
 *   --time=<ms>               minimum sampling time per case and build (default 1000)
 *   --diffs[=<n>]             show up to n (default 3) inputs per case and build
 *                             whose output differs from the baseline
 *
 * Builds are given as paths to a checkout (its package.json "main" is used) or
 * to a built file. Each must be able to require union-replacer. A build
 * resolves it from its own location, so builds inside this checkout share its
 * version: the header shows which one each build uses (see tools/builds.ts).
 * To compare with a git ref instead of the release, e.g. master:
 *
 *   git worktree add ../gfm-escape-master master
 *   (cd ../gfm-escape-master && npm ci && npm run build)
 *   npm run bench -- --baseline=../gfm-escape-master
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  type Args,
  BASELINE,
  type Build,
  LOCAL_BUILD,
  last,
  lastString,
  loadBuild,
  parseArgs,
} from '../tools/builds.ts';
import { type Case, GFM, cases as defaultCases } from './cases.ts';

const MIN_SAMPLES = 5;
const MIN_SAMPLE_TIME = 10; // ms, short runs are repeated within a sample
const MAX_SHOWN_CHARS = 200;

type Run = () => string[];

// One run escapes all inputs of the case with one escaper, built beforehand.
function runner(build: Build, testCase: Case): Run {
  const { GfmEscape } = build;
  const escaper = new GfmEscape(testCase.opts, GfmEscape.Syntax[testCase.syntax]);
  const { inputs, context } = testCase;
  const outputs = new Array<string>(inputs.length);
  return function run() {
    for (let i = 0; i < inputs.length; i++) outputs[i] = escaper.escape(inputs[i] ?? '', context);
    return outputs;
  };
}

/**
 * Samples one function. A sample grows while it is too short to time, as the
 * first (cold) run overestimates the time of one run.
 */
class Sampler {
  /** Outputs of the first run. */
  readonly outputs: string[];
  private readonly run: Run;
  private runsPerSample: number;
  private readonly samples: number[] = [];
  private elapsed = 0;

  constructor(run: Run) {
    this.run = run;
    const start = performance.now();
    this.outputs = run().slice();
    const firstRun = performance.now() - start;
    this.runsPerSample = Math.max(1, Math.ceil(MIN_SAMPLE_TIME / Math.max(firstRun, 0.001)));
  }

  done(minTime: number): boolean {
    return this.samples.length >= MIN_SAMPLES && this.elapsed >= minTime;
  }

  sample(): void {
    const start = performance.now();
    for (let run = 0; run < this.runsPerSample; run++) this.run();
    const sampleTime = performance.now() - start;
    this.elapsed += sampleTime;
    this.samples.push(sampleTime / this.runsPerSample);
    if (sampleTime < MIN_SAMPLE_TIME / 2) this.runsPerSample *= 2;
  }

  /** The median time of one run in ms. */
  median(): number {
    const sorted = this.samples.toSorted((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? NaN;
  }
}

interface Measurement {
  outputs: string[];
  median: number;
}

/**
 * Runs the functions repeatedly, alternating between them sample by sample
 * and rotating their order every round, so that drift (GC pressure, CPU
 * throttling) and position affect all of them equally. A function that has
 * enough samples sits out the remaining rounds: builds can differ by orders of
 * magnitude (crafted cases), and the slow one must not keep sampling until
 * the fast one is done.
 * Returns the median time of one run (in ms) of each function along with the
 * outputs of its first run.
 */
function measure(runs: readonly Run[], minTime: number): Measurement[] {
  const samplers = runs.map((run) => new Sampler(run));
  for (let round = 0; !samplers.every((s) => s.done(minTime)); round++) {
    for (let i = 0; i < samplers.length; i++) {
      const sampler = samplers[(i + round) % samplers.length];
      if (sampler && !sampler.done(minTime)) sampler.sample();
    }
  }
  return samplers.map((s) => ({ outputs: s.outputs, median: s.median() }));
}

function formatNs(ns: number): string {
  if (ns < 10) return ns.toFixed(2);
  if (ns < 100) return ns.toFixed(1);
  return ns.toFixed(0);
}

function formatSize(chars: number): string {
  if (chars < 1024) return `${chars} B`;
  if (chars < 1024 * 1024) return `${(chars / 1024).toFixed(1)} KB`;
  return `${(chars / 1024 / 1024).toFixed(1)} MB`;
}

function formatInput(inputs: readonly string[], chars: number): string {
  if (inputs.length === 1) return formatSize(chars);
  return `${inputs.length} × ${Math.round(chars / inputs.length)}`;
}

function formatRatio(ratio: number): string {
  if (ratio >= 100) return `${ratio.toFixed(0)}x`;
  if (ratio >= 10) return `${ratio.toFixed(1)}x`;
  return `${ratio.toFixed(2)}x`;
}

function firstDifference(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

interface Texts {
  input: string;
  expected: string;
  actual: string;
}

// The first differing line if the line structure is the same.
function differingLine({ input, expected, actual }: Texts): { where: string; texts: Texts } {
  const inputLines = input.split('\n');
  const expectedLines = expected.split('\n');
  const actualLines = actual.split('\n');
  const n = inputLines.length;
  if (n === 1 || expectedLines.length !== n || actualLines.length !== n) {
    return { where: '', texts: { input, expected, actual } };
  }
  const line = expectedLines.findIndex((l, i) => l !== actualLines[i]);
  return {
    where: `, line ${line + 1}`,
    texts: {
      input: inputLines[line] ?? '',
      expected: expectedLines[line] ?? '',
      actual: actualLines[line] ?? '',
    },
  };
}

// Where the outputs differ: the first differing line if the line structure is
// the same, and a part of it around the first differing character if long.
function excerpts(full: Texts): { where: string; texts: string[] } {
  const { where, texts } = differingLine(full);
  const { input, expected, actual } = texts;
  const long = Math.max(expected.length, actual.length) > MAX_SHOWN_CHARS;
  const start = long ? Math.max(0, firstDifference(expected, actual) - 40) : 0;
  const end = start + MAX_SHOWN_CHARS;
  return {
    where,
    texts: [input, expected, actual].map((s) => (start > 0 ? '…' : '') + JSON.stringify(s.slice(start, end)) + (end < s.length ? '…' : '')),
  };
}

function differingInputs(outputs: readonly string[], baselineOutputs: readonly string[]): number[] {
  const indexes = [];
  for (let i = 0; i < outputs.length; i++) {
    if (outputs[i] !== baselineOutputs[i]) indexes.push(i);
  }
  return indexes;
}

function loadBuilds(args: Args): Build[] {
  const baselinePath = lastString(args.baseline);
  const compared = (args.compare ?? []).map(String).map((spec) => {
    const match = /^(\w[\w.-]*):(.+)$/.exec(spec);
    return match?.[1] && match[2]
      ? loadBuild(match[1], path.resolve(match[2]))
      : loadBuild(path.basename(spec), path.resolve(spec));
  });
  return [
    loadBuild('baseline', baselinePath ? path.resolve(baselinePath) : BASELINE),
    ...compared,
    loadBuild('current', LOCAL_BUILD, 'local build'),
  ];
}

function fileCases(args: Args): Case[] {
  return (args.file ?? []).map(String).map((file) => ({
    group: 'files',
    name: path.basename(file),
    description: path.relative(process.cwd(), file),
    inputs: [fs.readFileSync(file, 'utf8')],
    opts: GFM,
    syntax: 'text',
    context: {},
  }));
}

type Columns = [name: string, width: number][];

function printRow(columns: Columns, cells: readonly (string | number)[]): void {
  console.log(cells.map((cell, i) => String(cell).padEnd(columns[i]?.[1] ?? 0)).join(' ').trimEnd());
}

function printHeader(builds: readonly Build[]): void {
  console.log(`node ${process.version}, ${os.platform()}/${os.arch()}, ${os.cpus()[0]?.model ?? 'unknown CPU'}`);
  for (const build of builds) console.log(`${build.name}: ${build.label}`);
  console.log('times are medians in ns per input character; Nx = how many times faster than baseline');
  console.log('input: number of inputs × average length, or the size of a single input');
}

// The output column: whether and how many outputs differ from the baseline.
function outputSummary(
  builds: readonly Build[],
  diffs: readonly number[][],
  inputCount: number,
): string {
  if (!diffs.slice(1).some((d) => d.length)) return 'same';
  if (builds.length === 2) return `${diffs[1]?.length ?? 0}/${inputCount} differ`;
  return builds.map((build, i) => (i && diffs[i]?.length ? `${build.name}: ${diffs[i].length}` : ''))
    .filter(Boolean).join(', ');
}

function printDiffs(
  builds: readonly Build[],
  testCase: Case,
  results: readonly Measurement[],
  shown: number,
): void {
  const [baseline] = results;
  results.forEach((result, b) => {
    if (!b || !baseline) return;
    const name = builds[b]?.name ?? '';
    for (const index of differingInputs(result.outputs, baseline.outputs).slice(0, shown)) {
      const { where, texts } = excerpts({
        input: testCase.inputs[index] ?? '',
        expected: baseline.outputs[index] ?? '',
        actual: result.outputs[index] ?? '',
      });
      console.log(`    ${name} differs on input ${index}${where}: ${texts[0] ?? ''}`);
      console.log(`      ${builds[0]?.name ?? ''}: ${texts[1] ?? ''}`);
      console.log(`      ${name}: ${texts[2] ?? ''}`);
    }
  });
}

interface Options {
  builds: Build[];
  columns: Columns;
  minTime: number;
  shownDiffs: number;
}

/** Measure a case and print its row, return whether any build's output differs. */
function runCase(testCase: Case, { builds, columns, minTime, shownDiffs }: Options): boolean {
  const chars = testCase.inputs.reduce((sum, s) => sum + s.length, 0);
  const results = measure(builds.map((build) => runner(build, testCase)), minTime);
  const baselineOutputs = results[0]?.outputs ?? [];
  const nsPerChar = results.map((r) => (r.median * 1e6) / chars);
  const baselineNs = nsPerChar[0] ?? NaN;
  const diffs = results.map((r) => differingInputs(r.outputs, baselineOutputs));

  printRow(columns, [
    testCase.name,
    formatInput(testCase.inputs, chars),
    ...nsPerChar.map((ns, i) => formatNs(ns) + (i ? ` ${formatRatio(baselineNs / ns)}` : '')),
    outputSummary(builds, diffs, testCase.inputs.length),
    testCase.description,
  ]);
  printDiffs(builds, testCase, results, shownDiffs);
  return diffs.slice(1).some((d) => d.length);
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const filterArg = lastString(args.filter);
  const filter = filterArg === undefined ? null : new RegExp(filterArg);
  const diffsArg = last(args.diffs);
  const builds = loadBuilds(args);
  const options: Options = {
    builds,
    columns: [
      ['case', 16],
      ['input', 11],
      ...builds.map((build, i): [string, number] => [build.name, i ? 14 : 9]),
      ['output', 16],
      ['description', 0],
    ],
    minTime: Number(lastString(args.time) ?? 1000),
    shownDiffs: diffsArg === undefined ? 0 : Number(diffsArg === true ? 3 : diffsArg),
  };

  printHeader(builds);
  let group: string | null = null;
  let differences = 0;
  for (const testCase of [...defaultCases, ...fileCases(args)]) {
    if (filter && !filter.test(`${testCase.group}/${testCase.name}`)) continue;
    if (testCase.group !== group) {
      group = testCase.group;
      console.log(`\n[${group}]`);
      printRow(options.columns, options.columns.map((c) => c[0]));
    }
    if (runCase(testCase, options)) differences++;
  }

  if (differences) {
    console.error(`\n${differences} case(s) produced different output, see the output column`);
    process.exitCode = 1;
  }
}

main();
