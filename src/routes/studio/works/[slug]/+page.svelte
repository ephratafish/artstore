<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { series, type ArtworkImage } from '#lib/artworks.ts';
	import Icon from '#lib/components/Icon.svelte';
	import SaveBar from '#lib/components/SaveBar.svelte';
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { reducedMotion } from '#lib/motion.ts';
	import { uploadImage } from '#lib/upload.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// The form is a draft: it keeps what was typed until it is saved
	const art = untrack(() => data.art);
	let images = $state<ArtworkImage[]>(art?.images.map((i) => ({ ...i })) ?? []);
	let uploading = $state(0);
	let uploadError = $state('');
	let saving = $state(false);
	let confirming = $state(false);
	let typed = $state(false);
	const before = untrack(() => JSON.stringify(images));
	const dirty = $derived(typed || JSON.stringify(images) !== before);

	const err = (key: string) => (form?.errors as Record<string, string> | undefined)?.[key];

	async function add(files: FileList | null) {
		uploadError = '';
		const list = [...(files ?? [])];
		uploading += list.length;
		for (const file of list) {
			try {
				images.push({ ...(await uploadImage(file)), alt: '' });
			} catch (e) {
				uploadError = (e as Error).message;
			}
			uploading--;
		}
	}

	function swap(a: number, b: number) {
		[images[a], images[b]] = [images[b], images[a]];
	}

	// `saving` stays on while a successful save takes you back to the list
	const submit = () => {
		saving = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			saving = false;
		};
	};
</script>

<svelte:head>
	<title>{art?.title ?? 'New painting'} · Studio</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<a href="/studio/works" class="more"><Icon name="left" class="nudge back" /> All paintings</a>
<div class="top">
	<h1 class:work={art}>{art?.title ?? 'New painting'}</h1>
	{#if art && !art.hidden}<a class="more" href="/works/{art.slug}" target="_blank" rel="noreferrer">See it on the site <Icon name="out" size={16} class="nudge out" /></a>{/if}
</div>

	<form method="POST" action="?/save" use:enhance={submit} oninput={() => (typed = true)}>
		<input type="hidden" name="images" value={JSON.stringify(images)} />

		<section class="panel">
			<header>
				<h2>Images</h2>
				<p>The first one is the main image. Large photos are shrunk for you.</p>
			</header>
			<div class="fields">
			{#each images as image, i (image.src)}
				<div class="image" animate:flip={{ duration: () => (reducedMotion() ? 0 : 300), easing: cubicOut }}>
					<img src={image.src} alt="" />
					<div class="about">
						<label class="field">What it shows
							<input bind:value={image.alt} placeholder="For people who can’t see it" maxlength="300" />
						</label>
						<label class="field">Caption (optional)
							<input bind:value={image.caption} placeholder="On the easel" maxlength="80" />
						</label>
						<div class="bar">
							<button type="button" class="small icon" disabled={i === 0} onclick={() => swap(i, i - 1)} aria-label="Move image {i + 1} earlier"><Icon name="up" /></button>
							<button type="button" class="small icon" disabled={i === images.length - 1} onclick={() => swap(i, i + 1)} aria-label="Move image {i + 1} later"><Icon name="down" /></button>
							<button type="button" class="small danger" onclick={() => images.splice(i, 1)} aria-label="Remove image {i + 1}">Remove</button>
							{#if i === 0}<span class="muted">Main image</span>{/if}
						</div>
					</div>
				</div>
			{/each}
			<div class="bar">
				<label class="small filepick">
					{#if uploading}<span class="spinner" aria-hidden="true"></span> Uploading {uploading}…{:else}<Icon name="share" size={16} /> {images.length ? 'Add more images' : 'Upload images'}{/if}
					<input type="file" accept="image/*" multiple disabled={uploading > 0}
						onchange={(e) => { const el = e.currentTarget; add(el.files).then(() => (el.value = '')); }} />
				</label>
				{#if uploadError || err('images')}<span class="problem" role="alert">{uploadError || err('images')}</span>{/if}
			</div>
			</div>
		</section>

		<section class="panel">
			<header>
				<h2>Details</h2>
				<p>Buyers see all of this on the painting’s page.</p>
			</header>
			<div class="fields">
			<label class="field" class:bad={err('title')}>Title
				<input name="title" value={art?.title ?? ''} maxlength="100" required />
				{#if err('title')}<small>{err('title')}</small>{/if}
			</label>
			<div class="two">
				<label class="field" class:bad={err('price')}>Price in birr
					<input name="price" value={art?.price ?? ''} inputmode="decimal" required />
					<small>{err('price') ?? 'Buyers pay this with telebirr or CBE.'}</small>
				</label>
				<label class="field" class:bad={err('dimensions')}>Size
					<input name="dimensions" value={art?.dimensions ?? ''} placeholder="60 × 90 cm" required />
					{#if err('dimensions')}<small>{err('dimensions')}</small>{/if}
				</label>
			</div>
			<div class="two">
				<label class="field" class:bad={err('medium')}>Medium
					<input name="medium" value={art?.medium ?? 'Acrylic on canvas'} required />
					{#if err('medium')}<small>{err('medium')}</small>{/if}
				</label>
				<label class="field" class:bad={err('year')}>Year
					<input name="year" value={art?.year ?? new Date().getFullYear()} inputmode="numeric" required />
					{#if err('year')}<small>{err('year')}</small>{/if}
				</label>
				<label class="field" class:bad={err('series')}>Series
					<select name="series" value={art?.series ?? series[0].slug}>
						{#each series as s}<option value={s.slug}>{s.title}</option>{/each}
					</select>
					{#if err('series')}<small>{err('series')}</small>{/if}
				</label>
			</div>
			<label class="field">Description
				<textarea name="description" rows="5" maxlength="3000" value={art?.description ?? ''}></textarea>
			</label>
			</div>
		</section>

		<section class="panel">
			<header><h2>On the site</h2></header>
			<div class="fields">
			<label class="check">
				<input type="checkbox" name="hidden" checked={art?.hidden} />
				<span>Hide from the site<small>Only you see it here, and nobody can start buying it.</small></span>
			</label>
			<label class="check">
				<input type="checkbox" name="sold" checked={art?.sold} />
				<span>Mark as sold<small>{data.ordered ? 'Already shown as sold, because there’s an order for it.' : 'For paintings you sold outside this site.'}</small></span>
			</label>
			</div>
		</section>

		<SaveBar label={art ? 'Save changes' : 'Add painting'} {dirty} {saving} disabled={uploading > 0} message={form?.message} />
	</form>

	{#if art}
		<form method="POST" action="?/remove" class="bar remove" use:enhance={submit}>
			{#if confirming}
				<span>Remove {art.title} and its uploaded images for good?</span>
				<button class="small danger" disabled={saving}>Yes, remove it</button>
				<button type="button" class="small" onclick={() => (confirming = false)}>Keep it</button>
			{:else}
				<button type="button" class="small danger" onclick={() => (confirming = true)}>Remove this painting</button>
				<span class="muted">Hiding keeps it here for later. Past orders stay either way.</span>
			{/if}
		</form>
	{/if}

<style>
	.image {
		display: grid;
		grid-template-columns: 130px minmax(0, 1fr);
		gap: 1.1rem;
		padding-bottom: 1.25rem;
		border-bottom: 1px solid var(--line);
		background: var(--paper);
	}
	.image img {
		width: 100%;
		max-height: 190px;
		object-fit: contain;
		object-position: top;
	}
	.about {
		display: grid;
		gap: 0.8rem;
	}
	.remove {
		margin-top: 2rem;
	}
	@media (max-width: 520px) {
		.image {
			grid-template-columns: 1fr;
		}
	}
</style>
