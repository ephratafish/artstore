<script lang="ts">
	import { toneOf, type Artwork } from '#lib/artworks.ts';
	import { formatPrice } from '#lib/format.ts';
	import { colourFirst } from '#lib/motion.ts';

	let { art, sold = false, delay = 0, eager = false }: { art: Artwork; sold?: boolean; delay?: number; eager?: boolean } = $props();

	const img = $derived(art.images[0]);
</script>

<a href="/works/{art.slug}" class="card">
	<div class="frame" style:aspect-ratio={img.ratio} style:--tone={toneOf(img)} {@attach colourFirst(delay)}>
		<img src={img.src} alt={img.alt} data-art={art.slug} loading={eager ? 'eager' : 'lazy'} decoding="async" />
	</div>
	<div class="label">
		<h3 class="work"><span>{art.title}</span></h3>
		<span class="price">{#if sold}<i aria-hidden="true"></i>Sold{:else}{formatPrice(art.price)}{/if}</span>
		<p>{art.dimensions}, {art.year}</p>
	</div>
</a>

<style>
	.card {
		display: block;
	}

	.frame {
		position: relative;
		overflow: hidden;
		background: var(--tone);
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 1.1s var(--ease-out);
	}

	.card:hover img {
		transform: scale(1.02);
	}

	.label {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: baseline;
		gap: 0.1rem 1rem;
		padding-top: 0.9rem;
	}

	h3 {
		font-size: 1.55rem;
		line-height: 1.15;
	}

	h3 span {
		background: linear-gradient(currentColor, currentColor) 0 100% / 0 1px no-repeat;
		transition: background-size 0.45s var(--ease-out);
	}

	.card:hover h3 span,
	.card:focus-visible h3 span {
		background-size: 100% 1px;
	}

	.price {
		font-size: 0.94rem;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	/* a red dot, as on a gallery wall */
	i {
		display: inline-block;
		width: 0.55rem;
		height: 0.55rem;
		margin-right: 0.45rem;
		border-radius: 50%;
		background: var(--sold);
	}

	p {
		grid-column: 1 / -1;
		color: var(--muted);
		font-size: 0.9rem;
	}
</style>
