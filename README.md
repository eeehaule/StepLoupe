# StepLoupe

**Turn screenshots or a recording into a tutorial people can practice.** A correct click takes readers to the next screen. A wrong click can explain the consequence of that choice. Share one offline HTML file. Drop it back into StepLoupe to make changes.

[**Try the signup exercise**](https://eeehaule.github.io/StepLoupe/guide/practice-en.html) · [Make your first question](https://eeehaule.github.io/StepLoupe/?lang=en&make=roster) · [Use your screenshots or recording](https://eeehaule.github.io/StepLoupe/?lang=en) · [Download the offline editor](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe.html) · [简体中文](README.zh-CN.md)

You have 128 signups. Export just the 18 that are still pending. Try **Select all** first, then the disabled **Export** button. Notice how each choice gives you a different hint.

[![Two common mistakes in the signup exercise, hints and a successful retry](assets/preview.gif)](https://eeehaule.github.io/StepLoupe/guide/practice-en.html)

Use it to onboard a teammate, teach a customer a setting or answer a recurring support question. With a recording you can also export a vertical video. For people who want to try, send the [offline exercise](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-practice-en.html). Clicks only change screenshots. They leave real accounts and records untouched. There is no scoring or tracking.

## Make one question without recording anything

1. [Open the signup screenshot](https://eeehaule.github.io/StepLoupe/?lang=en&make=roster). Click **Pending 18** to mark the correct answer.
2. Choose **Hint for “Select all”**. Edit the suggested hint and select **Done** to see what a reader gets for choosing it too soon.
3. Choose **Download HTML**. Open the file and try both choices. Drop the file back into StepLoupe to edit it.

[![Mark the answer, change a hint and practice in the downloaded guide](assets/editor.gif)](https://eeehaule.github.io/StepLoupe/?lang=en&make=roster)

## Use your own screenshots

[Open the editor](https://eeehaule.github.io/StepLoupe/?lang=en). Paste an image or choose **Use screenshots** to open several PNG, JPEG or WebP files. Write a task for each screenshot and click the correct control or draw a box in any direction. Drag the thumbnails or use the arrows to reorder steps. If the last image shows the finished state, select **Use as result**.

Choose **Explain a wrong choice** to mark a common mistake and say why it matters. Select **Try & download** and decide whether readers should follow along or try without the highlights. Check the entire image before sharing. Masks apply to the current screenshot and cannot be undone in the downloaded file.

[Make a sunset poster](https://eeehaule.github.io/StepLoupe/guide/en.html) · [Learn to add hints in a nine-step interactive lesson](https://eeehaule.github.io/StepLoupe/guide/create-en.html) · [Get the recordings and editable projects](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip)

[Desktop demo · 38 s](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-gestures-en.mp4) · [Simulated touch · 31 s, Chinese UI](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-touch.mp4) · [Original recording](assets/fieldprint.mp4) · [Download the poster guide](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-guide-en.html)

## Bring your own recording

[Open StepLoupe](https://eeehaule.github.io/StepLoupe/?lang=en) and choose **Use a recording**. Pause just before the first action. Click a control or drag to frame it, then write a short instruction. The guide keeps that screenshot while the video starts at zero. Choose **Add step 2**, pick another moment and click the next target. For longer sequences, try **Find steps**.

To try it first, [adjust the Stamp box in the sample recording](https://eeehaule.github.io/StepLoupe/?lang=en&step=2). Choose **Preview guide** and check the result. If a switch is already on, use **Change frame** to pick an earlier screenshot without moving the video cut. Recordings stay in your browser. No cursor log, account or watermark.

### What if the cursor is missing?

[Compare two exports of the same sign-up demo](https://eeehaule.github.io/StepLoupe/selection/?lang=en). The second action is **Select all**. Look at the bottom of each video. The left one zooms in on **Export**. The right one catches the checkbox.

[Try automatic suggestions](https://eeehaule.github.io/StepLoupe/?lang=en&example=selection). Select a thumbnail to check a step. Click the large image to move the box. With all three steps checked, select **Use 3 steps**. You can undo this change.

For this recording, we checked whether the center of each control appeared in the zoomed area one frame before the action. Version 1.0.0 caught **1 of 3** and version 1.1.0 caught **3 of 3**. Both used the suggested positions without adjustments. [Original MP4](demo/selection.mp4) · [Old edit](demo/selection-v1.0.0.json) · [New edit](demo/selection-v1.1.0.json) · [Test](tests/selection.test.mjs)

### Reopen a nine-step project from an earlier version

[Watch the 20-second demo](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-en.mp4) · [Download the editable examples](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip)

The ZIP includes the offline editor, the comparison, and English and Chinese walkthroughs. Each walkthrough includes the source recording, nine manually adjusted steps, subtitles and a 21-second vertical video made with StepLoupe. The pointer is highlighted and some waits are shortened.

Extract the ZIP, open `StepLoupe.html` and use **Use a recording** to select `EN/StepLoupe-tour-source.mp4`. Choose **Project → Open saved project** and select `EN/StepLoupe-tour.json`. Try changing the zoom on step four. Compare your result with `EN/StepLoupe-tour.mp4`.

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
- **Privacy.** The guide includes full screenshots and close-ups without the original video or audio. Check outside the box before sharing. In video mode, a mask stays in the same source position. It does not follow moving text, redact audio or remove information from the original recording. Hints, edits and captions can contain sensitive text. Review the final file before sharing it.
- **Memory.** The output is assembled in browser memory. Export shorter sections on constrained devices. Save edits before closing or reloading the tab. Reopen an HTML guide to edit its screenshots, steps and hints. To keep editing video, reopen the recording first and load the JSON.

### Keyboard

In the screenshot editor, focus the image. Arrow keys move the box and **Shift** with an arrow resizes it.

In the recording editor, use **Space** outside controls to play or pause. Press **K** to add a step at the playhead. Focus the source image and use arrow keys to move the box, with **Shift** for larger moves. **Ctrl/⌘ Z** undoes an edit. **Ctrl/⌘ Shift Z** redoes it.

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
