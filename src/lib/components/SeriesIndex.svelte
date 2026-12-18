<script lang="ts">
	import { toneOf, type Artwork, type Series } from '#lib/artworks.ts';
	import Icon from './Icon.svelte';

	/** The series as a list. Pointing at one shows its painting and gives the wall its colour. */
	let { series, artworks }: { series: Series[]; artworks: Artwork[] } = $props();

	const rows = $derived(
		series
			.map((s) => ({ ...s, works: artworks.filter((a) => a.series === s.slug) }))
			.filter((s) => s.works.length)
			.map((s) => ({ ...s, cover: s.works[0].images[0] }))
	);
	let current = $state(0);
</script>

{#if rows.length}
	<section class="toned" style:--tone={toneOf(rows[current]?.cover)} aria-labelledby="series-title">
		<div class="wrap">
			<h2 id="series-title">Series</h2>
			<div class="split">
				<ul>
					{#each rows as s, i (s.slug)}
						<li>
							<a href="/works?series={s.slug}" class:on={i === current} onpointerenter={() => (current = i)} onfocus={() => (current = i)}>
								<img class="thumb" src={s.cover.src} alt="" loading="lazy" />
								<span class="name">{s.title}</span>
								<span class="blurb">{s.blurb}</span>
								<span class="count">{s.works.length} {s.works.length === 1 ? 'painting' : 'paintings'}</span>
								<Icon name="right" size={22} class="nudge" />
							</a>
						</li>
					{/each}
				</ul>
				<div class="preview" aria-hidden="true">
					{#each rows as s, i (s.slug)}
						<img src={s.cover.src} alt="" loading="lazy" class:on={i === current} style:aspect-ratio={s.cover.ratio} style:--r={s.cover.ratio} />
					{/each}
				</div>
			</div>
		</div>
	</section>
{/if}

<style>
	section {
		margin-top: var(--section);
		padding-block: clamp(4rem, 8vw, 7rem);
		transition: --tone 0.8s var(--ease);
	}

	.split {
		display: grid;
		grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
		gap: clamp(2rem, 6vw, 6rem);
		align-items: center;
		margin-top: clamp(1.75rem, 3vw, 2.5rem);
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid color-mix(in oklab, var(--ink) 22%, transparent);
	}

	li {
		border-bottom: 1px solid color-mix(in oklab, var(--ink) 22%, transparent);
	}

	a {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: center;
		gap: 0.2rem 1.5rem;
		padding-block: 1.35rem;
	}

	.thumb {
		display: none;
	}

	.name {
		grid-area: 1 / 1;
		font-family: var(--serif);
		font-size: clamp(2rem, 3.4vw, 2.9rem);
		line-height: 1.1;
		transition: transform 0.5s var(--ease-out);
	}

	a.on .name {
		transform: translateX(0.75rem);
	}

	.blurb {
		grid-row: 2;
		grid-column: 1;
		max-width: 48ch;
		color: var(--ink-2);
	}

	.count {
		grid-area: 1 / 2;
		font-size: 0.94rem;
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}

	a > :global(svg) {
		grid-area: 1 / 3;
		opacity: 0.55;
	}

	a.on > :global(svg) {
		opacity: 1;
	}

	.preview {
		display: grid;
		place-items: center;
		height: min(62vh, 540px);
		container-type: size;
	}

	.preview img {
		grid-area: 1 / 1;
		width: min(100cqw, 100cqh * var(--r));
		box-shadow: var(--shadow);
		opacity: 0;
		clip-path: inset(0 0 100% 0);
		transition:
			opacity 0.3s var(--ease) 0.2s,
			clip-path 0s 0.5s;
	}

	.preview img.on {
		z-index: 1;
		opacity: 1;
		/* room for the shadow */
		clip-path: inset(-60px);
		transition:
			opacity 0.2s var(--ease),
			clip-path 0.8s var(--ease-out);
	}

	@media (max-width: 860px) {
		.split {
			grid-template-columns: 1fr;
		}
		.preview {
			display: none;
		}
		a {
			grid-template-columns: 5rem minmax(0, 1fr) auto;
			gap: 0.1rem 1.1rem;
			padding-block: 1rem;
		}
		.thumb {
			display: block;
			grid-area: 1 / 1 / 4;
			width: 5rem;
			height: 6rem;
			object-fit: cover;
		}
		.blurb {
			grid-column: 2;
		}
		.name {
			grid-area: 1 / 2;
			font-size: 1.8rem;
			align-self: end;
		}
		a.on .name {
			transform: none;
		}
		.count {
			grid-area: 3 / 2;
			font-size: 0.9rem;
		}
		.blurb {
			font-size: 0.94rem;
			line-height: 1.4;
		}
		a > :global(svg) {
			grid-area: 1 / 3 / 4;
		}
	}
</style>
