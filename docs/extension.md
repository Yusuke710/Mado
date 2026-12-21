# Mado for Chrome

For installation, use the [private beta download and guide](../README.md#get-started). This page covers development and release checks.

## From sign-in to subtitles

1. The [welcome page](../extension/welcome.html) opens on first install only. Google sign-in starts from there or the toolbar. [Chrome Identity](https://developer.chrome.com/docs/extensions/reference/api/identity) handles the redirect. Mado requests only the OpenID identity scope.
2. The [gateway](../extension/gateway.mjs) checks the redirect and state, then sends a Google ID token and the random proof bound to its nonce. The [service](../service/access.mjs) verifies the signature, issuer, audience, expiry, token age and nonce using [Google’s verification guidance](https://developers.google.com/identity/sign-in/web/backend-auth). It hashes the Google subject with the app client ID and checks the resulting member ID against the beta list.
3. Chrome keeps a short-lived bearer token in session storage. The server stores its hash. Sign-out stops capture, clears the local session and requests revocation. The SQLite-backed access service checks membership and quota on each paid request. No user table of names, emails or passwords is needed.
4. Only **Start subtitles** or the shortcut initiates [tab capture](https://developer.chrome.com/docs/extensions/how-to/web-platform/screen-capture). An offscreen document keeps sound audible and processes 50 ms frames. The [speech adapter](../extension/providers.mjs) requests a [single-use token](https://elevenlabs.io/docs/api-reference/tokens/create) after sound starts. Audio goes straight to ElevenLabs.
5. The [session](../extension/session.mjs) prefers pauses, cuts at 2.8 seconds at most, filters fillers and ignores late results. The Worker sends up to 130 characters of current dialogue and up to 80 of recent context to OpenRouter. Only generated text is streamed back. The [overlay](../extension/overlay.js) renders plain text and follows the player into fullscreen.
6. Closing the tab, navigating away or choosing **Stop subtitles** ends capture. A silent tab times out after 15 seconds at startup or 90 seconds during playback. See [privacy](https://mado.manimate-ai.workers.dev/privacy) for data handling.

## Build and check

Use Node 22.13+ and the system zip utility. Run from the repository root.

```sh
npm ci
npm ci --prefix service
npm test
npm run test:service
npm run package:extension
npm run package:extension -- --store
```

Both packages use the committed extension tree at HEAD. Commit changes before building.

| Artifact | Purpose |
| --- | --- |
| `dist/Mado-Chrome.zip` | Private GitHub release. Includes a public manifest key to keep the unpacked extension ID stable across install locations. |
| `dist/Mado-Store.zip` | Developer Dashboard upload. Chrome Web Store assigns the extension ID. |
| `npm run preview` | Local layout check with a simulated Chrome API. No Google login or audio processing. |

The [Google client ID and service URL](../extension/identity-config.mjs) are public identifiers. Register each channel's exact `https://<extension-id>.chromiumapp.org/google` redirect before testing. The release ZIP uses `ajcnjonmdcobebhjfppkknjfoeoangfj`. The private store draft has ID `ncoobokjpeadibmlenncmnfcmedhbkhl`. An unpacked source checkout can receive a different ID. Keep the local callback until the original development install is retired.

## Hosting and access

Use a Cloudflare account dedicated to the publisher. Check the account in Wrangler before deploying from `service/`. Install Wrangler 4 separately or run it with npx. A new deployment first needs the Worker and its Durable Object binding. Configure [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) with Wrangler’s interactive prompt. Keep keys out of the repository, command arguments, screenshots and client packages.

```sh
cd service
npx wrangler whoami
npx wrangler deploy --keep-vars
npx wrangler secret put BETA_MEMBERS
npx wrangler secret put ELEVENLABS_API_KEY
npx wrangler secret put OPENROUTER_API_KEY
```

For an invited viewer, approve their Google account in the test audience if required. Their first sign-in displays a pseudonymous invite ID. Verify it privately with the viewer, then update the comma-separated BETA_MEMBERS secret with the complete approved list. An empty list denies everyone. Removing an ID stops further service requests but cannot recall an already-issued speech token.

The initial deployment admits only the owner. Daily quotas in [wrangler.toml](../service/wrangler.toml) apply across devices. They limit speech starts and translation requests, not currency. Failed provider calls may count. Model IDs and the [translation prompt](../service/dialogue.txt) are server-managed. Deploy after editing them. A provider protocol change also needs adapter and privacy review. There is no payment flow. Before opening access, set provider-side spend controls, decide on entitlements and provide a working reviewer path.

## Release checklist

- Confirm that the toolbar sample works without sign-in, audio or a network request. Test size, position and Japanese visibility. Check the overlay disappears after 12 seconds.
- Verify the welcome tab appears only on install. Test Google sign-in, cancellation, denied access, approved access and sign-out. Confirm unsigned speech and translation requests return 401.
- On an authorized short clip, check that audio remains audible, both languages appear in fullscreen and stopping clears the badge and overlay. Check protected players separately. A working sample says nothing about live audio availability.
- Review the store build with its assigned redirect, original artwork and the hosted privacy notice. Do not use the private performance excerpt as public listing media. Switch the README download to the actual store URL only after installation is available.

## Hosted beta test

A short synthesized Japanese conversation in desktop Chrome produced live captions in fullscreen. One correctly translated line was “I’m going to Kyoto with friends.” The last measured segment took 258 ms from cut to speech finalization and 559 ms from translation request to first English text. These figures exclude audio collection and painting. They are a single observation. A recognition error turned a ticket question into “Did you buy the F ticket yet?” Check word boundaries and negation alongside latency when changing models.

## Preview media

The private preview uses a still from the [Evers M-1 performance](https://www.youtube.com/watch?v=zxuLb5cYTII&t=51s). Keep distribution private and clear the media rights or replace the still before publication. The first-run button opens [Japanese with Shun’s Kyoto vlog](https://www.youtube.com/watch?v=nSUC8EMAvm4) independently of the performance link.
