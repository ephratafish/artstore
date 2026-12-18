<script lang="ts">
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { getSeries } from '#lib/artworks.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { reducedMotion } from '#lib/motion.ts';
	import { formatPrice } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const done = $derived(
		({ added: 'Painting added.', saved: 'Changes saved.', removed: 'Painting removed.' } as Record<string, string>)[
			page.url.searchParams.get('done') ?? ''
		]
	);
	const hiddenCount = $derived(data.all.filter((a) => a.hidden).length);
</script>

<svelte:head>
	<title>Paintings · Studio</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="top">
	<div>
		<h1>Paintings</h1>
		<p>
			{data.all.length} in total{hiddenCount ? `, ${hiddenCount} hidden` : ''}. This is their order on the site, and the first five take turns at the top of
			the home page.
		</p>
	</div>
	<a href="/studio/works/new" class="btn">Add a painting</a>
</div>

{#if form?.message}<p class="notice bad" role="alert">{form.message}</p>
{:else if done}<p class="notice good" role="status">{done}</p>{/if}

<ul>
	{#each data.all as art, i (art.slug)}
		<li class:hidden={art.hidden} animate:flip={{ duration: () => (reducedMotion() ? 0 : 350), easing: cubicOut }}>
			<a href="/studio/works/{art.slug}" class="pic" tabindex="-1" aria-hidden="true"><img src={art.images[0].src} alt="" loading="lazy" /></a>
			<div class="what">
				<h2 class="work"><a href="/studio/works/{art.slug}">{art.title}</a></h2>
				<span class="muted">{getSeries(art.series)?.title}, {art.year}, {art.dimensions.replaceAll(' ', '\u00a0')}</span>
			</div>
			<span class="price">{formatPrice(art.price)}</span>
			<span class="state">
				{#if art.hidden}Hidden{:else if art.sold}<i></i>Sold{:else}Available{/if}
			</span>
			<div class="bar">
				<form method="POST" action="?/move" use:enhance>
					<input type="hidden" name="slug" value={art.slug} />
					<button class="small icon" name="dir" value="up" disabled={i === 0} aria-label="Move {art.title} up"><Icon name="up" /></button>
					<button class="small icon" name="dir" value="down" disabled={i === data.all.length - 1} aria-label="Move {art.title} down"><Icon name="down" /></button>
				</form>
				<form method="POST" action="?/visibility" use:enhance>
					<input type="hidden" name="slug" value={art.slug} />
					<button class="small toggle" name="hidden" value={String(!art.hidden)} aria-label="{art.hidden ? 'Show' : 'Hide'} {art.title}">{art.hidden ? 'Show' : 'Hide'}</button>
				</form>
				<a class="small" href="/studio/works/{art.slug}" aria-label="Edit {art.title}">Edit</a>
			</div>
		</li>
	{:else}
		<li class="none">
			<p>No paintings yet.</p>
			<p class="muted">Add a photo, a size and a price, and it’s on the site.</p>
		</li>
	{/each}
</ul>

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--line);
	}

	li {
		display: grid;
		grid-template-columns: 60px minmax(0, 1fr) 7rem 6rem auto;
		align-items: center;
		gap: 0.6rem 1.25rem;
		padding-block: 0.7rem;
		border-bottom: 1px solid var(--line);
		background: var(--paper);
	}

	.none {
		display: block;
		padding-block: 2.5rem;
	}

	.pic img {
		width: 60px;
		height: 72px;
		object-fit: cover;
		transition: opacity 0.25s var(--ease);
	}

	.hidden .pic img {
		opacity: 0.35;
	}

	.what {
		display: grid;
	}

	.what h2 {
		font-family: var(--serif);
		font-size: 1.4rem;
		font-weight: 400;
	}

	.what h2 a:hover {
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 0.2em;
	}

	.price {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.state {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.94rem;
		color: var(--ink-2);
	}

	.hidden .state {
		color: var(--muted);
	}

	i {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: var(--sold);
	}

	form {
		display: flex;
		gap: 0.35rem;
	}

	.toggle {
		min-width: 4.4rem;
	}

	@media (max-width: 860px) {
		li {
			grid-template-columns: 60px minmax(0, 1fr) auto;
		}
		.price {
			grid-area: 1 / 3;
			align-self: start;
			padding-top: 0.3rem;
		}
		.state {
			grid-area: 2 / 1;
		}
		.bar {
			grid-area: 2 / 2 / auto / 4;
			flex-wrap: nowrap;
			justify-content: flex-end;
		}
	}
</style>
