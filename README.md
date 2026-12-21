<div align="center">

<img src="extension/icons/128.png" alt="Mado" width="68">

# Mado

### Watch Japanese shows with English subtitles, even when there’s no English track.

Mado listens to the video in your Chrome tab and puts the translation right on the player.<br>
Keep the original Japanese above it, or let the English stand alone.

**[Download for Chrome ↓](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Chrome.zip)**　 ·　 [Install in three steps](#install-in-three-steps)　 ·　 [Watch ↗](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Demo.mp4)

[![Mado translating Evers’ hiking joke on M-1, from Japanese into English](docs/media/mado.gif)](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Demo.mp4)

<sub>10 seconds of Evers at the M-1 quarterfinals · [Original performance on YouTube](https://www.youtube.com/watch?v=zxuLb5cYTII&t=51s) · Mado captions retimed for this preview</sub>

</div>

## From the first line to the punchline

**Stay in the show.** Start subtitles from the toolbar and use the video’s own fullscreen button. Mado follows the player.

**Read it your way.** Move the words above existing captions, make them larger, or switch off the Japanese line. Mado remembers your choices.

**Try it before signing up.** Click **Try on tab** to see how captions fit. This 12-second sample uses no audio.

## Install in three steps

1. **[Download Mado for Chrome](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Chrome.zip)** and unzip it into a folder you’ll keep.
2. **Open `chrome://extensions`** in desktop Chrome. Enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. **Pin Mado** from Chrome’s puzzle-piece menu. Play a video, click the mint icon and choose **Set up subtitles**. The current beta uses your own ElevenLabs and OpenRouter keys for live translation.

This is an unpacked beta for Chrome 116 or later. No terminal or local server is needed. To update, replace the files in the same folder, then click **Reload** in Chrome’s extension manager.

## Watching tonight?

| If you want to… | Choose |
| --- | --- |
| Follow a drama without English captions | **Start subtitles** with **Show Japanese** off |
| Catch a fast comeback or study a phrase | **Show Japanese** on |
| Read above the show’s built-in text | **Raised** or **Top** |
| Pause transcription and stop usage | **Stop subtitles** in the popup |

The **ON** badge means capture is active. Closing the popup keeps subtitles running.

<details>
<summary><strong>Which players work?</strong></summary>

We tested live Japanese speech and fullscreen playback in Chrome. We also checked the overlay in YouTube’s player and fullscreen mode. The original [Mac app](docs/controller.md) ran during M-1 on TVer. Live TVer and Netflix playback still need verification with the extension. Some titles block audio capture. Mado cannot unlock a title or change regional availability.

</details>

<details>
<summary><strong>What happens to the audio?</strong></summary>

Mado uses the selected tab’s sound, including ads. It doesn’t capture your microphone or send video. ElevenLabs transcribes the audio. OpenRouter and the selected model provider translate Japanese text. Mado saves no recording or subtitle history. Provider data policies and usage charges apply.

</details>

<details>
<summary><strong>Why can a subtitle be wrong?</strong></summary>

Fast exchanges can split a sentence before its verb or punchline. Translations can also miss a pun or a speaker change. The demo uses the performance audio and Mado’s output, with display timing adjusted for readability. It is not a latency benchmark.

</details>

---

[How it works](docs/extension.md)　 ·　 [Report a problem](https://github.com/Yusuke710/Mado/issues)　 ·　 [Release notes](https://github.com/Yusuke710/Mado/releases)
