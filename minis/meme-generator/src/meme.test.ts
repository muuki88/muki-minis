import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomMeme, wrap } from './meme.ts';

test('a meme shares nothing with the one before it', () => {
	let previous = randomMeme();
	for (let i = 0; i < 500; i++) {
		const next = randomMeme(previous);
		for (const key of ['character', 'palette', 'top', 'bottom'] as const) {
			assert.ok(next[key]);
			assert.notEqual(next[key], previous[key]);
		}
		previous = next;
	}
});

test('the ends of the random range stay inside the lists', () => {
	for (const random of [() => 0, () => 1 - Number.EPSILON]) {
		const meme = randomMeme(undefined, random);
		assert.ok(meme.character && meme.palette && meme.top && meme.bottom);
	}
});

test('wrap keeps every word, and only a single long word is wider than the line', () => {
	const measure = (line: string) => line.length;
	assert.deepEqual(wrap('one two three', 7, measure), ['one two', 'three']);
	assert.deepEqual(wrap('a extraordinarily b', 5, measure), ['a', 'extraordinarily', 'b']);
});
