import { buildSync } from 'esbuild'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
export const here = fileURLToPath(new URL('.', import.meta.url)), TITLE = '五塊', HEAD = '<!doctype html><html lang=zh-Hant><meta charset=utf-8><meta name=viewport content="width=device-width">';
export const page = () => readFileSync(here + 'template.html', 'utf8').replace(/\r?\n/g, '');
export const bundle = (dev) => buildSync({ entryPoints: [here + 'src/main.js'], bundle: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', define: { DEV: String(!!dev) }, minifySyntax: !dev }).outputFiles[0].text;
