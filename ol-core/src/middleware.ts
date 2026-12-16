import { defineMiddleware } from 'astro:middleware';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { getArchivePageLinks } from './lib/home-archive';

declare const __PUBLISHED_READER__: string;

// Keep Astro's full static route list for redirects and the sitemap. Only
// short-circuit the render after the verified library has supplied this route.
export const onRequest = defineMiddleware((context, next) => {
  if (import.meta.env.DEV || !context.url.pathname.startsWith('/text/read/') || !context.props.reader) {
    return next();
  }
  const file = fileURLToPath(new URL('../reader-cache.mjs',__PUBLISHED_READER__));
  const { renderReader }: typeof import('../scripts/lib/reader-cache.mjs') = createRequire(import.meta.url)(file);
  return renderReader(context.url.pathname,context.props,getArchivePageLinks,next);
});
