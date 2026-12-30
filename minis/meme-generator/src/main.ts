import { drawMeme } from './draw.ts';
import { randomMeme, type Meme } from './meme.ts';

const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
const caption = document.querySelector('#caption')!;
let meme: Meme | undefined;

function next() {
	meme = randomMeme(meme);
	drawMeme(ctx, meme);
	const text = `${meme.top}. ${meme.bottom}.`;
	canvas.ariaLabel = `A tired ${meme.character}. ${text}`;
	caption.textContent = text;
}

function save() {
	canvas.toBlob((blob) => {
		if (!blob) return;
		const link = document.createElement('a');
		link.href = URL.createObjectURL(blob);
		link.download = `${meme!.character}-meme.png`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
	}, 'image/png');
}

document.querySelector('#next')!.addEventListener('click', next);
document.querySelector('#save')!.addEventListener('click', save);
canvas.addEventListener('click', next);
next();
