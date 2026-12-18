<script lang="ts">
	import ArtCard from '#lib/components/ArtCard.svelte';
	import Faq from '#lib/components/Faq.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Masonry from '#lib/components/Masonry.svelte';
	import SeriesIndex from '#lib/components/SeriesIndex.svelte';
	import VideoRail from '#lib/components/VideoRail.svelte';
	import { series, toneOf } from '#lib/artworks.ts';
	import { faq } from '#lib/content.ts';
	import { colourFirst } from '#lib/motion.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const site = $derived(data.site);
	const artworks = $derived(data.artworks);
	const sold = $derived(new Set(data.sold));

	const steps = [
		['Choose a painting', 'Each one is an original. Once it’s bought, it’s marked sold for everyone.'],
		['Pay with telebirr or CBE', 'Send the amount from your own app to the account shown at checkout.'],
		['Paste your receipt', 'The payment is checked in seconds, and the painting is reserved for you.']
	];
</script>

<svelte:head>
	<title>{site.name} — {site.tagline}</title>
	<meta name="description" content="Original paintings by {site.name}. View the collection and buy directly from the artist." />
</svelte:head>

<Hero {artworks} intro={site.intro} total={artworks.length} />

<section class="works wrap" aria-labelledby="works-title">
	<div class="head">
		<h2 id="works-title">Selected paintings</h2>
		<a href="/works" class="more">All {artworks.length} paintings <Icon name="right" class="nudge" /></a>
	</div>
	<Masonry items={artworks.slice(0, 6)} ratio={(a) => a.images[0].ratio}>
		{#snippet item(art, _i, order)}
			<ArtCard {art} sold={sold.has(art.slug)} delay={(order % 3) * 90} />
		{/snippet}
	</Masonry>
</section>

<section class="artist wrap" aria-label="The artist">
	<div class="portrait" style:--tone={toneOf({ src: site.portrait })} {@attach colourFirst()}>
		<img src={site.portrait} alt="Portrait of {site.name}" loading="lazy" />
	</div>
	<div>
		<blockquote>
			“{#each site.quote.split('*') as part, i}{#if i % 2}<em>{part}</em>{:else}{part}{/if}{/each}”
		</blockquote>
		<a href="/about" class="more">More about {site.name} <Icon name="right" class="nudge" /></a>
	</div>
</section>

<SeriesIndex {series} {artworks} />

<VideoRail />

<section class="buying wrap" aria-labelledby="buy-title">
	<h2 id="buy-title">Buying a painting</h2>
	<ol>
		{#each steps as [title, text]}
			<li>
				<h3>{title}</h3>
				<p>{text}</p>
			</li>
		{/each}
	</ol>
	<div class="questions">
		<h3>Questions</h3>
		<Faq items={faq(site)} />
	</div>
</section>

<style>
	.works {
		padding-top: clamp(4rem, 8vw, 7rem);
	}

	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 0.25rem 2rem;
		margin-bottom: clamp(1.75rem, 4vw, 3rem);
	}

	.artist {
		display: grid;
		grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
		gap: clamp(2rem, 7vw, 7rem);
		align-items: center;
		padding-top: var(--section);
	}

	.portrait {
		position: relative;
		overflow: hidden;
		aspect-ratio: 4 / 5;
		background: var(--tone);
	}

	.portrait img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 35%;
	}

	blockquote {
		margin: 0 0 1.75rem;
		max-width: 22ch;
		font-family: var(--serif);
		font-size: clamp(2.1rem, 4.6vw, 4rem);
		line-height: 1.08;
		letter-spacing: -0.015em;
		text-indent: -0.42em;
		text-wrap: balance;
	}

	.buying {
		padding-top: var(--section);
	}

	ol {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: clamp(1.5rem, 4vw, 4rem);
		margin: clamp(1.75rem, 3vw, 2.5rem) 0 0;
		padding: 0;
		list-style: none;
		counter-reset: step;
	}

	li {
		counter-increment: step;
		padding-top: 1.1rem;
		border-top: 1px solid var(--ink);
	}

	li h3 {
		font-family: var(--sans);
		font-size: 1.1rem;
		font-weight: 600;
		line-height: 1.35;
		letter-spacing: 0;
	}

	li h3::before {
		content: counter(step) '. ';
	}

	li p {
		margin-top: 0.4rem;
		max-width: 38ch;
		color: var(--ink-2);
	}

	.questions {
		display: grid;
		grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
		gap: 1.25rem clamp(2rem, 7vw, 7rem);
		margin-top: clamp(3.5rem, 7vw, 6rem);
	}

	.questions > h3 {
		padding-top: 0.9rem;
		font-size: clamp(1.7rem, 2.6vw, 2.2rem);
	}

	@media (max-width: 860px) {
		.artist,
		.questions,
		ol {
			grid-template-columns: 1fr;
		}
		.portrait {
			max-width: 320px;
			width: 100%;
		}
		blockquote {
			text-indent: 0;
		}
	}
</style>
