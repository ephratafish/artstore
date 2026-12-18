<script lang="ts">
	import type { ArtworkImage } from '#lib/artworks.ts';
	import Icon from './Icon.svelte';

	let {
		images,
		index = $bindable(0),
		open = $bindable(false),
		title
	}: { images: ArtworkImage[]; index?: number; open?: boolean; title: string } = $props();

	let dialog = $state<HTMLDialogElement>();
	const image = $derived(images[index] ?? images[0]);

	// A native dialog: it keeps focus inside, closes on Escape and hands focus back
	$effect(() => {
		if (!open) return dialog?.close();
		dialog?.showModal();
		const root = document.documentElement;
		const overflow = root.style.overflow;
		root.style.overflow = 'hidden';
		return () => {
			root.style.overflow = overflow;
		};
	});

	const go = (by: number) => (index = (index + by + images.length) % images.length);

	function onkeydown(e: KeyboardEvent) {
		if (images.length < 2) return;
		if (e.key === 'ArrowLeft') go(-1);
		if (e.key === 'ArrowRight') go(1);
	}

	let startX = 0;
	let swiped = false;
	function onpointerup(e: PointerEvent) {
		const moved = e.clientX - startX;
		swiped = Math.abs(moved) > 50;
		if (swiped && images.length > 1) go(moved < 0 ? 1 : -1);
	}

	function onclick(e: MouseEvent) {
		if (!swiped && !(e.target as HTMLElement).closest('button')) open = false;
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (clicking anywhere closes it; Escape and the button do the same) -->
<dialog
	bind:this={dialog}
	aria-label={title}
	onclose={() => (open = false)}
	onpointerdown={(e) => (startX = e.clientX)}
	{onkeydown}
	{onpointerup}
	{onclick}
>
	{#if open}
		<figure>
			{#key image.src}
				<img src={image.src} alt={image.alt} draggable="false" />
			{/key}
			<figcaption>
				<span><span class="work">{title}</span>{image.caption ? `, ${image.caption.toLowerCase()}` : ''}</span>
				{#if images.length > 1}<span class="count">{index + 1} of {images.length}</span>{/if}
			</figcaption>
		</figure>
		{#if images.length > 1}
			<button class="prev" onclick={() => go(-1)} aria-label="Previous image"><Icon name="left" size={22} /></button>
			<button class="next" onclick={() => go(1)} aria-label="Next image"><Icon name="right" size={22} /></button>
		{/if}
	{/if}
	<button class="close" onclick={() => (open = false)} aria-label="Close"><Icon name="close" size={22} /></button>
</dialog>

<style>
	/* Always dark: nothing but the painting */
	dialog {
		width: 100vw;
		height: 100dvh;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: 0;
		background: #0b0a0a;
		color: #f0ece4;
		cursor: zoom-out;
		touch-action: pan-y pinch-zoom;
		opacity: 0;
		transition:
			opacity 0.25s var(--ease),
			display 0.25s allow-discrete,
			overlay 0.25s allow-discrete;
	}

	dialog[open] {
		opacity: 1;
	}

	@starting-style {
		dialog[open] {
			opacity: 0;
		}
	}

	figure {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		height: 100%;
		margin: 0;
	}

	img {
		width: 100%;
		height: 100%;
		padding: 1.5rem clamp(1rem, 7vw, 6rem) 0;
		object-fit: contain;
		animation: arrive 0.45s var(--ease-out);
	}

	@keyframes arrive {
		from {
			opacity: 0;
			transform: scale(0.98);
		}
	}

	figcaption {
		display: flex;
		justify-content: center;
		align-items: baseline;
		gap: 1.25rem;
		padding: 1rem 4.5rem calc(1.4rem + env(safe-area-inset-bottom));
		font-size: 0.94rem;
	}

	figcaption .work {
		font-size: 1.2rem;
	}

	.count {
		color: #a59d91;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	button {
		position: absolute;
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		border: 0;
		border-radius: var(--radius);
		background: rgb(11 10 10 / 0.6);
		color: inherit;
		cursor: pointer;
		transition: background-color 0.2s var(--ease);
	}

	button:hover {
		background: #2a2826;
	}

	button:focus-visible {
		outline-color: #f0ece4;
	}

	.close {
		top: 1rem;
		right: 1rem;
	}

	.prev,
	.next {
		top: calc(50% - 24px);
	}

	.prev {
		left: 1rem;
	}

	.next {
		right: 1rem;
	}

	@media (max-width: 700px) {
		.prev,
		.next {
			top: auto;
			bottom: calc(0.6rem + env(safe-area-inset-bottom));
		}
	}
</style>
