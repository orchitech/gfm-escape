import type {
  EscapeMetadata,
  EscapeOptions,
  GfmContext,
  SyntaxName,
} from '../../tools/builds.ts';
import GfmEscape from '../gfmEscape.ts';
import { CmarkRender } from './CmarkRender.ts';
import {
  type Check,
  containsNonLinkElements,
  failures,
  hasCodeSpanText,
  hasImageAlt,
  hasLinks,
  hasLinkTextsFrom,
  hasLinkTextsSameAsDestinations,
  hasLinkTitle,
  hasSameTextContentAs,
  hasSingleChildNode,
  hasUrlLinks,
  hasWwwLinks,
  not,
} from './renderChecks.ts';

const SOME_URL = 'https://orchi.tech';
const SOME_TEXT = 'GfmEscape';

/** The GFM construct the escaper output is rendered in. */
type Construct = SyntaxName | 'linkText' | 'imageText';

// Place the escaper output into the GFM construct.
// `x` is the metadata the escaper filled in.
const constructCreators: Record<Construct, (md: string, x: EscapeMetadata) => string> = {
  text: (md) => md,
  linkText: (md) => `[${md}](${SOME_URL})`,
  imageText: (md) => `![${md}](${SOME_URL})`,
  linkDestination: (md) => `[${SOME_TEXT}](${md})`,
  linkTitle: (md, x) => `[${SOME_TEXT}](${SOME_URL} ${x.startDelimiter ?? ''}${md}${x.endDelimiter ?? ''})`,
  cmAutolink: (md) => `<${md}>`,
  codeSpan: (md) => `\`${md}\``,
};

// Elements other than links the construct is expected to render.
const constructElements: Partial<Record<Construct, string[]>> = {
  imageText: ['img'],
  codeSpan: ['code'],
};

// Links the options ask to break must not render.
const brokenLinkChecks = ({ extAutolink }: EscapeOptions): Check[] => {
  const { breakUrl, breakWww } = typeof extAutolink === 'object' ? extAutolink : {};
  return [
    ...(breakUrl ? [not(hasUrlLinks())] : []),
    ...(breakWww ? [not(hasWwwLinks())] : []),
  ];
};

type ConstructChecks = (render: CmarkRender, input: string, opts: EscapeOptions) => Check[];

// What the render must satisfy, see renderChecks.ts.
const constructChecks: Record<Construct, ConstructChecks> = {
  text: (render, input, opts) => [
    hasSameTextContentAs(input),
    ...(render.extAutolink ? [] : [not(hasLinks())]),
    ...brokenLinkChecks(opts),
    hasLinkTextsSameAsDestinations(),
    hasLinkTextsFrom(input),
  ],
  linkText: (render, input) => [
    hasSingleChildNode(),
    hasSameTextContentAs(input),
    hasLinks([SOME_URL]),
  ],
  imageText: (render, input) => [
    hasSingleChildNode(),
    hasImageAlt(input),
  ],
  linkDestination: (render, input) => [
    hasSingleChildNode(),
    hasSameTextContentAs(SOME_TEXT),
    hasLinks([input]),
  ],
  linkTitle: (render, input) => [
    hasSingleChildNode(),
    hasSameTextContentAs(SOME_TEXT),
    hasLinks([SOME_URL]),
    hasLinkTitle(input),
  ],
  cmAutolink: (render, input) => [
    hasSingleChildNode(),
    hasLinks(1),
    hasLinkTextsSameAsDestinations(),
    GfmEscape.Syntax.cmAutolink.wouldBeUnaltered(input)
      ? hasSameTextContentAs(input)
      : hasLinkTextsFrom(input),
  ],
  codeSpan: (render, input) => [
    hasSingleChildNode(),
    hasCodeSpanText(input),
  ],
};

/**
 * The GFM construct to render the escaper output in, or null if rendering
 * back is not supported for the syntax in the context.
 */
const contextualConstruct = (
  syntaxName: SyntaxName,
  gfmContext: GfmContext,
): Construct | null => {
  if (syntaxName !== 'text') {
    return syntaxName;
  }
  if (gfmContext.inTable) {
    // TODO: support table backtranslating
    return null;
  }
  if (gfmContext.inLink) {
    return 'linkText';
  }
  if (gfmContext.inImage) {
    return 'imageText';
  }
  return 'text';
};

/** How the input was escaped. */
export interface Escaping {
  syntaxName: SyntaxName;
  gfmContext: GfmContext;
  opts: EscapeOptions;
}

export interface Backtranslation {
  render: CmarkRender;
  checks: Check[];
}

/**
 * Render escaped text in the GFM construct of its syntax and context, using
 * cmark-gfm settings matching the escaping options.
 * @param escaping how the input was escaped
 * @param input the text before escaping
 * @param output the escaper output and the metadata the escaper filled in
 * @returns the render and the checks it must pass, or null if not supported
 */
export function backtranslation(
  { syntaxName, gfmContext, opts }: Escaping,
  input: string,
  output: { md: string; metadata: EscapeMetadata },
): Backtranslation | null {
  const construct = contextualConstruct(syntaxName, gfmContext);
  if (!construct) {
    return null;
  }
  const render = new CmarkRender(constructCreators[construct](output.md, output.metadata), opts);
  const checks = [
    not(containsNonLinkElements(constructElements[construct])),
    ...constructChecks[construct](render, input, opts),
  ];
  return { render, checks };
}

/** Messages of the checks the render fails, empty if it renders back. */
export function backtranslationFailures({ render, checks }: Backtranslation): string[] {
  return failures(render, checks);
}
