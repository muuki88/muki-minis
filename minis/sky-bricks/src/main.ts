import { draw, mistColor, type Puff } from './draw.ts';
import { FIELD, brickBox, launch, newGame, nextLevel, step, type GameEvent } from './game.ts';
import { LEVELS, bricksOf, isBreakable, type PlacedBrick } from './levels.ts';
import { MOCHA } from './palette.ts';
import { composeUrl, postText } from './share.ts';
import { play, unlock } from './sound.ts';

const CLEARED_SECONDS = 1.8;
/** Keeps a press meant for the game from starting the next Run unseen. */
const OVER_SECONDS = 0.8;
/** A host may leave a link request unanswered. */
const ANSWER_SECONDS = 4;

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = find<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;
const muteButton = find('#mute');
const pauseButton = find('#pause');
const overPanel = find('#over');
const fallback = find('#fallback');
const postField = find<HTMLTextAreaElement>('#text');
const copyButton = find('#copy');
const coarse = matchMedia('(pointer: coarse)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let game = newGame();
let best = Number(recall('best')) || 0;
/** What the best score is the best of: a host that keeps storage remembers earlier Sessions. */
const bestOf = best ? '' : ' this session';
let muted = recall('muted') === 'yes';
let paused = false;
let title = true;
let clear = 0;
let phaseFor = 0;
let puffs: Puff[] = [];
let cloudX: number | undefined;
const held = new Set<string>();

// Most hosts wipe storage when the mini closes, and some refuse it.
function recall(key: string) {
	try {
		return localStorage.getItem(`sky-bricks:${key}`);
	} catch {
		return null;
	}
}
function remember(key: string, value: string) {
	try {
		localStorage.setItem(`sky-bricks:${key}`, value);
	} catch {
		// It is kept for this session all the same.
	}
}

/** The one press of the game: launches, resumes, or starts over. */
function press() {
	if (paused) setPaused(false);
	else if (game.phase === 'ready') {
		title = false;
		heard(launch(game));
	} else if (game.phase === 'over' && phaseFor > OVER_SECONDS) restart();
}

function restart() {
	game = newGame();
	clear = 0;
	overPanel.hidden = true;
	announce();
}

function setPaused(value: boolean) {
	if (game.phase === 'over') value = false;
	paused = value;
	pauseButton.ariaPressed = String(paused);
	pauseButton.ariaLabel = paused ? 'Resume' : 'Pause';
	announce();
}

function setMuted(value: boolean) {
	muted = value;
	muteButton.ariaPressed = String(muted);
	remember('muted', muted ? 'yes' : 'no');
}

function announce() {
	const { name } = LEVELS[game.levelIndex]!;
	const lives = `${game.lives} ${game.lives === 1 ? 'life' : 'lives'}`;
	find('#status').textContent = paused
		? 'Paused. Press Space to go on.'
		: game.phase === 'ready'
			? `${name}. ${lives}, ${game.score} points. Press Space to launch, arrow keys to move.`
			: game.phase === 'cleared'
				? `${name} is clear.`
				: '';
}

function heard(events: GameEvent[]) {
	if (!muted) for (const event of new Set(events)) play(event, game.bricksSinceCloud);
}

function finish() {
	const { score } = game;
	const record = score > best;
	best = Math.max(best, score);
	if (record) remember('best', String(best));
	find('#score').textContent = `${score.toLocaleString('en-US')} points`;
	find('#best').textContent = record
		? `New best${bestOf}!`
		: `Best${bestOf}: ${best.toLocaleString('en-US')}`;
	fallback.hidden = true;
	copyButton.textContent = 'Copy text';
	overPanel.hidden = false;
}

async function post() {
	const run = game;
	const text = postText(run);
	const offerText = () => {
		if (game !== run) return;
		postField.value = text;
		fallback.hidden = false;
	};
	const unanswered = setTimeout(offerText, ANSWER_SECONDS * 1000);
	let opened = false;
	try {
		// Served by the tile's host, which asks the player before it opens anything.
		const link = '/.well-known/web-tiles/link.js';
		const { openLink } = await import(/* @vite-ignore */ link);
		({ opened } = await openLink(composeUrl(text)));
	} catch {
		// This host opens no links.
	}
	clearTimeout(unanswered);
	if (opened) fallback.hidden = true;
	else offerText();
}

function copy() {
	postField.select();
	// The clipboard API is refused in a tile; this works on a press.
	copyButton.textContent = document.execCommand('copy') ? 'Copied' : 'Select and copy it';
}

function burst(brick: PlacedBrick) {
	const box = brickBox(brick);
	const color = brick.kind === 'mist' ? mistColor(game.levelIndex, brick.row) : MOCHA.lavender;
	for (let i = 0; i < 9; i++)
		puffs.push({
			x: box.x + Math.random() * box.width,
			y: box.y + Math.random() * box.height,
			dx: (Math.random() - 0.5) * 70,
			dy: (Math.random() - 0.7) * 50,
			left: 0.3 + Math.random() * 0.3,
			color
		});
}

function advance(seconds: number) {
	phaseFor += seconds;
	const { bricks, phase } = game;
	const has = (...keys: string[]) => keys.some((key) => held.has(key));
	const direction = (Number(has('arrowright', 'd')) - Number(has('arrowleft', 'a'))) as -1 | 0 | 1;
	const events = step(game, seconds, { direction, cloudX });
	cloudX = undefined;
	if (!calm.matches && events.includes('break'))
		for (const brick of bricks) if (!game.bricks.includes(brick)) burst(brick);
	puffs = puffs.filter((puff) => (puff.left -= seconds) > 0);
	for (const puff of puffs) {
		puff.x += puff.dx * seconds;
		puff.y += puff.dy * seconds;
		puff.dy += 90 * seconds;
	}
	heard(events);

	const breakable = (list: PlacedBrick[]) => list.filter(isBreakable).length;
	const target = 1 - breakable(game.bricks) / breakable(bricksOf(LEVELS[game.levelIndex]!));
	clear += (target - clear) * Math.min(1, seconds * 3);

	if (phase === 'cleared' && phaseFor > CLEARED_SECONDS) nextLevel(game);
	if (game.phase !== phase) {
		phaseFor = 0;
		// It was put down for what is over now, so lifting it asks for nothing.
		if (finger) finger.tap = false;
		if (game.phase === 'over') finish();
		announce();
	}
}

let last = performance.now();
function frame(now: number) {
	const seconds = Math.min(0.05, Math.max(0, now - last) / 1000);
	last = now;
	if (!paused) advance(seconds);
	const time = calm.matches ? 0 : now / 1000;
	draw(ctx, game, { time, best, clear, puffs, title, paused, touch: coarse.matches });
	requestAnimationFrame(frame);
}

// A mouse is followed as it is. A finger moves the Cloud from wherever it is put down.
let finger: { id: number; x: number; moved: number; tap: boolean } | undefined;
const scale = () => FIELD.width / canvas.getBoundingClientRect().width;
const onControl = (event: Event) => (event.target as Element).closest?.('button, #over');

addEventListener('pointerdown', (event) => {
	unlock();
	if (onControl(event) || finger || event.button) return;
	finger = { id: event.pointerId, x: event.clientX, moved: 0, tap: true };
});
addEventListener('pointermove', (event) => {
	if (paused) return;
	if (event.pointerType === 'mouse')
		cloudX = (event.clientX - canvas.getBoundingClientRect().left) * scale();
	else if (finger?.id === event.pointerId)
		cloudX = (cloudX ?? game.cloudX) + (event.clientX - finger.x) * scale();
	if (finger?.id === event.pointerId) {
		finger.moved += Math.abs(event.clientX - finger.x);
		finger.x = event.clientX;
		if (event.pointerType !== 'mouse' && finger.moved >= 10) finger.tap = false;
	}
});
addEventListener('pointerup', (event) => {
	unlock();
	if (finger?.id !== event.pointerId) return;
	const { tap } = finger;
	finger = undefined;
	if (tap) press();
});
addEventListener('pointercancel', () => (finger = undefined));

addEventListener('keydown', (event) => {
	if (event.ctrlKey || event.metaKey || event.altKey) return;
	const key = event.key.toLowerCase();
	const control = onControl(event);
	unlock();
	if (key === ' ' || key === 'enter') {
		if (control) return;
		if (!event.repeat) press();
	} else if (key === 'p' && !event.repeat) setPaused(!paused);
	else if (key === 'm' && !event.repeat) setMuted(!muted);
	else if (['arrowleft', 'arrowright', 'a', 'd'].includes(key) && !control?.matches('#over'))
		held.add(key);
	else return;
	event.preventDefault();
});
addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));

function rest() {
	held.clear();
	finger = undefined;
	if (game.phase === 'playing') setPaused(true);
}
addEventListener('blur', rest);
document.addEventListener('visibilitychange', () => document.hidden && rest());

muteButton.addEventListener('click', () => setMuted(!muted));
pauseButton.addEventListener('click', () => setPaused(!paused));
// A clicked button keeps the focus, and Space would press it again instead of launching.
for (const button of [muteButton, pauseButton])
	button.addEventListener('click', (event) => event.detail && button.blur());
find('#again').addEventListener('click', restart);
find('#post').addEventListener('click', post);
copyButton.addEventListener('click', copy);

setMuted(muted);
announce();
requestAnimationFrame(frame);
