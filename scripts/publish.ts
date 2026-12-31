// npm run publish:minis [-- <mini>... --dry-run]
// Publishes the minis named, or else the ones publish.config.json lists, from dist/.
// Run `npm run build` first.
import { parseArgs } from 'node:util';
import { publishMini, signIn } from './lib/atproto.ts';
import { autoPublished, findMinis, loadBuilt } from './lib/minis.ts';

const { values, positionals } = parseArgs({
	options: { 'dry-run': { type: 'boolean', default: false } },
	allowPositionals: true
});
// Everything is read and checked before anything is sent.
const slugs = positionals.length ? await findMinis(positionals) : await autoPublished();
const minis = await Promise.all(slugs.map(loadBuilt));

if (!minis.length) {
	console.log('Nothing to publish: publish.config.json lists no minis.');
} else if (values['dry-run']) {
	for (const { slug, rkey, resources } of minis) {
		console.log(`${slug} (${rkey})`);
		for (const [path, { bytes, contentType }] of resources)
			console.log(`  ${path}  ${contentType}  ${bytes.length} B`);
	}
} else {
	const { ATPROTO_IDENTIFIER: identifier, ATPROTO_APP_PASSWORD: password } = process.env;
	if (!identifier || !password)
		throw new Error('Set ATPROTO_IDENTIFIER and ATPROTO_APP_PASSWORD (see .env.example).');
	const session = await signIn(identifier, password);
	for (const mini of minis) {
		const { status } = await publishMini(session, mini);
		console.log(`${mini.slug}: ${status}  https://apps.atmo.tools/app/${session.did}/${mini.rkey}`);
	}
}
