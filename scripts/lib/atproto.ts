import { encode } from '@atcute/cbor';
import { CODEC_DCBOR, CODEC_RAW, create, toString } from '@atcute/cid';
import type { BuiltMini, Manifest } from './minis.ts';

const COLLECTION = 'ing.dasl.masl';

type Blob = { $type: 'blob'; ref: { $link: string }; mimeType: string; size: number };
type Tile = Manifest & { resources: Record<string, { src: Blob; 'content-type': string }> };
type TileRecord = { $type: string; cid: string; tile: Tile; createdAt: string };

/** A signed-in account, and a way to call its own server. */
export type Session = {
	did: string;
	call: (method: string, init?: RequestInit) => Promise<Response>;
};

class XrpcError extends Error {
	readonly code: string | undefined;
	constructor(method: string, status: number, code?: string, message?: string) {
		super([`${method} failed (${status})`, code, message].filter(Boolean).join(': '));
		this.code = code;
	}
}

async function answer<T>(method: string, response: Response): Promise<T> {
	const body = await response.json().catch(() => ({}));
	if (!response.ok) throw new XrpcError(method, response.status, body.error, body.message);
	return body as T;
}

const asJson = (body: unknown): RequestInit => ({
	method: 'POST',
	headers: { 'content-type': 'application/json' },
	body: JSON.stringify(body)
});

async function resolveIdentity(identifier: string): Promise<{ did: string; pds: string }> {
	const handle = identifier.startsWith('did:') ? undefined : identifier.replace(/^@/, '');
	let did = identifier;
	if (handle) {
		const method = 'com.atproto.identity.resolveHandle';
		const url = `https://public.api.bsky.app/xrpc/${method}?${new URLSearchParams({ handle })}`;
		({ did } = await answer<{ did: string }>(method, await fetch(url)));
	}
	const web = /^did:web:([a-z0-9.-]+)$/i.exec(did);
	if (!web && !/^did:plc:[a-z2-7]{24}$/.test(did)) throw new Error(`Not a supported DID: ${did}`);
	const document = await answer<{
		alsoKnownAs?: string[];
		service?: { id: string; serviceEndpoint: string }[];
	}>(
		'DID lookup',
		await fetch(web ? `https://${web[1]}/.well-known/did.json` : `https://plc.directory/${did}`)
	);
	if (handle && !document.alsoKnownAs?.includes(`at://${handle.toLowerCase()}`))
		throw new Error(`${did} does not claim the handle ${handle}.`);
	const pds = document.service?.find(({ id }) => id.endsWith('#atproto_pds'))?.serviceEndpoint;
	// This is where the password goes.
	if (!pds?.startsWith('https://')) throw new Error(`${did} names no https account server.`);
	return { did, pds: new URL(pds).origin };
}

export async function signIn(identifier: string, password: string): Promise<Session> {
	const { did, pds } = await resolveIdentity(identifier);
	const method = 'com.atproto.server.createSession';
	const session = await answer<{ did: string; accessJwt: string }>(
		method,
		await fetch(`${pds}/xrpc/${method}`, asJson({ identifier: did, password }))
	);
	if (session.did !== did) throw new Error(`Signed in as ${session.did}, not ${did}.`);
	return {
		did,
		call: (path, init = {}) => {
			const headers = new Headers(init.headers);
			headers.set('authorization', `Bearer ${session.accessJwt}`);
			return fetch(`${pds}/xrpc/${path}`, { ...init, headers });
		}
	};
}

const blobCid = async (bytes: Uint8Array) =>
	toString(await create(CODEC_RAW, bytes as Uint8Array<ArrayBuffer>));
const manifestCid = async (tile: Tile) =>
	toString(await create(CODEC_DCBOR, encode(tile) as Uint8Array<ArrayBuffer>));

async function currentRecord(session: Session, rkey: string) {
	const method = 'com.atproto.repo.getRecord';
	const query = new URLSearchParams({ repo: session.did, collection: COLLECTION, rkey });
	try {
		return await answer<{ cid: string; value: TileRecord }>(
			method,
			await session.call(`${method}?${query}`)
		);
	} catch (error) {
		if (error instanceof XrpcError && error.code === 'RecordNotFound') return undefined;
		throw error;
	}
}

export type Outcome = { status: 'created' | 'updated' | 'unchanged'; uri: string };

/**
 * Writes a mini's record under its fixed key. An update keeps `createdAt` and the address, so
 * installs keep pointing at it; a mini that did not change is not written; files the account
 * already has in the current version are not sent again.
 */
export async function publishMini(session: Session, mini: BuiltMini): Promise<Outcome> {
	const uri = `at://${session.did}/${COLLECTION}/${mini.rkey}`;
	const current = await currentRecord(session, mini.rkey);
	const stored = new Map(
		Object.values(current?.value.tile.resources ?? {}).map(({ src }) => [src.ref.$link, src])
	);

	const resources: Tile['resources'] = {};
	for (const [path, { bytes, contentType }] of mini.resources) {
		const cid = await blobCid(bytes);
		let src = stored.get(cid);
		if (!src) {
			const method = 'com.atproto.repo.uploadBlob';
			const { blob } = await answer<{ blob: Blob }>(
				method,
				await session.call(method, {
					method: 'POST',
					headers: { 'content-type': 'application/octet-stream' },
					body: bytes as Uint8Array<ArrayBuffer>
				})
			);
			if (blob?.ref?.$link !== cid || blob.size !== bytes.length)
				throw new Error(`The account server stored something else for ${path}.`);
			src = blob;
			stored.set(cid, src);
		}
		resources[path] = { src, 'content-type': contentType };
	}

	const tile: Tile = { ...mini.manifest, resources };
	const cid = await manifestCid(tile);
	if (current?.value.cid === cid) return { status: 'unchanged', uri };

	const method = 'com.atproto.repo.putRecord';
	const record: TileRecord = {
		$type: COLLECTION,
		cid,
		tile,
		createdAt: current?.value.createdAt ?? new Date().toISOString()
	};
	await answer(
		method,
		await session.call(
			method,
			asJson({
				repo: session.did,
				collection: COLLECTION,
				rkey: mini.rkey,
				record,
				// Refused if somebody changed the record since it was read.
				swapRecord: current?.cid ?? null
			})
		)
	);
	return { status: current ? 'updated' : 'created', uri };
}
