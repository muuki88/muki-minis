import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLUMNS, LEVELS, bricksOf, problemsOf } from './levels.ts';

const level = (...rows: string[]) => ({ name: 'Test', speed: 1, rows });

test('a text grid becomes Bricks where the characters stand', () => {
	assert.deepEqual(bricksOf(level('m.........', '.s.......o')), [
		{ column: 0, row: 0, kind: 'mist', hits: 1 },
		{ column: 1, row: 1, kind: 'storm', hits: 2 },
		{ column: 9, row: 1, kind: 'satellite', hits: Infinity }
	]);
});

test('a playable level has no problems', () => {
	assert.deepEqual(problemsOf(level('mmmmmmmmmm', 'ooooo.oooo')), []);
});

test('mistakes in a level are named', () => {
	assert.match(problemsOf(level('mmm')).join(), /row 1 is 3 wide, not 10/);
	assert.match(problemsOf(level('mmmm?mmmmm')).join(), /row 1 has an unknown "\?"/);
	assert.match(problemsOf(level('oooooooooo')).join(), /nothing to clear/);
	assert.match(problemsOf({ ...level('mmmmmmmmmm'), speed: 0 }).join(), /speed/);
	assert.match(problemsOf(level(...Array(11).fill('mmmmmmmmmm'))).join(), /at most 10 rows/);
});

test('a Brick walled in by Satellites cannot be cleared', () => {
	assert.match(
		problemsOf(level('..ooo.....', '..omo.....', '..ooo.....')).join(),
		/row 2, column 4 cannot be reached/
	);
	assert.deepEqual(problemsOf(level('..ooo.....', '..omo.....', '..o.o.....')), []);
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
	assert.equal(COLUMNS, 10);
});
