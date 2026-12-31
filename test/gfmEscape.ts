// The package as tsdown builds it, which is what the specs test: run
// `npm run build` before running them alone (`npm test` builds first).

import { createRequire } from 'node:module';
import type { createEscaper as CreateEscaper } from '../src/index.ts';
import { type GfmEscapeClass, LOCAL_BUILD } from '../tools/builds.ts';

type LocalBuild = GfmEscapeClass & { readonly createEscaper: typeof CreateEscaper };

const GfmEscape = createRequire(import.meta.url)(LOCAL_BUILD) as LocalBuild;

export const { createEscaper } = GfmEscape;
export default GfmEscape;
