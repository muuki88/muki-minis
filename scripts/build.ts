// npm run build [-- <mini>...]
import { copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'vite';
import { DIST, MINIS, findMinis, loadBuilt } from './lib/minis.ts';

for (const slug of await findMinis(process.argv.slice(2))) {
	const outDir = join(DIST, slug);
	await build({
		root: join(MINIS, slug),
		logLevel: 'warn',
		build: { outDir, emptyOutDir: true, target: 'es2022' }
	});
	// With its manifest, the folder can also be dropped on https://apps.atmo.tools/new as it is.
	await copyFile(join(MINIS, slug, 'manifest.json'), join(outDir, 'manifest.json'));
	const { resources } = await loadBuilt(slug);
	const bytes = [...resources.values()].reduce((sum, file) => sum + file.bytes.length, 0);
	console.log(`${slug}: ${resources.size} files, ${(bytes / 1024).toFixed(1)} KiB`);
}
