import assert from 'node:assert/strict';
import type { Page } from 'playwright';

const touch = (page: Page, type: string) =>
	page.locator('canvas').dispatchEvent(type, {
		pointerId: 5,
		pointerType: 'touch',
		button: 0,
		clientX: 90,
		clientY: 200
	});

/** Plays a Run with the Cloud in the corner until it is lost, with the clock running ahead. */
async function lose(page: Page) {
	const over = page.getByRole('button', { name: 'Play again' });
	await page.clock.install();
	await touch(page, 'pointerdown');
	await page.keyboard.down('ArrowLeft');
	for (let i = 0; i < 300 && !(await over.isVisible()); i++) {
		await page.keyboard.press('Space');
		await page.clock.runFor(500);
	}
	await page.keyboard.up('ArrowLeft');
	assert.ok(await over.isVisible(), 'the Run never ended');
	// A finger that was resting on the screen all along is not a tap.
	await page.clock.runFor(1000);
	await touch(page, 'pointerup');
	assert.ok(await over.isVisible(), 'lifting a finger skipped the score');
}

export default async function (page: Page) {
	const status = page.locator('#status');
	assert.match((await status.textContent()) ?? '', /^Ground Fog\. 3 lives, 0 points/);

	await page.keyboard.press('Space');
	await page.keyboard.press('p');
	assert.match((await status.textContent()) ?? '', /^Paused/);
	await page.getByRole('button', { name: 'Resume' }).click();
	await lose(page);

	// A host that never answers, then one that opens the link, then one that refuses.
	await page.route('**/.well-known/web-tiles/link.js', (route) =>
		route.fulfill({
			contentType: 'text/javascript',
			body: `export const openLink = (url) => {
				const asked = (window.links ??= []).push(url);
				return asked === 1 ? new Promise(() => {}) : Promise.resolve({ opened: asked === 2 });
			};`
		})
	);
	const post = page.getByRole('button', { name: 'Post score' });
	const text = page.locator('#text');
	await post.click();
	await page.waitForFunction('window.links?.length === 1');
	await page.clock.runFor(5000);
	await text.waitFor();
	await post.click();
	await text.waitFor({ state: 'hidden' });
	await post.click();
	await text.waitFor();
	const links = await page.evaluate<string[]>('window.links');
	assert.equal(new URL(links[0]!).searchParams.get('text'), await text.inputValue());

	await page.getByRole('button', { name: 'Play again' }).click();
	assert.match((await status.textContent()) ?? '', /^Ground Fog\. 3 lives, 0 points/);
}
