import { readFile } from 'node:fs/promises';
import { compile } from 'svelte/compiler';

const filename = new URL('../examples/svelte/ImageLightbox.svelte', import.meta.url);
const source = await readFile(filename, 'utf8');
compile(source, { filename: filename.pathname, generate: false });
console.log('Svelte example compiled successfully.');
