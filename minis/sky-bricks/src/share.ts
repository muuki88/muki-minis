import publish from '../publish.json' with { type: 'json' };
import { LEVELS } from './levels.ts';

/** Public address of the mini, from the account that publishes it: @muki.eurosky.social. */
const STORE = `https://apps.atmo.tools/app/did:plc:wk42gezpygbcnxqvfvybxd7e/${publish.rkey}`;

export type Result = { levelIndex: number; loop: number; score: number };

export function postText({ levelIndex, loop, score }: Result): string {
	const feat = loop
		? `Cleared the whole sky${loop > 1 ? ` ${loop} times` : ''}`
		: `Reached the ${LEVELS[levelIndex]!.name}`;
	const points = score.toLocaleString('en-US');
	return `${feat} in Sky Bricks ☁️ ${points} points. Can you clear the sky?\n\n${STORE}`;
}

export const composeUrl = (text: string) =>
	`https://bsky.app/intent/compose?text=${encodeURIComponent(text)}`;
