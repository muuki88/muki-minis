// npm run new -- <mini>
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MINIS, SLUG } from './lib/minis.ts';
import { tid } from './lib/tid.ts';

const slug = process.argv[2];
if (!slug || !SLUG.test(slug)) throw new Error('Usage: npm run new -- my-mini');
const name = slug.replace(/-/g, ' ').replace(/^./, (char) => char.toUpperCase());
const dir = join(MINIS, slug);
await mkdir(dir); // Fails if it is there already.
await mkdir(join(dir, 'src'));
await mkdir(join(dir, 'public'));

const json = (value: unknown) => `${JSON.stringify(value, null, '\t')}\n`;
const files = {
	'publish.json': json({ rkey: tid() }),
	'manifest.json': json({
		name,
		description: '',
		categories: ['entertainment'],
		background_color: '#ffffff',
		theme_color: '#222222',
		icons: [{ src: '/icon.png', sizes: '512x512' }],
		screenshots: [{ src: '/cover.jpg', label: name }],
		sizing: { width: 400, height: 600, minWidth: 280, minHeight: 360 }
	}),
	'index.html': `<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>${name}</title>
	</head>
	<body>
		<main></main>
		<script type="module" src="/src/main.ts"></script>
	</body>
</html>
`,
	'src/main.ts': `document.querySelector('main')!.textContent = '${name}';\n`
};
for (const [file, content] of Object.entries(files)) await writeFile(join(dir, file), content);
console.log(`Made minis/${slug}. Next:
  npm run dev -- ${slug}
  Before publishing: write the description, add public/icon.png, then npm run cover -- ${slug}`);
