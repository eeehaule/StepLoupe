# StepLoupe

**Turn a screen recording into hands-on practice.** Readers follow the highlights, then try the same steps on their own. A wrong click explains what went wrong. A correct click takes them to the next screenshot. Share one HTML file that works offline, even with JavaScript disabled.

[**Try the signup exercise**](https://eeehaule.github.io/StepLoupe/guide/practice-en.html) · [Make a sunset poster](https://eeehaule.github.io/StepLoupe/guide/en.html) · [Bring your own recording](https://eeehaule.github.io/StepLoupe/?lang=en) · [Download the offline editor](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe.html) · [简体中文](README.zh-CN.md)

You have 128 signups. Export just the 18 that are still pending. Try **Select all** first, then the disabled **Export** button. Notice how each choice gives you a different hint.

[![Two common mistakes in the signup exercise, hints and a successful retry](assets/preview.gif)](https://eeehaule.github.io/StepLoupe/guide/practice-en.html)

Use it to onboard a teammate, teach a customer a setting or answer a recurring support question. You can export a vertical video for people who want to watch. For people who want to try, send the [offline exercise](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-practice-en.html). Clicks only change screenshots. They leave real accounts and records untouched. There is no scoring or tracking.

## Write a hint for a common mistake

[Click through the whole process](https://eeehaule.github.io/StepLoupe/guide/create-en.html). This nine-step lesson was made in StepLoupe. [Download its recording and editable project](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip) to see how it works.

1. [Open step 2 of the poster guide](https://eeehaule.github.io/StepLoupe/?lang=en&step=2). The yellow box around **Stamp** marks the right answer. Pull an edge to resize it or draw a new box anywhere in free selection mode.
2. Select **Practice this step**, then deliberately click **Save PNG**. Choose **Add a hint here** and type “Turn on Stamp before saving.” On a phone, open the guide preview, reach step 2 and select **Try yourself**.
3. Choose **Download HTML**. Open the file, return to step 2 in **Try yourself** and click Save again. To start readers directly in practice mode, choose **Try yourself** in the **Opens in** menu before downloading.

[![Adjust the box, add feedback to a specific wrong choice and export a guide](assets/editor.gif)](https://eeehaule.github.io/StepLoupe/?lang=en&step=2)

[Desktop demo · 39 s](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-gestures-en.mp4) · [Simulated touch · 31 s, Chinese UI](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-touch.mp4) · [Original recording](assets/fieldprint.mp4) · [Download the poster guide](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-guide-en.html)

## Bring your own recording

[Open StepLoupe](https://eeehaule.github.io/StepLoupe/?lang=en) and choose **Use my recording**. Pause just before the first action. Click a control or drag to frame it, then write a short instruction. The guide keeps that screenshot while the video starts at zero. Choose **Add step 2**, pick another moment and click the next target. For longer sequences, try **Find steps**.

Choose **Preview guide** and check the result. If a switch is already on, use **Change frame** to pick an earlier screenshot without moving the video cut. Recordings stay in your browser. No cursor log, account or watermark.

### What if the cursor is missing?

[Compare two exports of the same sign-up demo](https://eeehaule.github.io/StepLoupe/selection/?lang=en). The second action is **Select all**. Look at the bottom of each video. The left one zooms in on **Export**. The right one catches the checkbox.

[Try automatic suggestions](https://eeehaule.github.io/StepLoupe/?lang=en&example=selection). Select a thumbnail to check a step. Click the large image to move the box. With all three steps checked, select **Use 3 steps**. You can undo this change.

For this recording, we checked whether the center of each control appeared in the zoomed area one frame before the action. Version 1.0.0 caught **1 of 3** and version 1.1.0 caught **3 of 3**. Both used the suggested positions without adjustments. [Original MP4](demo/selection.mp4) · [Old edit](demo/selection-v1.0.0.json) · [New edit](demo/selection-v1.1.0.json) · [Test](tests/selection.test.mjs)

### Reopen a nine-step project from an earlier version

[Watch the 20-second demo](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-en.mp4) · [Download the editable examples](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip)

The ZIP includes the offline editor, the comparison, and English and Chinese walkthroughs. Each walkthrough includes the source recording, nine manually adjusted steps, subtitles and a 21-second vertical video made with StepLoupe. The pointer is highlighted and some waits are shortened.

Extract the ZIP, open `StepLoupe.html` and use **Open my video** to select `EN/StepLoupe-tour-source.mp4`. Choose **Project → Open saved project** and select `EN/StepLoupe-tour.json`. Try changing the zoom on step four. Compare your result with `EN/StepLoupe-tour.mp4`.

## Controls

A full desktop window shrunk to a phone can make labels tiny. A tight crop can hide where the button was. StepLoupe keeps both views in one 9:16 frame and draws a line between them. Switch to a detail-only shot or the whole frame when that works better.

| Task | Controls |
| --- | --- |
| Give feedback | Add a default hint and up to three hints for specific mistakes per step. The right answer takes priority. |
| Share a guide | Choose a screenshot per step and an optional result image. Readers can follow along or practice, zoom in, jump from the index or print all steps. |
| Find likely moments | **Find steps** looks for small visual changes and pauses. Review, reposition or skip shots before applying them. |
| Refine the motion | Click a thumbnail to see the screenshot, or a timeline number to see the cut. Drag the number or type a start time. Each step has its own zoom. Turn off **Smooth transitions** for hard cuts. |
| Cover a fixed area | **Hide info** applies opaque rectangles to both views for the entire clip. Check moving content and audio separately. |
| Deliver | 720 × 1280 or 1080 × 1920, 30 fps. Export MP4 (H.264) or WebM (VP9), subject to available codecs. |
| Reuse | **Project** saves a 1080 × 1920 PNG, an SRT file or an editable JSON file. Keep the original video with the JSON. |

### Before sharing

- **Codecs.** Start with H.264 MP4 or VP9 WebM. Playback alone does not guarantee the device can re-encode a file. For supported files you can keep the primary audio track or disable it. Preview mute is independent of the export setting.
- **Timing.** Suggestions are based on pixels, with no cloud model or click log. Scrolling, animations, missing cursors and static dialogs may lead to mistakes. If Smart pick finds no control, it moves the box to the click. All suggestions are editable. The first step always begins at zero.
- **Privacy.** The guide includes full screenshots and close-ups without the original video or audio. Check outside the box before sharing. A mask stays in the same source position. It does not follow moving text, redact audio or remove information from the original recording. Hints, edits and captions can contain sensitive text. Review the final file before sharing it.
- **Memory.** The output is assembled in browser memory. Export shorter sections on constrained devices. Save edits before closing or reloading the tab. Reopen the original recording first, then load the JSON.

### Keyboard

Use **Space** outside controls to play or pause. Press **K** to add a step at the playhead. Focus the source image and use arrow keys to move the box, with **Shift** for larger moves. **Ctrl/⌘ Z** undoes an edit. **Ctrl/⌘ Shift Z** redoes it.

## Run from source

Use Node.js 22+ and npm.

```sh
npm ci --ignore-scripts
npm run build
npm test
```

Open `docs/index.html` directly. The build includes the localized recordings, encoder integration and licenses. To run browser and media tests or regenerate the poster sample, see [Contributing](CONTRIBUTING.md).

## Feedback and collaboration

If this helps you make a tutorial, star the repository to find it again. [Tell me where you needed a manual correction](https://github.com/eeehaule/StepLoupe/issues/new?template=04-feedback.md) or [report a bug](https://github.com/eeehaule/StepLoupe/issues/new?template=01-bug.md).

I’m [@eeehaule](https://github.com/eeehaule). I built StepLoupe with OpenAI Codex. I’m looking for work in browser video tools, developer education and product demos. [Share an open role](https://github.com/eeehaule/StepLoupe/issues/new?template=03-role.md) or [discuss a project](https://github.com/eeehaule/StepLoupe/issues/new?template=02-collaboration.md). GitHub issues are public and require sign-in. Please leave out private details and recordings.

[MIT](LICENSE) for StepLoupe and the original sample. [Mediabunny and third-party notices](THIRD_PARTY.md).
