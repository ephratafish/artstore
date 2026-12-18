<script lang="ts">
	import { page } from '$app/state';
	import { formatDate, formatPrice } from '#lib/format.ts';
	import { toneOf } from '#lib/artworks.ts';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { paymentMethods } from '#lib/site.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const site = $derived(data.site);
	const o = $derived(data.order);
	const first = $derived(o.buyerName.split(' ')[0]);
	const number = $derived(o.id.slice(0, 8).toUpperCase());
</script>

<svelte:head>
	<title>{o.status === 'paid' ? 'Order confirmed' : 'Refund due'} — {site.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="wrap done">
	{#if o.image}
		<div class="wall toned" style:--tone={toneOf(o.image)}>
			<img src={o.image.src} alt={o.image.alt} style:--r={o.image.ratio} data-art={o.artwork.slug} />
		</div>
	{/if}

	<div class="text">
		{#if o.status === 'paid'}
			<h1>Thank you, {first}.</h1>
			<p class="status ok"><Icon name="check" size={20} /> Payment verified</p>
			<p class="lede"><span class="work">{o.artwork.title}</span> is yours. I’ll be in touch at {o.email} within a day to arrange delivery.</p>
		{:else}
			<h1>I’m so sorry, {first}.</h1>
			<p class="status warn"><Icon name="alert" size={20} /> Payment received, refund due</p>
			<p class="lede">
				Your payment was verified, but <span class="work">{o.artwork.title}</span> was bought by someone else moments before. You’ll
				get a full refund. I’ll contact you at {o.email} today.
			</p>
		{/if}

		<dl>
			<div><dt>Order</dt><dd>{number}</dd></div>
			<div><dt>Date</dt><dd>{formatDate(o.createdAt)}</dd></div>
			<div><dt>Paid</dt><dd>{formatPrice(o.amount)} with {paymentMethods.find((m) => m.bank === o.bank)?.label ?? o.bank}</dd></div>
			<div><dt>Reference</dt><dd>{o.reference}</dd></div>
		</dl>

		<div class="save">
			<p>This page is your receipt. Save its link so you can come back to it.</p>
			<CopyButton text={page.url.href} what="link to this receipt" />
		</div>
		<p class="help">Questions? <a class="link" href="mailto:{site.email}?subject=Order%20{number}">{site.email}</a></p>
		<a href="/works" class="more"><Icon name="left" class="nudge back" /> Back to the paintings</a>
	</div>
</section>

<style>
	.done {
		display: grid;
		grid-template-columns: minmax(0, 6fr) minmax(0, 6fr);
		gap: clamp(2rem, 6vw, 6rem);
		align-items: center;
		padding-top: 0.5rem;
	}

	.wall {
		display: grid;
		place-items: center;
		height: min(calc(100svh - var(--header) - 3rem), 780px);
		padding: clamp(1.5rem, 5vw, 4rem);
		container-type: size;
	}

	.wall img {
		width: min(100cqw, 100cqh * var(--r));
		box-shadow: var(--shadow);
		transform-origin: 50% 0;
		animation: hang 1.1s 0.1s var(--ease-out) both;
	}

	/* it goes up on the wall, and settles straight */
	@keyframes hang {
		from {
			opacity: 0;
			transform: translateY(-14px) rotate(-1.2deg);
		}
	}

	.status {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 1.1rem;
		font-weight: 500;
	}

	.ok {
		color: var(--ok);
	}

	.ok :global(path) {
		stroke-dasharray: 1;
		animation: draw 0.6s 0.6s var(--ease-out) both;
	}

	@keyframes draw {
		from {
			stroke-dashoffset: 1;
		}
	}

	.warn {
		color: var(--danger);
	}

	.lede {
		max-width: 46ch;
		margin-block: 1.25rem 2rem;
		font-size: 1.1rem;
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}

	.lede .work {
		font-size: 1.15em;
		color: var(--ink);
	}

	dl {
		margin: 0 0 1.25rem;
		border-top: 1px solid var(--line);
	}

	dl div {
		display: grid;
		grid-template-columns: 7rem 1fr;
		gap: 1rem;
		padding-block: 0.75rem;
		border-bottom: 1px solid var(--line);
	}

	dt {
		color: var(--muted);
	}

	dd {
		margin: 0;
		overflow-wrap: anywhere;
		font-variant-numeric: tabular-nums;
	}

	.save {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
	}

	.save,
	.help {
		font-size: 0.94rem;
		color: var(--ink-2);
	}

	.help {
		margin-bottom: 1.25rem;
	}

	@media (max-width: 860px) {
		.done {
			grid-template-columns: 1fr;
		}
		.wall {
			height: 46svh;
			margin-inline: calc(var(--gutter) * -1);
		}
	}
</style>
