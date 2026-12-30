export const CHARACTERS = ['cat', 'duck', 'potato', 'toaster', 'ghost'] as const;
export type Character = (typeof CHARACTERS)[number];

/** Two colours for the sunburst behind the character. */
export const PALETTES = [
	['#e63946', '#b81f2d'],
	['#2a9d8f', '#1f7a6f'],
	['#3a6ff0', '#2650bd'],
	['#f28e1c', '#cc7110'],
	['#8a4fd3', '#6a35ad'],
	['#e0529c', '#b8377b']
] as const;

// Any top has to work with any bottom.
export const TOPS = [
	'When the build passes on the first try',
	'Someone says "quick question"',
	'When the meeting could have been an email',
	'Opens fridge for the fifth time',
	'Me at 3 am for no reason',
	'When autocorrect picks violence',
	'Tells everyone "I am on my way"',
	'When the free trial ends today',
	'Reads the terms and conditions',
	'When you wave at the wrong person',
	'Buys a plant. Gives it a name',
	'When they say "no offense, but"',
	'Deploys on a Friday',
	'When the group chat goes quiet',
	'Forty tabs open',
	'When the recipe says "season to taste"'
] as const;

export const BOTTOMS = [
	'I trust nothing',
	'This is my life now',
	'Pretends to be furniture',
	'Bold strategy',
	'And that is why I have trust issues',
	'Emotionally, I am soup',
	'Nobody saw that',
	'We do not talk about it',
	'Honestly? Iconic',
	'My disappointment is on schedule',
	'10 out of 10, never again',
	'I was not trained for this',
	'Regret has entered the chat',
	'Still counts as cardio',
	'Everything is fine',
	'Walks away slowly'
] as const;

export type Meme = {
	character: Character;
	palette: (typeof PALETTES)[number];
	top: string;
	bottom: string;
};

/** A random meme that shares nothing with the one before it. */
export function randomMeme(previous?: Meme, random: () => number = Math.random): Meme {
	const pick = <T>(from: readonly T[], not?: T): T => {
		const options = from.filter((option) => option !== not);
		return options[Math.floor(random() * options.length)]!;
	};
	return {
		character: pick(CHARACTERS, previous?.character),
		palette: pick(PALETTES, previous?.palette),
		top: pick(TOPS, previous?.top),
		bottom: pick(BOTTOMS, previous?.bottom)
	};
}

/** Breaks text into the lines that fit `width`, by whatever `measure` says a line takes. */
export function wrap(text: string, width: number, measure: (line: string) => number): string[] {
	const lines: string[] = [];
	for (const word of text.split(' ')) {
		const last = lines.at(-1);
		if (last !== undefined && measure(`${last} ${word}`) <= width)
			lines[lines.length - 1] = `${last} ${word}`;
		else lines.push(word);
	}
	return lines;
}
