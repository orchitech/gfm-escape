// The old engine as Rollup builds it, which is what the specs test: run
// `npm run build` before running them alone (`npm test` builds first).

import { createRequire } from 'node:module';
import { type GfmEscapeClass, LOCAL_BUILD } from '../tools/builds.ts';

const GfmEscape = createRequire(import.meta.url)(LOCAL_BUILD) as GfmEscapeClass;

export default GfmEscape;
