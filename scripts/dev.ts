// npm run dev [-- <mini>...]
// A gallery on :5600, and every mini on a port, so an origin, of its own from :5601.
import { createServer as createHttpServer } from 'node:http';
import { join } from 'node:path';
import { createServer } from 'vite';
import { MINIS, findMinis, readManifest } from './lib/minis.ts';
import { TILE_HEADERS } from './lib/tile-server.ts';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT ?? 5600);
// Vite's live reload needs its own socket, which the allowlist does not cover.
const { 'connection-allowlist': _, ...headers } = TILE_HEADERS;

const all = await findMinis();
const slugs = await findMinis(process.argv.slice(2));
const minis = await Promise.all(
	slugs.map(async (slug) => {
		const port = PORT + 1 + all.indexOf(slug);
		const server = await createServer({
			root: join(MINIS, slug),
			cacheDir: join(MINIS, '../node_modules/.vite', slug),
			server: { host: HOST, port, strictPort: true, headers }
		});
		await server.listen();
		return { slug, url: `http://${HOST}:${port}/` };
	})
);

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

async function gallery() {
	const cards = await Promise.all(
		minis.map(async ({ slug, url }) => {
			const { name, sizing = {} } = await readManifest(slug);
			const { width = 400, height = 600 } = sizing;
			return `<section><h2>${escape(name)}</h2><a href="${url}">${url}</a>
<iframe src="${url}" title="${escape(name)}" style="width:${Number(width)}px;height:${Number(height)}px"></iframe></section>`;
		})
	);
	return `<!doctype html><meta charset="utf-8"><title>minis</title>
<style>body{font:15px system-ui;margin:24px;display:flex;flex-wrap:wrap;gap:32px;background:#eee}
h2{margin:0;font-size:17px}iframe{display:block;margin-top:8px;border:1px solid #bbb;resize:both;background:#fff}</style>
${cards.join('\n')}`;
}

createHttpServer(async (_request, response) => {
	try {
		response.writeHead(200, { 'content-type': 'text/html' }).end(await gallery());
	} catch (error) {
		response.writeHead(500, { 'content-type': 'text/plain' }).end(String(error));
	}
}).listen(PORT, HOST, () => {
	console.log(`gallery  http://${HOST}:${PORT}/`);
	for (const { slug, url } of minis) console.log(`${slug}  ${url}`);
});
