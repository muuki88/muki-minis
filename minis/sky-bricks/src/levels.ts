export const COLUMNS = 10;
const MAX_ROWS = 10;

export type BrickKind = 'mist' | 'storm' | 'satellite';

/** One layer of the atmosphere. Each character of `rows` is a Brick, see `BRICKS`. */
export type Level = { name: string; speed: number; rows: string[] };

export type PlacedBrick = { column: number; row: number; kind: BrickKind; hits: number };

/** What the characters in a Level stand for. `.` is open sky. */
const BRICKS: Record<string, { kind: BrickKind; hits: number }> = {
	m: { kind: 'mist', hits: 1 },
	s: { kind: 'storm', hits: 2 },
	o: { kind: 'satellite', hits: Infinity }
};

export const LEVELS: Level[] = [
	{
		name: 'Ground Fog',
		speed: 0.9,
		rows: ['..........', 'mmm....mmm', 'mmmmmmmmmm', '..mmmmmm..', 'mmmm..mmmm']
	},
	{
		name: 'Troposphere',
		speed: 0.95,
		rows: ['...mmm....', '..mmmmm...', '.msssssmm.', '..........', '.m..m..m..', '..m..m..m.']
	},
	{
		name: 'Cloud Tops',
		speed: 1,
		rows: ['.m......m.', 'mmm....mmm', 'msmm..mmsm', '.mmmmmmmm.', '...mssm...', '....mm....']
	},
	{
		name: 'Stratosphere',
		speed: 1.03,
		rows: ['mmmmmmmm..', '..........', '..ssssssss', '..........', 'mmmmmmmm..', '.....o..o.']
	},
	{
		name: 'Ozone',
		speed: 1.06,
		rows: ['..mmmmmm..', '.mm....mm.', 'ss..mm..ss', 'ss..mm..ss', '.mm....mm.', '..mo..om..']
	},
	{
		name: 'Mesosphere',
		speed: 1.1,
		rows: ['m........s', '.mm.....s.', '..smm..m..', '...smmm...', '.o..sm..o.', 'mm.....mmm']
	},
	{
		name: 'Thermosphere',
		speed: 1.13,
		rows: ['s.m.s.m.s.', 'smmmsmmms.', '.s.m.s.m.s', '..........', 'o..mmmm..o', '..mssssm..']
	},
	{
		name: 'Exosphere',
		speed: 1.16,
		rows: [
			'm..s..s..m',
			'..o.mm.o..',
			's..mssm..s',
			's..mssm..s',
			'..o.mm.o..',
			'm..s..s..m',
			'.m......m.'
		]
	}
];

export function bricksOf({ rows }: Level): PlacedBrick[] {
	return rows.flatMap((cells, row) =>
		[...cells].flatMap((cell, column) => {
			const brick = BRICKS[cell];
			return brick ? [{ column, row, ...brick }] : [];
		})
	);
}

/** Satellites never break, and a Level is clear without them. */
export const isBreakable = ({ kind }: Pick<PlacedBrick, 'kind'>) => kind !== 'satellite';

/** Why a Level cannot be played, in words for whoever wrote it. */
export function problemsOf(level: Level): string[] {
	const { speed, rows } = level;
	const problems: string[] = [];
	if (!(speed >= 0.5 && speed <= 1.5)) problems.push('speed must be from 0.5 to 1.5');
	if (rows.length > MAX_ROWS) problems.push(`at most ${MAX_ROWS} rows fit`);
	rows.forEach((cells, row) => {
		if (cells.length !== COLUMNS)
			problems.push(`row ${row + 1} is ${cells.length} wide, not ${COLUMNS}`);
		for (const cell of new Set(cells))
			if (cell !== '.' && !BRICKS[cell]) problems.push(`row ${row + 1} has an unknown "${cell}"`);
	});
	const breakable = bricksOf(level).filter(isBreakable);
	if (!breakable.length) problems.push('there is nothing to clear');
	if (problems.length) return problems;

	const reached = reachable(rows);
	for (const { column, row } of breakable)
		if (!reached.has(`${column},${row}`))
			problems.push(`row ${row + 1}, column ${column + 1} cannot be reached`);
	return problems;
}

/** The cells a Sun coming from below can get to, once everything breakable in its way is gone. */
function reachable(rows: string[]): Set<string> {
	const seen = new Set<string>();
	const next = Array.from({ length: COLUMNS }, (_, column) => [column, rows.length] as const);
	for (let cell = next.pop(); cell; cell = next.pop()) {
		const [column, row] = cell;
		const key = `${column},${row}`;
		if (column < 0 || column >= COLUMNS || row < 0 || row > rows.length) continue;
		if (seen.has(key) || rows[row]?.[column] === 'o') continue;
		seen.add(key);
		next.push([column - 1, row], [column + 1, row], [column, row - 1], [column, row + 1]);
	}
	return seen;
}
