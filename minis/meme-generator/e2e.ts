import assert from 'node:assert/strict';
import type { Page } from 'playwright';

export default async function (page: Page) {
	const caption = page.locator('#caption');
	const before = await caption.textContent();
	assert.ok(before);
	await page.getByRole('button', { name: 'Another one' }).click();
	assert.notEqual(await caption.textContent(), before);

	const [download] = await Promise.all([
		page.waitForEvent('download', { timeout: 10_000 }),
		page.getByRole('button', { name: 'Save' }).click()
	]);
	assert.match(download.suggestedFilename(), /-meme\.png$/);
	assert.equal(await download.failure(), null);
}
