# 間 · Live Japanese subtitles

Watch a Japanese video in Chrome with English subtitles. The Japanese line updates as people speak. English streams in as soon as a phrase is confirmed, while transcription continues.

This is the setup used for the M-1 manzai broadcast on TVer. It has two viewing modes, a small floating caption window and a fullscreen player that keeps the video and subtitles together.

| M-1 manzai on TVer | Fullscreen captions during a break |
| --- | --- |
| [![The comedy duo on stage in the original player capture](docs/screenshots/manzai.jpg)](docs/screenshots/manzai.jpg) | [![Japanese and English subtitles over the shared video](docs/screenshots/fullscreen-captions.jpg)](docs/screenshots/fullscreen-captions.jpg) |

The first screenshot captured the player alone. The second shows the overlay later in the same session. Click either image for the original.

## Run on a Mac

Use desktop Chrome, Node.js 22.13 or later, and API keys for ElevenLabs and OpenRouter.

```sh
git clone https://github.com/Yusuke710/realtime-audio-translate.git
cd realtime-audio-translate
npm ci
cp -n .env.example .env
```

Fill in `ELEVENLABS_API_KEY` and `OPENROUTER_API_KEY` in `.env`. Then double-click **Watch.command** to open Chrome, or run `npm start` and open [the local controller](http://127.0.0.1:18772/).

1. Play the source video in another Chrome tab.
2. Click **字幕を開始** in the controller. Choose the video under **Chrome Tab**, enable **Share tab audio**, and share.
3. When **● LIVE** appears, check that the meter moves and Japanese text changes with speech.
4. Choose **Mac の画面に字幕を重ねる ↗** for a floating overlay. For fullscreen, choose **共有中の映像を別ウィンドウで全画面表示** and click **全画面で見る** or press **F** in the new viewer. Leave the source playing. It supplies the only audible copy.
5. Click **停止** or stop sharing in Chrome when finished. Closing the viewer alone leaves transcription running. Use Control+C to exit the server.

The [computer-use guide](docs/computer-use.md) covers setup, visual checks, and recovery when the overlay disappears.

## Try another translator

Set `TRANSLATION_MODEL` in `.env` to an OpenRouter model ID and restart the server. For example, to keep one translator throughout a session, use this setting.

```dotenv
TRANSLATION_MODEL=google/gemini-2.5-flash-lite
```

Leave it blank for the original adaptive selection between Gemini 3.1 Flash Lite and 2.5 Flash Lite. The selector uses first-token latency and errors. At an estimated $0.055 of translation usage it switches to 2.5 Flash Lite. An explicit model stays fixed. Audio segmentation still adapts independently.

The [translation prompt](subtitles/translation-prompt.txt) is editable. Each request includes up to 80 characters of the previous Japanese line for context and up to 130 of the current line. The [streaming client](subtitles/english.mjs) limits replies to 72 tokens and times out after five seconds.

For a useful comparison, play the same passage twice with the same prompt and change only the model. Listen for whether the English preserves who said what, the setup, and the timing of the retort. Check for invented dialogue during laughter. Latency alone cannot tell you whether a joke landed.

## Measure and roll back

- `npm test` runs offline tests with synthetic audio and simulated provider responses.
- `npm run report` writes the latest session to `Live-report.md`. Save a copy before generating the next report. Add `-- --watch` to refresh every 30 seconds. The report includes per-model response times and five-minute medians. English display latency starts at the audio cut and ends at the viewer's animation-frame acknowledgement. It excludes time spent collecting the phrase.
- During an adaptive session, run `npm run checkpoints -- --watch` in another terminal. This saves changes to the audio cut limit and translation model as local Git commits on `tuning-history`. It leaves your checkout alone. Run without `-- --watch` to process the latest session once. Fixed sessions are skipped.
- Run `git log --oneline tuning-history ^main` and use `git restore --source=COMMIT -- subtitles/rollback.json` with the chosen commit. Clear `TRANSLATION_MODEL` to use the restored model. Start a new session. Move the ignored rollback file out of `subtitles/` to resume automatic tuning.

## Data and cost

The controller binds to 127.0.0.1 and accepts one control tab. The browser keeps video local. It sends 50 ms frames of mono 24 kHz PCM to the local server, which streams them to ElevenLabs Scribe V3 Live. Confirmed Japanese text and the preceding context go to OpenRouter and the selected provider. Keys stay on the server.

The app saves timing, counters, model IDs and cost metadata in `subtitles/latency.jsonl`. It does not save audio, video, transcripts or translations. The two screenshots above were captured separately.

Both services can incur charges. The server stops at four hours of cumulative session time, 9,500 translation requests, or roughly $0.155 in estimated translation usage per process, whichever comes first. These are local safeguards. In-flight requests and missing cost data can affect actual charges. ElevenLabs usage is billed separately. Restarting the server resets the counters unless you pass the last stop event's `elapsed`, `spent`, and `calls` as `PRIOR_MS`, `PRIOR_USD`, and `PRIOR_CALLS`.
