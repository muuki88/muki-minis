// Runs every built mini in Chromium under the headers a tile host sends. Needs `npm run build`.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { chromium, type Browser } from 'playwright';
import { MINIS, findMinis, loadBuilt } from '../scripts/lib/minis.ts';
import { serveBuilt } from '../scripts/lib/tile-server.ts';

// The spec asks hosts for this directive; Chromium does not know it yet and says so.
const HOST_NOISE = "Unrecognized Content-Security-Policy directive 'webrtc'.";

const slugs = await findMinis();

describe('minis run as tiles', { concurrency: 4 }, () => {
	let browser: Browser;
	before(async () => void (browser = await chromium.launch()));
	after(() => browser.close());

	for (const slug of slugs)
		test(slug, { timeout: 45_000 }, async () => {
			const mini = await loadBuilt(slug);
			await using server = await serveBuilt(mini);
			const { width = 400, height = 600 } = mini.manifest.sizing ?? {};
			const context = await browser.newContext({ viewport: { width, height } });
			try {
				const page = await context.newPage();
				// Blocked requests and refused policies are console errors too.
				const errors: string[] = [];
				page.on('console', (message) => {
					if (message.type() === 'error' && message.text() !== HOST_NOISE)
						errors.push(message.text());
				});
				page.on('pageerror', (error) => errors.push(error.message));
				await page.goto(server.url, { waitUntil: 'networkidle' });
				assert.ok(await page.locator('body *:visible').count(), 'nothing is shown');

				const own = join(MINIS, slug, 'e2e.ts');
				if (existsSync(own)) await (await import(own)).default(page);
				assert.deepEqual(errors, []);
			} finally {
				await context.close();
			}
		});
});
