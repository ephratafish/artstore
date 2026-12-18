<script lang="ts">
	import { onMount } from 'svelte';

	let theme = $state<'dark' | 'light'>('dark');

	onMount(() => {
		theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
	});

	function toggle() {
		const next = theme === 'dark' ? 'light' : 'dark';
		const apply = () => {
			theme = next;
			document.documentElement.dataset.theme = next;
			document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#131211' : '#f7f7f5');
			try {
				localStorage.setItem('theme', next);
			} catch {}
		};
		// Cross-fade the whole page when the browser supports it
		if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
			document.startViewTransition(apply);
		} else apply();
	}
</script>

<button class="toggle" onclick={toggle} aria-label="Switch to {theme === 'dark' ? 'light' : 'dark'} theme" title="Theme">
	<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" class:light={theme === 'light'}>
		<mask id="moon-mask">
			<rect width="24" height="24" fill="white" />
			<circle class="bite" cx="17" cy="7" r="6" fill="black" />
		</mask>
		<circle class="core" cx="12" cy="12" r="6" mask="url(#moon-mask)" fill="currentColor" />
		<g class="rays" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
			<line x1="12" y1="1.5" x2="12" y2="3.5" />
			<line x1="12" y1="20.5" x2="12" y2="22.5" />
			<line x1="1.5" y1="12" x2="3.5" y2="12" />
			<line x1="20.5" y1="12" x2="22.5" y2="12" />
			<line x1="4.6" y1="4.6" x2="6" y2="6" />
			<line x1="18" y1="18" x2="19.4" y2="19.4" />
			<line x1="4.6" y1="19.4" x2="6" y2="18" />
			<line x1="18" y1="6" x2="19.4" y2="4.6" />
		</g>
	</svg>
</button>

<style>
	.toggle {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 0;
		border-radius: var(--radius);
		background: transparent;
		color: var(--ink-2);
		cursor: pointer;
		transition: color 0.2s var(--ease);
	}

	.toggle:hover {
		color: var(--ink);
	}

	svg * {
		transition:
			transform 0.6s var(--ease-out),
			opacity 0.4s var(--ease);
		transform-origin: 12px 12px;
	}

	/* dark = moon: big core with a bite, no rays */
	.core {
		transform: scale(1.3);
	}
	.rays {
		opacity: 0;
		transform: rotate(-60deg) scale(0.6);
	}

	/* light = sun: small core, bite moved away, rays out */
	.light .core {
		transform: scale(0.8);
	}
	.light .bite {
		transform: translate(8px, -8px);
	}
	.light .rays {
		opacity: 1;
		transform: none;
	}
</style>
