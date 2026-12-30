import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { BuiltMini } from './minis.ts';

/**
 * The headers the Web Tiles spec (https://dasl.ing/tiles.html) has every tile served with. Dev and
 * smoke tests send them too, so what a real host blocks is blocked here first.
 */
export const TILE_HEADERS = {
	'content-security-policy': [
		"default-src 'self' blob: data:",
		"script-src 'self' blob: data: 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'",
		"style-src 'self' blob: data: 'unsafe-inline'",
		"connect-src 'self' blob: data:",
		"frame-src 'self' blob: data:",
		"form-action 'self'",
		"manifest-src 'none'",
		"object-src 'none'",
		"base-uri 'self'",
		"webrtc 'block'",
		'sandbox allow-downloads allow-forms allow-modals allow-same-origin allow-scripts'
	].join('; '),
	'connection-allowlist': '(response-origin)',
	'cross-origin-opener-policy': 'same-origin',
	'cross-origin-resource-policy': 'cross-origin',
	'origin-agent-cluster': '?1',
	'referrer-policy': 'no-referrer',
	'x-content-type-options': 'nosniff',
	'x-dns-prefetch-control': 'off'
};

/** Serves a built mini on an origin of its own, as a tile host would. */
export async function serveBuilt(mini: BuiltMini) {
	const server = createServer((request, response) => {
		const { pathname } = new URL(request.url ?? '/', 'http://tile');
		const resource = mini.resources.get(pathname);
		if (!resource) return void response.writeHead(404, TILE_HEADERS).end();
		response
			.writeHead(200, { ...TILE_HEADERS, 'content-type': resource.contentType })
			.end(resource.bytes);
	});
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	return {
		url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
		async [Symbol.asyncDispose]() {
			server.closeAllConnections();
			await new Promise((resolve) => server.close(resolve));
		}
	};
}
