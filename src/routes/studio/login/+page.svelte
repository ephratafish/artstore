<script lang="ts">
	import { enhance } from '$app/forms';
	import { toneOf } from '#lib/artworks.ts';
	import Icon from '#lib/components/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const site = $derived(data.site);
	const art = $derived(data.artworks.find((a) => a.slug === 'gold-and-indigo') ?? data.artworks[0]);

	let show = $state(false);
	let busy = $state(false);
	let value = $state('');
	let shakeKey = $state(0);
	let input: HTMLInputElement | undefined = $state();

	const focus = (node: HTMLInputElement) => {
		node.focus();
	};
</script>

<svelte:head>
	<title>Sign in · Studio</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="login">
	{#if art}
		<aside class="toned" style:--tone={toneOf(art.images[0])} aria-hidden="true">
			<img src={art.images[0].src} alt="" style:--r={art.images[0].ratio} />
		</aside>
	{/if}

	<main class="panel">
		<a href="/" class="more back"><Icon name="left" class="nudge back" /> Back to the site</a>

		<div class="box">
			<h1><span class="work">{site.name}</span> Studio</h1>
			<p class="sub">Sign in to manage your paintings, orders and details.</p>

			<form
				method="POST"
				use:enhance={() => {
					busy = true;
					return async ({ update, result }) => {
						await update({ reset: false });
						busy = false;
						if (result.type === 'failure') {
							shakeKey++;
							value = '';
							input?.focus();
						}
					};
				}}
			>
				<label for="password">Password</label>
				{#key shakeKey}
					<div class="field" class:bad={form?.message} class:shake={shakeKey > 0}>
						<input
							bind:this={input}
							bind:value
							id="password"
							name="password"
							type={show ? 'text' : 'password'}
							autocomplete="current-password"
							aria-describedby="problem"
							required
							disabled={form?.locked}
							{@attach focus}
						/>
						<button
							type="button"
							class="eye"
							onclick={() => {
								show = !show;
								input?.focus();
							}}
							aria-label={show ? 'Hide password' : 'Show password'}
							aria-pressed={show}
						>
							<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
								<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="1.4" />
								<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.4" />
								<line class="slash" class:on={!show} x1="4" y1="4" x2="20" y2="20" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
							</svg>
						</button>
					</div>
				{/key}

				<p class="msg" id="problem" role="alert">
					{form?.message ?? ''}
				</p>

				<button class="btn submit" disabled={busy || form?.locked || !value}>
					{#if busy}
						<span class="spinner" aria-hidden="true"></span> Checking…
					{:else}
						Sign in
					{/if}
				</button>
			</form>

			<p class="hint">You stay signed in on this device for 14 days.</p>
		</div>
	</main>
</div>

<style>
	.login {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		min-height: 100svh;
	}

	aside {
		display: grid;
		place-items: center;
		padding: clamp(2rem, 7vw, 6rem);
		container-type: size;
	}

	aside img {
		width: min(100cqw, 100cqh * var(--r));
		box-shadow: var(--shadow);
		animation: appear 0.7s var(--ease) both;
	}

	@keyframes appear {
		from {
			opacity: 0;
		}
	}

	.panel {
		position: relative;
		display: grid;
		place-items: center;
		padding: 5rem clamp(1.5rem, 5vw, 4rem);
	}

	.back {
		position: absolute;
		top: 1rem;
		left: clamp(1.5rem, 5vw, 4rem);
	}

	.box {
		width: 100%;
		max-width: 360px;
	}

	h1 {
		font-size: clamp(2.4rem, 4vw, 3rem);
	}

	.sub {
		margin: 0.75rem 0 2rem;
		color: var(--ink-2);
	}

	label {
		display: block;
		margin-bottom: 0.4rem;
		font-size: 0.94rem;
		font-weight: 500;
	}

	.field {
		position: relative;
	}

	input {
		width: 100%;
		min-height: 3.1rem;
		padding: 0.6rem 3.25rem 0.6rem 0.9rem;
		border: 1px solid var(--line-2);
		border-radius: var(--radius);
		background: var(--card);
		color: var(--ink);
		font: inherit;
		transition:
			border-color 0.2s var(--ease),
			box-shadow 0.2s var(--ease);
	}

	input:hover {
		border-color: var(--muted);
	}

	input:focus {
		outline: none;
		border-color: var(--accent);
		box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 22%, transparent);
	}

	input:disabled {
		opacity: 0.5;
	}

	.bad input {
		border-color: var(--danger);
	}

	/* a small shake of the head */
	.shake {
		animation: shake 0.35s var(--ease);
	}

	@keyframes shake {
		25% {
			transform: translateX(-5px);
		}
		60% {
			transform: translateX(4px);
		}
	}

	.eye {
		position: absolute;
		right: 0.2rem;
		top: calc(50% - 22px);
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 0;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--muted);
		cursor: pointer;
		transition: color 0.2s var(--ease);
	}

	.eye:hover {
		color: var(--ink);
	}

	.slash {
		stroke-dasharray: 23;
		stroke-dashoffset: 23;
		transition: stroke-dashoffset 0.3s var(--ease-out);
	}

	.slash.on {
		stroke-dashoffset: 0;
	}

	.msg {
		min-height: 1.5rem;
		margin-block: 0.45rem 0.6rem;
		font-size: 0.94rem;
		color: var(--danger);
	}

	.submit {
		width: 100%;
	}

	.hint {
		margin-top: 1rem;
		font-size: 0.94rem;
		color: var(--muted);
	}

	@media (max-width: 800px) {
		.login {
			grid-template-columns: 1fr;
			grid-template-rows: 32svh 1fr;
		}
		aside {
			padding: 1.75rem;
		}
		.panel {
			place-items: start center;
		}
	}
</style>
