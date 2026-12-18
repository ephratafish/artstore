<script lang="ts">
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { pushState, replaceState } from '$app/navigation';
	import Icon from '#lib/components/Icon.svelte';
	import VideoReel from '#lib/components/VideoReel.svelte';
	import { coverOf, formatCount, formatDay, formatLength, topics, videos } from '#lib/videos.ts';

	const site = $derived(page.data.site);
	let topic = $state('all');
	let sort = $state<'newest' | 'views' | 'likes'>('newest');

	const shown = $derived.by(() => {
		const list = videos.filter((v) => topic === 'all' || v.topics.includes(topic));
		if (sort === 'views') list.sort((a, b) => b.views - a.views);
		if (sort === 'likes') list.sort((a, b) => b.likes - a.likes);
		return list;
	});

	const countFor = (slug: string) => (slug === 'all' ? videos.length : videos.filter((v) => v.topics.includes(slug)).length);

	// The open video lives in the URL (?v=id): shareable, and the phone's back button closes it
	let linked = $state(page.url.searchParams.get('v'));
	let pushed = false;
	const openId = $derived(page.state.video ?? linked);
	const isOpen = $derived(shown.some((v) => v.id === openId));

	function open(id: string) {
		linked = null;
		pushed = true;
		pushState(`/videos?v=${id}`, { video: id });
	}

	async function close() {
		const id = openId;
		if (pushed) history.back();
		else {
			linked = null;
			replaceState('/videos', {});
		}
		pushed = false;
		await tick();
		document.getElementById(`v-${id}`)?.focus();
	}
</script>

<svelte:head>
	<title>Videos — {site.name}</title>
	<meta name="description" content="Painting videos by {site.name}: canvases, murals, sketches and exhibitions." />
</svelte:head>

<header class="wrap">
	<div>
		<h1>Videos</h1>
		<p>{videos.length} clips of canvases, murals, sketches and days out.</p>
	</div>
	{#if site.tiktok}<a class="more" href={site.tiktok} target="_blank" rel="noreferrer">Follow on TikTok <Icon name="out" size={17} class="nudge out" /></a>{/if}
</header>

<div class="filters">
	<div class="wrap row">
		<div class="tabs" role="group" aria-label="Topic">
			{#each [{ slug: 'all', title: 'All' }, ...topics] as t (t.slug)}
				<button aria-pressed={topic === t.slug} onclick={() => (topic = t.slug)}>
					{t.title}<span class="n">{countFor(t.slug)}</span>
				</button>
			{/each}
		</div>
		<select class="select" bind:value={sort} aria-label="Sort">
			<option value="newest">Newest</option>
			<option value="views">Most viewed</option>
			<option value="likes">Most liked</option>
		</select>
	</div>
</div>

<section class="wrap" aria-label="Videos">
	{#key `${topic} ${sort}`}
		<ul>
			{#each shown as video, i (video.id)}
				<li>
					<button id="v-{video.id}" onclick={() => open(video.id)} aria-label="Play video: {video.title || formatDay(video.date)}">
						<img src={coverOf(video)} alt="" loading={i < 5 ? 'eager' : 'lazy'} decoding="async" />
						<span class="play"><Icon name="play" size={20} /></span>
						<span class="length">{formatLength(video.duration)}</span>
					</button>
					{#if video.title}<p class="title">{video.title}</p>{/if}
					<p class="meta"><span>{formatDay(video.date)}</span><span>{formatCount(video.views)} views</span></p>
				</li>
			{/each}
		</ul>
	{/key}
</section>

{#if isOpen && openId}
	<VideoReel
		videos={shown}
		start={openId}
		onchange={(id) => replaceState(`/videos?v=${id}`, { video: id })}
		onclose={close}
	/>
{/if}

<style>
	header {
		display: flex;
		justify-content: space-between;
		align-items: end;
		flex-wrap: wrap;
		gap: 0.5rem 2rem;
		padding-block: clamp(1.75rem, 5vw, 4rem) clamp(1.25rem, 3vw, 2.25rem);
	}

	header p {
		margin-top: 0.75rem;
		color: var(--ink-2);
	}

	section {
		padding-top: clamp(1.5rem, 3vw, 2.25rem);
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(210px, 45%), 1fr));
		gap: clamp(1.5rem, 3vw, 2.5rem) clamp(0.75rem, 1.5vw, 1.25rem);
		margin: 0;
		padding: 0;
		list-style: none;
		animation: swap 0.35s var(--ease);
	}

	@keyframes swap {
		from {
			opacity: 0;
		}
	}

	li button {
		position: relative;
		display: block;
		width: 100%;
		aspect-ratio: 3 / 4;
		padding: 0;
		border: 0;
		overflow: hidden;
		background: var(--raise);
		color: #f0ece4;
		font: inherit;
		cursor: pointer;
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 1.1s var(--ease-out);
	}

	li button:hover img {
		transform: scale(1.03);
	}

	.play,
	.length {
		position: absolute;
		bottom: 0.7rem;
		background: rgb(15 14 13 / 0.72);
	}

	.play {
		left: 0.7rem;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		transition:
			background-color 0.25s var(--ease),
			color 0.25s var(--ease);
	}

	li button:hover .play {
		background: #f0ece4;
		color: #131211;
	}

	.length {
		right: 0.7rem;
		padding: 0.15rem 0.45rem;
		border-radius: var(--radius);
		font-size: 0.82rem;
		font-variant-numeric: tabular-nums;
	}

	.title {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		margin-top: 0.7rem;
		line-height: 1.4;
		overflow-wrap: anywhere;
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 0.5rem;
		margin-top: 0.55rem;
		font-size: 0.9rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.title + .meta {
		margin-top: 0.2rem;
	}

	@media (max-width: 700px) {
		.row {
			flex-direction: column;
			align-items: stretch;
		}
		.tabs {
			margin-inline: calc(var(--gutter) * -1);
			padding-inline: var(--gutter);
		}
		.select {
			align-self: flex-end;
		}
	}
</style>
