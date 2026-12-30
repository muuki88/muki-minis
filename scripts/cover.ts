// npm run cover -- <mini>
// Takes the store cover, public/cover.jpg, from the running mini at the size its manifest asks for.
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { MINIS, findMinis, readManifest } from './lib/minis.ts';

const slug = process.argv[2];
if (!slug) throw new Error('Usage: npm run cover -- my-mini');
await findMinis([slug]);
const { width = 400, height = 600 } = (await readManifest(slug)).sizing ?? {};
const root = join(MINIS, slug);
const path = join(root, 'public/cover.jpg');

const server = await createServer({ root, server: { host: '127.0.0.1', port: 0, hmr: false } });
const browser = await chromium.launch();
try {
	await server.listen();
	const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
	await page.goto(server.resolvedUrls!.local[0]!, { waitUntil: 'networkidle' });
	await page.screenshot({ path, type: 'jpeg', quality: 85 });
	console.log(path);
} finally {
	await browser.close();
	await server.close();
}
