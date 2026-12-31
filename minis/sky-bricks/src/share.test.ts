import assert from 'node:assert/strict';
import { test } from 'node:test';
import { composeUrl, postText } from './share.ts';

const LINK =
	/\n\nhttps:\/\/apps\.atmo\.tools\/app\/did:plc:wk42gezpygbcnxqvfvybxd7e\/[2-7a-z]{13}$/;

test('a post says how high the Run got, its score and where to play', () => {
	const text = postText({ levelIndex: 5, loop: 0, score: 12480 });
	assert.ok(
		text.startsWith('Reached the Mesosphere in Sky Bricks ☁️ 12,480 points. Can you clear the sky?')
	);
	assert.match(text, LINK);
});

test('a Run past the Exosphere tells of the cleared sky instead', () => {
	assert.match(
		postText({ levelIndex: 0, loop: 1, score: 50000 }),
		/^Cleared the whole sky in Sky Bricks ☁️ 50,000 points\./
	);
	assert.match(
		postText({ levelIndex: 2, loop: 3, score: 90000 }),
		/^Cleared the whole sky 3 times in Sky Bricks/
	);
});

test('the composer opens with exactly the text of the post', () => {
	const text = postText({ levelIndex: 0, loop: 0, score: 0 });
	const url = new URL(composeUrl(text));
	assert.equal(url.origin + url.pathname, 'https://bsky.app/intent/compose');
	assert.equal(url.searchParams.get('text'), text);
});
