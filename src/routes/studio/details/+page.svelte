<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import SaveBar from '#lib/components/SaveBar.svelte';
	import { uploadImage } from '#lib/upload.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let d = $state(untrack(() => ({ ...data.details })));
	const dirty = $derived((Object.keys(d) as (keyof typeof d)[]).some((k) => d[k] !== data.details[k]));
	let uploading = $state(false);
	let uploadError = $state('');
	let saving = $state(false);

	type Text = { key: Exclude<keyof typeof d, 'portrait'>; label: string; hint?: string; rows?: number; type?: 'email' | 'tel' };
	const contact: Text[] = [
		{ key: 'email', label: 'Email', type: 'email', hint: 'Shown on the site. Buyers write here.' },
		{ key: 'phone', label: 'Phone (optional)', type: 'tel', hint: 'Shown on the site. Leave empty to keep it private.' },
		{ key: 'instagram', label: 'Instagram link (optional)' },
		{ key: 'tiktok', label: 'TikTok link' }
	];
	const about: Text[] = [
		{ key: 'name', label: 'Name' },
		{ key: 'tagline', label: 'Tagline' },
		{ key: 'location', label: 'Location' },
		{ key: 'medium', label: 'What you work with' },
		{ key: 'commissions', label: 'Commissions' }
	];
	const words: Text[] = [
		{ key: 'intro', label: 'Home page introduction', rows: 3 },
		{ key: 'quote', label: 'Home page quote', rows: 3, hint: 'Put *stars* around the words you want in italics.' },
		{ key: 'aboutLead', label: 'About page opening', rows: 3 },
		{ key: 'aboutBody', label: 'About page story', rows: 9, hint: 'Leave an empty line between paragraphs.' }
	];

	async function choose(el: HTMLInputElement) {
		if (!el.files?.[0]) return;
		uploading = true;
		uploadError = '';
		try {
			d.portrait = (await uploadImage(el.files[0])).src;
		} catch (e) {
			uploadError = (e as Error).message;
		}
		uploading = false;
		el.value = '';
	}
</script>

<svelte:head>
	<title>Your details · Studio</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet text(f: Text)}
	{@const problem = (form?.errors as Record<string, string> | undefined)?.[f.key]}
	<label class="field" class:bad={problem}>{f.label}
		{#if f.rows}
			<textarea name={f.key} rows={f.rows} bind:value={d[f.key]}></textarea>
		{:else}
			<input name={f.key} type={f.type ?? 'text'} bind:value={d[f.key]} />
		{/if}
		{#if problem || f.hint}<small>{problem || f.hint}</small>{/if}
	</label>
{/snippet}

<div class="top">
	<div>
		<h1>Your details</h1>
		<p>Everything here is shown on the site.</p>
	</div>
</div>

	<form
		method="POST"
		use:enhance={() => {
			saving = true;
			return async ({ update, result }) => {
				await update({ reset: false });
				// what was saved may have been tidied up, so show that
				if (result.type === 'success') d = { ...data.details };
				saving = false;
			};
		}}
	>
		<input type="hidden" name="portrait" value={d.portrait} />
		<section class="panel">
			<header><h2>Contact</h2></header>
			<div class="fields two">{#each contact as f (f.key)}{@render text(f)}{/each}</div>
		</section>
		<section class="panel">
			<header><h2>About you</h2></header>
			<div class="fields">
			<div class="portrait">
				<img src={d.portrait} alt="Your portrait" />
				<div class="bar">
					<label class="small filepick">
						{#if uploading}<span class="spinner" aria-hidden="true"></span> Uploading…{:else}Change portrait{/if}
						<input type="file" accept="image/*" disabled={uploading} onchange={(e) => choose(e.currentTarget)} />
					</label>
					{#if uploadError}<span class="problem" role="alert">{uploadError}</span>{/if}
				</div>
			</div>
			<div class="two">{#each about as f (f.key)}{@render text(f)}{/each}</div>
			</div>
		</section>
		<section class="panel">
			<header>
				<h2>Your words</h2>
				<p>Write the way you talk. These are the longest texts on the site.</p>
			</header>
			<div class="fields">{#each words as f (f.key)}{@render text(f)}{/each}</div>
		</section>

		<SaveBar label="Save details" {dirty} {saving} disabled={uploading} message={form?.message} saved={form?.saved} />
	</form>

<style>
	.portrait {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1.25rem;
	}
	.portrait img {
		width: 112px;
		height: 140px;
		object-fit: cover;
	}
</style>
