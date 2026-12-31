import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	CLOUD_Y,
	FIELD,
	brickBox,
	launch,
	newGame,
	nextLevel,
	speedOf,
	step,
	type Game,
	type GameEvent
} from './game.ts';
import type { BrickKind } from './levels.ts';

const never = () => 0.99; // No power-up drops.
const still = { direction: 0 } as const;

/** Lets time pass in frames until something is true, and tells what happened. */
function until(game: Game, done: () => boolean, random = never, seconds = 10): GameEvent[] {
	const events: GameEvent[] = [];
	for (let time = 0; time < seconds; time += 1 / 60) {
		if (done()) return events;
		events.push(...step(game, 1 / 60, still, random));
	}
	assert.fail('it never happened');
}

/** A game in play with only these Bricks, and a Sun rising straight at the first. */
function facing(...kinds: BrickKind[]): Game {
	const game = newGame();
	launch(game, never);
	game.bricks = kinds.map((kind, column) => ({
		column,
		row: 3,
		kind,
		hits: { mist: 1, storm: 2, satellite: Infinity }[kind]
	}));
	aim(game, 0);
	return game;
}

function aim(game: Game, column: number) {
	const box = brickBox({ column, row: 3 });
	game.suns = [{ x: box.x + box.width / 2, y: box.y + 30, dx: 0, dy: -1, idleFor: 0 }];
}

test('the Sun rides on the Cloud until it is launched', () => {
	const game = newGame();
	step(game, 0.5, { direction: 1 }, never);
	assert.equal(game.phase, 'ready');
	assert.equal(game.suns[0]!.x, game.cloudX);
	launch(game, never);
	const before = game.suns[0]!.y;
	step(game, 0.1, still, never);
	assert.equal(game.phase, 'playing');
	assert.ok(game.suns[0]!.y < before);
});

test('the Cloud stays inside the field', () => {
	const game = newGame();
	step(game, 0.1, { direction: 0, cloudX: -500 }, never);
	assert.equal(game.cloudX, 20);
	step(game, 0.1, { direction: 0, cloudX: 500 }, never);
	assert.equal(game.cloudX, FIELD.width - 20);
});

test('a Mist breaks at once for 10 points and turns the Sun back', () => {
	const game = facing('mist', 'mist');
	const events = until(game, () => game.bricks.length === 1);
	assert.equal(game.score, 10);
	assert.ok(events.includes('break'));
	assert.ok(game.suns[0]!.dy > 0);
});

test('a Storm cracks first and breaks on the second hit for 30 points', () => {
	const game = facing('storm', 'mist');
	const events = until(game, () => game.bricks[0]!.hits === 1);
	assert.ok(events.includes('crack'));
	assert.equal(game.score, 0);
	aim(game, 0);
	until(game, () => game.bricks.length === 1);
	assert.equal(game.score, 30);
});

test('a Satellite never breaks, and a Level is clear without it', () => {
	const game = facing('satellite', 'mist');
	until(game, () => game.suns[0]!.dy > 0);
	assert.equal(game.bricks.length, 2);
	aim(game, 1);
	const events = until(game, () => game.phase === 'cleared');
	assert.ok(events.includes('clear'));
	assert.equal(game.score, 10 + 100);
});

test('every five Bricks without touching the Cloud raise the Combo, up to four', () => {
	const game = facing('mist');
	const points: number[] = [];
	for (let i = 0; i < 21; i++) {
		game.bricks = [
			{ column: 0, row: 3, kind: 'mist', hits: 1 },
			{ column: 9, row: 0, kind: 'mist', hits: 1 }
		];
		aim(game, 0);
		const before = game.score;
		until(game, () => game.bricks.length === 1);
		points.push(game.score - before);
	}
	assert.deepEqual(points, [
		...Array(5).fill(10),
		...Array(5).fill(20),
		...Array(5).fill(30),
		...Array(6).fill(40)
	]);
	game.suns = [{ x: game.cloudX, y: CLOUD_Y - 10, dx: 0, dy: 1, idleFor: 0 }];
	until(game, () => game.suns[0]!.dy < 0);
	assert.equal(game.bricksSinceCloud, 0);
});

test('where the Sun meets the Cloud decides where it goes', () => {
	for (const side of [-1, 1]) {
		const game = facing('mist');
		game.suns = [{ x: game.cloudX + side * 12, y: CLOUD_Y - 10, dx: 0, dy: 1, idleFor: 0 }];
		until(game, () => game.suns[0]!.dy < 0);
		assert.equal(Math.sign(game.suns[0]!.dx), side);
	}
});

test('the Sun gets faster every ten touches of the Cloud, and with every Loop', () => {
	const game = newGame();
	const first = speedOf(game);
	game.cloudHits = 9;
	assert.equal(speedOf(game), first);
	game.cloudHits = 10;
	assert.ok(speedOf(game) > first);
	game.cloudHits = 0;
	game.loop = 1;
	assert.ok(Math.abs(speedOf(game) / first - 1.15) < 1e-9);
	game.loop = 50;
	assert.ok(speedOf(game) / first < 2);
});

test('losing the last Sun costs a life and its effects; the third loss ends the Run', () => {
	const game = facing('mist');
	const lose = () => (game.suns = [{ x: 5, y: FIELD.height - 2, dx: 0, dy: 1, idleFor: 0 }]);
	game.wideFor = 5;
	game.slowFor = 5;
	game.cloudHits = 30;
	lose();
	until(game, () => game.phase === 'ready');
	assert.deepEqual(
		[game.lives, game.wideFor, game.slowFor, game.cloudHits, game.suns.length],
		[2, 0, 0, 0, 1]
	);
	for (const phase of ['ready', 'over']) {
		launch(game, never);
		lose();
		until(game, () => game.phase === phase);
	}
	assert.equal(game.lives, 0);
});

test('one lost Sun of several costs nothing', () => {
	const game = facing('mist');
	game.suns = [
		{ x: 5, y: FIELD.height - 2, dx: 0, dy: 1, idleFor: 0 },
		{ x: 90, y: 100, dx: 0, dy: -1, idleFor: 0 }
	];
	until(game, () => game.suns.length === 1);
	assert.equal(game.lives, 3);
});

test('one Brick in eight drops a Power-up, never two at a time', () => {
	const game = facing('mist', 'mist', 'mist');
	until(
		game,
		() => game.bricks.length === 2,
		() => 0.12
	);
	const first = game.powerUp;
	assert.ok(first);
	aim(game, 1);
	until(
		game,
		() => game.bricks.length === 1,
		() => 0.12
	);
	assert.equal(game.powerUp, first);

	const none = facing('mist', 'mist');
	until(
		none,
		() => none.bricks.length === 1,
		() => 0.13
	);
	assert.equal(none.powerUp, undefined);
});

test('a caught Power-up takes effect', () => {
	const caught = (kind: NonNullable<Game['powerUp']>['kind'], lives = 3) => {
		const game = facing('mist');
		game.lives = lives;
		game.suns = [{ x: 90, y: 150, dx: 0, dy: -1, idleFor: 0 }];
		game.powerUp = { kind, x: game.cloudX, y: CLOUD_Y - 4 };
		const speed = speedOf(game);
		const events = until(game, () => !game.powerUp);
		assert.ok(events.includes('power'));
		return { game, speed };
	};
	const wide = caught('wide').game;
	assert.ok(wide.wideFor > 11 && wide.wideFor <= 12);
	const slow = caught('slow');
	assert.ok(speedOf(slow.game) < slow.speed);
	assert.equal(caught('multi').game.suns.length, 3);
	assert.equal(caught('life').game.lives, 4);
	assert.equal(caught('life', 5).game.lives, 5);
});

test('a Sun caught behind a Satellite is nudged out, whatever other Suns do', () => {
	const game = facing('satellite', 'mist');
	game.bricks[1]!.column = 9;
	const trapped = { x: 9, y: 20, dx: 0, dy: -1, idleFor: 0 };
	game.suns = [trapped, { x: 90, y: 190, dx: 0, dy: 1, idleFor: 0 }];
	until(game, () => trapped.dx !== 0);
});

test('a Sun in open sky keeps its course, however long it is on its way', () => {
	const game = facing('mist');
	game.bricks[0]!.column = 9;
	const sun = { x: 90, y: 150, dx: 0, dy: -1, idleFor: 60 };
	game.suns = [sun];
	until(game, () => sun.dy > 0);
	step(game, 0.1, still, never);
	assert.equal(sun.dx, 0);
});

test('clearing a Level keeps the pace and the effects, and rests the Combo', () => {
	const game = newGame();
	Object.assign(game, { cloudHits: 20, wideFor: 6, slowFor: 4, bricksSinceCloud: 9 });
	nextLevel(game);
	assert.deepEqual(
		[game.cloudHits, game.wideFor, game.slowFor, game.bricksSinceCloud],
		[20, 6, 4, 0]
	);
});

test('after the last Level the climb starts over, one Loop higher', () => {
	const game = newGame();
	game.score = 500;
	game.lives = 2;
	for (let i = 1; i <= 7; i++) nextLevel(game);
	assert.deepEqual([game.levelIndex, game.loop], [7, 0]);
	nextLevel(game);
	assert.deepEqual([game.levelIndex, game.loop, game.phase], [0, 1, 'ready']);
	assert.deepEqual([game.score, game.lives], [500, 2]);
});

test('every Level can be cleared by a Cloud that follows the Sun', () => {
	let seed = 7;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const game = newGame();
	for (let index = 0; index < 8; index++) {
		assert.equal(game.levelIndex, index);
		game.lives = 5;
		let time = 0;
		for (; game.phase !== 'cleared' && time < 900; time += 1 / 60) {
			if (game.phase === 'ready') launch(game, random);
			const lowest = game.suns.reduce((a, b) => (a.y > b.y ? a : b));
			step(game, 1 / 60, { direction: 0, cloudX: lowest.x + random() * 24 - 12 }, random);
			game.lives = 5;
		}
		assert.equal(game.phase, 'cleared', `level ${index + 1} was not cleared`);
		nextLevel(game);
	}
});
