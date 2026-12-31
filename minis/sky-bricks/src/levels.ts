export const COLUMNS = 12;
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
		// prettier-ignore
		rows: [
			'............',
			'mmm......mmm',
			'mmmmmmmmmmmm',
			'..mmmmmmmm..',
			'mmmmm..mmmmm',
			'..mmm..mmm..'
		]
	},
	{
		name: 'Troposphere',
		speed: 0.95,
		// prettier-ignore
		rows: [
			'....mmmm....',
			'..mmmmmmmm..',
			'.mmmmmmmmmm.',
			'.ssssssssss.',
			'............',
			'..m..m..m..m',
			'.m..m..m..m.'
		]
	},
	{
		name: 'Cloud Tops',
		speed: 1,
		// prettier-ignore
		rows: [
			'.mm......mm.',
			'mmmm....mmmm',
			'mssm....mssm',
			'mmmmmmmmmmmm',
			'..mmmssmmm..',
			'....mmmm....',
			'.....mm.....'
		]
	},
	{
		name: 'Stratosphere',
		speed: 1.03,
		// prettier-ignore
		rows: [
			'mmmmmmmmmm..',
			'............',
			'..ssssssssss',
			'............',
			'mmmmmmmmmm..',
			'............',
			'..mmmmmmmmmm',
			'...o....o...'
		]
	},
	{
		name: 'Ozone',
		speed: 1.06,
		// prettier-ignore
		rows: [
			'...mmmmmm...',
			'.mmm....mmm.',
			'mss..mm..ssm',
			'mss.mmmm.ssm',
			'mss..mm..ssm',
			'.mmm....mmm.',
			'...mmoomm...'
		]
	},
	{
		name: 'Mesosphere',
		speed: 1.1,
		// prettier-ignore
		rows: [
			'mm........ss',
			'.mmm....ss..',
			'..mmmm.mm...',
			'...ssmmm....',
			'.o..smmm..o.',
			'......mmmm..',
			'mmm....mmmmm'
		]
	},
	{
		name: 'Thermosphere',
		speed: 1.13,
		// prettier-ignore
		rows: [
			's..m..s..m..',
			'sm.mm.sm.mm.',
			'.sm.mm.sm.mm',
			'..s..m..s..m',
			'............',
			'o.mmmmmmmm.o',
			'..mssssssm..'
		]
	},
	{
		name: 'Exosphere',
		speed: 1.16,
		// prettier-ignore
		rows: [
			'm...s..s...m',
			'..o..mm..o..',
			'.s..mssm..s.',
			's..mssssm..s',
			's..mssssm..s',
			'.s..mssm..s.',
			'..o..mm..o..',
			'm...s..s...m'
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
