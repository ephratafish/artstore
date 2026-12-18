<script lang="ts">
	import { series, toneOf } from '#lib/artworks.ts';
	import ArtCard from '#lib/components/ArtCard.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { colourFirst } from '#lib/motion.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const site = $derived(data.site);
	const recent = $derived(data.artworks.slice(0, 4));
	const practice = $derived(
		[
			['Based in', site.location],
			['Medium', site.medium],
			['Series', series.filter((s) => data.artworks.some((a) => a.series === s.slug)).map((s) => s.title).join(', ')],
			['Commissions', site.commissions],
			['Phone', site.phone]
		].filter(([, v]) => v)
	);
</script>

<svelte:head>
	<title>About — {site.name}</title>
	<meta name="description" content={site.aboutLead} />
</svelte:head>

<section class="wrap about">
	<div class="photo" style:--tone={toneOf({ src: site.portrait })} {@attach colourFirst()}>
		<img src={site.portrait} alt="Portrait of {site.name}" fetchpriority="high" />
	</div>

	<div class="text">
		<h1>Hi, I’m {site.name}.</h1>
		<p class="lead">{site.aboutLead}</p>
		<div class="body">
			{#each site.aboutBody.split(/\n\s*\n/) as para}<p>{para}</p>{/each}
		</div>

		<dl>
			{#each practice as [k, v]}
				<div><dt>{k}</dt><dd>{v}</dd></div>
			{/each}
		</dl>

		<div class="contact">
			<a href="mailto:{site.email}" class="btn">Email me <Icon name="right" class="nudge" /></a>
			<a href="/videos" class="btn ghost">Watch me paint</a>
		</div>
	</div>
</section>

<section class="wrap recent" aria-labelledby="recent-title">
	<div class="head">
		<h2 id="recent-title">Recent work</h2>
		<a href="/works" class="more">All {data.artworks.length} paintings <Icon name="right" class="nudge" /></a>
	</div>
	<!-- Every painting the same height and uncropped: each takes the width its shape needs -->
	<div class="row">
		{#each recent as a, i (a.slug)}
			<div style:flex-grow={a.images[0].ratio}>
				<ArtCard art={a} sold={data.sold.includes(a.slug)} delay={i * 80} />
			</div>
		{/each}
	</div>
</section>

<style>
	.about {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
		gap: clamp(2rem, 7vw, 7rem);
		align-items: start;
		padding-top: clamp(1.5rem, 4vw, 3.5rem);
	}

	.photo {
		position: sticky;
		top: calc(var(--header) + 1.5rem);
		overflow: hidden;
		aspect-ratio: 4 / 5;
		max-height: calc(100svh - var(--header) - 3rem);
		width: 100%;
		background: var(--tone);
	}

	.photo img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 35%;
	}

	.lead {
		margin: 1.75rem 0;
		font-family: var(--serif);
		font-size: clamp(1.5rem, 2.3vw, 1.95rem);
		line-height: 1.28;
	}

	.body {
		display: grid;
		gap: 1.1rem;
		max-width: 62ch;
		color: var(--ink-2);
		font-size: 1.06rem;
	}

	dl {
		margin: 2.75rem 0 0;
		border-top: 1px solid var(--line);
	}

	dl div {
		display: grid;
		grid-template-columns: 8.5rem 1fr;
		gap: 1rem;
		padding-block: 0.8rem;
		border-bottom: 1px solid var(--line);
	}

	dt {
		color: var(--muted);
	}

	dd {
		margin: 0;
	}

	.contact {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-top: 2.25rem;
	}

	.recent {
		padding-top: var(--section);
	}

	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 0.25rem 2rem;
		margin-bottom: clamp(1.5rem, 3vw, 2.5rem);
	}

	.row {
		display: flex;
		gap: clamp(1rem, 2vw, 1.75rem);
	}

	.row > div {
		flex-basis: 0;
		min-width: 0;
	}

	@media (max-width: 860px) {
		.about {
			grid-template-columns: 1fr;
		}
		.photo {
			position: relative;
			top: 0;
			max-width: 440px;
		}
		.row {
			display: grid;
			grid-template-columns: 1fr 1fr;
			align-items: end;
			gap: 1.75rem 1rem;
		}
	}
</style>
