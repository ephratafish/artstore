<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import SaveBar from '#lib/components/SaveBar.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let accounts = $state(untrack(() => data.accounts.map((a) => ({ ...a }))));
	const dirty = $derived(JSON.stringify(accounts) !== JSON.stringify(data.accounts));
	let password = $state('');
	let saving = $state(false);
	const err = (key: string) => (form?.errors as Record<string, string> | undefined)?.[key];
</script>

<svelte:head>
	<title>Payments · Studio</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="top">
	<div>
		<h1>Payments</h1>
		<p>Check every digit: buyers send real money to these accounts. Prices are set on each painting, under <a class="link" href="/studio/works">Paintings</a>.</p>
	</div>
</div>

	<form
		method="POST"
		use:enhance={() => {
			saving = true;
			return async ({ update, result }) => {
				await update({ reset: false });
				if (result.type === 'success') accounts = data.accounts.map((a) => ({ ...a }));
				saving = false;
				password = '';
			};
		}}
	>
		{#each accounts as a (a.bank)}
			<section class="panel">
				<header><h2>{a.label}</h2></header>
				<div class="fields">
				<label class="check">
					<input type="checkbox" name="{a.bank}.enabled" bind:checked={a.enabled} />
					<span>Offer {a.label} at checkout</span>
				</label>
				<div class="two">
					<label class="field" class:bad={err(`${a.bank}.account`)}>{a.bank === 'telebirr' ? 'telebirr number' : 'Account number'}
						<input name="{a.bank}.account" bind:value={a.account} inputmode="numeric" autocomplete="off" required />
						{#if err(`${a.bank}.account`)}<small>{err(`${a.bank}.account`)}</small>{/if}
					</label>
					<label class="field" class:bad={err(`${a.bank}.accountName`)}>Name on the account
						<input name="{a.bank}.accountName" bind:value={a.accountName} autocomplete="off" required />
						<small>{err(`${a.bank}.accountName`) ?? 'Exactly as the bank shows it. Receipts are checked against it.'}</small>
					</label>
				</div>
				</div>
			</section>
		{/each}

		<section class="panel">
			<header><h2>Confirm it’s you</h2></header>
			<div class="fields">
			<label class="field" class:bad={err('password')}>Your studio password
				<input name="password" type="password" bind:value={password} autocomplete="current-password" required />
				<small>{err('password') ?? 'Asked again here, so nobody else can redirect your payments.'}</small>
			</label>
			</div>
		</section>

		<SaveBar label="Save accounts" {dirty} {saving} message={form?.message} saved={form?.saved} />
	</form>
