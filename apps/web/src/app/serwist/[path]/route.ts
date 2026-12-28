// Bundles `src/app/sw.ts` at build time and serves it as `/serwist/sw.js`.
// The response carries `Service-Worker-Allowed: /`, so the worker can control the whole app.

import { createSerwistRoute } from '@serwist/turbopack'

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute(
  {
    swSrc: 'src/app/sw.ts',
    useNativeEsbuild: true,
  }
)
