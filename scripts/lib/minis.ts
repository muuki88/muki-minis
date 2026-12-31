import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { ext_to_mime } from 'mime-detect/mime.types.js';

export const ROOT = join(import.meta.dirname, '../..');
export const MINIS = join(ROOT, 'minis');
export const DIST = join(ROOT, 'dist');

// The limits apps.atmo.tools enforces.
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_TILE_BYTES = 25 * 1024 * 1024;
export const MAX_FILES = 256;

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RKEY = /^[234567abcdefghij][234567a-z]{12}$/;

type Picture = { src: string; sizes?: string; purpose?: string; label?: string };
export type Manifest = {
	name: string;
	short_name?: string;
	description?: string;
	categories?: string[];
	background_color?: string;
	theme_color?: string;
	icons?: Picture[];
	screenshots?: Picture[];
	sizing?: Partial<
		Record<'width' | 'height' | 'minWidth' | 'minHeight' | 'maxWidth' | 'maxHeight', number>
	>;
	protocols?: Record<string, unknown>;
};

export type Resource = { bytes: Uint8Array; contentType: string };
export type BuiltMini = {
	slug: string;
	rkey: string;
	manifest: Manifest;
	/** By the path a tile loader serves it at; `index.html` is `/`. */
	resources: Map<string, Resource>;
};

const json = async (path: string) => JSON.parse(await readFile(path, 'utf8'));

export const readManifest = (slug: string): Promise<Manifest> =>
	json(join(MINIS, slug, 'manifest.json'));

/** Every mini, or the ones asked for. Throws for a name that is not there. */
export async function findMinis(wanted: string[] = []): Promise<string[]> {
	const entries = await readdir(MINIS, { withFileTypes: true });
	const all = entries
		.filter((entry) => entry.isDirectory())
		.map((entry) => entry.name)
		.sort();
	for (const slug of wanted)
		if (!all.includes(slug)) throw new Error(`No mini "${slug}". There are: ${all.join(', ')}`);
	return wanted.length ? all.filter((slug) => wanted.includes(slug)) : all;
}

/** The minis publish.config.json lists. None listed is none, not all as in `findMinis`. */
export async function autoPublished(path = join(ROOT, 'publish.config.json')): Promise<string[]> {
	const slugs: unknown = (await json(path)).autoPublish;
	if (!Array.isArray(slugs) || !slugs.every((slug) => typeof slug === 'string'))
		throw new Error('publish.config.json: "autoPublish" must be a list of mini names');
	return slugs.length ? findMinis(slugs) : [];
}

const contentType = (file: string) =>
	(ext_to_mime as Record<string, string | undefined>)[
		file.toLowerCase().split('.').pop() ?? ''
	]?.split(';')[0] ?? 'application/octet-stream';

/** What `npm run build` made of a mini, as it will be published. */
export async function loadBuilt(slug: string): Promise<BuiltMini> {
	const dir = join(DIST, slug);
	if (!(await stat(dir).catch(() => null))) throw new Error(`${slug} is not built: npm run build`);
	const resources = new Map<string, Resource>();
	for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
		if (!entry.isFile() || entry.name.startsWith('.')) continue;
		const path = join(entry.parentPath, entry.name);
		const file = relative(dir, path).split(sep).join('/');
		if (file === 'manifest.json') continue;
		const key = file === 'index.html' ? '/' : new URL(`fake:/${encodeURI(file)}`).pathname;
		resources.set(key, { bytes: await readFile(path), contentType: contentType(file) });
	}
	const mini = {
		slug,
		rkey: (await json(join(MINIS, slug, 'publish.json'))).rkey,
		manifest: await json(join(dir, 'manifest.json')),
		resources
	};
	const problems = problemsOf(mini);
	if (problems.length) throw new Error(`${slug}:\n  ${problems.join('\n  ')}`);
	return mini;
}

/** Why a mini cannot be published. Stricter than the spec: a store entry needs a description and pictures. */
export function problemsOf({ slug, rkey, manifest, resources }: BuiltMini): string[] {
	const problems: string[] = [];
	const known = [
		'$schema name short_name description categories background_color theme_color',
		'icons screenshots sizing protocols'
	]
		.join(' ')
		.split(' ');
	for (const key of Object.keys(manifest))
		if (!known.includes(key)) problems.push(`manifest.json: unknown field "${key}"`);
	if (!SLUG.test(slug)) problems.push('folder name must be lower-case words joined by dashes');
	if (!RKEY.test(rkey)) problems.push('publish.json: "rkey" must be a TID');
	const length = (text = '') => Array.from(text).length;
	if (!manifest.name?.trim() || length(manifest.name) > 100)
		problems.push('manifest.json: "name" must be 1 to 100 characters');
	if (!manifest.description?.trim() || length(manifest.description) > 300)
		problems.push('manifest.json: "description" must be 1 to 300 characters');
	for (const kind of ['icons', 'screenshots'] as const) {
		if (!manifest[kind]?.length) problems.push(`manifest.json: "${kind}" is empty`);
		for (const { src } of manifest[kind] ?? []) {
			const file = resources.get(src);
			if (!file) problems.push(`manifest.json: ${kind} names ${src}, which is not in the build`);
			else if (!file.contentType.startsWith('image/') || file.contentType === 'image/svg+xml')
				problems.push(`manifest.json: ${src} must be a bitmap, or the store does not show it`);
		}
	}
	for (const [key, value] of Object.entries(manifest.sizing ?? {}))
		if (!Number.isInteger(value) || value < 1 || value > 16384)
			problems.push(`manifest.json: sizing.${key} must be a whole number of pixels`);
	if (!resources.get('/')?.bytes.length) problems.push('there is no index.html');
	if (resources.size > MAX_FILES) problems.push(`more than ${MAX_FILES} files`);
	let total = 0;
	for (const [path, { bytes }] of resources) {
		total += bytes.length;
		if (bytes.length > MAX_FILE_BYTES) problems.push(`${path} is over 10 MiB`);
	}
	if (total > MAX_TILE_BYTES) problems.push('files are over 25 MiB together');
	return problems;
}
