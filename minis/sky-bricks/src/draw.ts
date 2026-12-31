import { eachPixel, textWidth } from './font.ts';
import {
	CLOUD_HEIGHT,
	CLOUD_Y,
	EFFECT_SECONDS,
	FIELD,
	brickBox,
	clearBonus,
	cloudWidth,
	comboOf,
	type Game,
	type PowerKind
} from './game.ts';
import { LEVELS, type PlacedBrick } from './levels.ts';
import { MOCHA, mix } from './palette.ts';

type Ctx = CanvasRenderingContext2D;
export type Puff = { x: number; y: number; dx: number; dy: number; left: number; color: string };
export type View = {
	/** Seconds, for what moves by itself. */
	time: number;
	best: number;
	/** How blue the sky is, from 0 to 1. */
	clear: number;
	puffs: Puff[];
	title: boolean;
	paused: boolean;
	/** Whether the player steers with a finger. */
	touch: boolean;
};

const HUD_HEIGHT = 24;
/** The Ground takes what the HUD and the sky leave of the canvas. */
const GROUND = { top: HUD_HEIGHT + FIELD.height, height: 18 };

const MISTS = [
	[MOCHA.rosewater, MOCHA.pink, MOCHA.mauve],
	[MOCHA.sky, MOCHA.teal, MOCHA.green],
	[MOCHA.peach, MOCHA.pink, MOCHA.yellow],
	[MOCHA.lavender, MOCHA.mauve, MOCHA.pink]
];
const LETTERS = [MOCHA.pink, MOCHA.peach, MOCHA.yellow, MOCHA.green, MOCHA.sky, MOCHA.mauve];
const POWER: Record<PowerKind, { color: string; sign: string; hint: string }> = {
	wide: { color: MOCHA.green, sign: 'W', hint: 'WIDER CLOUD' },
	multi: { color: MOCHA.peach, sign: '3', hint: 'MORE SUNS' },
	slow: { color: MOCHA.sapphire, sign: 'S', hint: 'SLOWER SUN' },
	life: { color: MOCHA.pink, sign: '+', hint: 'EXTRA LIFE' }
};

export const mistColor = (levelIndex: number, row: number) => {
	const colors = MISTS[levelIndex % MISTS.length]!;
	return colors[row % colors.length]!;
};

export function draw(ctx: Ctx, game: Game, view: View) {
	drawHud(ctx, game, view);
	ctx.save();
	ctx.beginPath();
	ctx.rect(0, HUD_HEIGHT, FIELD.width, FIELD.height);
	ctx.clip();
	ctx.translate(0, HUD_HEIGHT);
	drawSky(ctx, view);
	for (const brick of game.bricks) drawBrick(ctx, brick, game.levelIndex);
	for (const { x, y, left, color } of view.puffs) {
		const size = left > 0.25 ? 2 : 1;
		rect(ctx, color, x, y, size, size);
	}
	if (view.title) drawTitle(ctx);
	if (game.powerUp) drawPowerUp(ctx, game.powerUp, view.time);
	drawCloud(ctx, game);
	for (const { x, y } of game.suns) drawSun(ctx, x, y);
	drawMessage(ctx, game, view);
	ctx.restore();
	drawGround(ctx, game, view);
}

function rect(ctx: Ctx, color: string, x: number, y: number, width: number, height: number) {
	ctx.fillStyle = color;
	ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

function write(ctx: Ctx, text: string, x: number, y: number, color: string) {
	eachPixel(text, (dx, dy) => rect(ctx, color, x + dx, y + dy, 1, 1));
}

function writeCentred(ctx: Ctx, text: string, y: number, color: string) {
	const x = Math.round((FIELD.width - textWidth(text)) / 2);
	write(ctx, text, x + 1, y + 1, MOCHA.crust);
	write(ctx, text, x, y, color);
}

function drawHud(ctx: Ctx, game: Game, view: View) {
	rect(ctx, MOCHA.crust, 0, 0, FIELD.width, HUD_HEIGHT);
	write(ctx, String(game.score).padStart(6, '0'), 6, 5, MOCHA.text);
	const combo = comboOf(game);
	if (combo > 1) write(ctx, `X${combo}`, 48, 5, MOCHA.peach);
	write(ctx, `BEST ${Math.max(view.best, game.score)}`, 6, 14, MOCHA.overlay);
	for (let life = 0; life < game.lives; life++) {
		rect(ctx, MOCHA.yellow, 106 + life * 8, 5, 3, 5);
		rect(ctx, MOCHA.yellow, 105 + life * 8, 6, 5, 3);
	}
	write(ctx, `L${game.loop * LEVELS.length + game.levelIndex + 1}`, 105, 14, MOCHA.subtext);
}

/** Room for a finger below the Cloud, with a hint at what to do. */
function drawGround(ctx: Ctx, { phase, powerUp }: Game, { time, touch }: View) {
	const { top, height } = GROUND;
	rect(ctx, MOCHA.crust, 0, top, FIELD.width, height);
	rect(ctx, MOCHA.surface, 0, top, FIELD.width, 1);
	if (phase === 'over') return;

	const waiting = phase === 'ready';
	const middle = top + height / 2;
	const sway = waiting ? Math.round(Math.sin(time * 4)) : 0;
	for (let i = 0; i < 5; i++) {
		const color = waiting ? MOCHA.yellow : MOCHA.overlay;
		rect(ctx, color, 8 + i - sway, middle - i, 1, 2 * i + 1);
		rect(ctx, color, FIELD.width - 9 - i + sway, middle - i, 1, 2 * i + 1);
	}
	if (powerUp) {
		const { hint, color } = POWER[powerUp.kind];
		const left = Math.round((FIELD.width - textWidth(hint) - 16) / 2);
		drawPowerUp(ctx, { kind: powerUp.kind, x: left + 5, y: middle - 1 }, 0);
		write(ctx, hint, left + 16, middle - 2, color);
	} else if (waiting) {
		const hint = touch ? 'DRAG HERE TO MOVE' : 'MOUSE OR ARROW KEYS';
		write(ctx, hint, Math.round((FIELD.width - textWidth(hint)) / 2), middle - 2, MOCHA.subtext);
	}
}

const STARS = Array.from({ length: 34 }, (_, i) => ({
	x: (i * 73 + 19) % FIELD.width,
	y: (i * 47 + 11) % (FIELD.height - 30),
	pace: 1 + (i % 4)
}));

function drawSky(ctx: Ctx, { clear, time }: View) {
	const bands = 9;
	const height = FIELD.height / bands;
	const color = (band: number) =>
		mix(
			mix(MOCHA.crust, MOCHA.surface, band / bands),
			mix(MOCHA.blue, MOCHA.sky, band / bands),
			clear * (0.3 + (0.3 * band) / bands)
		);
	for (let band = 0; band < bands; band++) {
		rect(ctx, color(band), 0, band * height, FIELD.width, height);
		// Every other pixel of the seam belongs to the band above.
		if (band)
			for (let x = 0; x < FIELD.width; x += 2) rect(ctx, color(band - 1), x, band * height, 1, 1);
	}
	for (const { x, y, pace } of STARS) {
		const glow = (0.45 + 0.25 * Math.sin(time * pace + x)) * (1 - clear);
		if (glow > 0.05) {
			ctx.globalAlpha = glow;
			rect(ctx, MOCHA.lavender, x, y, 1, 1);
		}
	}
	ctx.globalAlpha = 1;
}

function drawBrick(ctx: Ctx, brick: PlacedBrick, levelIndex: number) {
	const { x, y } = brickBox(brick);
	if (brick.kind === 'mist') {
		// A soft puff, with two bumps on top.
		const color = mistColor(levelIndex, brick.row);
		const light = mix(color, MOCHA.rosewater, 0.55);
		rect(ctx, mix(color, MOCHA.base, 0.35), x + 1, y + 3, 17, 6);
		rect(ctx, color, x, y + 3, 19, 4);
		rect(ctx, color, x + 1, y + 2, 17, 6);
		rect(ctx, color, x + 2, y + 1, 7, 1);
		rect(ctx, color, x + 11, y + 1, 5, 1);
		rect(ctx, color, x + 3, y, 5, 1);
		rect(ctx, light, x + 3, y + 1, 5, 1);
		rect(ctx, light, x + 2, y + 3, 2, 1);
	} else if (brick.kind === 'storm') {
		// A hard-edged slab with a bolt in it, split down the middle once it has been hit.
		const cracked = brick.hits === 1;
		const color = mix(MOCHA.overlay, MOCHA.lavender, cracked ? 0 : 0.25);
		rect(ctx, mix(color, MOCHA.crust, 0.5), x, y, 19, 9);
		rect(ctx, color, x, y, 18, 8);
		rect(ctx, mix(color, MOCHA.rosewater, 0.35), x, y, 18, 1);
		if (cracked) {
			for (let i = 0; i < 9; i++) rect(ctx, MOCHA.crust, x + 8 + (i % 3), y + i, 2, 1);
			rect(ctx, MOCHA.crust, x + 3, y + 5, 5, 1);
			rect(ctx, MOCHA.crust, x + 11, y + 3, 4, 1);
		} else {
			rect(ctx, MOCHA.yellow, x + 9, y + 1, 2, 2);
			rect(ctx, MOCHA.yellow, x + 7, y + 3, 4, 2);
			rect(ctx, MOCHA.yellow, x + 7, y + 5, 2, 2);
		}
	} else {
		// Two solar panels on a body.
		for (const panel of [x, x + 12]) {
			rect(ctx, MOCHA.blue, panel, y + 1, 7, 7);
			rect(ctx, MOCHA.crust, panel + 3, y + 1, 1, 7);
			rect(ctx, MOCHA.crust, panel, y + 4, 7, 1);
		}
		rect(ctx, MOCHA.text, x + 7, y, 5, 9);
		rect(ctx, MOCHA.overlay, x + 7, y + 7, 5, 2);
		rect(ctx, MOCHA.red, x + 9, y + 2, 1, 3);
	}
}

function drawCloud(ctx: Ctx, game: Game) {
	const width = cloudWidth(game);
	const x = Math.round(game.cloudX - width / 2);
	const y = CLOUD_Y;
	rect(ctx, MOCHA.lavender, x + 1, y + 2, width - 2, CLOUD_HEIGHT - 1);
	rect(ctx, MOCHA.text, x, y + 2, width, 4);
	rect(ctx, MOCHA.text, x + 2, y + 1, width - 4, 1);
	for (const [bump, size] of [
		[0.12, 0.24],
		[0.42, 0.3],
		[0.76, 0.14]
	] as const) {
		rect(ctx, MOCHA.text, x + width * bump, y, Math.round(width * size), 2);
		rect(ctx, MOCHA.rosewater, x + width * bump + 1, y, Math.round(width * size) - 2, 1);
	}
	for (const [bump, size] of [
		[0.2, 6],
		[0.45, 9],
		[0.75, 6]
	] as const)
		rect(ctx, MOCHA.lavender, x + width * bump, y + 5, size, 1);
	// What is left of the effects.
	const left = (seconds: number) => Math.ceil((width * seconds) / EFFECT_SECONDS);
	if (game.wideFor) rect(ctx, POWER.wide.color, x, y + 10, left(game.wideFor), 1);
	if (game.slowFor) rect(ctx, POWER.slow.color, x, y + 12, left(game.slowFor), 1);
}

function drawSun(ctx: Ctx, x: number, y: number) {
	const [left, top] = [Math.round(x) - 3, Math.round(y) - 3];
	rect(ctx, MOCHA.peach, left + 2, top, 3, 7);
	rect(ctx, MOCHA.peach, left, top + 2, 7, 3);
	rect(ctx, MOCHA.peach, left + 1, top + 1, 5, 5);
	rect(ctx, MOCHA.yellow, left + 1, top + 2, 5, 3);
	rect(ctx, MOCHA.yellow, left + 2, top + 1, 3, 5);
	rect(ctx, MOCHA.rosewater, left + 2, top + 2, 1, 1);
}

/** A balloon on a string. */
function drawPowerUp(ctx: Ctx, { kind, x, y }: NonNullable<Game['powerUp']>, time: number) {
	const { color, sign } = POWER[kind];
	const [left, top] = [Math.round(x) - 5, Math.round(y) - 6];
	rect(ctx, color, left + 2, top, 7, 11);
	rect(ctx, color, left, top + 2, 11, 7);
	rect(ctx, color, left + 1, top + 1, 9, 9);
	rect(ctx, MOCHA.text, left + 5 + Math.round(Math.sin(time * 6)), top + 12, 1, 2);
	write(ctx, sign, left + 3, top + 3, MOCHA.crust);
}

function drawTitle(ctx: Ctx) {
	const cell = 5;
	for (const [text, y] of [
		['SKY', 88],
		['BRICKS', 120]
	] as const) {
		const left = Math.round((FIELD.width - textWidth(text, cell)) / 2);
		eachPixel(text, (dx, dy, letter) => {
			const color = LETTERS[(letter + (text === 'SKY' ? 4 : 0)) % LETTERS.length]!;
			const [x, top] = [left + dx * cell, y + dy * cell];
			rect(ctx, mix(color, MOCHA.crust, 0.55), x + 1, top + 1, cell, cell);
			rect(ctx, color, x, top, cell, cell);
			rect(ctx, mix(color, MOCHA.rosewater, 0.5), x, top, cell - 1, 1);
		});
	}
}

function drawMessage(ctx: Ctx, game: Game, { paused, title, time }: View) {
	const blink = time % 1.2 < 0.8;
	if (paused) {
		ctx.globalAlpha = 0.7;
		rect(ctx, MOCHA.crust, 0, 0, FIELD.width, FIELD.height);
		ctx.globalAlpha = 1;
		writeCentred(ctx, 'PAUSED', 122, MOCHA.text);
		writeCentred(ctx, 'TAP OR PRESS SPACE', 138, MOCHA.subtext);
	} else if (game.phase === 'cleared') {
		writeCentred(ctx, 'BLUE SKY', 124, MOCHA.yellow);
		writeCentred(ctx, `+${clearBonus(game)}`, 138, MOCHA.text);
	} else if (game.phase === 'ready') {
		if (!title) writeCentred(ctx, LEVELS[game.levelIndex]!.name.toUpperCase(), 128, MOCHA.yellow);
		if (blink) writeCentred(ctx, 'TAP OR PRESS SPACE', title ? 158 : 144, MOCHA.text);
	}
}
