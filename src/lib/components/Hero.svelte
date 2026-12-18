<script lang="ts">
	import { onMount } from 'svelte';
	import { toneOf, type Artwork } from '#lib/artworks.ts';
	import { reducedMotion } from '#lib/motion.ts';
	import Icon from './Icon.svelte';

	/**
	 * One painting at a time. The wall takes its colour first, then the painting appears.
	 * Waits while someone is pointing at it, while it is out of sight, and once it is paused.
	 */
	let { artworks, intro, total }: { artworks: Artwork[]; intro: string; total: number } = $props();

	const SECONDS = 6;
	const wall = $derived(artworks.slice(0, 5));

	let index = $state(0);
	const art = $derived(wall[index] ?? wall[0]);
	/** How many paintings to load: the one showing and the one after it. */
	let reached = $state(0);
	let started = $state(false);
	let playing = $state(true);
	let held = $state(false);
	let visible = $state(true);
	const running = $derived(started && playing && !held && visible && wall.length > 1);

	function show(to: number) {
		index = (to + wall.length) % wall.length;
		reached = Math.max(reached, index + 1);
		if (index === wall.length - 1 || to < 0) reached = wall.length;
	}

	onMount(() => {
		if (reducedMotion()) playing = false;
		started = true;
		reached = 1;
	});

	$effect(() => {
		if (!running) return;
		const next = index + 1;
		const timer = setTimeout(() => show(next), SECONDS * 1000);
		return () => clearTimeout(timer);
	});

	const watch = (node: HTMLElement) => {
		let inView = true;
		const update = () => (visible = inView && !document.hidden);
		const io = new IntersectionObserver(([e]) => {
			inView = e.isIntersecting;
			update();
		});
		io.observe(node);
		document.addEventListener('visibilitychange', update);
		return () => {
			io.disconnect();
			document.removeEventListener('visibilitychange', update);
		};
	};
</script>

<section class="hero toned" style:--tone={toneOf(art?.images[0])} {@attach watch}>
	<div class="wrap grid">
		<div class="intro">
			<h1>Colour that refuses to sit still.</h1>
			<p>{intro}</p>
			<div class="actions">
				<a href="/works" class="btn">See all {total} paintings <Icon name="right" class="nudge" /></a>
				<a href="/about" class="btn ghost">About me</a>
			</div>
		</div>

		{#if art}
			<div class="show" role="group" aria-label="Selected paintings">
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="stage" onpointerenter={(e) => (held = e.pointerType === 'mouse')} onpointerleave={() => (held = false)}>
					{#each wall as a, i (a.slug)}
						{@const img = a.images[0]}
						<a
							href="/works/{a.slug}"
							class:on={i === index}
							style:--tone={toneOf(img)}
							style:--r={img.ratio}
							inert={i !== index}
							onfocus={() => (held = true)}
							onblur={() => (held = false)}
						>
							{#if i <= reached}
								<img src={img.src} alt={img.alt} data-art={a.slug} fetchpriority={i === 0 ? 'high' : 'auto'} />
							{/if}
						</a>
					{/each}
				</div>
				<div class="label" class:alone={wall.length < 2}>
					{#if wall.length > 1}
						<button class="pause" onclick={() => (playing = !playing)} aria-label={playing ? 'Pause the paintings' : 'Play the paintings'}>
							<Icon name={playing ? 'pause' : 'play'} />
						</button>
						<button class="prev" onclick={() => show(index - 1)} aria-label="Previous painting"><Icon name="left" /></button>
						<button class="next" onclick={() => show(index + 1)} aria-label="Next painting"><Icon name="right" /></button>
					{/if}
					{#key art.slug}
						<p>
							<a href="/works/{art.slug}" class="work">{art.title}</a>
							<span>{art.medium}, {art.dimensions.replaceAll(' ', '\u00a0')}, {art.year}</span>
						</p>
					{/key}
				</div>
			</div>
		{/if}
	</div>
</section>

<style>
	.hero {
		/* slides under the header, so the colour reaches the top of the page */
		margin-top: calc(var(--header) * -1);
		padding-top: var(--header);
		transition: --tone 1.4s var(--ease);
	}

	.grid {
		display: grid;
		grid-template-columns: minmax(0, 6fr) minmax(0, 6fr);
		gap: clamp(2rem, 5vw, 5rem);
		align-items: center;
		min-height: min(calc(100svh - var(--header)), 860px);
		padding-block: clamp(1.5rem, 3vw, 2.5rem) clamp(2.5rem, 4vw, 3.5rem);
	}

	h1 {
		max-width: 9ch;
		font-size: clamp(3.4rem, 8vw, 7.25rem);
		line-height: 0.96;
		letter-spacing: -0.025em;
	}

	.intro p {
		max-width: 42ch;
		margin-top: 1.75rem;
		font-size: 1.1rem;
		color: var(--ink-2);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-top: 2rem;
	}

	.btn.ghost {
		border-color: color-mix(in oklab, var(--ink) 35%, transparent);
	}

	.btn.ghost:hover {
		border-color: var(--ink);
	}

	.stage {
		position: relative;
		height: min(66svh, 620px);
		container-type: size;
	}

	.stage a {
		position: absolute;
		inset: 0;
		margin: auto;
		width: min(100cqw, 100cqh * var(--r));
		aspect-ratio: var(--r);
		background: var(--tone);
		box-shadow: var(--shadow);
		visibility: hidden;
		opacity: 0;
		clip-path: inset(100% 0 0 0);
		/* leaving: hold still underneath until the next one has covered it, then go */
		transition:
			opacity 0.5s var(--ease) 0.35s,
			visibility 0s 0.9s,
			clip-path 0s 0.9s;
	}

	.stage a.on {
		z-index: 1;
		visibility: visible;
		opacity: 1;
		clip-path: inset(-70px);
		transition: clip-path 1s var(--ease-out);
	}

	.stage img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		opacity: 0;
		transition: opacity 0.1s 0.9s;
	}

	.stage .on img {
		opacity: 1;
		transition: opacity 0.9s var(--ease) 0.4s;
	}

	.label {
		display: grid;
		grid-template-columns: 44px 44px minmax(0, 22rem) 44px 44px;
		justify-content: center;
		align-items: center;
		min-height: 3.6rem;
		margin-top: 1.1rem;
	}

	.label.alone {
		grid-template-columns: 1fr;
	}

	.label p {
		grid-area: 1 / 3;
		text-align: center;
		font-size: 0.94rem;
		line-height: 1.4;
		color: var(--ink-2);
		animation: settle 0.6s 0.3s var(--ease-out) both;
	}

	.label span {
		display: block;
		text-wrap: balance;
	}

	.label .work {
		display: block;
		font-size: 1.5rem;
		line-height: 1.2;
		color: var(--ink);
	}

	@keyframes settle {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}

	.alone p {
		grid-column: 1;
	}

	.prev {
		grid-area: 1 / 2;
	}

	.next {
		grid-area: 1 / 4;
	}

	.pause {
		grid-area: 1 / 5;
	}

	.label button {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--ink-2);
		cursor: pointer;
		transition:
			color 0.2s var(--ease),
			background-color 0.2s var(--ease);
	}

	.label button:hover {
		color: var(--ink);
		background: color-mix(in oklab, var(--ink) 10%, transparent);
	}

	@media (max-width: 860px) {
		.grid {
			grid-template-columns: 1fr;
			min-height: 0;
			gap: 2.5rem;
		}
		h1 {
			font-size: clamp(3.4rem, 15.5vw, 6rem);
		}
		.intro p {
			margin-top: 1.25rem;
			font-size: 1.05rem;
		}
		.actions {
			margin-top: 1.5rem;
		}
		.stage {
			height: min(64svh, 118vw);
		}
		.label {
			grid-template-columns: 0 44px minmax(0, 1fr) 44px 0;
		}
		.pause {
			grid-area: 2 / 3;
			justify-self: center;
		}
	}
</style>
