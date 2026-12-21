<div align="center">

<img src="extension/icons/128.png" alt="" width="68">

# Mado

### Watch Japanese shows with live English subtitles.

No English track? Mado listens to the video in your Chrome tab and translates the dialogue right on the player.<br>
Keep the Japanese line for practice, or just follow the story.

[![Download Chrome beta](docs/media/download.svg)](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Chrome.zip)

**[Try the subtitle preview](https://manimate.ai/mado)**　 ·　 **[40-second setup video](#get-started)**　 ·　 **[Watch the silent 10-second clip ↗](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Demo.mp4)**

[![Mado translating Evers’ hiking joke on M-1, from Japanese into English](docs/media/mado.gif)](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Demo.mp4)

<sub>Evers at the M-1 quarterfinals · [Original performance on YouTube](https://www.youtube.com/watch?v=zxuLb5cYTII&t=51s) · Caption timing edited for this preview</sub>

</div>

## Get started

**Private beta for desktop Chrome.** Anyone can download the ZIP. Live subtitles require an invited Google account. No API keys, model selection or local server. You can preview subtitles without signing in.

[![40-second illustrated guide from downloading Mado to starting and stopping subtitles](docs/media/install.gif)](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Setup.mp4)

**[Watch the setup video ↗](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Setup.mp4)** · 40 seconds

<sub>Illustrated Chrome installation with Mado’s actual screens. The standalone player shows an edited M-1 excerpt from 0:26 to 0:36.</sub>

1. **[Download Mado](https://github.com/Yusuke710/Mado/releases/latest/download/Mado-Chrome.zip)** and unzip it into a folder you’ll keep. Open `chrome://extensions` in Chrome, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.
2. **Sign in with Google** on the welcome screen. Open Chrome’s puzzle-piece menu and pin **Mado**.
3. **Play a Japanese video.** Click the mint Mado icon and choose **Start subtitles**. Try [Japanese with Shun’s Kyoto trip](https://www.youtube.com/watch?v=nSUC8EMAvm4).

Already installed? Skip straight to step 3. The **ON** badge means capture is active. Reopen Mado to **Stop subtitles**, or use **Alt + Shift + S** (Option + Shift + S on Mac) to toggle.

<details>
<summary><strong>See the welcome screen and toolbar</strong></summary>

[![Mado’s welcome screen showing where to find the toolbar icon](docs/store/welcome.png)](docs/store/welcome.png)

[![Mado’s subtitle size, position and language controls](docs/store/toolbar.png)](docs/store/toolbar.png)

</details>

## From the first line to the punchline

| When you want to… | Try this |
| --- | --- |
| Settle in for a drama | Turn off **Show Japanese** and use the player’s fullscreen button. |
| Catch a fast comeback | Keep **Show Japanese** on to see the original above the translation. |
| Read above captions already in the video | Choose **Raised** or **Top**. Mado remembers your layout. |
| See how it looks before signing in | Choose **Try on tab**. A 12-second sample appears without capturing audio. |

<details>
<summary><strong>Which players work?</strong></summary>

Use desktop Chrome 116 or later. We checked the overlay in YouTube’s player and fullscreen mode. The original [Mac app](docs/controller.md) ran during M-1 on TVer. Live TVer and Netflix playback still need verification with the extension. Some titles block audio capture. Mado cannot unlock a title or change regional availability.

</details>

<details>
<summary><strong>What happens to the audio?</strong></summary>

Only the selected tab’s audio goes to ElevenLabs, including ads. Mado passes short stretches of dialogue to OpenRouter and its translation provider. Your microphone and video stay out of the stream. Mado keeps no recordings or subtitle history. [Read the privacy notice](https://manimate.ai/mado/privacy).

</details>

<details>
<summary><strong>What are the beta limits?</strong></summary>

Sign-in lasts up to 12 hours. Each invited account gets up to eight starts and 6,000 translation requests per UTC day. Sessions last up to 30 minutes. Choose **Start subtitles** again to continue. There’s no checkout or subscription during this beta.

</details>

<details>
<summary><strong>Why can a subtitle be wrong?</strong></summary>

Fast exchanges can split a sentence before its verb or punchline. Translations can also miss a pun or a speaker change. The silent demo shows Mado’s output with timing adjusted for readability. Actual delay varies.

</details>

<details>
<summary><strong>How do I update the unpacked beta?</strong></summary>

Replace the files in your existing extension folder with the new download. Open `chrome://extensions` and click **Reload** on Mado. Use the release ZIP so Chrome can recognise the extension when you sign in.

</details>

---

[How it works](docs/extension.md)　 ·　 [Report a problem](https://github.com/Yusuke710/Mado/issues)　 ·　 [Release notes](https://github.com/Yusuke710/Mado/releases)
