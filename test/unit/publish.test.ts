import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { CODEC_RAW, create, toString } from '@atcute/cid';
import { publishMini, type Session } from '../../scripts/lib/atproto.ts';
import { autoPublished, problemsOf, type BuiltMini } from '../../scripts/lib/minis.ts';
import { tid } from '../../scripts/lib/tid.ts';

const file = (text: string, contentType: string) => ({
	bytes: new TextEncoder().encode(text) as Uint8Array,
	contentType
});
const mini = (html = '<p>hi'): BuiltMini => ({
	slug: 'test-mini',
	rkey: tid(),
	manifest: {
		name: 'Test',
		description: 'A test.',
		icons: [{ src: '/icon.png' }],
		screenshots: [{ src: '/icon.png' }]
	},
	resources: new Map([
		['/', file(html, 'text/html')],
		['/icon.png', file('png', 'image/png')]
	])
});

/** An account server that keeps one repository in memory. */
function fakeServer({ corrupt = false, down = false } = {}) {
	const records = new Map<string, { cid: string; value: any }>();
	const uploads: string[] = [];
	const session: Session = {
		did: 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa',
		async call(path, init) {
			const url = new URL(path, 'http://pds');
			const reply = (body: unknown, status = 200) => Response.json(body, { status });
			if (down) return reply({ error: 'InternalServerError' }, 500);
			switch (url.pathname.slice(1)) {
				case 'com.atproto.repo.getRecord': {
					const record = records.get(url.searchParams.get('rkey')!);
					return record ? reply(record) : reply({ error: 'RecordNotFound' }, 400);
				}
				case 'com.atproto.repo.uploadBlob': {
					const bytes = init!.body as Uint8Array<ArrayBuffer>;
					const $link = toString(await create(CODEC_RAW, corrupt ? new Uint8Array(1) : bytes));
					uploads.push($link);
					return reply({
						blob: { $type: 'blob', ref: { $link }, mimeType: 'sniffed/type', size: bytes.length }
					});
				}
				case 'com.atproto.repo.putRecord': {
					const { rkey, record, swapRecord } = JSON.parse(init!.body as string);
					if ((records.get(rkey)?.cid ?? null) !== swapRecord)
						return reply({ error: 'InvalidSwap' }, 400);
					const cid = createHash('sha256').update(JSON.stringify(record)).digest('hex');
					records.set(rkey, { cid, value: record });
					return reply({ cid });
				}
			}
			throw new Error(`Unexpected call: ${path}`);
		}
	};
	return { session, records, uploads };
}

test('creates, leaves alone, then updates in place', async () => {
	const { session, records, uploads } = fakeServer();
	const first = mini();
	const created = await publishMini(session, first);
	assert.equal(created.status, 'created');
	assert.equal(created.uri, `at://${session.did}/ing.dasl.masl/${first.rkey}`);
	const { value } = records.get(first.rkey)!;
	assert.equal(value.$type, 'ing.dasl.masl');
	assert.equal(value.tile.resources['/']['content-type'], 'text/html');
	assert.equal(value.tile.resources['/'].src.mimeType, 'sniffed/type');
	assert.equal(uploads.length, 2);

	assert.equal((await publishMini(session, first)).status, 'unchanged');
	assert.equal(uploads.length, 2);

	const changed = { ...mini('<p>changed'), rkey: first.rkey };
	assert.equal((await publishMini(session, changed)).status, 'updated');
	assert.equal(uploads.length, 3, 'only the changed file is sent');
	const updated = records.get(first.rkey)!.value;
	assert.equal(updated.createdAt, value.createdAt);
	assert.notEqual(updated.cid, value.cid);
});

test('writes nothing when a server stores other bytes or cannot be read', async () => {
	for (const options of [{ corrupt: true }, { down: true }]) {
		const { session, records } = fakeServer(options);
		await assert.rejects(publishMini(session, mini()));
		assert.equal(records.size, 0);
	}
});

test('problems are found before publishing', () => {
	assert.deepEqual(problemsOf(mini()), []);
	const bad = mini();
	bad.rkey = 'nope';
	bad.manifest.name = ' ';
	bad.manifest.icons = [{ src: '/missing.png' }];
	bad.manifest.sizing = { width: 1.5 };
	bad.resources.delete('/');
	assert.equal(problemsOf(bad).length, 5);
});

test('only listed minis are published automatically', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'minis-'));
	const path = join(dir, 'config.json');
	const listed = async (config: unknown) => {
		await writeFile(path, JSON.stringify(config));
		return autoPublished(path);
	};
	try {
		assert.deepEqual(await listed({ autoPublish: [] }), []);
		assert.deepEqual(await listed({ autoPublish: ['meme-generator'] }), ['meme-generator']);
		await assert.rejects(listed({ autoPublish: ['no-such-mini'] }), /No mini/);
		await assert.rejects(listed({}), /must be a list/);
	} finally {
		await rm(dir, { recursive: true });
	}
});
