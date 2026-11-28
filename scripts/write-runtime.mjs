import { copyFile } from 'node:fs/promises';

// Keep the static Pages URLs and the existing dependency-free smoke/build entry points.
for (const module of ['engine', 'main', 'renderer']) {
  await copyFile(new URL(`../.generated/${module}.js`, import.meta.url), new URL(`../src/${module}.js`, import.meta.url));
}
