<script lang="ts" generics="T">
	import { onMount, type Snippet } from 'svelte';

	/**
	 * Balanced masonry. Because every item's aspect ratio is known up front, items are
	 * placed into the currently-shortest column — no measuring, no layout jumps, and
	 * reading order stays left-to-right, top-to-bottom.
	 */
	let {
		items,
		ratio,
		item,
		breakpoints = { 0: 1, 560: 2, 980: 3 },
		gap = 'clamp(1.25rem, 2.6vw, 2.5rem)',
		/** extra height per item (as a fraction of column width) for the caption under the image */
		captionSpace = 0.22
	}: {
		items: T[];
		ratio: (item: T) => number;
		item: Snippet<[T, number, number]>;
		breakpoints?: Record<number, number>;
		gap?: string;
		captionSpace?: number;
	} = $props();

	const ssrCount = $derived(Math.max(...Object.values(breakpoints)));
	let count = $state<number | null>(null);

	onMount(() => {
		const entries = Object.entries(breakpoints)
			.map(([w, c]) => [Number(w), c] as const)
			.sort((a, b) => b[0] - a[0]);
		const update = () => {
			count = entries.find(([w]) => window.innerWidth >= w)?.[1] ?? 1;
		};
		update();
		window.addEventListener('resize', update, { passive: true });
		return () => window.removeEventListener('resize', update);
	});

	const columns = $derived.by(() => {
		const n = count ?? ssrCount;
		const cols: { entry: T; index: number }[][] = Array.from({ length: n }, () => []);
		const heights = new Array(n).fill(0);
		items.forEach((entry, index) => {
			// pick the shortest column; ties go left
			let c = 0;
			for (let i = 1; i < n; i++) if (heights[i] < heights[c] - 0.01) c = i;
			cols[c].push({ entry, index });
			heights[c] += 1 / ratio(entry) + captionSpace;
		});
		// Even out the bottom edge: move the last item of the tallest column to the
		// shortest one while that makes the columns closer in height.
		const h = (e: T) => 1 / ratio(e) + captionSpace;
		for (let pass = 0; pass < n * 2; pass++) {
			const tall = heights.indexOf(Math.max(...heights));
			const short = heights.indexOf(Math.min(...heights));
			const last = cols[tall].at(-1);
			if (!last || tall === short || cols[tall].length < 2) break;
			const size = h(last.entry);
			if (heights[short] + size >= heights[tall]) break;
			cols[tall].pop();
			cols[short].push(last);
			heights[tall] -= size;
			heights[short] += size;
		}
		return cols;
	});
</script>

<div class="masonry" class:ready={count !== null} style:--gap={gap} style:--n={columns.length}>
	{#each columns as col, c (c + '-' + columns.length)}
		<div class="col">
			{#each col as { entry, index }, row (index)}
				{@render item(entry, index, row * columns.length + c)}
			{/each}
		</div>
	{/each}
</div>

<style>
	.masonry {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: var(--gap);
		align-items: start;
	}

	.col {
		display: grid;
		gap: calc(var(--gap) * 1.6);
	}

	/* Before hydration on a phone, fall back to one stacked column instead of tiny ones */
	@media (max-width: 559px) {
		.masonry:not(.ready) {
			grid-template-columns: 1fr;
		}
	}
</style>
