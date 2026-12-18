<script lang="ts">
	import './studio.css';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Icon from '#lib/components/Icon.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const nav = [
		{ href: '/studio', label: 'Orders' },
		{ href: '/studio/works', label: 'Paintings' },
		{ href: '/studio/details', label: 'Your details' },
		{ href: '/studio/payments', label: 'Payments' }
	];
	const path = $derived(page.url.pathname);
	const isActive = (href: string) => (href === '/studio' ? path === href : path.startsWith(href));
</script>

{#if path === '/studio/login'}
	{@render children()}
{:else}
	<header>
		<div class="wrap inner">
			<a href="/studio" class="mark"><span class="work">{data.site.name}</span> Studio</a>
			<nav aria-label="Studio">
				{#each nav as item}
					<a href={item.href} aria-current={isActive(item.href) ? 'page' : undefined}>{item.label}</a>
				{/each}
			</nav>
			<div class="actions">
				<a href="/" class="plain view" target="_blank" rel="noreferrer">View site <Icon name="out" size={15} class="nudge out" /></a>
				<form method="POST" action="/studio?/logout" use:enhance>
					<button class="plain">Sign out</button>
				</form>
				<ThemeToggle />
			</div>
		</div>
	</header>
	<main class="wrap studio">
		{#if data.storage === 'unavailable'}
			<p class="notice bad">Nothing can be saved, and checkout is closed, until there’s a database. Add <code>MONGODB_URI</code> to the project’s environment variables in Vercel, then redeploy.</p>
		{/if}
		{@render children()}
	</main>
{/if}

<style>
	header {
		position: sticky;
		top: 0;
		z-index: 30;
		border-bottom: 1px solid var(--line);
		background: var(--paper);
	}

	.inner {
		display: flex;
		align-items: center;
		gap: 0 2.5rem;
		min-height: 3.9rem;
	}

	.mark {
		font-size: 0.98rem;
		color: var(--ink-2);
		white-space: nowrap;
	}

	.mark .work {
		margin-right: 0.2rem;
		font-size: 1.55rem;
		color: var(--ink);
	}

	nav {
		display: flex;
		align-self: stretch;
		gap: 1.6rem;
		margin-right: auto;
	}

	nav a {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		font-size: 0.98rem;
		white-space: nowrap;
		color: var(--muted);
		transition: color 0.15s var(--ease);
	}

	nav a::after {
		content: '';
		position: absolute;
		inset: auto 0 -1px;
		height: 2px;
		background: var(--ink);
		transform: scaleX(0);
		transform-origin: left;
		transition: transform 0.3s var(--ease-out);
	}

	nav a:hover,
	nav a[aria-current] {
		color: var(--ink);
	}

	nav a[aria-current]::after {
		transform: none;
	}

	nav a:focus-visible {
		outline-offset: -3px;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 1.4rem;
		margin-right: -0.7rem;
	}

	.plain {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 2.75rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink-2);
		font: inherit;
		font-size: 0.94rem;
		white-space: nowrap;
		cursor: pointer;
		transition: color 0.15s var(--ease);
	}

	.plain:hover {
		color: var(--ink);
	}

	main {
		padding-block: clamp(1.5rem, 4vw, 2.75rem) 4rem;
	}

	@media (max-width: 900px) {
		.inner {
			flex-wrap: wrap;
			justify-content: space-between;
			padding-top: 0.5rem;
		}
		nav {
			order: 3;
			width: 100%;
			min-height: 3rem;
			overflow-x: auto;
			scrollbar-width: none;
		}
		nav a::after {
			bottom: 0;
		}
		.actions {
			gap: 1rem;
		}
	}

	@media (max-width: 480px) {
		.view {
			display: none;
		}
		nav {
			gap: 1.25rem;
		}
	}
</style>
