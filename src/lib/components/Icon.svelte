<script lang="ts" module>
	/** One set, drawn on a 24px grid with the same line everywhere. */
	const paths = {
		right: 'M4.5 12h15M13.5 6l6 6-6 6',
		left: 'M19.5 12h-15M10.5 6l-6 6 6 6',
		up: 'M12 19.5v-15M6 10.5l6-6 6 6',
		down: 'M12 4.5v15M6 13.5l6 6 6-6',
		out: 'M7 17L17.5 6.5M8.5 6.5h9v9',
		close: 'M6 6l12 12M18 6L6 18',
		check: 'M5 12.5l4.8 4.8L19.5 7.5',
		copy: 'M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9',
		pause: 'M9 5.5v13M15 5.5v13',
		play: 'M8 5.5v13l10.5-6.5z',
		expand: 'M4.5 9.5v-5h5M19.5 9.5v-5h-5M4.5 14.5v5h5M19.5 14.5v5h-5',
		share: 'M12 15V4M7.5 8L12 3.5 16.5 8M5 12.5V20h14v-7.5',
		alert: 'M12 4L2.8 20h18.4zM12 10v4.5M12 17.2v.1',
		chevron: 'M6 9.5l6 6 6-6'
	};
	export type IconName = keyof typeof paths;
</script>

<script lang="ts">
	let { name, size = 18, class: cls = '' }: { name: IconName; size?: number; class?: string } = $props();
</script>

<svg class={cls} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
	<path d={paths[name]} pathLength="1" />
</svg>

<style>
	svg {
		flex: none;
		display: block;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
