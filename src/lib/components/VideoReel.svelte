<script lang="ts">
	import { fade } from 'svelte/transition';
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import { coverOf, formatCount, formatDay, formatLength, tiktokUrl, type Video } from '#lib/videos.ts';

	let {
		videos,
		start,
		onchange,
		onclose
	}: { videos: Video[]; start: string; onchange: (id: string) => void; onclose: () => void } = $props();

	const site = $derived(page.data.site);
	const PLAYER = 'https://www.tiktok.com';

	let root = $state<HTMLElement>();
	let scroller = $state<HTMLElement>();
	let frame = $state<HTMLIFrameElement>();

	let index = $state(untrack(() => Math.max(0, videos.findIndex((v) => v.id === start))));
	/** The slide whose player is mounted. Only ever one: TikTok rate-limits eager loading. */
	let loaded = $state<string | null>(null);
	let attempt = $state(0);
	let status = $state<'loading' | 'playing' | 'paused' | 'error'>('loading');
	let muted = $state(false);
	let time = $state(0);
	let length = $state(0);
	let fullscreen = $state(false);
	let canFullscreen = $state(false);

	const current = $derived(videos[index]);
	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	function send(type: string, value?: unknown) {
		frame?.contentWindow?.postMessage({ type, value, 'x-tiktok-player': true }, PLAYER);
	}

	// Mount the player once the slide has settled, so flicking past videos doesn't load them
	$effect(() => {
		const id = current.id;
		void attempt;
		loaded = null;
		status = 'loading';
		time = 0;
		length = current.duration;
		const settle = setTimeout(() => (loaded = id), 280);
		// Nothing heard from TikTok at all (offline or blocked)
		const giveUp = setTimeout(() => {
			if (status === 'loading') status = 'error';
		}, 15_000);
		return () => {
			clearTimeout(settle);
			clearTimeout(giveUp);
		};
	});

	let soundCheck: ReturnType<typeof setTimeout> | undefined;
	$effect(() => () => clearTimeout(soundCheck));

	function onmessage(e: MessageEvent) {
		if (e.origin !== PLAYER || !frame || e.source !== frame.contentWindow) return;
		const { type, value } = e.data ?? {};
		if (type === 'onPlayerReady') {
			send(muted ? 'mute' : 'unMute');
			send('play');
			// Some browsers refuse to start with sound; start silently there instead
			clearTimeout(soundCheck);
			const id = loaded;
			soundCheck = setTimeout(() => {
				if (loaded !== id || status !== 'loading') return;
				muted = true;
				send('mute');
				send('play');
			}, 3000);
		} else if (type === 'onStateChange') {
			if (value === 1) status = 'playing';
			else if (value === 2) status = 'paused';
		} else if (type === 'onCurrentTime') {
			time = value?.currentTime ?? 0;
			if (value?.duration) length = value.duration;
		} else if (type === 'onPlayerError' || type === 'onError') {
			status = 'error';
		}
	}

	function toggle() {
		if (status === 'playing') send('pause');
		else if (status !== 'error') send('play');
	}

	function toggleSound() {
		muted = !muted;
		send(muted ? 'mute' : 'unMute');
	}

	function go(to: number) {
		if (!scroller || to < 0 || to >= videos.length) return;
		scroller.scrollTo({ top: to * scroller.clientHeight, behavior: reduced() ? 'instant' : 'smooth' });
	}

	function onscroll() {
		if (!scroller) return;
		const at = Math.min(videos.length - 1, Math.max(0, Math.round(scroller.scrollTop / scroller.clientHeight)));
		if (at === index) return;
		index = at;
		onchange(videos[at].id);
	}

	// Rotating the phone or entering full screen changes the slide height: stay on the same video
	function onresize() {
		scroller?.scrollTo({ top: index * scroller.clientHeight, behavior: 'instant' });
	}

	async function toggleFullscreen() {
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else await root?.requestFullscreen();
		} catch {
			// the browser said no; the player already fills the page
		}
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		const el = e.target as HTMLElement;
		if (e.key === 'Escape') onclose();
		else if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'j') go(index + 1);
		else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'k') go(index - 1);
		else if (e.key === 'm') toggleSound();
		else if (e.key === 'f') toggleFullscreen();
		else if (e.key === ' ' && !el.closest('button, a')) toggle();
		else if (e.key === 'Tab') return trapFocus(e);
		else return;
		e.preventDefault();
	}

	function trapFocus(e: KeyboardEvent) {
		const items = [...(root?.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]), a, input') ?? [])];
		if (!items.length) return;
		const at = items.indexOf(document.activeElement as HTMLElement);
		const to = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at === items.length - 1 ? 0 : at + 1;
		items[to].focus();
		e.preventDefault();
	}

	const setup = (node: HTMLElement) =>
		untrack(() => {
			canFullscreen = document.fullscreenEnabled;
			const overflow = document.documentElement.style.overflow;
			document.documentElement.style.overflow = 'hidden';
			onresize();
			node.focus({ preventScroll: true });
			const observer = new ResizeObserver(onresize);
			if (scroller) observer.observe(scroller);
			return () => {
				observer.disconnect();
				document.documentElement.style.overflow = overflow;
				if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
			};
		});

	const playerSrc = (id: string) =>
		`${PLAYER}/player/v1/${id}?autoplay=1&loop=1&controls=0&progress_bar=0&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0&music_info=0&description=0&rel=0&native_context_menu=0`;
</script>

<svelte:window {onmessage} {onkeydown} />
<svelte:document onfullscreenchange={() => (fullscreen = !!document.fullscreenElement)} />

<div class="reel" role="dialog" aria-modal="true" aria-label="Video player" tabindex="-1" bind:this={root} transition:fade={{ duration: 250 }} {@attach setup}>
	<div class="scroller" bind:this={scroller} {onscroll}>
		{#each videos as video, i (video.id)}
			<section class="slide" aria-hidden={i !== index}>
				{#if Math.abs(i - index) <= 2}
					{@const active = i === index}
					<img class="backdrop" src={coverOf(video)} alt="" />
					<div class="stage">
						<img class="cover" src={coverOf(video)} alt="" />
						{#if active && loaded === video.id && status !== 'error'}
							<iframe
								bind:this={frame}
								class:ready={status !== 'loading'}
								src={playerSrc(video.id)}
								title={video.title || 'TikTok video'}
								allow="autoplay; encrypted-media; fullscreen"
								tabindex="-1"
							></iframe>
						{/if}
						<!-- Sits over the player so swipes and the wheel scroll the reel, and a tap plays or pauses -->
						<button class="tap" tabindex="-1" onclick={toggle} aria-label={status === 'playing' ? 'Pause' : 'Play'}>
							{#if active && status === 'paused'}
								<svg class="big" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" /></svg>
							{:else if active && status === 'loading'}
								<span class="spinner"></span>
							{/if}
						</button>
						{#if active && status === 'error'}
							<div class="error" role="status">
								<p>TikTok didn’t load this one here.</p>
								<div>
									<button class="pill" onclick={() => attempt++}>Try again</button>
									<a class="pill solid" href={tiktokUrl(video, site.tiktok)} target="_blank" rel="noreferrer">Open in TikTok <Icon name="out" size={15} class="nudge out" /></a>
								</div>
							</div>
						{/if}
					</div>
				{/if}
			</section>
		{/each}
	</div>

	<div class="info">
		<p class="meta">{formatDay(current.date)} · {formatLength(current.duration)}</p>
		{#if current.caption}
			<p class="caption">
				{#each current.caption.split(/(#[^\s#]+)/u) as part}{#if part.startsWith('#')}<span>{part}</span>{:else}{part}{/if}{/each}
			</p>
		{/if}
		<p class="stats">{formatCount(current.views)} views · {formatCount(current.likes)} likes · {formatCount(current.comments)} comments</p>
		<a class="pill solid" href={tiktokUrl(current, site.tiktok)} target="_blank" rel="noreferrer" onclick={() => send('pause')}>Open in TikTok <Icon name="out" size={15} class="nudge out" /></a>
	</div>

	<div class="tools">
		<button onclick={onclose} aria-label="Close">
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
		</button>
		{#if canFullscreen}
			<button onclick={toggleFullscreen} aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d={fullscreen ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
				</svg>
			</button>
		{/if}
		<button onclick={toggleSound} aria-label={muted ? 'Turn sound on' : 'Mute'}>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
				<path d={muted ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11'} />
			</svg>
		</button>
	</div>

	<div class="steps">
		<button onclick={() => go(index - 1)} disabled={index === 0} aria-label="Previous video">
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14.5l6-6 6 6" /></svg>
		</button>
		<button onclick={() => go(index + 1)} disabled={index === videos.length - 1} aria-label="Next video">
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6" /></svg>
		</button>
	</div>

	<input
		class="seek"
		type="range"
		min="0"
		max={length || 1}
		step="0.1"
		value={time}
		style:--p="{length ? Math.min(100, (time / length) * 100) : 0}%"
		aria-label="Position in video"
		aria-valuetext="{formatLength(time)} of {formatLength(length)}"
		disabled={status === 'loading' || status === 'error'}
		oninput={(e) => {
			time = e.currentTarget.valueAsNumber;
			send('seekTo', time);
		}}
	/>
</div>

<style>
	/* Always dark, whatever the theme: it's a screening room */
	.reel {
		--cream: #f0ece4;
		--video: min(100vw, calc(100dvh * 9 / 16));
		position: fixed;
		inset: 0;
		z-index: 150;
		background: #080706;
		color: var(--cream);
		outline: none;
	}

	.scroller {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
		scroll-snap-type: y mandatory;
		scrollbar-width: none;
	}

	.scroller::-webkit-scrollbar {
		display: none;
	}

	.slide {
		position: relative;
		height: 100%;
		display: grid;
		place-items: center;
		overflow: hidden;
		scroll-snap-align: start;
		scroll-snap-stop: always;
	}

	.backdrop {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: blur(50px) brightness(0.35);
		transform: scale(1.2);
	}

	.stage {
		position: relative;
		width: var(--video);
		height: 100%;
		background: #000;
	}

	.cover,
	iframe,
	.tap {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
	}

	.cover {
		object-fit: contain;
	}

	iframe {
		opacity: 0;
		transition: opacity 0.3s;
	}

	iframe.ready {
		opacity: 1;
	}

	.tap {
		display: grid;
		place-items: center;
		padding: 0;
		background: none;
		color: inherit;
		cursor: pointer;
	}

	.big {
		width: 84px;
		fill: rgb(239 233 223 / 0.9);
		filter: drop-shadow(0 4px 20px rgb(0 0 0 / 0.5));
	}

	.spinner {
		width: 38px;
		height: 38px;
		border: 2px solid rgb(239 233 223 / 0.25);
		border-top-color: var(--cream);
		border-radius: 50%;
		animation: spin 0.9s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	.error {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 1.1rem;
		padding: 1.5rem;
		text-align: center;
		background: rgb(8 7 6 / 0.72);
		pointer-events: none;
	}

	.error p {
		font-family: var(--serif);
		font-size: 1.6rem;
		line-height: 1.15;
	}

	.error div {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		pointer-events: auto;
	}

	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		height: 2.75rem;
		padding: 0 1.2rem;
		border: 1px solid rgb(239 233 223 / 0.35);
		border-radius: var(--radius);
		background: none;
		color: var(--cream);
		font: inherit;
		font-size: 0.86rem;
		font-weight: 450;
		white-space: nowrap;
		cursor: pointer;
		transition:
			background 0.3s,
			border-color 0.3s;
	}

	.pill:hover {
		border-color: var(--cream);
	}

	.pill.solid {
		background: var(--cream);
		border-color: var(--cream);
		color: #16130f;
	}

	.pill.solid:hover {
		background: #fff;
	}

	/* Beside the video when there's room, over its foot when there isn't */
	.info {
		position: absolute;
		left: calc(50% + var(--video) / 2 + 2rem);
		bottom: 2.5rem;
		width: min(300px, calc(50vw - var(--video) / 2 - 7rem));
	}

	.meta,
	.stats {
		font-size: 0.8rem;
		color: rgb(239 233 223 / 0.72);
	}

	.caption {
		margin: 0.5rem 0;
		max-height: 40vh;
		overflow-y: auto;
		font-size: 0.98rem;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	.caption span {
		color: rgb(239 233 223 / 0.6);
	}

	.info .pill {
		margin-top: 1rem;
	}

	.tools,
	.steps {
		position: absolute;
		right: 1.25rem;
		display: grid;
		gap: 0.6rem;
	}

	.tools {
		top: 1.25rem;
	}

	.steps {
		top: 50%;
		translate: 0 -50%;
	}

	.tools button,
	.steps button {
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		padding: 0;
		border: 1px solid rgb(239 233 223 / 0.2);
		border-radius: 50%;
		background: rgb(14 13 11 / 0.5);
		color: var(--cream);
		cursor: pointer;
		transition:
			background 0.3s,
			opacity 0.3s;
	}

	.tools button:hover,
	.steps button:hover:not(:disabled) {
		background: rgb(60 56 50 / 0.8);
	}

	.steps button:disabled {
		opacity: 0.35;
		cursor: default;
	}

	.tools svg,
	.steps svg {
		width: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.seek {
		position: absolute;
		left: 50%;
		bottom: 0;
		translate: -50% 0;
		width: var(--video);
		height: 18px;
		margin: 0;
		appearance: none;
		cursor: pointer;
		background: linear-gradient(to right, var(--cream) var(--p), rgb(239 233 223 / 0.25) var(--p)) bottom / 100% 3px no-repeat;
	}

	.seek::-webkit-slider-thumb {
		appearance: none;
		width: 12px;
		height: 12px;
		margin-top: 9px;
		border-radius: 50%;
		background: var(--cream);
	}

	.seek::-moz-range-thumb {
		width: 12px;
		height: 12px;
		border: 0;
		border-radius: 50%;
		background: var(--cream);
	}

	.seek:disabled {
		opacity: 0;
	}

	.reel :focus-visible {
		outline-color: var(--cream);
	}

	@media (max-width: 900px), (max-aspect-ratio: 11/10) {
		.info {
			left: calc(50% - var(--video) / 2);
			bottom: 0;
			width: var(--video);
			padding: 5rem 1rem calc(1.75rem + env(safe-area-inset-bottom));
			background: linear-gradient(transparent, rgb(8 7 6 / 0.85));
			/* let swipes through to the video */
			pointer-events: none;
		}

		.info .pill {
			pointer-events: auto;
			margin-top: 0.8rem;
		}

		.caption {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 3;
			line-clamp: 3;
			overflow: hidden;
			font-size: 0.92rem;
		}

		.tools {
			top: calc(0.9rem + env(safe-area-inset-top));
			right: 0.9rem;
		}
	}

	/* On touch you swipe, so the arrows would only cover the picture */
	@media (hover: none) {
		.steps {
			display: none;
		}
	}
</style>
