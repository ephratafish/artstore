// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		/** Comes from the root +layout.server.ts, so every page has it. */
		interface PageData {
			site: import('#lib/site.ts').Site;
			/** Paintings shown on the site (hidden ones never leave the server). */
			artworks: import('#lib/artworks.ts').Artwork[];
			sold: string[];
		}
		interface PageState {
			/** TikTok id of the video open on /videos */
			video?: string;
		}
		// interface Platform {}
	}
}

export {};
