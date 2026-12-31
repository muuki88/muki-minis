import { COLUMNS, LEVELS, bricksOf, isBreakable, type PlacedBrick } from './levels.ts';

/** The sky the game is played in, in pixels of its own. */
export const FIELD = { width: 240, height: 216 };
export const CLOUD_Y = 199;
export const CLOUD_HEIGHT = 7;
const SUN_RADIUS = 3;
const MAX_LIVES = 5;

const BRICK = { width: FIELD.width / COLUMNS, height: 10, top: 20 };
const SPEED = 106; // Pixels a second, before a Level's own speed.
const CLOUD_SPEED = 270;
export const EFFECT_SECONDS = 12;
const STUCK_SECONDS = 5;
const DROP_CHANCE = 1 / 8;
const MAX_SUNS = 5;

export type PowerKind = 'wide' | 'multi' | 'slow' | 'life';
/** One entry per chance: an extra life is the rarest. */
const POWERS: PowerKind[] = [
	...Array<PowerKind>(4).fill('wide'),
	...Array<PowerKind>(3).fill('multi'),
	...Array<PowerKind>(3).fill('slow'),
	'life'
];

/** `dx` and `dy` are a direction of length 1. */
export type Sun = {
	x: number;
	y: number;
	dx: number;
	dy: number;
	/** Seconds since it last touched the Cloud or a Brick that can break. */
	idleFor: number;
};
export type GameEvent =
	'launch' | 'wall' | 'cloud' | 'crack' | 'clink' | 'break' | 'power' | 'lose' | 'over' | 'clear';
export type Input = { direction: -1 | 0 | 1; cloudX?: number };

export type Game = {
	phase: 'ready' | 'playing' | 'cleared' | 'over';
	levelIndex: number;
	loop: number;
	lives: number;
	score: number;
	/** Bricks broken since a Sun last touched the Cloud. */
	bricksSinceCloud: number;
	bricks: PlacedBrick[];
	suns: Sun[];
	cloudX: number;
	cloudHits: number;
	powerUp?: { kind: PowerKind; x: number; y: number };
	wideFor: number;
	slowFor: number;
};

export function newGame(): Game {
	const game: Game = {
		phase: 'ready',
		levelIndex: 0,
		loop: 0,
		lives: 3,
		score: 0,
		bricksSinceCloud: 0,
		bricks: bricksOf(LEVELS[0]!),
		suns: [],
		cloudX: FIELD.width / 2,
		cloudHits: 0,
		wideFor: 0,
		slowFor: 0
	};
	serve(game);
	return game;
}

export function nextLevel(game: Game) {
	game.levelIndex++;
	if (game.levelIndex === LEVELS.length) {
		game.levelIndex = 0;
		game.loop++;
	}
	game.bricks = bricksOf(LEVELS[game.levelIndex]!);
	serve(game);
}

export function launch(game: Game, random = Math.random): GameEvent[] {
	if (game.phase !== 'ready') return [];
	game.phase = 'playing';
	Object.assign(game.suns[0]!, heading((random() - 0.5) * 0.9));
	return ['launch'];
}

export const clearBonus = ({ levelIndex }: Pick<Game, 'levelIndex'>) => 100 * (levelIndex + 1);
export const comboOf = ({ bricksSinceCloud }: Pick<Game, 'bricksSinceCloud'>) =>
	Math.min(4, 1 + Math.floor(bricksSinceCloud / 5));
export const cloudWidth = ({ wideFor }: Pick<Game, 'wideFor'>) => (wideFor > 0 ? 62 : 40);

export function speedOf(game: Game): number {
	const loop = Math.min(1.75, 1.15 ** game.loop);
	const rally = Math.min(1.4, 1 + 0.05 * Math.floor(game.cloudHits / 10));
	return SPEED * LEVELS[game.levelIndex]!.speed * loop * rally * (game.slowFor > 0 ? 0.65 : 1);
}

export function brickBox({ column, row }: Pick<PlacedBrick, 'column' | 'row'>) {
	const { width, height, top } = BRICK;
	return { x: column * width, y: top + row * height, width, height };
}

/** Moves the game on by `seconds`, and tells what happened on the way. */
export function step(game: Game, seconds: number, input: Input, random = Math.random): GameEvent[] {
	const events: GameEvent[] = [];
	if (game.phase === 'cleared' || game.phase === 'over') return events;

	const half = cloudWidth(game) / 2;
	const wanted = (input.cloudX ?? game.cloudX) + input.direction * CLOUD_SPEED * seconds;
	game.cloudX = Math.max(half, Math.min(FIELD.width - half, wanted));
	if (game.phase === 'ready') {
		game.suns[0]!.x = game.cloudX;
		return events;
	}

	game.wideFor = Math.max(0, game.wideFor - seconds);
	game.slowFor = Math.max(0, game.slowFor - seconds);
	for (const sun of game.suns) sun.idleFor += seconds;

	// Steps of a pixel at most, so that no Sun passes through anything.
	const distance = speedOf(game) * seconds;
	const steps = Math.ceil(distance);
	for (let i = 0; i < steps; i++) {
		for (const sun of [...game.suns]) move(game, sun, distance / steps, events, random);
		if (!game.bricks.some(isBreakable)) {
			game.score += clearBonus(game);
			game.phase = 'cleared';
			game.powerUp = undefined;
			events.push('clear');
			return events;
		}
	}
	fall(game, seconds, events);

	game.suns = game.suns.filter(({ y }) => y < FIELD.height + SUN_RADIUS);
	if (!game.suns.length) {
		game.lives--;
		game.cloudHits = game.wideFor = game.slowFor = 0;
		serve(game);
		if (!game.lives) game.phase = 'over';
		events.push(game.lives ? 'lose' : 'over');
	}
	return events;
}

/** Puts one Sun back on the Cloud, which ends the Combo. */
function serve(game: Game) {
	game.phase = 'ready';
	game.suns = [{ x: game.cloudX, y: CLOUD_Y - SUN_RADIUS, dx: 0, dy: -1, idleFor: 0 }];
	game.powerUp = undefined;
	game.bricksSinceCloud = 0;
}

function move(game: Game, sun: Sun, distance: number, events: GameEvent[], random: () => number) {
	const { x, y } = sun;
	sun.x += sun.dx * distance;
	if (sun.x < SUN_RADIUS || sun.x > FIELD.width - SUN_RADIUS) {
		sun.x = x;
		sun.dx *= -1;
		events.push('wall');
	} else if (hitBrick(game, sun, events, random)) {
		sun.x = x;
		sun.dx *= -1;
	}

	sun.y += sun.dy * distance;
	if (sun.y < SUN_RADIUS) {
		sun.y = y;
		sun.dy *= -1;
		events.push('wall');
	} else if (hitBrick(game, sun, events, random)) {
		sun.y = y;
		sun.dy *= -1;
	}

	const reach = cloudWidth(game) / 2 + SUN_RADIUS;
	const offset = (sun.x - game.cloudX) / reach;
	if (sun.dy > 0 && atCloud(sun.y + SUN_RADIUS, SUN_RADIUS) && Math.abs(offset) <= 1) {
		sun.y = CLOUD_Y - SUN_RADIUS;
		Object.assign(sun, heading(offset * 1.1));
		game.cloudHits++;
		game.bricksSinceCloud = sun.idleFor = 0;
		events.push('cloud');
	}
}

/** Whether something `height` tall that ends at `bottom` is level with the Cloud. */
const atCloud = (bottom: number, height: number) =>
	bottom >= CLOUD_Y && bottom - height < CLOUD_Y + CLOUD_HEIGHT;

/** Hits the Brick the Sun is in, if any. */
function hitBrick(game: Game, sun: Sun, events: GameEvent[], random: () => number): boolean {
	const brick = game.bricks.find((each) => {
		const box = brickBox(each);
		return (
			sun.x + SUN_RADIUS > box.x &&
			sun.x - SUN_RADIUS < box.x + box.width &&
			sun.y + SUN_RADIUS > box.y &&
			sun.y - SUN_RADIUS < box.y + box.height
		);
	});
	if (!brick) return false;
	if (!isBreakable(brick)) {
		if (sun.idleFor > STUCK_SECONDS) {
			nudge(sun, random);
			sun.idleFor = 0;
		}
		events.push('clink');
		return true;
	}
	sun.idleFor = 0;
	if (--brick.hits) {
		events.push('crack');
		return true;
	}
	game.bricks = game.bricks.filter((each) => each !== brick);
	game.score += (brick.kind === 'storm' ? 30 : 10) * comboOf(game);
	game.bricksSinceCloud++;
	events.push('break');
	if (!game.powerUp && random() < DROP_CHANCE) {
		const { x, y, width, height } = brickBox(brick);
		const kind = POWERS[Math.floor(random() * POWERS.length)]!;
		game.powerUp = { kind, x: x + width / 2, y: y + height / 2 };
	}
	return true;
}

function fall(game: Game, seconds: number, events: GameEvent[]) {
	const { powerUp } = game;
	if (!powerUp) return;
	powerUp.y += 50 * seconds;
	if (atCloud(powerUp.y + 4, 8) && Math.abs(powerUp.x - game.cloudX) < cloudWidth(game) / 2 + 5) {
		game.powerUp = undefined;
		if (powerUp.kind === 'wide') game.wideFor = EFFECT_SECONDS;
		if (powerUp.kind === 'slow') game.slowFor = EFFECT_SECONDS;
		if (powerUp.kind === 'life') game.lives = Math.min(MAX_LIVES, game.lives + 1);
		if (powerUp.kind === 'multi') split(game);
		events.push('power');
	} else if (powerUp.y > FIELD.height + 5) game.powerUp = undefined;
}

function split(game: Game) {
	const sun = game.suns[0];
	if (!sun) return;
	for (const turn of [-0.4, 0.4])
		if (game.suns.length < MAX_SUNS) game.suns.push({ ...sun, ...turned(sun, turn) });
}

/** A direction upwards, `angle` radians off the vertical. */
const heading = (angle: number) => ({ dx: Math.sin(angle), dy: -Math.cos(angle) });

/** Turns a Sun that keeps coming back to a Satellite a little off its course. */
function nudge(sun: Sun, random: () => number) {
	const turn = (0.15 + random() * 0.25) * (random() < 0.5 ? -1 : 1);
	Object.assign(sun, turned(sun, turn));
}

/** The direction after a turn, never so flat that the Sun takes ages to come back. */
function turned({ dx, dy }: Sun, angle: number) {
	const x = dx * Math.cos(angle) - dy * Math.sin(angle);
	const y = dx * Math.sin(angle) + dy * Math.cos(angle);
	const steep = Math.max(0.3, Math.abs(y)) * (y < 0 ? -1 : 1);
	return { dx: Math.sqrt(1 - Math.min(1, steep * steep)) * (x < 0 ? -1 : 1), dy: steep };
}
