import { wrap, type Character, type Meme } from './meme.ts';

type Ctx = CanvasRenderingContext2D;
export const SIZE = 800;
const INK = '#1b1b1f';

function shape(ctx: Ctx, fill: string, path: (ctx: Ctx) => void, line = 10) {
	ctx.beginPath();
	path(ctx);
	ctx.fillStyle = fill;
	ctx.fill();
	if (!line) return;
	ctx.lineWidth = line;
	ctx.strokeStyle = INK;
	ctx.stroke();
}
function stroke(ctx: Ctx, path: (ctx: Ctx) => void, width = 10) {
	ctx.beginPath();
	path(ctx);
	ctx.lineWidth = width;
	ctx.strokeStyle = INK;
	ctx.stroke();
}
const oval =
	(x: number, y: number, rx: number, ry: number, turn = 0) =>
	(ctx: Ctx) =>
		ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);

/** Half-closed eyes looking sideways: the face of every character here. */
function eyes(ctx: Ctx, y: number, gap: number, radius: number, lid: string, look = 0.35) {
	for (const x of [400 - gap, 400 + gap]) {
		shape(ctx, '#fff', oval(x, y, radius, radius));
		shape(ctx, INK, oval(x + radius * look, y + radius * 0.25, radius * 0.4, radius * 0.4), 0);
		shape(ctx, lid, (c) => {
			c.arc(x, y, radius, Math.PI, 0);
			c.closePath();
		});
	}
}

const draw: Record<Character, (ctx: Ctx) => void> = {
	cat(ctx) {
		const fur = '#f4a259';
		shape(ctx, fur, (c) => {
			c.moveTo(200, 850);
			c.bezierCurveTo(200, 620, 300, 560, 400, 560);
			c.bezierCurveTo(500, 560, 600, 620, 600, 850);
		});
		for (const side of [-1, 1])
			shape(ctx, fur, (c) => {
				c.moveTo(400 + side * 190, 400);
				c.lineTo(400 + side * 185, 215);
				c.lineTo(400 + side * 60, 300);
			});
		shape(ctx, fur, oval(400, 430, 205, 165));
		for (const x of [360, 400, 440])
			stroke(ctx, (c) => {
				c.moveTo(x, 285);
				c.lineTo(x, 325);
			});
		eyes(ctx, 415, 80, 46, fur);
		shape(ctx, '#e76f7a', (c) => {
			c.moveTo(380, 480);
			c.lineTo(420, 480);
			c.lineTo(400, 500);
			c.closePath();
		});
		stroke(ctx, (c) => {
			c.moveTo(350, 535);
			c.quadraticCurveTo(400, 505, 450, 535);
		});
		for (const side of [-1, 1])
			for (const dy of [-12, 18])
				stroke(
					ctx,
					(c) => {
						c.moveTo(400 + side * 130, 490 + dy * 0.4);
						c.lineTo(400 + side * 265, 485 + dy);
					},
					6
				);
	},
	duck(ctx) {
		const down = '#ffe066';
		shape(ctx, down, oval(400, 720, 220, 170));
		shape(ctx, down, oval(400, 420, 165, 170));
		stroke(ctx, (c) => {
			c.moveTo(385, 255);
			c.quadraticCurveTo(370, 205, 420, 200);
			c.moveTo(405, 252);
			c.quadraticCurveTo(415, 220, 450, 225);
		});
		eyes(ctx, 390, 68, 42, down, -0.3);
		shape(ctx, '#f28e1c', oval(400, 490, 105, 38));
		stroke(ctx, (c) => {
			c.moveTo(300, 490);
			c.quadraticCurveTo(400, 515, 500, 480);
		});
	},
	potato(ctx) {
		const skin = '#c99a5b';
		shape(ctx, skin, (c) => {
			c.moveTo(395, 235);
			c.bezierCurveTo(560, 215, 625, 380, 600, 520);
			c.bezierCurveTo(585, 690, 470, 735, 370, 715);
			c.bezierCurveTo(215, 690, 170, 540, 205, 420);
			c.bezierCurveTo(225, 310, 290, 245, 395, 235);
		});
		for (const [x, y] of [
			[290, 330],
			[530, 600],
			[270, 590],
			[500, 300],
			[430, 660]
		] as const)
			shape(ctx, '#96692f', oval(x, y, 13, 8, 0.4), 0);
		eyes(ctx, 430, 75, 48, skin);
		stroke(ctx, (c) => {
			c.moveTo(345, 555);
			c.quadraticCurveTo(410, 575, 470, 530);
		});
	},
	toaster(ctx) {
		for (const x of [290, 420]) shape(ctx, '#e0a458', (c) => c.roundRect(x, 235, 95, 170, 30));
		shape(ctx, '#c9d1d9', (c) => c.roundRect(170, 320, 460, 340, 60));
		shape(ctx, '#8d99a6', (c) => c.roundRect(630, 420, 45, 60, 8));
		shape(ctx, '#8d99a6', (c) => c.roundRect(215, 660, 60, 35, 6));
		shape(ctx, '#8d99a6', (c) => c.roundRect(525, 660, 60, 35, 6));
		eyes(ctx, 450, 85, 50, '#aab4be');
		stroke(ctx, (c) => {
			c.moveTo(340, 575);
			c.lineTo(460, 575);
		});
	},
	ghost(ctx) {
		const sheet = '#f3f1ff';
		shape(ctx, sheet, (c) => {
			c.moveTo(220, 710);
			c.lineTo(220, 420);
			c.bezierCurveTo(220, 170, 580, 170, 580, 420);
			c.lineTo(580, 710);
			for (let i = 0; i < 4; i++)
				c.quadraticCurveTo(580 - i * 90 - 45, i % 2 ? 740 : 650, 580 - (i + 1) * 90, 710);
			c.closePath();
		});
		eyes(ctx, 405, 72, 46, sheet, -0.2);
		shape(ctx, INK, oval(400, 515, 24, 34), 0);
		for (const x of [285, 515]) shape(ctx, '#ffb3c7', oval(x, 480, 28, 16), 0);
	}
};

function sunburst(ctx: Ctx, [light, dark]: Meme['palette']) {
	ctx.fillStyle = light;
	ctx.fillRect(0, 0, SIZE, SIZE);
	ctx.fillStyle = dark;
	const rays = 12;
	for (let i = 0; i < rays; i++) {
		const from = ((i * 2) / (rays * 2)) * Math.PI * 2;
		ctx.beginPath();
		ctx.moveTo(400, 450);
		ctx.arc(400, 450, SIZE, from, from + Math.PI / rays);
		ctx.fill();
	}
}

function caption(ctx: Ctx, text: string, where: 'top' | 'bottom') {
	const width = SIZE - 60;
	let size = 84;
	let lines: string[];
	const measure = (line: string) => ctx.measureText(line).width;
	// Two lines at most, so that the text stays off the face.
	do {
		size -= 4;
		ctx.font = `900 ${size}px Impact, Haettenschweiler, "Arial Narrow Bold", "Arial Black", sans-serif`;
		lines = wrap(text.toUpperCase(), width, measure);
	} while (size > 32 && (lines.length > 2 || lines.some((line) => measure(line) > width)));

	// Narrowed for as long as it takes no more lines, so that no word is left alone on the last one.
	for (let narrow = width - 20; narrow > 0; narrow -= 20) {
		const tighter = wrap(text.toUpperCase(), narrow, measure);
		if (tighter.length > lines.length || tighter.some((line) => measure(line) > narrow)) break;
		lines = tighter;
	}

	ctx.textAlign = 'center';
	ctx.textBaseline = 'alphabetic';
	ctx.lineWidth = size / 6;
	ctx.strokeStyle = '#000';
	ctx.fillStyle = '#fff';
	const step = size * 1.08;
	const first = where === 'top' ? 24 + size * 0.88 : SIZE - 32 - step * (lines.length - 1);
	lines.forEach((line, i) => {
		ctx.strokeText(line, SIZE / 2, first + i * step);
		ctx.fillText(line, SIZE / 2, first + i * step);
	});
}

export function drawMeme(ctx: Ctx, meme: Meme) {
	ctx.lineJoin = ctx.lineCap = 'round';
	sunburst(ctx, meme.palette);
	draw[meme.character](ctx);
	caption(ctx, meme.top, 'top');
	caption(ctx, meme.bottom, 'bottom');
}
