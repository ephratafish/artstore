<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { onNavigate } from '$app/navigation';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import { pageTransition } from '#lib/motion.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	const site = $derived(data.site);

	let y = $state(0);
	let lastY = 0;
	let hidden = $state(false);
	let menuOpen = $state(false);

	const nav = [
		{ href: '/works', label: 'Works' },
		{ href: '/videos', label: 'Videos' },
		{ href: '/about', label: 'About' }
	];

	onNavigate((navigation) => {
		menuOpen = false;
		hidden = false;
		return pageTransition(navigation.from?.url, navigation.to?.url, navigation.complete);
	});

	function onscroll() {
		y = window.scrollY;
		// hide the header while scrolling down, bring it back on the way up
		if (Math.abs(y - lastY) < 4) return;
		hidden = !menuOpen && y > 400 && y > lastY;
		lastY = y;
	}

	// Filter bars sit below the header, and move up when it hides
	$effect(() => {
		document.documentElement.dataset.header = hidden ? 'hidden' : 'shown';
	});

	// The menu covers the page, so the page behind it shouldn't scroll
	$effect(() => {
		if (!menuOpen) return;
		const root = document.documentElement;
		root.style.overflow = 'hidden';
		return () => {
			root.style.overflow = '';
		};
	});

	// The studio (login and orders) has its own chrome
	const isStudio = $derived(page.url.pathname.startsWith('/studio'));
	const isActive = (href: string) => page.url.pathname.startsWith(href);
</script>

<svelte:window {onscroll} onkeydown={(e) => e.key === 'Escape' && (menuOpen = false)} />

{#if isStudio}
	{@render children()}
{:else}
	<a href="#main" class="skip">Skip to content</a>

	<header class:scrolled={y > 12} class:hidden class:open={menuOpen}>
		<div class="wrap bar">
			<a href="/" class="mark" aria-label="{site.name}, home">{site.name}</a>

			<nav aria-label="Main" id="menu">
				{#each nav as item, i}
					<a href={item.href} aria-current={isActive(item.href) ? 'page' : undefined} style:--i={i}>{item.label}</a>
				{/each}
				<a href="mailto:{site.email}" style:--i={nav.length}>Contact</a>
			</nav>

			<div class="right">
				<ThemeToggle />
				<button class="menu" aria-expanded={menuOpen} aria-controls="menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onclick={() => (menuOpen = !menuOpen)}>
					<span></span><span></span>
				</button>
			</div>
		</div>
	</header>

	<main id="main" tabindex="-1">
		{@render children()}
	</main>

	<footer>
		<div class="wrap contact">
			<div>
				<h2>Want something painted for you?</h2>
				<p>Tell me the subject, the size and where it will hang, and I’ll reply with ideas and a price.</p>
			</div>
			<div class="write">
				<div class="address">
					<a href="mailto:{site.email}">{site.email}</a>
					<CopyButton text={site.email} what="email address" quiet />
				</div>
				<dl>
					{#if site.commissions}<div><dt>Commissions</dt><dd>{site.commissions}</dd></div>{/if}
					{#if site.phone}<div><dt>Phone</dt><dd><a href="tel:{site.phone}" class="link">{site.phone}</a></dd></div>{/if}
					<div><dt>Studio</dt><dd>{site.location}</dd></div>
				</dl>
			</div>
		</div>
		<div class="wrap foot">
			<span>© {new Date().getFullYear()} {site.name}</span>
			<ul>
				{#each nav as item}<li><a href={item.href}>{item.label}</a></li>{/each}
				{#if site.instagram}<li><a href={site.instagram} target="_blank" rel="noreferrer">Instagram <Icon name="out" size={14} class="nudge out" /></a></li>{/if}
				{#if site.tiktok}<li><a href={site.tiktok} target="_blank" rel="noreferrer">TikTok <Icon name="out" size={14} class="nudge out" /></a></li>{/if}
			</ul>
		</div>
	</footer>
{/if}

<style>
	.skip {
		position: fixed;
		left: 1rem;
		top: 0;
		z-index: 100;
		padding: 0.6rem 1rem;
		background: var(--ink);
		color: var(--paper);
		border-radius: 0 0 var(--radius) var(--radius);
		transform: translateY(-110%);
		transition: transform 0.2s var(--ease);
	}

	.skip:focus {
		transform: none;
	}

	header {
		position: sticky;
		top: 0;
		z-index: 50;
		view-transition-name: site-header;
		border-bottom: 1px solid transparent;
		transition:
			background-color 0.3s var(--ease),
			border-color 0.3s var(--ease),
			transform 0.4s var(--ease-out);
	}

	header.hidden:not(:focus-within) {
		transform: translateY(-100%);
	}

	header.scrolled,
	header.open {
		background: var(--paper);
		border-bottom-color: var(--line);
	}

	.bar {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		height: var(--header);
	}

	.mark {
		margin-right: auto;
		font-family: var(--serif);
		font-style: italic;
		font-size: 1.85rem;
		line-height: 1;
	}

	nav {
		display: flex;
		gap: 2rem;
	}

	nav a {
		position: relative;
		padding-block: 0.6rem;
		font-size: 0.98rem;
		color: var(--ink);
	}

	/* the underline draws in from the left and leaves to the right */
	nav a::after {
		content: '';
		position: absolute;
		inset: auto 0 0.45rem;
		height: 1px;
		background: currentColor;
		transform: scaleX(0);
		transform-origin: right;
		transition: transform 0.35s var(--ease-out);
	}

	nav a:hover::after,
	nav a[aria-current]::after {
		transform: none;
		transform-origin: left;
	}

	.right {
		display: flex;
		align-items: center;
		margin-right: -0.7rem;
	}

	.menu {
		display: none;
		position: relative;
		width: 44px;
		height: 44px;
		border: 0;
		background: none;
		cursor: pointer;
	}

	.menu span {
		position: absolute;
		left: 11px;
		right: 11px;
		height: 1.5px;
		background: var(--ink);
		transition: transform 0.35s var(--ease-out);
	}

	.menu span:first-child {
		top: 18px;
	}
	.menu span:last-child {
		top: 25px;
	}

	.open .menu span:first-child {
		transform: translateY(3.5px) rotate(45deg);
	}
	.open .menu span:last-child {
		transform: translateY(-3.5px) rotate(-45deg);
	}

	@media (max-width: 700px) {
		.menu {
			display: block;
		}
		nav {
			position: absolute;
			top: var(--header);
			left: 0;
			right: 0;
			height: calc(100dvh - var(--header));
			flex-direction: column;
			gap: 0;
			padding: 1rem var(--gutter);
			background: var(--paper);
			visibility: hidden;
			opacity: 0;
			transition:
				opacity 0.25s var(--ease),
				visibility 0.25s;
		}
		.open nav {
			visibility: visible;
			opacity: 1;
		}
		nav a {
			padding: 1rem 0;
			border-bottom: 1px solid var(--line);
			font-family: var(--serif);
			font-size: 2.4rem;
			line-height: 1.2;
			transform: translateY(10px);
			transition: transform 0.5s var(--ease-out) calc(var(--i) * 40ms);
		}
		.open nav a {
			transform: none;
		}
		nav a::after {
			display: none;
		}
		nav a[aria-current] {
			font-style: italic;
		}
	}

	main {
		min-height: 70vh;
		outline: none;
	}

	footer {
		margin-top: var(--section);
		border-top: 1px solid var(--line);
	}

	.contact {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 2.5rem clamp(2rem, 6vw, 6rem);
		padding-block: clamp(3.5rem, 8vw, 7rem);
	}

	.contact h2 {
		max-width: 13ch;
	}

	.contact p {
		max-width: 42ch;
		margin-top: 1.1rem;
		color: var(--ink-2);
	}

	.address {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		border-bottom: 1px solid var(--line-2);
		transition: border-color 0.25s var(--ease);
	}

	.address:hover {
		border-color: var(--ink);
	}

	.address a {
		flex: 1;
		min-width: 0;
		padding-block: 0.7rem;
		font-size: clamp(1.1rem, 1.9vw, 1.5rem);
		overflow-wrap: anywhere;
	}

	dl {
		display: grid;
		gap: 0.5rem;
		margin: 1.5rem 0 0;
	}

	dl div {
		display: grid;
		grid-template-columns: 8rem 1fr;
		gap: 1rem;
	}

	dt {
		color: var(--muted);
	}

	dd {
		margin: 0;
	}

	.foot {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem 2rem;
		padding-block: 1.25rem 1.75rem;
		font-size: 0.94rem;
		color: var(--muted);
	}

	.foot ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.foot li a {
		display: inline-flex;
		align-items: center;
		gap: 0.3em;
		min-height: 2.75rem;
		transition: color 0.2s var(--ease);
	}

	.foot li a:hover {
		color: var(--ink);
	}

	@media (max-width: 760px) {
		.contact {
			grid-template-columns: 1fr;
		}
	}
</style>
