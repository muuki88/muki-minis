/** Catppuccin Mocha, https://catppuccin.com/palette/ (MIT). */
export const MOCHA = {
	rosewater: '#f5e0dc',
	pink: '#f5c2e7',
	mauve: '#cba6f7',
	red: '#f38ba8',
	peach: '#fab387',
	yellow: '#f9e2af',
	green: '#a6e3a1',
	teal: '#94e2d5',
	sky: '#89dceb',
	sapphire: '#74c7ec',
	blue: '#89b4fa',
	lavender: '#b4befe',
	text: '#cdd6f4',
	subtext: '#a6adc8',
	overlay: '#7f849c',
	surface: '#45475a',
	base: '#1e1e2e',
	crust: '#11111b'
} as const;

/** `amount` of 0 is all `from`, 1 is all `to`. */
export function mix(from: string, to: string, amount: number): string {
	const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
	const mixed = [1, 3, 5].map((at) =>
		Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * amount)
	);
	return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}
