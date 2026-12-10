/*
 * Performance benchmark comparing the local build (dist/gfm-escape.cjs.js) with
 * a baseline build and optionally with other builds. The default baseline is
 * a release, installed as the `gfm-escape-baseline` dev dependency.
 * Not part of `npm test`.
 *
 *   npm run bench [-- options]
 *
 *   --baseline=<path>         baseline build: a gfm-escape checkout or a .cjs.js file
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
 * version: the header shows which one each build uses.
 * To compare with a git ref instead of the release, e.g. master:
 *
 *   git worktree add ../gfm-escape-master master
 *   (cd ../gfm-escape-master && npm ci && npm run build)
 *   npm run bench -- --baseline=../gfm-escape-master
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { performance } = require('perf_hooks');
const { GFM, cases: defaultCases } = require('./cases');

const MIN_SAMPLES = 5;
const MIN_SAMPLE_TIME = 10; // ms, short runs are repeated within a sample
const MAX_SHOWN_CHARS = 200;

// --name=value or --name, all values are collected in arrays
function parseArgs(argv) {
  const result = {};
  argv.forEach((arg) => {
    const match = /^--([^=]+)(?:=(.*))?$/.exec(arg);
    if (!match) throw new Error(`Unknown argument: ${arg}`);
    const value = match[2] === undefined ? true : match[2];
    result[match[1]] = (result[match[1]] || []).concat([value]);
  });
  return result;
}

function last(values) {
  return values && values[values.length - 1];
}

function unionReplacerVersion(file) {
  try {
    const pkg = require.resolve('union-replacer/package.json', { paths: [path.dirname(file)] });
    return `union-replacer@${require(pkg).version}`;
  } catch (e) {
    return 'union-replacer not found';
  }
}

// modulePath is a package name, a package directory or a file
function loadBuild(name, modulePath, description) {
  const GfmEscape = require(modulePath);
  const file = require.resolve(modulePath);
  let label = description;
  if (!label) {
    try {
      const pkg = require(path.join(modulePath, 'package.json'));
      label = `${pkg.name}@${pkg.version}`;
    } catch (e) {
      label = 'build';
    }
  }
  return {
    name,
    label: `${label}, ${unionReplacerVersion(file)} (${path.relative(process.cwd(), file)})`,
    GfmEscape,
  };
}

// One run escapes all inputs of the case with one escaper, built beforehand.
function runner(build, testCase) {
  const { GfmEscape } = build;
  const escaper = new GfmEscape(testCase.opts, GfmEscape.Syntax[testCase.syntax]);
  const { inputs, context } = testCase;
  const outputs = new Array(inputs.length);
  return function run() {
    for (let i = 0; i < inputs.length; i++) outputs[i] = escaper.escape(inputs[i], context);
    return outputs;
  };
}

/**
 * Runs the functions repeatedly, alternating between them sample by sample
 * and rotating their order every round, so that drift (GC pressure, CPU
 * throttling) and position affect all of them equally. A function that has
 * enough samples sits out the remaining rounds: builds can differ by orders of
 * magnitude (crafted cases), and the slow one must not keep sampling until
 * the fast one is done. A sample grows while it is too short to time, as the
 * first (cold) run overestimates the time of one run.
 * Returns the median time of one run (in ms) of each function along with the
 * outputs of its first run.
 */
function measure(fns, minTime) {
  const results = fns.map((fn) => {
    const start = performance.now();
    const outputs = fn().slice();
    const firstRun = performance.now() - start;
    return {
      fn,
      outputs,
      runsPerSample: Math.max(1, Math.ceil(MIN_SAMPLE_TIME / Math.max(firstRun, 0.001))),
      samples: [],
      elapsed: 0,
    };
  });

  const done = (r) => r.samples.length >= MIN_SAMPLES && r.elapsed >= minTime;
  for (let round = 0; !results.every(done); round++) {
    for (let i = 0; i < results.length; i++) {
      const r = results[(i + round) % results.length];
      if (!done(r)) {
        const start = performance.now();
        for (let run = 0; run < r.runsPerSample; run++) r.fn();
        const sampleTime = performance.now() - start;
        r.elapsed += sampleTime;
        r.samples.push(sampleTime / r.runsPerSample);
        if (sampleTime < MIN_SAMPLE_TIME / 2) r.runsPerSample *= 2;
      }
    }
  }

  return results.map((r) => {
    r.samples.sort((a, b) => a - b);
    return { outputs: r.outputs, median: r.samples[Math.floor(r.samples.length / 2)] };
  });
}

function formatNs(ns) {
  if (ns < 10) return ns.toFixed(2);
  if (ns < 100) return ns.toFixed(1);
  return ns.toFixed(0);
}

function formatSize(chars) {
  if (chars < 1024) return `${chars} B`;
  if (chars < 1024 * 1024) return `${(chars / 1024).toFixed(1)} KB`;
  return `${(chars / 1024 / 1024).toFixed(1)} MB`;
}

function formatInput(inputs, chars) {
  if (inputs.length === 1) return formatSize(chars);
  return `${inputs.length} × ${Math.round(chars / inputs.length)}`;
}

function formatRatio(ratio) {
  if (ratio >= 100) return `${ratio.toFixed(0)}x`;
  if (ratio >= 10) return `${ratio.toFixed(1)}x`;
  return `${ratio.toFixed(2)}x`;
}

function firstDifference(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

// Where the outputs differ: the first differing line if the line structure is
// the same, and a part of it around the first differing character if long.
function excerpts(input, expected, actual) {
  let texts = [input, expected, actual];
  let where = '';
  const lines = texts.map((s) => s.split('\n'));
  if (lines[0].length > 1 && lines.every((l) => l.length === lines[0].length)) {
    const line = lines[1].findIndex((l, i) => l !== lines[2][i]);
    texts = lines.map((l) => l[line]);
    where = `, line ${line + 1}`;
  }
  const long = Math.max(texts[1].length, texts[2].length) > MAX_SHOWN_CHARS;
  const start = long ? Math.max(0, firstDifference(texts[1], texts[2]) - 40) : 0;
  const end = start + MAX_SHOWN_CHARS;
  return {
    where,
    texts: texts.map((s) => (start > 0 ? '…' : '') + JSON.stringify(s.slice(start, end)) + (end < s.length ? '…' : '')),
  };
}

function differingInputs(outputs, baselineOutputs) {
  const indexes = [];
  for (let i = 0; i < outputs.length; i++) {
    if (outputs[i] !== baselineOutputs[i]) indexes.push(i);
  }
  return indexes;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const minTime = Number(last(args.time) || 1000);
  const filter = args.filter ? new RegExp(last(args.filter)) : null;
  const shownDiffs = args.diffs ? Number(last(args.diffs) === true ? 3 : last(args.diffs)) : 0;

  const baselinePath = last(args.baseline) ? path.resolve(last(args.baseline)) : 'gfm-escape-baseline';
  const builds = [loadBuild('baseline', baselinePath)]
    .concat((args.compare || []).map((spec) => {
      const match = /^(\w[\w.-]*):(.+)$/.exec(spec);
      return match
        ? loadBuild(match[1], path.resolve(match[2]))
        : loadBuild(path.basename(spec), path.resolve(spec));
    }))
    .concat([loadBuild('current', path.resolve(__dirname, '../dist/gfm-escape.cjs.js'), 'local build')]);

  const cases = defaultCases.concat((args.file || []).map((file) => ({
    group: 'files',
    name: path.basename(file),
    description: path.relative(process.cwd(), file),
    inputs: [fs.readFileSync(file, 'utf8')],
    opts: GFM,
    syntax: 'text',
    context: {},
  })));

  const columns = [['case', 16], ['input', 11]]
    .concat(builds.map((build, i) => [build.name, i ? 14 : 9]))
    .concat([['output', 16], ['description', 0]]);
  const printRow = (cells) => {
    console.log(cells.map((cell, i) => String(cell).padEnd(columns[i][1])).join(' ').trimEnd());
  };

  console.log(`node ${process.version}, ${os.platform()}/${os.arch()}, ${os.cpus()[0].model}`);
  builds.forEach((build) => console.log(`${build.name}: ${build.label}`));
  console.log('times are medians in ns per input character; Nx = how many times faster than baseline');
  console.log('input: number of inputs × average length, or the size of a single input');

  let group = null;
  let differences = 0;
  cases.forEach((testCase) => {
    if (filter && !filter.test(`${testCase.group}/${testCase.name}`)) return;
    if (testCase.group !== group) {
      group = testCase.group;
      console.log(`\n[${group}]`);
      printRow(columns.map((c) => c[0]));
    }

    const chars = testCase.inputs.reduce((sum, s) => sum + s.length, 0);
    const results = measure(builds.map((build) => runner(build, testCase)), minTime);
    const nsPerChar = results.map((r) => (r.median * 1e6) / chars);
    const diffs = results.map((r) => differingInputs(r.outputs, results[0].outputs));
    const differing = diffs.slice(1).filter((d) => d.length).length;
    if (differing) differences++;

    let output = 'same';
    if (differing && builds.length === 2) {
      output = `${diffs[1].length}/${testCase.inputs.length} differ`;
    } else if (differing) {
      output = builds.map((build, i) => (i && diffs[i].length ? `${build.name}: ${diffs[i].length}` : ''))
        .filter(Boolean).join(', ');
    }

    printRow([testCase.name, formatInput(testCase.inputs, chars)]
      .concat(nsPerChar.map((ns, i) => formatNs(ns) + (i ? ` ${formatRatio(nsPerChar[0] / ns)}` : '')))
      .concat([output, testCase.description]));

    for (let b = 1; b < builds.length; b++) {
      diffs[b].slice(0, shownDiffs).forEach((index) => {
        const { where, texts } = excerpts(
          testCase.inputs[index],
          results[0].outputs[index],
          results[b].outputs[index],
        );
        console.log(`    ${builds[b].name} differs on input ${index}${where}: ${texts[0]}`);
        console.log(`      ${builds[0].name}: ${texts[1]}`);
        console.log(`      ${builds[b].name}: ${texts[2]}`);
      });
    }
  });

  if (differences) {
    console.error(`\n${differences} case(s) produced different output, see the output column`);
    process.exitCode = 1;
  }
}

main();
