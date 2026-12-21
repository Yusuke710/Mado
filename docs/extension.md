# Extension implementation and acceptance checks

## What runs where

| Component | Responsibility |
| --- | --- |
| [Toolbar](../extension/popup.js) and [settings](../extension/options.js) | Preview, style preferences, explicit start and stop, model IDs and optional key persistence |
| [Service worker](../extension/worker.js) | Restrict storage access, inject on demand, serialize actions and tie a capture to one tab and session ID |
| [Offscreen document](../extension/offscreen.js) | Consume a tab audio stream, route sound back to the speakers and process 50 ms frames of 24 kHz mono PCM |
| [Speech adapter](../extension/providers.mjs) | Request an ElevenLabs single-use token and drive the realtime WebSocket |
| [Session](../extension/session.mjs) | Hold a short startup buffer, prefer pauses, commit after at most 2.8 s, filter fillers and ignore late translations |
| [Translation adapter](../extension/translate.mjs) and [prompt](../extension/dialogue.txt) | Stream English from OpenRouter with a five-second timeout and 72-token reply limit |
| [Overlay](../extension/overlay.js) | Render plain text inside a closed shadow root. Follow the largest visible video or use the viewport when no video element is visible. Reposition on fullscreen and resize. |

The default speech model is `scribe_v3_live` and the translator is `google/gemini-3.1-flash-lite`. The extension runs one translator per session. It has no dependency on the Node controller's automatic tuning. To use a different provider protocol, update the corresponding adapter, host permissions, content security policy, settings and disclosure together.

The implementation follows [Chrome's tab capture flow](https://developer.chrome.com/docs/extensions/how-to/web-platform/screen-capture) and [ElevenLabs' single-use token flow](https://elevenlabs.io/docs/api-reference/tokens/create).

## Checks for a release

1. On an ordinary page, try the sample without credentials. Change size, position and Japanese visibility. Check that the overlay disappears and the video controls remain clickable.
2. Start in a silent test tab. Confirm that capture stops without opening a paid speech session. Verify that the badge clears.
3. With consent for provider usage, play a short Japanese clip. Listen for echoes and check the first line, a short interruption and a change of speaker. Enter and exit player fullscreen. Make sure the overlay follows the player.
4. Stop from the popup. Check that the badge disappears, the original tab still has sound, and late results cannot repaint the overlay. Repeat with tab closure.
5. For site compatibility, test an ordinary YouTube video, then an authorized TVer or Netflix title. Record overlay visibility and audio availability separately. Never infer live transcription from sample captions.

## Initial live check

A 15-second synthesized Japanese conversation covered the weather, a Kyoto trip, and buying train tickets. A direct replay through the extension pipeline returned eight English segments. Median speech finalization was 258 ms after the cut. Median time to first English text was 501 ms after the translation request. These measurements exclude audio collection and browser paint. They are a small smoke test on one connection.

The replay correctly translated the negative answer and the following plan to buy the ticket tomorrow. Live Chrome playback also showed a difficult case. A cut in the middle of a verb left the fragment いません。明日。 and yielded “Not here. Tomorrow.” Future model tests should check sentence boundaries, negation, speaker changes, and repeated context alongside speed. Use a repeatable clip you have permission to process. No broadcast data is bundled.
