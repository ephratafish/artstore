<script lang="ts">
	import { page } from '$app/state';
	import Icon from '#lib/components/Icon.svelte';

	const missing = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{missing ? 'Not found' : 'Something went wrong'} — {page.data.site?.name ?? 'Ephrata'}</title>
</svelte:head>

<section class="wrap">
	<div class="space" aria-hidden="true"></div>
	<div>
		<h1>{missing ? 'Nothing hangs here.' : 'Something went wrong.'}</h1>
		<p>
			{#if missing}This page may have moved, or the painting may have been taken down.{:else}That’s on this site, not on you. Try again in a moment.{/if}
		</p>
		<a href="/works" class="btn">See the paintings <Icon name="right" class="nudge" /></a>
	</div>
</section>

<style>
	section {
		display: grid;
		grid-template-columns: minmax(0, 4fr) minmax(0, 7fr);
		gap: clamp(2rem, 7vw, 7rem);
		align-items: center;
		padding-top: clamp(2.5rem, 7vw, 6rem);
	}

	/* an empty spot on the wall, a shade lighter where a painting used to be */
	.space {
		max-width: 300px;
		width: 100%;
		aspect-ratio: 3 / 4;
		background: var(--paper-2);
		outline: 1px solid var(--line);
	}

	p {
		max-width: 44ch;
		margin: 1.25rem 0 2rem;
		color: var(--ink-2);
	}

	@media (max-width: 700px) {
		section {
			grid-template-columns: 1fr;
		}
		.space {
			max-width: 160px;
		}
	}
</style>
