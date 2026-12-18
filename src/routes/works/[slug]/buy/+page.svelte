<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { toneOf } from '#lib/artworks.ts';
	import CopyButton from '#lib/components/CopyButton.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { formatPrice } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const site = $derived(data.site);

	const art = $derived(data.art);
	let bank = $state(untrack(() => form?.values?.bank || data.methods[0]?.bank));
	const method = $derived(data.methods.find((m) => m.bank === bank) ?? data.methods[0]);
	let submitting = $state(false);

	const v = (key: string) => (form?.values as Record<string, string> | undefined)?.[key] ?? '';
	const err = (key: string) => (form?.errors as Record<string, string> | undefined)?.[key];

	// After a failed check, take people to the first thing that needs fixing
	let flow = $state<HTMLFormElement>();
	async function showProblem() {
		await tick();
		flow?.querySelector<HTMLElement>('.bad input, .notice[role="alert"]')?.focus();
	}
</script>

<svelte:head>
	<title>Buy {art.title} — {site.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="wrap checkout">
	<aside class="summary">
		<a href="/works/{art.slug}" class="more"><Icon name="left" class="nudge back" /> Back to the painting</a>
		<div class="item">
			<div class="pic toned" style:--tone={toneOf(art.images[0])}>
				<img src={art.images[0].src} alt={art.images[0].alt} data-art={art.slug} />
			</div>
			<div>
				<h1 class="work">{art.title}</h1>
				<p>{art.medium}<br />{art.dimensions}, {art.year}</p>
			</div>
		</div>
		<dl>
			<div><dt>Original painting</dt><dd>{formatPrice(art.price)}</dd></div>
			<div><dt>Delivery</dt><dd>Arranged with you</dd></div>
			<div class="total"><dt>Total</dt><dd>{formatPrice(art.price)}</dd></div>
		</dl>
		<p class="assure">
			This site never charges you. You send the money yourself from your {method.label} app, and verify.et confirms that it arrived.
		</p>
	</aside>

	<form
		method="POST"
		class="flow"
		bind:this={flow}
		use:enhance={() => {
			submitting = true;
			return async ({ update, result }) => {
				await update({ reset: false });
				submitting = false;
				if (result.type === 'failure') showProblem();
			};
		}}
	>
		{#if data.mode === 'mock'}
			<p class="notice">Test mode: no real payment is checked. Use a reference starting with <code>TEST</code>.</p>
		{:else if data.mode === 'off'}
			<p class="notice bad">Online checkout isn’t switched on yet. Email <a class="link" href="mailto:{site.email}">{site.email}</a> to buy this painting.</p>
		{/if}

		<input type="hidden" name="attempt" value={v('attempt') || data.attempt} />

		<!-- Step 1 -->
		<fieldset>
			<legend>1. Send the payment</legend>
			{#if data.methods.length > 1}
				<div class="methods" style:--n={data.methods.length} style:--i={data.methods.findIndex((m) => m.bank === bank)} role="radiogroup" aria-label="Payment method">
					{#each data.methods as m}
						<label class:on={bank === m.bank}>
							<input type="radio" name="bank" value={m.bank} bind:group={bank} />
							{m.label}
						</label>
					{/each}
				</div>
			{:else}
				<input type="hidden" name="bank" value={method.bank} />
			{/if}

			{#key method.bank}
			<div class="account">
				<div class="row">
					<span class="k">Amount</span>
					<span class="val amount">{formatPrice(art.price)}</span>
					<CopyButton text={String(art.price)} what="amount" />
				</div>
				<div class="row">
					<span class="k">{method.bank === 'telebirr' ? 'telebirr no.' : 'Account'}</span>
					<span class="val mono">{method.account}</span>
					<CopyButton text={method.account} what="account number" />
				</div>
				<div class="row">
					<span class="k">Name</span>
					<span class="val">{method.accountName}</span>
				</div>
			</div>
			{/key}
			<p class="hint">Send the exact amount from your {method.label} app, then come back here with your receipt.</p>
		</fieldset>

		<!-- Step 2 -->
		<fieldset>
			<legend>2. Confirm your payment</legend>
			<div class="field" class:bad={err('reference')}>
				<label for="reference">{method.referenceLabel}</label>
				<input id="reference" aria-invalid={!!err('reference')} aria-describedby="reference-hint" name="reference" value={v('reference')} autocomplete="off" spellcheck="false" required placeholder={data.mode === 'mock' ? 'TEST' : ''} />
				<small id="reference-hint">{err('reference') ?? method.referenceHint}</small>
			</div>
			{#if method.extra?.name === 'accountSuffix'}
				<div class="field" class:bad={err('accountSuffix')}>
					<label for="accountSuffix">{method.extra.label}</label>
					<input id="accountSuffix" aria-invalid={!!err('accountSuffix')} aria-describedby="accountSuffix-hint" name="accountSuffix" value={v('accountSuffix')} inputmode="numeric" required />
					<small id="accountSuffix-hint">{err('accountSuffix') ?? method.extra.hint}</small>
				</div>
			{:else if method.extra?.name === 'phone'}
				<div class="field" class:bad={err('payerPhone')}>
					<label for="payerPhone">{method.extra.label}</label>
					<input id="payerPhone" aria-invalid={!!err('payerPhone')} aria-describedby="payerPhone-hint" name="payerPhone" value={v('payerPhone')} inputmode="tel" required />
					<small id="payerPhone-hint">{err('payerPhone') ?? method.extra.hint}</small>
				</div>
			{/if}
		</fieldset>

		<!-- Step 3 -->
		<fieldset>
			<legend>3. Where should it go?</legend>
			<div class="two">
				<div class="field" class:bad={err('name')}>
					<label for="name">Full name</label>
					<input id="name" aria-invalid={!!err('name')} aria-describedby="name-hint" name="name" value={v('name')} autocomplete="name" required />
					{#if err('name')}<small id="name-hint">{err('name')}</small>{/if}
				</div>
				<div class="field" class:bad={err('phone')}>
					<label for="phone">Phone</label>
					<input id="phone" aria-invalid={!!err('phone')} aria-describedby="phone-hint" name="phone" value={v('phone')} autocomplete="tel" inputmode="tel" required />
					{#if err('phone')}<small id="phone-hint">{err('phone')}</small>{/if}
				</div>
			</div>
			<div class="field" class:bad={err('email')}>
				<label for="email">Email</label>
				<input id="email" aria-invalid={!!err('email')} aria-describedby="email-hint" name="email" type="email" value={v('email')} autocomplete="email" required />
				{#if err('email')}<small id="email-hint">{err('email')}</small>{/if}
			</div>
			<div class="field" class:bad={err('address')}>
				<label for="address">Delivery address or city</label>
				<input id="address" aria-invalid={!!err('address')} aria-describedby="address-hint" name="address" value={v('address')} autocomplete="street-address" required />
				{#if err('address')}<small id="address-hint">{err('address')}</small>{/if}
			</div>
			<div class="field">
				<label for="note">Note <span class="opt">(optional)</span></label>
				<textarea id="note" name="note" rows="2">{v('note')}</textarea>
			</div>
		</fieldset>

		<div class="place">
		{#if form?.message}
			<p class="notice" class:bad={!form.pending} role="alert" tabindex="-1">{form.message}</p>
		{/if}

		<button class="btn submit" disabled={submitting || data.mode === 'off'}>
			{#if submitting}
				<span class="spinner" aria-hidden="true"></span> Checking your payment…
			{:else}
				Verify my payment and place the order
			{/if}
		</button>
		<p class="fine">The painting is reserved for you as soon as the payment is verified.</p>
		</div>
	</form>
</section>

<style>
	.checkout {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
		gap: clamp(2rem, 8vw, 8rem);
		align-items: start;
		padding-top: 0.75rem;
	}

	.summary {
		position: sticky;
		top: calc(var(--header) + 0.75rem);
	}

	.item {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(0, 4fr);
		gap: 1.5rem;
		align-items: end;
		margin-block: 0.75rem 1.75rem;
	}

	.pic {
		padding: 1.1rem;
	}

	.pic img {
		width: 100%;
		box-shadow: var(--shadow);
	}

	h1 {
		font-size: clamp(2.2rem, 3.6vw, 3.2rem);
	}

	.item p {
		margin-top: 0.6rem;
		color: var(--ink-2);
	}

	dl {
		margin: 0;
		border-top: 1px solid var(--line);
	}

	dl div {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
		padding-block: 0.75rem;
		border-bottom: 1px solid var(--line);
	}

	dt {
		color: var(--ink-2);
	}

	dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
	}

	.total dt {
		color: var(--ink);
	}

	.total dt,
	.total dd {
		font-weight: 600;
	}

	.total dd {
		font-size: 1.25rem;
	}

	.assure {
		max-width: 48ch;
		margin-top: 1.25rem;
		font-size: 0.94rem;
		color: var(--muted);
	}

	/* One form in three steps */
	.flow {
		display: grid;
		gap: 2.5rem;
		padding-top: 0.75rem;
	}

	fieldset {
		display: grid;
		gap: 1.1rem;
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	fieldset + fieldset {
		padding-top: 2.25rem;
		border-top: 1px solid var(--line);
	}

	legend {
		float: left;
		width: 100%;
		padding: 0;
		font-family: var(--serif);
		font-size: 1.9rem;
		line-height: 1.1;
		letter-spacing: -0.01em;
	}

	/* The chosen app slides into place */
	.methods {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		border: 1px solid var(--line-2);
		border-radius: var(--radius);
	}

	.methods::before {
		content: '';
		position: absolute;
		inset-block: 0;
		left: 0;
		width: calc(100% / var(--n));
		background: var(--ink);
		border-radius: 2px;
		transform: translateX(calc(100% * var(--i)));
		transition: transform 0.35s var(--ease-out);
	}

	.methods label {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 2.9rem;
		font-weight: 500;
		color: var(--ink-2);
		cursor: pointer;
		transition: color 0.2s var(--ease);
	}

	.methods label:hover {
		color: var(--ink);
	}

	.methods label.on {
		color: var(--paper);
	}

	.methods input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.methods label:has(input:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}

	.account {
		border-radius: var(--radius);
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
		animation: swap 0.3s var(--ease);
	}

	@keyframes swap {
		from {
			opacity: 0.3;
		}
	}

	.row {
		display: grid;
		grid-template-columns: 6.5rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.5rem;
		padding: 0.3rem 0.5rem 0.3rem 1.1rem;
		border-bottom: 1px solid var(--line);
	}

	.row:last-child {
		border-bottom: 0;
	}

	.k {
		font-size: 0.94rem;
		color: var(--muted);
	}

	.val {
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}

	.mono {
		font-size: 1.15rem;
		letter-spacing: 0.02em;
	}

	.hint,
	.fine {
		font-size: 0.94rem;
		color: var(--muted);
	}

	.field {
		display: grid;
		align-content: start;
		gap: 0.4rem;
	}

	.field label {
		font-size: 0.94rem;
		font-weight: 500;
	}

	.opt {
		font-weight: 400;
		color: var(--muted);
	}

	input:not([type='radio']),
	textarea {
		width: 100%;
		min-height: 3.1rem;
		padding: 0.7rem 0.9rem;
		border: 1px solid var(--line-2);
		border-radius: var(--radius);
		background: var(--card);
		color: var(--ink);
		font: inherit;
		transition:
			border-color 0.2s var(--ease),
			box-shadow 0.2s var(--ease);
	}

	input::placeholder {
		color: var(--muted);
	}

	input:not([type='radio']):hover,
	textarea:hover {
		border-color: var(--muted);
	}

	input:not([type='radio']):focus,
	textarea:focus {
		outline: none;
		border-color: var(--accent);
		box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 22%, transparent);
	}

	textarea {
		resize: vertical;
	}

	small {
		font-size: 0.9rem;
		line-height: 1.45;
		color: var(--muted);
	}

	.bad input:not([type='radio']) {
		border-color: var(--danger);
	}

	.bad small {
		color: var(--danger);
	}

	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1.1rem;
	}

	.place {
		display: grid;
		gap: 0.9rem;
	}

	.submit {
		min-height: 3.5rem;
		font-size: 1rem;
	}

	@media (max-width: 900px) {
		.checkout {
			grid-template-columns: 1fr;
		}
		.summary {
			position: static;
		}
		.item {
			grid-template-columns: 8rem minmax(0, 1fr);
		}
		.pic {
			padding: 0.75rem;
		}
	}

	@media (max-width: 520px) {
		.two {
			grid-template-columns: 1fr;
		}
		.row {
			grid-template-columns: 5.2rem minmax(0, 1fr) auto;
		}
	}
</style>
