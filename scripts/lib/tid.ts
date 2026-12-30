const ALPHABET = '234567abcdefghijklmnopqrstuvwxyz';

/** A new AT Protocol record key: microseconds and a random clock id, in sortable base32. */
export function tid(now = Date.now()): string {
	let value = ((BigInt(now) * 1000n) << 10n) | BigInt(Math.floor(Math.random() * 1024));
	let out = '';
	for (let i = 0; i < 13; i++) {
		out = ALPHABET[Number(value & 31n)] + out;
		value >>= 5n;
	}
	return out;
}
