import { cp, mkdir } from 'node:fs/promises';

const target = new URL('../public/mathlive/', import.meta.url);
await mkdir(target, { recursive: true });
await cp(new URL('../node_modules/mathlive/fonts', import.meta.url), new URL('fonts/', target), {
  recursive: true,
});
await cp(
  new URL('../node_modules/mathlive/LICENSE.txt', import.meta.url),
  new URL('LICENSE.txt', target),
);
