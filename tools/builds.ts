// Shared by the benchmark and the differential test: loading the builds they
// compare and parsing their command-line options.

import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);

// The release to compare with, a dev dependency aliasing the gfm-escape package
export const BASELINE = 'gfm-escape-baseline';
export const LOCAL_BUILD = path.resolve(import.meta.dirname, '../dist/gfm-escape.cjs');

// The API of the builds, 0.2 and the local one, as far as the tests and the
// benchmark use it. See the README for what the options do.

export interface EscapeOptions {
  strikethrough?: boolean | { optimizeForDoubleTilde?: boolean };
  extAutolink?: boolean | {
    breakUrl?: boolean;
    breakWww?: boolean;
    breaker?: string;
    allowedTransformations?: string[];
    allowAddHttpScheme?: boolean;
    inImage?: boolean;
  };
  table?: boolean;
  emphasisNonDelimiters?: boolean | { maxIntrawordUnderscoreRun?: number };
  linkTitle?: boolean | { delimiters?: string | string[]; alwaysEscapeDelimiters?: string[] };
}

export interface GfmContext {
  inLink?: boolean;
  inImage?: boolean;
  inTable?: boolean;
  /** Since 0.3, 0.2 escapes as if it were `true` */
  atLineStart?: boolean;
}

/** What escape() tells about its output, filled in by the codeSpan and linkTitle syntaxes. */
export interface EscapeMetadata {
  extraBacktickString?: string;
  extraSpace?: string;
  delimiter?: string;
  startDelimiter?: string;
  endDelimiter?: string;
}

export type SyntaxName = 'text' | 'linkDestination' | 'linkTitle' | 'cmAutolink' | 'codeSpan';

interface Syntax {
  readonly name: SyntaxName;
  isEncodable(input: string): boolean;
  wouldBeUnaltered(input: string): boolean;
}

type SyntaxClass = (abstract new (...args: never[]) => Syntax)
  & Readonly<Record<SyntaxName, Syntax>>;

export interface GfmEscape {
  readonly syntax: Syntax;
  readonly opts: EscapeOptions;
  escape(input: string, gfmContext?: GfmContext, metadata?: EscapeMetadata): string;
}

export interface GfmEscapeClass {
  new (opts?: EscapeOptions | null, syntax?: Syntax | string): GfmEscape;
  readonly Syntax: SyntaxClass;
}

export interface Build {
  name: string;
  label: string;
  GfmEscape: GfmEscapeClass;
}

export type Args = Partial<Record<string, (string | true)[]>>;

// --name=value or --name, all values are collected in arrays
export function parseArgs(argv: readonly string[]): Args {
  const result: Args = {};
  for (const arg of argv) {
    const match = /^--([^=]+)(?:=(.*))?$/.exec(arg);
    if (!match?.[1]) throw new Error(`Unknown argument: ${arg}`);
    result[match[1]] = [...result[match[1]] ?? [], match[2] ?? true];
  }
  return result;
}

/** The value given last, undefined if none. */
export function last(values: Args[string]): string | true | undefined {
  return values?.at(-1);
}

/** The value given last as a string, undefined if none or given without a value. */
export function lastString(values: Args[string]): string | undefined {
  const value = last(values);
  return value === true ? undefined : value;
}

function unionReplacerVersion(file: string): string {
  try {
    const pkg = require.resolve('union-replacer/package.json', { paths: [path.dirname(file)] });
    return `union-replacer@${(require(pkg) as { version: string }).version}`;
  } catch {
    return 'union-replacer not found';
  }
}

function packageLabel(modulePath: string): string {
  try {
    const pkg = require(path.join(modulePath, 'package.json')) as { name: string; version: string };
    return `${pkg.name}@${pkg.version}`;
  } catch {
    return 'build';
  }
}

/**
 * Load a build. A build resolves union-replacer from its own location, so
 * builds inside this checkout share its version: the label shows which one.
 * @param name name to show in results
 * @param modulePath a package name, a package directory or a file
 * @param description shown instead of the package name and version
 */
export function loadBuild(name: string, modulePath: string, description?: string): Build {
  const GfmEscape = require(modulePath) as GfmEscapeClass;
  const file = require.resolve(modulePath);
  const label = description ?? packageLabel(modulePath);
  return {
    name,
    label: `${label}, ${unionReplacerVersion(file)} (${path.relative(process.cwd(), file)})`,
    GfmEscape,
  };
}
