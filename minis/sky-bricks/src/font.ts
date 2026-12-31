/** A 5×5 pixel font. Each character of a glyph is one row: five pixels as a base 32 digit. */
const GLYPHS: Record<string, string> = {
	A: 'ehvhh',
	B: 'uhuhu',
	C: 'fgggf',
	D: 'uhhhu',
	E: 'vgugv',
	F: 'vgugg',
	G: 'fgjhf',
	H: 'hhvhh',
	I: 'e444e',
	J: '722ic',
	K: 'hisih',
	L: 'ggggv',
	M: 'hrlhh',
	N: 'hpljh',
	O: 'ehhhe',
	P: 'uhugg',
	Q: 'ehlid',
	R: 'uhuih',
	S: 'fge1u',
	T: 'v4444',
	U: 'hhhhe',
	V: 'hhha4',
	W: 'hhlrh',
	X: 'ha4ah',
	Y: 'ha444',
	Z: 'v248v',
	0: 'ejlpe',
	1: '4c44e',
	2: 'u1egv',
	3: 'u1e1u',
	4: 'iiv22',
	5: 'vgu1u',
	6: 'fguhe',
	7: 'v1244',
	8: 'ehehe',
	9: 'ehf1e',
	'+': '04e40',
	'-': '00e00'
};

const ADVANCE = 6;
export const textWidth = (text: string, size = 1) => (text.length * ADVANCE - 1) * size;

/** Calls `pixel` with the place of every pixel set in `text`. */
export function eachPixel(text: string, pixel: (x: number, y: number, letter: number) => void) {
	[...text].forEach((char, letter) =>
		[...(GLYPHS[char] ?? '')].forEach((digit, y) => {
			const row = parseInt(digit, 32);
			for (let x = 0; x < 5; x++) if (row & (16 >> x)) pixel(letter * ADVANCE + x, y, letter);
		})
	);
}
