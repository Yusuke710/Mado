# Mado · Live Japanese subtitles

Watch a Japanese show in Chrome when there's no English subtitle track. Mado listens to the selected tab, transcribes Japanese with ElevenLabs, and streams English through OpenRouter. Captions stay in the player when it goes fullscreen.

[![Mado interface preview showing bilingual captions, typography and position controls](docs/screenshots/mado-preview.jpg)](docs/screenshots/mado-preview.jpg)

*Local interface preview with sample dialogue. The Chrome popup closes when you return to the video.*

## Install the Chrome beta

1. Download and unzip [the repository](https://github.com/Yusuke710/realtime-audio-translate/archive/refs/heads/main.zip) or clone it. Keep the extracted folder where it is.
2. In desktop Chrome 116 or later, open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and select the [extension](extension) folder that contains `manifest.json`. If you received the standalone ZIP, select its unzipped folder directly.
3. Pin the mint Mado icon. Open a video, click Mado and choose **Try on tab**. The 12-second preview uses sample dialogue and sends no audio.
4. Choose **Set up subtitles**. In the separate settings tab, enter your [ElevenLabs](https://elevenlabs.io/app/developers/api-keys) and [OpenRouter](https://openrouter.ai/settings/keys) keys. Saving settings does not check credits or start a stream.
5. Return to your playing video. Click **Mado → Start subtitles**. Use the video site's normal fullscreen button. Click **Stop subtitles** to finish. Closing the popup leaves captions running.

The extension works without Node, a local server or a screen-sharing picker. The suggested toggle shortcut is **Option + Shift + S** on macOS or **Alt + Shift + S** elsewhere. Check `chrome://extensions/shortcuts` if it's already taken.

## Adjust while watching

- **Show Japanese** adds the original line above the English. The first partial transcript appears while the initial translation is pending. Subsequent lines stay paired with their translation during continuous dialogue.
- **Low**, **Raised** and **Top** move captions out of the way of player controls, burnt-in subtitles or on-screen text. The three **A** buttons control size.
- The toolbar badge shows **ON** during capture. Reopen the popup to see the latest speech and English timing. One tab can be captioned at a time.
- To change models, stop captions, open **Settings → Speech & translation models**, edit the IDs, save and start again. Settings accept compatible ElevenLabs realtime speech models and OpenRouter chat models that support streaming.

## Where it works

| Player | What was verified |
| --- | --- |
| Local test player in Chrome | Japanese speech, live responses from both providers, fullscreen transitions, stopping capture and silent input |
| YouTube | In-tab sample captions in normal and native fullscreen playback. No YouTube audio went to a provider during this check. |
| TVer | The [original Mac controller](docs/controller.md) worked with M-1. The standalone extension still needs a live TVer test. |
| Netflix and other players | Untested. Some titles may supply silence or disallow capture. Embedded and native video players can also handle fullscreen differently. |

Mado uses the audio Chrome provides. It does not change regional access, VPN settings or playback protections. If the player is silent, start playback, check tab audio and try again. Mado stops after about 15 seconds without initial sound or 90 seconds of silence during a live session.

## Privacy and costs

The extension uses the active tab only after a user action. It captures tab audio, including ads and other sounds in that tab. It does not capture video or use the microphone. ElevenLabs receives audio. OpenRouter and the chosen provider receive confirmed Japanese text and, when needed, the preceding unfinished phrase. The extension saves no audio, dialogue or translation history.

Both providers can charge. Keys are kept in extension session storage by default. Reloading the extension or restarting Chrome clears temporary keys. **Keep keys after Chrome closes** opts into local Chrome storage on that profile. Use **Remove keys** to clear both. Avoid persistent keys on a shared computer.

Each session stops at four hours, 9,500 translation requests or an estimated $0.155 in OpenRouter usage. These are approximate local safeguards. Some providers omit cost information, and simultaneous requests can cross the estimate. ElevenLabs is billed separately. Check provider dashboards for actual totals.

## Develop

- `npm ci && npm test` runs offline tests for the extension and original controller.
- `npm run preview` serves the sample scene and popup at [127.0.0.1:18774](http://127.0.0.1:18774/). It simulates the browser APIs and disables key entry. Use an unpacked install to test capture.
- `npm run package:extension` creates a standalone ZIP from the committed extension files. Use **Reload** at `chrome://extensions` after changes.
- [Implementation and acceptance checks](docs/extension.md) cover audio, streaming, and where to improve timing and translation.
- [The original Mac controller](docs/controller.md) retains picture-in-picture, adaptive model selection, local timing reports, Git tuning checkpoints, and [the M-1 screenshot](docs/screenshots/manzai.jpg).
