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
 * generated from strings significant in each syntax (inputs.cjs).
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
 * (see test/behavior/CmarkRender.cjs).
 */

const path = require('path');
const CmarkRender = require('../behavior/CmarkRender.cjs');
const { backtranslation, backtranslationFailures } = require('../behavior/backtranslation.cjs');
const {
  BASELINE, LOCAL_BUILD, parseArgs, last, loadBuild,
} = require('../../tools/builds.cjs');
const specInputs = require('./specInputs.cjs');
const { groups, generate } = require('./inputs.cjs');

const CLASSES = ['regressed', 'both wrong', 'improved', 'both right', 'same html', 'no oracle'];
const MAX_SHOWN_CHARS = 120;

function escaperFor(build, call, cache) {
  const key = `${build.name} ${call.syntax} ${JSON.stringify(call.opts)}`;
  if (!cache.has(key)) {
    cache.set(key, new build.GfmEscape(call.opts, build.GfmEscape.Syntax[call.syntax]));
  }
  return cache.get(key);
}

function escape(build, call, cache) {
  const metadata = {};
  try {
    const output = escaperFor(build, call, cache).escape(call.input, call.context, metadata);
    return { output, metadata };
  } catch (e) {
    return { output: `[${e.name}: ${e.message}]`, metadata, error: true };
  }
}

// The class of a differing output and the first failed check that explains it
function classify(call, base, tested) {
  if (base.error || tested.error) {
    return { name: tested.error ? 'regressed' : 'improved', reason: 'the other build throws' };
  }
  const subject = { syntaxName: call.syntax, gfmContext: call.context, opts: call.opts };
  const baseRender = backtranslation(subject, call.input, base.output, base.metadata);
  if (!baseRender) {
    return { name: 'no oracle' };
  }
  const testedRender = backtranslation(subject, call.input, tested.output, tested.metadata);
  const sameHtml = baseRender.render.html === testedRender.render.html;
  const baseFailures = sameHtml ? [] : backtranslationFailures(baseRender);
  const testedFailures = sameHtml ? [] : backtranslationFailures(testedRender);
  if (sameHtml) {
    return { name: 'same html' };
  }
  if (!baseFailures.length) {
    return testedFailures.length
      ? { name: 'regressed', reason: testedFailures[0] }
      : { name: 'both right' };
  }
  return testedFailures.length
    ? { name: 'both wrong', reason: testedFailures[0] }
    : { name: 'improved', reason: baseFailures[0] };
}

function show(s) {
  const json = JSON.stringify(s);
  return json.length > MAX_SHOWN_CHARS ? `${json.slice(0, MAX_SHOWN_CHARS)}…` : json;
}

function runGroup(name, calls, builds, cache) {
  const result = {
    name, inputs: calls.length, differ: 0, classes: {},
  };
  CLASSES.forEach((c) => { result.classes[c] = []; });
  calls.forEach((call) => {
    const base = escape(builds.baseline, call, cache);
    const tested = escape(builds.tested, call, cache);
    if (base.output === tested.output) return;
    result.differ++;
    const { name: className, reason } = classify(call, base, tested);
    result.classes[className].push({
      call, base: base.output, tested: tested.output, reason,
    });
  });
  return result;
}

function printTable(results) {
  const columns = [['group', 22], ['inputs', 7], ['differ', 7]].concat(CLASSES.map((c) => [c, c.length + 1]));
  const row = (cells) => console.log(cells.map((cell, i) => String(cell).padEnd(columns[i][1])).join(' ').trimEnd());
  row(columns.map((c) => c[0]));
  const total = {
    name: 'total', inputs: 0, differ: 0, classes: {},
  };
  CLASSES.forEach((c) => { total.classes[c] = []; });
  results.forEach((r) => {
    row([r.name, r.inputs, r.differ].concat(CLASSES.map((c) => r.classes[c].length)));
    total.inputs += r.inputs;
    total.differ += r.differ;
    CLASSES.forEach((c) => { total.classes[c] = total.classes[c].concat(r.classes[c]); });
  });
  row([total.name, total.inputs, total.differ].concat(CLASSES.map((c) => total.classes[c].length)));
  return total;
}

function printExamples(results, count, builds) {
  results.forEach((r) => {
    CLASSES.forEach((className) => {
      const list = r.classes[className];
      if (!list.length || !count) return;
      console.log(`\n[${r.name}] ${className}: ${Math.min(count, list.length)} shortest of ${list.length}`);
      list.slice().sort((a, b) => a.call.input.length - b.call.input.length).slice(0, count)
        .forEach(({
          call, base, tested, reason,
        }) => {
          if (r.name === 'specs') {
            console.log(`  ${call.syntax} ${JSON.stringify(call.opts)} ${JSON.stringify(call.context)}`);
          }
          console.log(`  input:    ${show(call.input)}`);
          console.log(`  ${builds.baseline.name}: ${show(base)}`);
          console.log(`  ${builds.tested.name}:    ${show(tested)}`);
          if (reason) console.log(`  why:      ${reason}`);
        });
    });
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const runs = Number(last(args.runs) || 10000);
  const seed = Number(last(args.seed) || 1);
  const examples = Number(last(args.examples) === undefined ? 3 : last(args.examples));
  const filter = args.filter ? new RegExp(last(args.filter)) : null;
  const builds = {
    baseline: loadBuild('baseline', last(args.baseline) ? path.resolve(last(args.baseline)) : BASELINE),
    tested: last(args.build)
      ? loadBuild('build', path.resolve(last(args.build)))
      : loadBuild('build', LOCAL_BUILD, 'local build'),
  };

  console.log(`baseline: ${builds.baseline.label}`);
  console.log(`build:    ${builds.tested.label}`);
  console.log(`renderer: ${CmarkRender.rendererVersion()}`);
  console.log(`inputs:   escape() calls of the spec suite, ${runs} generated per group (seed ${seed})\n`);

  const cache = new Map();
  const results = [];
  if (!filter || filter.test('specs')) {
    results.push(runGroup('specs', await specInputs(), builds, cache));
  }
  groups.filter((g) => !filter || filter.test(g.name)).forEach((g) => {
    const calls = generate(g, runs, seed).map((input) => ({
      syntax: g.syntax, opts: g.opts, context: g.context, input,
    }));
    results.push(runGroup(g.name, calls, builds, cache));
  });

  const total = printTable(results);
  printExamples(results, examples, builds);

  const regressed = total.classes.regressed.length;
  if (regressed || (args.strict && total.differ)) {
    console.error(`\n${args.strict ? `${total.differ} output(s) differ` : `${regressed} output(s) regressed`}, see above`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 2;
});
