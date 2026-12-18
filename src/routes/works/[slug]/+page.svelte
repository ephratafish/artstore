<script lang="ts">
	import { getSeries, toneOf } from '#lib/artworks.ts';
	import { formatPrice } from '#lib/format.ts';
	import { page } from '$app/state';
	import ArtCard from '#lib/components/ArtCard.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Lightbox from '#lib/components/Lightbox.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const site = $derived(data.site);
	const artworks = $derived(data.artworks);

	const art = $derived(data.art);
	let active = $state(0);
	let zoomed = $state(false);
	let copied = $state(false);

	$effect(() => {
		art.slug;
		active = 0;
	});

	const image = $derived(art.images[active] ?? art.images[0]);
	const idx = $derived(artworks.findIndex((a) => a.slug === art.slug));
	const neighbours = $derived(
		artworks.length > 1
			? [
					{ label: 'Previous', dir: 'left' as const, art: artworks[(idx - 1 + artworks.length) % artworks.length] },
					{ label: 'Next', dir: 'right' as const, art: artworks[(idx + 1) % artworks.length] }
				]
			: []
	);
	const s = $derived(getSeries(art.series));
	const related = $derived(
		[...artworks.filter((a) => a.series === art.series && a.slug !== art.slug), ...artworks.filter((a) => a.series !== art.series)].slice(0, 3)
	);

	async function share() {
		const url = location.href;
		try {
			if (navigator.share) await navigator.share({ title: art.title, url });
			else {
				await navigator.clipboard.writeText(url);
				copied = true;
				setTimeout(() => (copied = false), 1800);
			}
		} catch {
			/* cancelled, or the browser said no */
		}
	}

	// A light you can move across the surface, the way you'd tilt your head at a real painting
	function light(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (e.pointerType !== 'mouse') return;
		const canvas = e.currentTarget.querySelector<HTMLElement>('.canvas');
		const r = canvas?.getBoundingClientRect();
		if (!canvas || !r) return;
		canvas.style.setProperty('--x', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
		canvas.style.setProperty('--y', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
	}

	// On a phone the price and button follow along once they've scrolled out of sight
	let buyInView = $state(true);
	const watchBuy = (node: HTMLElement) => {
		const io = new IntersectionObserver(([e]) => (buyInView = e.isIntersecting || e.boundingClientRect.top > 0));
		io.observe(node);
		return () => io.disconnect();
	};
</script>

<svelte:head>
	<title>{art.title} — {site.name}</title>
	<meta name="description" content="{art.title}, {art.year}. {art.medium}, {art.dimensions}. {art.description}" />
	<meta property="og:title" content="{art.title} by {site.name}" />
	<meta property="og:image" content={page.url.origin + art.images[0].src} />
</svelte:head>

<article class="wrap piece">
	<div class="media">
		<button class="stage toned" style:--tone={toneOf(image)} onclick={() => (zoomed = true)} onpointermove={light} aria-label="View {art.title} larger">
			{#key image.src}
				<span class="canvas" style:--r={image.ratio}>
					<img src={image.src} alt={image.alt} data-art={art.slug} fetchpriority="high" />
				</span>
			{/key}
			<span class="zoom"><Icon name="expand" size={20} /></span>
		</button>
		{#if art.images.length > 1}
			<div class="thumbs">
				{#each art.images as im, i}
					<button aria-pressed={i === active} onclick={() => (active = i)} aria-label="Show {im.caption?.toLowerCase() ?? (i ? `image ${i + 1}` : 'the painting')}">
						<img src={im.src} alt="" />
					</button>
				{/each}
				<span>{image.caption ?? 'The painting'}</span>
			</div>
		{/if}
	</div>

	<div class="info">
		<h1 class="work">{art.title}</h1>
		<p class="facts">{art.medium}<br />{art.dimensions}, {art.year}</p>

		<div class="buy" {@attach watchBuy}>
			{#if data.isSold}
				<p class="price sold"><i aria-hidden="true"></i>Sold</p>
				<p class="note">This one has found a home. <a class="link" href="mailto:{site.email}?subject=Something%20like%20{encodeURIComponent(art.title)}">Ask me for something similar</a>.</p>
			{:else}
				<p class="price">{formatPrice(art.price)}</p>
				<a href="/works/{art.slug}/buy" class="btn">Buy this painting <Icon name="right" class="nudge" /></a>
				<p class="note">Pay with telebirr or CBE. Delivered by hand in Addis Ababa, or by courier elsewhere.</p>
			{/if}
		</div>

		{#if art.description}<p class="desc">{art.description}</p>{/if}

		<dl>
			<div><dt>Edition</dt><dd>One original, signed</dd></div>
			{#if s}<div><dt>Series</dt><dd><a class="link" href="/works?series={art.series}">{s.title}</a></dd></div>{/if}
		</dl>

		<div class="tools">
			<button onclick={share}><Icon name={copied ? 'check' : 'share'} size={17} /> <span aria-live="polite">{copied ? 'Link copied' : 'Share'}</span></button>
			<a href="mailto:{site.email}?subject={encodeURIComponent(art.title)}">Ask a question</a>
		</div>
	</div>
</article>

{#if related.length}
	<section class="wrap related" aria-labelledby="rel-title">
		<h2 id="rel-title">More paintings</h2>
		<div class="row">
			{#each related as r, i (r.slug)}
				<div style:--g={r.images[0].ratio}><ArtCard art={r} sold={data.sold.includes(r.slug)} delay={i * 80} /></div>
			{/each}
		</div>
	</section>
{/if}

{#if neighbours.length}
	<nav class="wrap pager" aria-label="Previous and next painting">
		{#each neighbours as n}
			<a href="/works/{n.art.slug}" class={n.dir}>
				<Icon name={n.dir} size={22} class="nudge {n.dir === 'left' ? 'back' : ''}" />
				<span><small>{n.label}</small><span class="work">{n.art.title}</span></span>
			</a>
		{/each}
	</nav>
{/if}

{#if !data.isSold}
	<div class="follow" class:show={!buyInView} inert={buyInView}>
		<span><span class="work">{art.title}</span>{formatPrice(art.price)}</span>
		<a href="/works/{art.slug}/buy" class="btn">Buy</a>
	</div>
{/if}

<Lightbox images={art.images} bind:index={active} bind:open={zoomed} title={art.title} />

<style>
	.piece {
		display: grid;
		grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
		gap: clamp(2rem, 5vw, 5rem);
		align-items: start;
		padding-top: 0.5rem;
	}

	/* The wall takes its colour from the painting */
	.stage {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: min(calc(100svh - var(--header) - 7.5rem), 860px);
		min-height: 420px;
		padding: clamp(1.25rem, 4vw, 3.5rem);
		border: 0;
		border-radius: 0;
		container-type: size;
		cursor: zoom-in;
		transition: --tone 0.8s var(--ease);
	}

	.canvas {
		position: relative;
		display: block;
		width: min(100cqw, 100cqh * var(--r));
		aspect-ratio: var(--r);
		box-shadow: var(--shadow);
		animation: appear 0.5s var(--ease) both;
	}

	.canvas img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	/* raking light, only where there's a mouse to move it */
	.canvas::after {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(circle at var(--x, 50%) var(--y, 30%), rgb(255 246 228 / 0.5), transparent 45%);
		mix-blend-mode: soft-light;
		opacity: 0;
		transition: opacity 0.5s var(--ease);
		pointer-events: none;
	}

	@media (hover: hover) {
		.stage:hover .canvas::after {
			opacity: 1;
		}
	}

	@keyframes appear {
		from {
			opacity: 0;
		}
	}

	.zoom {
		position: absolute;
		right: 0.9rem;
		bottom: 0.9rem;
		color: var(--ink);
		opacity: 0.55;
		transition:
			opacity 0.25s var(--ease),
			transform 0.35s var(--ease-out);
	}

	.stage:hover .zoom {
		opacity: 1;
		transform: scale(1.12);
	}

	.thumbs {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 0.75rem;
		font-size: 0.94rem;
		color: var(--muted);
	}

	.thumbs button {
		width: 60px;
		height: 60px;
		padding: 0;
		border: 0;
		background: var(--paper-2);
		cursor: pointer;
		outline: 1px solid transparent;
		outline-offset: 2px;
		opacity: 0.6;
		transition:
			opacity 0.2s var(--ease),
			outline-color 0.2s var(--ease);
	}

	.thumbs button:hover {
		opacity: 1;
	}

	.thumbs button[aria-pressed='true'] {
		opacity: 1;
		outline-color: var(--ink);
	}

	.thumbs button:focus-visible {
		outline: 2px solid var(--accent);
	}

	.thumbs img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.thumbs span {
		margin-left: 0.4rem;
	}

	.info {
		position: sticky;
		top: calc(var(--header) + 0.5rem);
		padding-top: clamp(0rem, 2vw, 1.5rem);
	}

	h1 {
		font-size: clamp(2.7rem, 4.6vw, 4.2rem);
		line-height: 1;
	}

	.facts {
		margin-top: 0.9rem;
		color: var(--ink-2);
	}

	.buy {
		display: grid;
		gap: 1rem;
		margin-block: 1.75rem;
		padding-block: 1.5rem;
		border-block: 1px solid var(--line);
	}

	.price {
		font-size: 1.5rem;
		line-height: 1.2;
		font-variant-numeric: tabular-nums;
	}

	.sold {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.sold i {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background: var(--sold);
	}

	.note {
		font-size: 0.94rem;
		line-height: 1.5;
		color: var(--muted);
	}

	.desc {
		max-width: 60ch;
		color: var(--ink-2);
		white-space: pre-line;
	}

	dl {
		display: grid;
		gap: 0.35rem;
		margin: 1.5rem 0 0;
	}

	dl div {
		display: grid;
		grid-template-columns: 5rem 1fr;
		gap: 1rem;
	}

	dt {
		color: var(--muted);
	}

	dd {
		margin: 0;
	}

	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.75rem;
		margin-top: 1rem;
	}

	.tools > * {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink-2);
		font: inherit;
		font-size: 0.94rem;
		cursor: pointer;
		transition: color 0.2s var(--ease);
	}

	.tools > *:hover {
		color: var(--ink);
	}

	.related {
		padding-top: var(--section);
	}

	.row {
		display: flex;
		gap: clamp(1.25rem, 2.6vw, 2.5rem);
		margin-top: clamp(1.5rem, 3vw, 2.5rem);
	}

	/* the same height for all, uncropped */
	.row > div {
		flex: var(--g) 1 0;
		min-width: 0;
		max-width: calc(var(--g) * 620px);
	}

	.pager {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin-top: clamp(3.5rem, 7vw, 6rem);
	}

	.pager a {
		display: flex;
		align-items: center;
		gap: 1.25rem;
		padding-block: 1.25rem;
	}

	.pager .right {
		flex-direction: row-reverse;
		text-align: right;
	}

	.pager a > span {
		display: grid;
	}

	.pager small {
		font-size: 0.9rem;
		color: var(--muted);
	}

	.pager .work {
		font-size: clamp(1.4rem, 2.6vw, 2rem);
		line-height: 1.15;
	}

	.follow {
		display: none;
	}

	@media (max-width: 860px) {
		.piece {
			grid-template-columns: 1fr;
			gap: 1.5rem;
		}
		.media {
			margin-inline: calc(var(--gutter) * -1);
		}
		.stage {
			height: min(72svh, 125vw);
			min-height: 0;
		}
		.thumbs {
			padding-inline: var(--gutter);
		}
		.info {
			position: static;
		}
		.row {
			flex-direction: column;
			gap: 2.25rem;
		}
		.row > div {
			flex: none;
			max-width: none;
		}
		.follow {
			position: fixed;
			inset: auto 0 0;
			z-index: 40;
			display: flex;
			justify-content: space-between;
			align-items: center;
			gap: 1rem;
			padding: 0.7rem var(--gutter) calc(0.7rem + env(safe-area-inset-bottom));
			border-top: 1px solid var(--line);
			background: var(--paper);
			transform: translateY(100%);
			visibility: hidden;
			transition:
				transform 0.4s var(--ease-out),
				visibility 0.4s;
		}
		.follow.show {
			transform: none;
			visibility: visible;
		}
		.follow > span {
			display: grid;
			font-size: 0.94rem;
			line-height: 1.3;
			font-variant-numeric: tabular-nums;
		}
		.follow .work {
			font-size: 1.2rem;
		}
		.follow .btn {
			min-width: 8rem;
		}
	}
</style>
