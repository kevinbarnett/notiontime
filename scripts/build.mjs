import * as esbuild from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const watch = process.argv.includes('--watch');
const outdir = 'dist';

const buildOptions = {
  entryPoints: ['src/content/index.ts'],
  outfile: `${outdir}/content.js`,
  bundle: true,
  format: 'iife',
  target: 'chrome102',
  minify: false,
  sourcemap: watch ? 'inline' : false,
  logLevel: 'info',
};

async function copyAssets() {
  await cp('src/manifest.json', `${outdir}/manifest.json`);
  await cp('src/styles/badge.css', `${outdir}/badge.css`);
  await cp('icons', `${outdir}/icons`, { recursive: true });
}

await rm(outdir, { recursive: true, force: true });
await mkdir(outdir, { recursive: true });

if (watch) {
  const ctx = await esbuild.context(buildOptions);
  await copyAssets();
  await ctx.watch();
  console.log('watching for changes...');
} else {
  await esbuild.build(buildOptions);
  await copyAssets();
}
