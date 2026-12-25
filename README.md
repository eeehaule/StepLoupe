# StepLoupe

**Turn a screen recording into a guide people can click through.** Frame the button and describe the action. Your reader clicks the highlighted part of a screenshot to see what happens next. The same steps make a vertical video.

[**Make a sunset poster in three clicks**](https://eeehaule.github.io/StepLoupe/guide/en.html) · [Reframe step 2](https://eeehaule.github.io/StepLoupe/?lang=en&step=2) · [Download the offline editor](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe.html) · [简体中文](README.zh-CN.md)

[![A clickable walkthrough on the left and a vertical video on the right, both made from the same three steps](assets/preview.gif)](https://eeehaule.github.io/StepLoupe/guide/en.html)

Both came from [one 9.5-second recording](assets/fieldprint.mp4). Click the image to try the guide, or [download the guide itself](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-guide-en.html). It’s a single HTML file that works offline, even with JavaScript off.

## Try editing a step

1. [Open step 2, the Stamp switch](https://eeehaule.github.io/StepLoupe/?lang=en&step=2). Drag the top and bottom edges to frame the whole settings panel. Choose **Draw box** to start inside that area and draw around just the switch. Choose **Adjust** to magnify a small target, drag individual edges or enter exact pixels.
2. Choose **Interactive guide**, then click Sunset to reach step 2. The pencil edits the step and its video caption together. Already seeing the switch turned on? **Change frame** lets you pick an earlier screenshot without moving the cut.
3. Choose **Download HTML** to share the guide. For a video, return to **Export**, trim the range and choose **Create video**. The top shows where to look, the bottom shows the controls close up.

[![Drag two edges to frame the settings panel, redraw a narrow box and try the guide.](assets/editor.gif)](https://eeehaule.github.io/StepLoupe/?lang=en&step=2)

[Desktop demo · 15 s](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-gestures-en.mp4) · [Simulated touch gestures · Chinese UI](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-touch.mp4)

## Bring your own recording

Choose **Open my video**, pause at the first action and click the button or drag to frame it. The guide keeps that screenshot while the video starts at zero. Select **Add step 2**, pick another moment on the timeline and click the next target. For longer sequences, try **Find steps** and review the suggested times and boxes.

The editor runs locally in your browser. No account, upload, watermark or pointer log required.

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
| Publish a guide | Choose a screenshot for each step and an optional result image. Readers can click a target or a close-up, jump from the index or print all steps. |
| Find likely moments | **Find steps** looks for small visual changes and pauses. Review, reposition or skip shots before applying them. |
| Refine the motion | Click a thumbnail to see the screenshot, or a timeline number to see the cut. Drag the number or type a start time. Each step has its own zoom. Turn off **Smooth transitions** for hard cuts. |
| Cover a fixed area | **Hide info** applies opaque rectangles to both views for the entire clip. Check moving content and audio separately. |
| Deliver | 720 × 1280 or 1080 × 1920, 30 fps. Export MP4 (H.264) or WebM (VP9), subject to available codecs. |
| Reuse | **Project** saves a 1080 × 1920 PNG, an SRT file or an editable JSON file. Keep the original video with the JSON. |

### Before sharing

- **Codecs.** Start with H.264 MP4 or VP9 WebM. Playback alone does not guarantee the device can re-encode a file. For supported files you can keep the primary audio track or disable it. Preview mute is independent of the export setting.
- **Timing.** Suggestions are based on pixels, with no cloud model or click log. Scrolling, animations, missing cursors and static dialogs may lead to mistakes. If Smart pick finds no control, it moves the box to the click. All suggestions are editable. The first step always begins at zero.
- **Privacy.** The guide includes full screenshots and close-ups without the original video or audio. Check outside the box before sharing. A mask stays in the same source position. It does not follow moving text, redact audio or remove information from the original recording. Edits and captions can contain sensitive text. Review the final file before sharing it.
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

Open `docs/index.html` directly. The build includes both recordings, encoder integration and licenses. To run browser and media tests or regenerate the poster sample, see [Contributing](CONTRIBUTING.md).

## Feedback and collaboration

If this helps you make a tutorial, star the repository to find it again. [Tell me where you needed a manual correction](https://github.com/eeehaule/StepLoupe/issues/new?template=04-feedback.md) or [report a bug](https://github.com/eeehaule/StepLoupe/issues/new?template=01-bug.md).

I’m [@eeehaule](https://github.com/eeehaule). I built StepLoupe with OpenAI Codex. I’m looking for work in browser video tools, developer education and product demos. [Share an open role](https://github.com/eeehaule/StepLoupe/issues/new?template=03-role.md) or [discuss a project](https://github.com/eeehaule/StepLoupe/issues/new?template=02-collaboration.md). GitHub issues are public and require sign-in. Please leave out private details and recordings.

[MIT](LICENSE) for StepLoupe and the original sample. [Mediabunny and third-party notices](THIRD_PARTY.md).
