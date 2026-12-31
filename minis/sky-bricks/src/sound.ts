import type { GameEvent } from './game.ts';

/** Notes as [frequency, start in seconds, length in seconds]. */
type Note = [frequency: number, at: number, length: number];
type Sound = { wave: OscillatorType; notes: Note[]; bend?: number };

const SOUNDS: Record<GameEvent, Sound> = {
	launch: { wave: 'triangle', notes: [[330, 0, 0.12]], bend: 1.6 },
	wall: { wave: 'triangle', notes: [[196, 0, 0.04]] },
	cloud: { wave: 'triangle', notes: [[294, 0, 0.07]], bend: 1.2 },
	crack: { wave: 'square', notes: [[139, 0, 0.07]], bend: 0.7 },
	clink: { wave: 'square', notes: [[1175, 0, 0.03]] },
	break: { wave: 'square', notes: [[440, 0, 0.07]] },
	power: {
		wave: 'square',
		notes: [
			[523, 0, 0.07],
			[784, 0.07, 0.07],
			[988, 0.14, 0.12]
		]
	},
	lose: { wave: 'triangle', notes: [[330, 0, 0.45]], bend: 0.35 },
	over: {
		wave: 'triangle',
		notes: [
			[330, 0, 0.2],
			[262, 0.2, 0.2],
			[175, 0.4, 0.5]
		]
	},
	clear: {
		wave: 'square',
		notes: [
			[392, 0, 0.1],
			[494, 0.1, 0.1],
			[659, 0.2, 0.1],
			[740, 0.3, 0.3]
		]
	}
};

let context: AudioContext | undefined;
let out: GainNode;

/** Browsers only let sound start on a press: call this from one. */
export function unlock() {
	if (!context) {
		context = new AudioContext();
		out = context.createGain();
		out.gain.value = 0.06;
		out.connect(context.destination);
	}
	if (context.state === 'suspended') void context.resume();
}

/** Breaking a Brick sounds a semitone higher for each one broken since the Cloud. */
export function play(event: GameEvent, bricksSinceCloud = 0) {
	if (context?.state !== 'running') return;
	const { wave, notes, bend = 1 } = SOUNDS[event];
	const pitch = event === 'break' ? 2 ** (Math.min(bricksSinceCloud, 18) / 12) : 1;
	for (const [frequency, at, length] of notes) {
		const start = context.currentTime + at;
		const oscillator = context.createOscillator();
		const gain = context.createGain();
		oscillator.type = wave;
		oscillator.frequency.setValueAtTime(frequency * pitch, start);
		oscillator.frequency.exponentialRampToValueAtTime(frequency * pitch * bend, start + length);
		gain.gain.setValueAtTime(1, start);
		gain.gain.exponentialRampToValueAtTime(0.01, start + length);
		oscillator.connect(gain).connect(out);
		oscillator.start(start);
		oscillator.stop(start + length);
	}
}
