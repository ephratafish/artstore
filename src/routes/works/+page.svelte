<script lang="ts">
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import ArtCard from '#lib/components/ArtCard.svelte';
	import Masonry from '#lib/components/Masonry.svelte';
	import { series } from '#lib/artworks.ts';
	import { rearrange } from '#lib/motion.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const site = $derived(data.site);
	const artworks = $derived(data.artworks);

	type Sort = 'featured' | 'newest' | 'price-asc' | 'price-desc';

	let active = $state<string>(page.url.searchParams.get('series') ?? 'all');
	let onlyAvailable = $state(false);
	let sort = $state<Sort>('featured');

	const sold = $derived(new Set(data.sold));

	const shown = $derived.by(() => {
		let list = artworks.filter(
			(a) => (active === 'all' || a.series === active) && (!onlyAvailable || !sold.has(a.slug))
		);
		if (sort === 'newest') list = [...list].sort((a, b) => b.year - a.year);
		if (sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
		if (sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
		return list;
	});

	// Paintings that stay in the list slide to their new places
	let grid = $state<HTMLElement>();
	const change = (edit: () => void) => rearrange(grid, edit);

	function pick(slug: string) {
		change(() => (active = slug));
		const url = new URL(page.url.href);
		if (slug === 'all') url.searchParams.delete('series');
		else url.searchParams.set('series', slug);
		replaceState(url, {});
	}

	const shownSeries = $derived(series.filter((s) => artworks.some((a) => a.series === s.slug)));
	const countFor = (slug: string) => (slug === 'all' ? artworks.length : artworks.filter((a) => a.series === slug).length);
</script>

<svelte:head>
	<title>Works — {site.name}</title>
	<meta name="description" content="Every original painting by {site.name}, with sizes and prices. Buy directly from the artist." />
</svelte:head>

<header class="wrap">
	<h1>Works</h1>
	<p>{artworks.length - sold.size} of {artworks.length} paintings available. Every one is an original.</p>
</header>

<div class="filters">
	<div class="wrap row">
		<div class="tabs" role="group" aria-label="Series">
			{#each [{ slug: 'all', title: 'All' }, ...shownSeries] as s (s.slug)}
				<button aria-pressed={active === s.slug} onclick={() => pick(s.slug)}>
					{s.title}<span class="n">{countFor(s.slug)}</span>
				</button>
			{/each}
		</div>
		<div class="opts">
			<label class="only">
				<input type="checkbox" checked={onlyAvailable} onchange={(e) => { const on = e.currentTarget.checked; change(() => (onlyAvailable = on)); }} />
				Available only
			</label>
			<select
				class="select"
				aria-label="Sort"
				value={sort}
				onchange={(e) => { const to = e.currentTarget.value as Sort; change(() => (sort = to)); }}
			>
				<option value="featured">Featured</option>
				<option value="newest">Newest</option>
				<option value="price-asc">Price, low to high</option>
				<option value="price-desc">Price, high to low</option>
			</select>
		</div>
	</div>
</div>

<section class="wrap" bind:this={grid} aria-label="Paintings">
	{#if active !== 'all'}
		<p class="blurb">{series.find((x) => x.slug === active)?.blurb}</p>
	{/if}
	{#if shown.length}
		<Masonry items={shown} ratio={(a) => a.images[0].ratio}>
			{#snippet item(art, _i, order)}
				<ArtCard {art} sold={sold.has(art.slug)} delay={(order % 3) * 80} eager={order < 3} />
			{/snippet}
		</Masonry>
	{:else}
		<div class="empty">
			<p>Every painting here has found a home.</p>
			<a class="link" href="mailto:{site.email}?subject=New%20paintings">Ask me about new work</a>
		</div>
	{/if}
</section>

<style>
	header {
		padding-block: clamp(1.75rem, 5vw, 4rem) clamp(1.25rem, 3vw, 2.25rem);
	}

	header p {
		margin-top: 0.75rem;
		color: var(--ink-2);
	}

	.opts {
		display: flex;
		flex: none;
		align-items: center;
		gap: 1.75rem;
		font-size: 0.94rem;
	}

	.only {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		min-height: 2.75rem;
		cursor: pointer;
	}

	.only input {
		width: 1.05rem;
		height: 1.05rem;
		margin: 0;
		accent-color: var(--accent);
	}

	section {
		padding-top: clamp(1.75rem, 3.5vw, 2.75rem);
	}

	.blurb {
		max-width: 60ch;
		margin-bottom: 1.75rem;
		font-size: 1.06rem;
		color: var(--ink-2);
	}

	.empty {
		padding-block: 3rem;
	}

	.empty p {
		margin-bottom: 0.75rem;
		font-family: var(--serif);
		font-size: 2rem;
		line-height: 1.15;
	}

	@media (max-width: 800px) {
		.row {
			flex-direction: column;
			align-items: stretch;
		}
		.tabs {
			margin-inline: calc(var(--gutter) * -1);
			padding-inline: var(--gutter);
		}
		.opts {
			justify-content: space-between;
			border-top: 1px solid var(--line);
		}
	}
</style>
