<script lang="ts">
	import { coverOf, formatDay, formatLength, videos } from '#lib/videos.ts';
	import Icon from './Icon.svelte';

	/** The newest videos in a row you can swipe or step through. */
	const latest = videos.slice(0, 12);

	let rail = $state<HTMLElement>();
	let atStart = $state(true);
	let atEnd = $state(false);

	function measure() {
		if (!rail) return;
		atStart = rail.scrollLeft < 8;
		atEnd = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
	}

	const step = (dir: number) => rail?.scrollBy({ left: dir * rail.clientWidth * 0.75 });
</script>

<section aria-labelledby="videos-title">
	<div class="wrap head">
		<h2 id="videos-title">In the studio</h2>
		<div class="side">
			<a href="/videos" class="more">All {videos.length} videos <Icon name="right" class="nudge" /></a>
			<div class="arrows">
				<button onclick={() => step(-1)} disabled={atStart} aria-label="Scroll back"><Icon name="left" /></button>
				<button onclick={() => step(1)} disabled={atEnd} aria-label="Scroll forward"><Icon name="right" /></button>
			</div>
		</div>
	</div>
	<ul bind:this={rail} onscroll={measure}>
		{#each latest as v (v.id)}
			<li>
				<a href="/videos?v={v.id}" aria-label="Play video: {v.title || formatDay(v.date)}">
					<span class="cover">
						<img src={coverOf(v)} alt="" loading="lazy" decoding="async" />
						<span class="play"><Icon name="play" size={20} /></span>
					</span>
					<span class="meta"><span>{formatDay(v.date)}</span><span>{formatLength(v.duration)}</span></span>
				</a>
			</li>
		{/each}
	</ul>
</section>

<style>
	section {
		padding-top: var(--section);
	}

	.head {
		display: flex;
		justify-content: space-between;
		align-items: end;
		flex-wrap: wrap;
		gap: 0.5rem 2rem;
		margin-bottom: clamp(1.25rem, 3vw, 2rem);
	}

	.side {
		display: flex;
		align-items: center;
		gap: 1.25rem;
	}

	.arrows {
		display: flex;
	}

	.arrows button {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--ink);
		cursor: pointer;
		transition:
			background-color 0.2s var(--ease),
			opacity 0.2s var(--ease);
	}

	.arrows button:hover {
		background: var(--raise);
	}

	.arrows button:disabled {
		opacity: 0.3;
		background: none;
		cursor: default;
	}

	@media (hover: none) {
		.arrows {
			display: none;
		}
	}

	ul {
		--edge: max(var(--gutter), calc((100vw - var(--max)) / 2 + var(--gutter)));
		display: flex;
		gap: clamp(0.75rem, 1.4vw, 1.25rem);
		margin: 0;
		padding: 4px var(--edge);
		list-style: none;
		overflow-x: auto;
		scroll-snap-type: x proximity;
		scroll-padding-inline: var(--edge);
		scroll-behavior: smooth;
		scrollbar-width: none;
	}

	ul::-webkit-scrollbar {
		display: none;
	}

	li {
		flex: 0 0 clamp(170px, 19vw, 250px);
		scroll-snap-align: start;
	}

	a {
		display: block;
	}

	.cover {
		position: relative;
		display: block;
		aspect-ratio: 3 / 4;
		overflow: hidden;
		background: var(--raise);
	}

	.cover img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 1.1s var(--ease-out);
	}

	a:hover img {
		transform: scale(1.03);
	}

	.play {
		position: absolute;
		left: 0.75rem;
		bottom: 0.75rem;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: rgb(15 14 13 / 0.72);
		color: #f0ece4;
		transition:
			background-color 0.25s var(--ease),
			color 0.25s var(--ease);
	}

	a:hover .play {
		background: #f0ece4;
		color: #131211;
	}

	.meta {
		display: flex;
		justify-content: space-between;
		margin-top: 0.6rem;
		font-size: 0.9rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	li a:focus-visible {
		outline-offset: 2px;
	}
</style>
