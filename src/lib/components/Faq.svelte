<script lang="ts">
	import Icon from './Icon.svelte';

	let { items }: { items: { q: string; a: string }[] } = $props();
</script>

<div class="faq">
	{#each items as { q, a } (q)}
		<details name="faq">
			<summary>{q}<Icon name="chevron" size={20} /></summary>
			<p>{a}</p>
		</details>
	{/each}
</div>

<style>
	.faq {
		border-top: 1px solid var(--line);
	}

	details {
		border-bottom: 1px solid var(--line);
	}

	/* opens smoothly where the browser can animate it */
	details::details-content {
		block-size: 0;
		overflow: hidden;
		transition:
			block-size 0.4s var(--ease-out),
			content-visibility 0.4s allow-discrete;
	}

	details[open]::details-content {
		block-size: auto;
	}

	summary {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1.5rem;
		padding-block: 1.15rem;
		font-size: 1.1rem;
		font-weight: 500;
		line-height: 1.35;
		cursor: pointer;
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary > :global(svg) {
		color: var(--muted);
		transition:
			transform 0.4s var(--ease-out),
			color 0.2s var(--ease);
	}

	summary:hover > :global(svg) {
		color: var(--ink);
	}

	details[open] summary > :global(svg) {
		transform: rotate(180deg);
	}

	p {
		max-width: 62ch;
		padding-bottom: 1.5rem;
		color: var(--ink-2);
	}
</style>
