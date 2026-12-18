<script lang="ts">
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { formatDate, formatPrice } from '#lib/format.ts';
	import { paymentMethods } from '#lib/site.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let query = $state('');
	let show = $state<'all' | 'paid' | 'refund_due'>('all');

	const received = $derived(data.orders.filter((o) => o.status === 'paid').reduce((s, o) => s + o.payment.amount, 0));
	const refunds = $derived(data.orders.filter((o) => o.status === 'refund_due').length);
	const picture = $derived(new Map(data.artworks.map((a) => [a.slug, a.images[0].src])));
	const bankName = (bank: string) => paymentMethods.find((m) => m.bank === bank)?.label ?? bank;
	const numberOf = (id: string) => id.slice(0, 8).toUpperCase();

	const found = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return data.orders.filter(
			(o) =>
				(show === 'all' || o.status === show) &&
				(!q ||
					[o.artwork.title, o.buyer.name, o.buyer.phone, o.buyer.email, numberOf(o.id), o.payment.referenceNumber, o.payment.submittedReference].some((v) =>
						v?.toLowerCase().includes(q)
					))
		);
	});
</script>

<svelte:head>
	<title>Orders · Studio</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if data.storage !== 'unavailable' && data.verification === 'off'}
	<p class="notice bad">Checkout is closed: set <code>VERIFY_ET_API_KEY</code> so payments can be verified.</p>
{:else if data.verification === 'mock'}
	<p class="notice">Test mode: payments are not really checked. References starting with TEST pass.</p>
{/if}

<div class="top">
	<div>
		<h1>Orders</h1>
		{#if data.orders.length}
			<p>
				{data.orders.length} {data.orders.length === 1 ? 'order' : 'orders'}, {formatPrice(received)} received.
				{#if refunds}<strong>{refunds} {refunds === 1 ? 'refund' : 'refunds'} to send.</strong>{/if}
			</p>
		{/if}
	</div>
	{#if data.orders.length > 3}
		<label class="search">
			<span class="sr-only">Find an order</span>
			<input type="search" bind:value={query} placeholder="Find by buyer, painting or reference" />
		</label>
	{/if}
</div>

{#if refunds}
	<div class="views" role="group" aria-label="Show">
		{#each [['all', 'All'], ['paid', 'Paid'], ['refund_due', 'Refund due']] as const as [value, label]}
			<button class="small" aria-pressed={show === value} onclick={() => (show = value)}>{label}</button>
		{/each}
	</div>
{/if}

<div class="list">
	{#each found as o (o.id)}
		<details open={o.status === 'refund_due'}>
			<summary>
				{#if picture.get(o.artwork.slug)}<img src={picture.get(o.artwork.slug)} alt="" loading="lazy" />{:else}<span class="blank"></span>{/if}
				<span class="what">
					<span class="work">{o.artwork.title}</span>
					<span class="muted">{o.buyer.name}</span>
				</span>
				<span class="when muted">{formatDate(o.createdAt)}</span>
				<span class="amount">{formatPrice(o.payment.amount)}</span>
				<span class="status" class:due={o.status === 'refund_due'}>
					{#if o.review}<Icon name="alert" size={16} />{/if}
					{o.status === 'refund_due' ? 'Refund due' : o.review ? 'Check by hand' : 'Paid'}
				</span>
				<Icon name="chevron" class="turn" />
			</summary>
			<div class="more-info">
				{#if o.review}<p class="notice bad">{o.review}</p>{/if}
				<div class="cols">
					<section>
						<h2>Buyer</h2>
						<dl>
							<dt>Name</dt><dd>{o.buyer.name}</dd>
							<dt>Phone</dt><dd><a class="link" href="tel:{o.buyer.phone}">{o.buyer.phone}</a><CopyButton text={o.buyer.phone} what="phone number" quiet /></dd>
							<dt>Email</dt><dd><a class="link" href="mailto:{o.buyer.email}?subject={encodeURIComponent(`${o.artwork.title}, order ${numberOf(o.id)}`)}">{o.buyer.email}</a><CopyButton text={o.buyer.email} what="email address" quiet /></dd>
							<dt>Deliver to</dt><dd>{o.buyer.address}</dd>
							{#if o.buyer.note}<dt>Note</dt><dd>{o.buyer.note}</dd>{/if}
						</dl>
					</section>
					<section>
						<h2>Payment</h2>
						<dl>
							<dt>Amount</dt><dd>{formatPrice(o.payment.amount)} with {bankName(o.payment.bank)}</dd>
							<dt>From</dt><dd>{o.payment.senderName ?? 'Not shown'}</dd>
							<dt>To</dt><dd>{o.payment.receiverName ?? 'Not shown'} {o.payment.receiverAccount ?? ''}</dd>
							<dt>Reference</dt><dd>{o.payment.referenceNumber ?? o.payment.submittedReference}<CopyButton text={o.payment.referenceNumber ?? o.payment.submittedReference} what="reference" quiet /></dd>
							<dt>Paid at</dt><dd>{o.payment.timestamp ? formatDate(o.payment.timestamp) : 'Not shown'}</dd>
							<dt>Order</dt><dd><a class="link" href="/orders/{o.id}" target="_blank" rel="noreferrer">{numberOf(o.id)}</a></dd>
						</dl>
					</section>
				</div>
			</div>
		</details>
	{:else}
		<div class="empty">
			{#if data.orders.length}
				<p>No order matches that.</p>
				<button class="small" onclick={() => ((query = ''), (show = 'all'))}>Show all orders</button>
			{:else}
				<p>No orders yet.</p>
				<p class="muted">When someone buys a painting, it shows up here with their phone number and delivery address.</p>
				<a class="small" href="/studio/works">Go to your paintings</a>
			{/if}
		</div>
	{/each}
</div>

<style>
	.top strong {
		font-weight: 600;
		color: var(--danger);
	}

	.search {
		width: min(100%, 21rem);
	}

	.views {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 1.25rem;
	}

	.views [aria-pressed='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--paper);
	}

	.list {
		border-top: 1px solid var(--line);
	}

	details {
		border-bottom: 1px solid var(--line);
	}

	details::details-content {
		block-size: 0;
		overflow: hidden;
		transition:
			block-size 0.3s var(--ease-out),
			content-visibility 0.3s allow-discrete;
	}

	details[open]::details-content {
		block-size: auto;
	}

	summary {
		display: grid;
		grid-template-columns: 52px minmax(0, 1fr) 11rem 8rem 9rem 20px;
		align-items: center;
		gap: 0.25rem 1.25rem;
		padding: 0.7rem 0.5rem 0.7rem 0;
		cursor: pointer;
		list-style: none;
		transition: background-color 0.15s var(--ease);
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary:hover {
		background: var(--paper-2);
	}

	summary:focus-visible {
		outline-offset: -2px;
	}

	summary img,
	.blank {
		width: 52px;
		height: 64px;
		object-fit: cover;
		background: var(--raise);
	}

	.what {
		display: grid;
		line-height: 1.35;
	}

	.what .work {
		font-size: 1.3rem;
	}

	.amount {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.status {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.4rem;
		font-size: 0.94rem;
		color: var(--ink-2);
	}

	.status.due,
	.status:has(:global(svg)) {
		color: var(--danger);
	}

	summary > :global(.turn) {
		color: var(--muted);
		transition: transform 0.3s var(--ease-out);
	}

	details[open] summary > :global(.turn) {
		transform: rotate(180deg);
	}

	.more-info {
		padding: 1rem 0 2rem calc(52px + 1.25rem);
	}

	.cols {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
		gap: 1.5rem clamp(2rem, 5vw, 5rem);
	}

	dl {
		display: grid;
		grid-template-columns: 6rem minmax(0, 1fr);
		gap: 0 1rem;
		margin: 0.4rem 0 0;
	}

	dt,
	dd {
		display: flex;
		align-items: center;
		min-height: 2.4rem;
	}

	dt {
		color: var(--muted);
	}

	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}

	dd :global(button) {
		margin-block: -0.2rem;
	}

	.empty {
		display: grid;
		justify-items: start;
		gap: 0.5rem;
		padding-block: 2.5rem;
	}

	.empty .small {
		margin-top: 0.75rem;
	}

	@media (max-width: 860px) {
		summary {
			grid-template-columns: 52px minmax(0, 1fr) auto 20px;
		}
		.when {
			display: none;
		}
		.amount {
			grid-area: 1 / 3;
			align-self: end;
		}
		.status {
			grid-area: 2 / 3;
			align-self: start;
		}
		summary img,
		.blank {
			grid-area: 1 / 1 / 3;
		}
		.what {
			grid-area: 1 / 2 / 3;
		}
		summary > :global(.turn) {
			grid-area: 1 / 4 / 3;
		}
		.more-info {
			padding-left: 0;
		}
	}
</style>
