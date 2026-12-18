<script lang="ts">
	import Icon from './Icon.svelte';

	/** Copies `text`, and says so. `what` finishes the sentence "Copy …" for screen readers. */
	let { text, what, quiet = false }: { text: string; what: string; quiet?: boolean } = $props();

	let outcome = $state<'' | 'copied' | 'failed'>('');
	let timer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => () => clearTimeout(timer));

	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			outcome = 'copied';
		} catch {
			outcome = 'failed'; // blocked by the browser; the text can still be selected
		}
		clearTimeout(timer);
		timer = setTimeout(() => (outcome = ''), 1800);
	}
</script>

<button type="button" class:copied={outcome === 'copied'} onclick={copy} aria-label="Copy {what}">
	<span class="icons"><Icon name="copy" size={16} /><Icon name="check" size={16} /></span>
	{#if !quiet}<span class="label">{outcome === 'copied' ? 'Copied' : outcome === 'failed' ? 'Blocked' : 'Copy'}</span>{/if}
</button>
<span class="sr-only" aria-live="polite">{outcome === 'copied' ? `Copied ${what}` : outcome === 'failed' ? 'Copying was blocked' : ''}</span>

<style>
	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0 0.6rem;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--ink-2);
		font: inherit;
		font-size: 0.875rem;
		cursor: pointer;
		transition: color 0.2s var(--ease);
	}

	button:hover {
		color: var(--ink);
	}

	button.copied {
		color: var(--ok);
	}

	.label {
		min-width: 3.6em;
		text-align: left;
	}

	.icons {
		display: grid;
	}

	.icons > :global(svg) {
		grid-area: 1 / 1;
		transition: opacity 0.15s var(--ease);
	}

	/* the tick draws itself in place of the copy mark */
	.icons > :global(svg:last-child) {
		opacity: 0;
	}

	.icons > :global(svg:last-child path) {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		transition: stroke-dashoffset 0.35s var(--ease-out);
	}

	.copied .icons > :global(svg:first-child) {
		opacity: 0;
	}

	.copied .icons > :global(svg:last-child) {
		opacity: 1;
	}

	.copied .icons > :global(svg:last-child path) {
		stroke-dashoffset: 0;
	}
</style>
