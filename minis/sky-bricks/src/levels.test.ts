import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLUMNS, LEVELS, bricksOf, problemsOf } from './levels.ts';

const level = (...rows: string[]) => ({ name: 'Test', speed: 1, rows });

test('a text grid becomes Bricks where the characters stand', () => {
	assert.deepEqual(bricksOf(level('m...........', '.s.........o')), [
		{ column: 0, row: 0, kind: 'mist', hits: 1 },
		{ column: 1, row: 1, kind: 'storm', hits: 2 },
		{ column: 11, row: 1, kind: 'satellite', hits: Infinity }
	]);
});

test('a playable level has no problems', () => {
	assert.deepEqual(problemsOf(level('mmmmmmmmmmmm', 'ooooo.oooooo')), []);
});

test('mistakes in a level are named', () => {
	assert.match(problemsOf(level('mmm')).join(), /row 1 is 3 wide, not 12/);
	assert.match(problemsOf(level('mmmm?mmmmmmm')).join(), /row 1 has an unknown "\?"/);
	assert.match(problemsOf(level('oooooooooooo')).join(), /nothing to clear/);
	assert.match(problemsOf({ ...level('mmmmmmmmmmmm'), speed: 0 }).join(), /speed/);
	assert.match(problemsOf(level(...Array(11).fill('mmmmmmmmmmmm'))).join(), /at most 10 rows/);
});

test('a Brick walled in by Satellites cannot be cleared', () => {
	assert.match(
		problemsOf(level('..ooo.......', '..omo.......', '..ooo.......')).join(),
		/row 2, column 4 cannot be reached/
	);
	assert.deepEqual(problemsOf(level('..ooo.......', '..omo.......', '..o.o.......')), []);
});

test('the game climbs eight distinct, playable levels', () => {
	assert.deepEqual(
		LEVELS.map(({ name }) => name),
		[
			'Ground Fog',
			'Troposphere',
			'Cloud Tops',
			'Stratosphere',
			'Ozone',
			'Mesosphere',
			'Thermosphere',
			'Exosphere'
		]
	);
	for (const each of LEVELS) assert.deepEqual(problemsOf(each), [], each.name);
	assert.equal(new Set(LEVELS.map(({ rows }) => rows.join())).size, LEVELS.length);
	assert.equal(COLUMNS, 12);
});
