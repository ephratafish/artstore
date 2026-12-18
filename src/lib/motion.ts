import { tick } from 'svelte';
import type { Attachment } from 'svelte/attachments';

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True while a page or filter transition is moving images itself, so they shouldn't also reveal. */
let still = false;

/**
 * Colour comes first: covers the image in its own colour until it has loaded and scrolled
 * into view, then uncovers it. Goes on a positioned, clipped element around an <img>.
 */
export function colourFirst(delay = 0): Attachment<HTMLElement> {
	return (node) => {
		const img = node.querySelector('img');
		if (!img || still || reducedMotion()) return;
		const box = node.getBoundingClientRect();
		const inView = box.top < innerHeight && box.bottom > 0;
		if (inView && img.complete) return;

		node.classList.add('cf');
		node.style.setProperty('--cf-delay', `${delay}ms`);
		let seen = false;
		let done = img.complete;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const show = () => {
			if (!seen || !done || timer) return;
			node.classList.add('in');
			timer = setTimeout(() => node.classList.remove('cf', 'in'), 1400 + delay);
		};
		const settled = () => {
			done = true;
			show();
		};
		const io = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return;
				seen = true;
				io.disconnect();
				show();
			},
			{ rootMargin: '0px 0px -6% 0px' }
		);
		io.observe(node);
		img.addEventListener('load', settled);
		img.addEventListener('error', settled);
		return () => {
			io.disconnect();
			clearTimeout(timer);
			img.removeEventListener('load', settled);
			img.removeEventListener('error', settled);
		};
	};
}

const onScreen = (el: Element) => {
	const r = el.getBoundingClientRect();
	return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
};

/** Waits for images to be ready to paint, but never holds the page up for long. */
const ready = (images: HTMLImageElement[]) =>
	Promise.race([Promise.allSettled(images.map((i) => i.decode())), new Promise((r) => setTimeout(r, 250))]);

const findPainting = (slug?: string) =>
	slug ? [...document.querySelectorAll<HTMLImageElement>(`img[data-art="${CSS.escape(slug)}"]`)].find(onScreen) : undefined;

const slugIn = (url?: URL | null) => url?.pathname.match(/^\/works\/([^/]+)/)?.[1];

/**
 * Changes page with a short fade. When the same painting is on both pages, it travels from
 * where it was to where it is going.
 */
export function pageTransition(from: URL | undefined, to: URL | undefined, complete: Promise<void>) {
	if (!document.startViewTransition || reducedMotion()) return;
	const slug = [slugIn(to), slugIn(from)].find((s) => findPainting(s));
	const before = findPainting(slug);
	if (before) before.style.viewTransitionName = 'painting';

	return new Promise<void>((resolve) => {
		const transition = document.startViewTransition(async () => {
			still = !!before;
			resolve();
			await complete.catch(() => {});
			if (before) before.style.viewTransitionName = '';
			const after = before && findPainting(slug);
			if (after) {
				after.style.viewTransitionName = 'painting';
				await ready([after]);
				transition.finished.catch(() => {}).finally(() => (after.style.viewTransitionName = ''));
			}
			still = false;
		});
		transition.ready.catch(() => {}); // skipped, e.g. the tab was in the background
	});
}

/** Runs a change to a grid of paintings, letting the ones that stay slide to their new places. */
export async function rearrange(grid: HTMLElement | undefined, change: () => void) {
	if (!grid || !document.startViewTransition || reducedMotion()) return change();
	const images = () => [...grid.querySelectorAll<HTMLImageElement>('img[data-art]')];
	const name = () => images().forEach((i) => (i.style.viewTransitionName = onScreen(i) ? `art-${i.dataset.art}` : ''));
	name();
	const transition = document.startViewTransition(async () => {
		still = true;
		change();
		await tick();
		name();
		await ready(images().filter(onScreen));
		still = false;
	});
	transition.ready.catch(() => {});
	await transition.finished.catch(() => {});
	images().forEach((i) => (i.style.viewTransitionName = ''));
}
