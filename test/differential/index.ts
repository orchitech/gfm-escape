/*
 * Differential test: escapes the same inputs with a build and with a baseline
 * build, and sorts the outputs that differ by whether each renders back to its
 * input in cmark-gfm. Not part of `npm test`.
 *
 *   npm run test:diff [-- options]
 *
 *   --baseline=<path>  baseline build: a gfm-escape checkout or a built .cjs file
 *                      (default: the gfm-escape-baseline dev dependency)
 *   --build=<path>     build to test (default: the local build)
 *   --runs=<n>         inputs generated per group before removing duplicates
 *                      (default 10000)
 *   --seed=<n>         seed of the generated inputs (default 1)
 *   --filter=<regexp>  only run groups whose name matches
 *   --examples=<n>     examples shown per group and class (default 3)
 *   --strict           fail on any difference, not only on regressions
 *
 * Inputs are the escape() calls the spec suite makes (group "specs") and inputs
 * generated from strings significant in each syntax (inputs.ts).
 * A differing output falls into one of these classes:
 *
 *   regressed   only the baseline output renders back to the input
 *   both wrong  neither does
 *   improved    only the build output does
 *   both right  both do, with different HTML (e.g. a link or not)
 *   same html   both render the same
 *   no oracle   the syntax in the context cannot be rendered back (table cells)
 *
 * The test fails if anything regressed. Rendering uses the npm package
 * cmark-gfm unless CMARK_GFM_BIN names a cmark-gfm executable
 * (see test/behavior/CmarkRender.ts).
 */

import path from 'node:path';
import {
  type Args,
  BASELINE,
  type Build,
  type EscapeMetadata,
  type GfmEscape,
  LOCAL_BUILD,
  lastString,
  loadBuild,
  parseArgs,
} from '../../tools/builds.ts';
import { backtranslation, backtranslationFailures } from '../behavior/backtranslation.ts';
import { rendererVersion } from '../behavior/CmarkRender.ts';
import { type EscapeCall, generate, groups } from './inputs.ts';
import { specInputs } from './specInputs.ts';

const CLASSES = ['regressed', 'both wrong', 'improved', 'both right', 'same html', 'no oracle'] as const;
type ClassName = typeof CLASSES[number];
const MAX_SHOWN_CHARS = 120;

interface Builds {
  baseline: Build;
  tested: Build;
}

interface Escaped {
  output: string;
  metadata: EscapeMetadata;
  error?: boolean;
}

interface Difference {
  call: EscapeCall;
  base: string;
  tested: string;
  reason?: string | undefined;
}

interface GroupResult {
  name: string;
  inputs: number;
  differ: number;
  classes: Record<ClassName, Difference[]>;
}

const noDifferences = (): Record<ClassName, Difference[]> => Object.fromEntries(
  CLASSES.map((c) => [c, []]),
) as unknown as Record<ClassName, Difference[]>;

class Escapers {
  private readonly cache = new Map<string, GfmEscape>();

  get(build: Build, call: EscapeCall): GfmEscape {
    const key = `${build.name} ${call.syntax} ${JSON.stringify(call.opts)}`;
    let escaper = this.cache.get(key);
    if (!escaper) {
      escaper = new build.GfmEscape(call.opts, build.GfmEscape.Syntax[call.syntax]);
      this.cache.set(key, escaper);
    }
    return escaper;
  }

  escape(build: Build, call: EscapeCall): Escaped {
    const metadata: EscapeMetadata = {};
    try {
      const output = this.get(build, call).escape(call.input, call.context, metadata);
      return { output, metadata };
    } catch (e) {
      const message = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      return { output: `[${message}]`, metadata, error: true };
    }
  }
}

// The class of a differing output and the first failed check that explains it
function classify(
  call: EscapeCall,
  base: Escaped,
  tested: Escaped,
): { name: ClassName; reason?: string } {
  if (base.error || tested.error) {
    return { name: tested.error ? 'regressed' : 'improved', reason: 'the other build throws' };
  }
  const escaping = { syntaxName: call.syntax, gfmContext: call.context, opts: call.opts };
  const render = ({ output, metadata }: Escaped) => (
    backtranslation(escaping, call.input, { md: output, metadata })
  );
  const baseRender = render(base);
  const testedRender = render(tested);
  if (!baseRender || !testedRender) {
    return { name: 'no oracle' };
  }
  if (baseRender.render.html === testedRender.render.html) {
    return { name: 'same html' };
  }
  const [baseFailure] = backtranslationFailures(baseRender);
  const [testedFailure] = backtranslationFailures(testedRender);
  if (baseFailure === undefined) {
    return testedFailure === undefined
      ? { name: 'both right' }
      : { name: 'regressed', reason: testedFailure };
  }
  return testedFailure === undefined
    ? { name: 'improved', reason: baseFailure }
    : { name: 'both wrong', reason: testedFailure };
}

function show(s: string): string {
  const json = JSON.stringify(s);
  return json.length > MAX_SHOWN_CHARS ? `${json.slice(0, MAX_SHOWN_CHARS)}…` : json;
}

function runGroup(
  name: string,
  calls: readonly EscapeCall[],
  builds: Builds,
  escapers: Escapers,
): GroupResult {
  const result: GroupResult = { name, inputs: calls.length, differ: 0, classes: noDifferences() };
  for (const call of calls) {
    const base = escapers.escape(builds.baseline, call);
    const tested = escapers.escape(builds.tested, call);
    if (base.output === tested.output) continue;
    result.differ++;
    const { name: className, reason } = classify(call, base, tested);
    result.classes[className].push({ call, base: base.output, tested: tested.output, reason });
  }
  return result;
}

function printTable(results: readonly GroupResult[]): GroupResult {
  const widths = [22, 7, 7, ...CLASSES.map((c) => c.length + 1)];
  const row = (cells: readonly (string | number)[]) => {
    console.log(cells.map((cell, i) => String(cell).padEnd(widths[i] ?? 0)).join(' ').trimEnd());
  };
  const printResult = (r: GroupResult) => {
    row([r.name, r.inputs, r.differ, ...CLASSES.map((c) => r.classes[c].length)]);
  };
  const total: GroupResult = { name: 'total', inputs: 0, differ: 0, classes: noDifferences() };
  row(['group', 'inputs', 'differ', ...CLASSES]);
  for (const r of results) {
    printResult(r);
    total.inputs += r.inputs;
    total.differ += r.differ;
    for (const c of CLASSES) total.classes[c].push(...r.classes[c]);
  }
  printResult(total);
  return total;
}

function printExample(difference: Difference, group: string, builds: Builds): void {
  const { call, base, tested, reason } = difference;
  if (group === 'specs') {
    console.log(`  ${call.syntax} ${JSON.stringify(call.opts)} ${JSON.stringify(call.context)}`);
  }
  console.log(`  input:    ${show(call.input)}`);
  console.log(`  ${builds.baseline.name}: ${show(base)}`);
  console.log(`  ${builds.tested.name}:    ${show(tested)}`);
  if (reason) console.log(`  why:      ${reason}`);
}

function printExamples(results: readonly GroupResult[], count: number, builds: Builds): void {
  if (!count) return;
  for (const r of results) {
    for (const className of CLASSES) {
      const list = r.classes[className];
      if (!list.length) continue;
      console.log(`\n[${r.name}] ${className}: ${Math.min(count, list.length)} shortest of ${list.length}`);
      list.toSorted((a, b) => a.call.input.length - b.call.input.length).slice(0, count)
        .forEach((difference) => {
          printExample(difference, r.name, builds);
        });
    }
  }
}

function loadBuilds(args: Args): Builds {
  const baseline = lastString(args.baseline);
  const build = lastString(args.build);
  return {
    baseline: loadBuild('baseline', baseline ? path.resolve(baseline) : BASELINE),
    tested: build
      ? loadBuild('build', path.resolve(build))
      : loadBuild('build', LOCAL_BUILD, 'local build'),
  };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const runs = Number(lastString(args.runs) ?? 10000);
  const seed = Number(lastString(args.seed) ?? 1);
  const examples = Number(lastString(args.examples) ?? 3);
  const filterArg = lastString(args.filter);
  const filter = filterArg === undefined ? null : new RegExp(filterArg);
  const builds = loadBuilds(args);

  console.log(`baseline: ${builds.baseline.label}`);
  console.log(`build:    ${builds.tested.label}`);
  console.log(`renderer: ${rendererVersion()}`);
  console.log(`inputs:   escape() calls of the spec suite, ${runs} generated per group (seed ${seed})\n`);

  const escapers = new Escapers();
  const results = [];
  if (!filter || filter.test('specs')) {
    results.push(runGroup('specs', await specInputs(), builds, escapers));
  }
  for (const g of groups) {
    if (filter && !filter.test(g.name)) continue;
    const inputs = await generate(g, runs, seed);
    const calls = inputs.map((input) => ({ ...g.call, input }));
    results.push(runGroup(g.name, calls, builds, escapers));
  }

  const total = printTable(results);
  printExamples(results, examples, builds);

  const regressed = total.classes.regressed.length;
  if (regressed || (args.strict && total.differ)) {
    console.error(`\n${args.strict ? `${total.differ} output(s) differ` : `${regressed} output(s) regressed`}, see above`);
    process.exitCode = 1;
  }
}

main().catch((e: unknown) => {
  console.error(e);
  process.exitCode = 2;
});
