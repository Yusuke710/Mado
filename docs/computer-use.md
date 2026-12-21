# Setting up the overlay with computer use

Use this checklist when operating Chrome for someone watching a live show. Keep the programme playing in its original tab throughout.

## Start

1. In the repository root, run `npm ci` on first use. Check that the two keys in [the example configuration](../.env.example) are available through the environment or a private `.env`. Keep key values out of browser fields, screenshots, and command output.
2. Run `npm start`. Open the printed loopback URL in Chrome once. If **間 / Live subtitles** is already open, use that tab. A second controller cannot take over an active session.
3. Click **字幕を開始**. In Chrome's sharing picker, select the source under **Chrome Tab** and turn on **Share tab audio**. If the picker is outside the available browser controls, have the viewer complete just this step. Sharing a desktop or window will not work.
4. Wait for **● LIVE**. Confirm that **音声を検出中** appears during speech and the Japanese line updates. Wait for a complete phrase and check the English preview. The language rows can update at different times.
5. For the M-1 layout, click **共有中の映像を別ウィンドウで全画面表示**. Switch to the new viewer and press **F**. Check that the video fills the screen and both rows appear over it. Chrome may keep its sharing indicator visible. For a small window over the original player, use **Mac の画面に字幕を重ねる ↗** instead.

## Recover

| Symptom | Action |
| --- | --- |
| Disconnected controller | Locate the first control tab. Close duplicates. Reload the intended controller once the other connection is gone. |
| No audio or a stationary meter | Stop sharing and reselect the playing Chrome tab with audio enabled. |
| Japanese changes but English stays blank | Wait through a full sentence. Run `npm run report` and check translation errors. Check the configured OpenRouter model and credit balance. A restart is needed after editing `.env`. |
| Captions vanish in fullscreen | Exit the source player's fullscreen mode. Use the local viewer’s fullscreen button so video and captions share the same fullscreen element. |
| Viewer fails to open | Allow pop-ups for the loopback URL and click the viewing button again. If the shared video is blank, use floating captions over the original tab. |
| Small overlay disappears | Return to the controller and toggle the floating window. The fullscreen viewer and floating window can be closed independently. |

## Finish

Click **停止**. Verify the input meter returns to zero and Chrome stops sharing the tab. Save a latency report if needed and stop the Node process with Control+C.
