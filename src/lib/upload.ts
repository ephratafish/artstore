const MAX_SIDE = 2000;

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
	new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.86));

/** The colour a painting reads as from across the room: an average that favours strong colours over greys. */
function mainColour(source: HTMLCanvasElement) {
	const size = 24;
	const small = document.createElement('canvas');
	small.width = small.height = size;
	const ctx = small.getContext('2d')!;
	ctx.drawImage(source, 0, 0, size, size);
	const px = ctx.getImageData(0, 0, size, size).data;
	const sum = [0, 0, 0];
	let total = 0;
	for (let i = 0; i < px.length; i += 4) {
		const rgb = [px[i], px[i + 1], px[i + 2]];
		const weight = 4 + (Math.max(...rgb) - Math.min(...rgb)) ** 1.5;
		rgb.forEach((c, k) => (sum[k] += c * weight));
		total += weight;
	}
	return '#' + sum.map((c) => Math.round(c / total).toString(16).padStart(2, '0')).join('');
}

/** Shrinks a photo in the browser, then uploads it. Throws an Error with a message fit to show. */
export async function uploadImage(file: File): Promise<{ src: string; ratio: number; tone: string }> {
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file);
	} catch {
		throw new Error(`“${file.name}” can’t be opened here. Try a JPEG, PNG or WebP.`);
	}
	const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(bitmap.width * scale));
	canvas.height = Math.max(1, Math.round(bitmap.height * scale));
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = '#fff'; // JPEG has no transparency
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();

	let blob = await toBlob(canvas, 'image/webp');
	// Safari can't write WebP and quietly returns a huge PNG instead
	if (blob?.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg');
	if (!blob) throw new Error(`“${file.name}” could not be prepared for upload.`);

	let res: Response;
	try {
		res = await fetch('/studio/media', { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
	} catch {
		throw new Error('The upload didn’t go through. Check your connection and try again.');
	}
	if (res.redirected) throw new Error('You’ve been signed out. Open the studio in a new tab, sign in, then try again.');
	const body = await res.json().catch(() => null);
	if (!res.ok || !body?.src) throw new Error(body?.message ?? 'The upload failed. Please try again.');
	return { src: body.src, ratio: canvas.width / canvas.height, tone: mainColour(canvas) };
}
