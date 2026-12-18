<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	/** Stays at the foot of a studio form: says whether there's anything to save, and how saving went. */
	let {
		label,
		dirty,
		saving,
		disabled = false,
		message,
		saved = false,
		children
	}: {
		label: string;
		dirty: boolean;
		saving: boolean;
		disabled?: boolean;
		message?: string;
		saved?: boolean;
		children?: Snippet;
	} = $props();

	let bar = $state<HTMLElement>();

	// A refused save takes you to the first field that needs attention, which may be off screen
	let wasSaving = false;
	$effect(() => {
		if (wasSaving && !saving && message && !saved) {
			const field = bar?.closest('form')?.querySelector<HTMLElement>('.bad :is(input, textarea, select)');
			field?.focus({ preventScroll: true });
			field?.scrollIntoView({ block: 'center' });
		}
		wasSaving = saving;
	});

	beforeNavigate(({ cancel, type }) => {
		if (!dirty || saving) return;
		// closing the tab: the browser asks in its own words
		if (type === 'leave' || !confirm('Leave without saving your changes?')) cancel();
	});
</script>

<div class="savebar" bind:this={bar}>
	<p role="status" class:good={saved && !dirty} class:wrong={message && !saved}>
		{#if saving}
			Saving…
		{:else if message && !saved}
			<Icon name="alert" /> {message}
		{:else if dirty}
			Unsaved changes
		{:else if saved}
			<Icon name="check" /> {message}
		{/if}
	</p>
	{@render children?.()}
	<button class="btn" disabled={saving || disabled}>
		{#if saving}<span class="spinner" aria-hidden="true"></span>{/if}
		{label}
	</button>
</div>

<style>
	.savebar {
		position: sticky;
		bottom: 0;
		z-index: 10;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding-block: 0.9rem calc(0.9rem + env(safe-area-inset-bottom));
		border-top: 1px solid var(--line);
		background: var(--paper);
	}

	p {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-right: auto;
		font-size: 0.94rem;
		line-height: 1.35;
		color: var(--ink-2);
	}

	.good {
		color: var(--ok);
	}

	.good :global(path) {
		stroke-dasharray: 1;
		animation: draw 0.4s var(--ease-out);
	}

	@keyframes draw {
		from {
			stroke-dashoffset: 1;
		}
	}

	.wrong {
		color: var(--danger);
	}
</style>
