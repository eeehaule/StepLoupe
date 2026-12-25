# StepLoupe

**Turn a desktop recording into a vertical tutorial.** The top half shows where the button is. The bottom half enlarges the same button so viewers can read it on a phone.

[**Try the editor**](https://eeehaule.github.io/StepLoupe/?lang=en) · [9-second comparison](https://eeehaule.github.io/StepLoupe/selection/?lang=en) · [Download the offline HTML](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe.html) · [简体中文](README.zh-CN.md)

[![A small palette button, a stamp switch and a save button shown in the full desktop recording and the actual vertical export](assets/preview.gif)](https://eeehaule.github.io/StepLoupe/)

The [9.5-second recording](assets/fieldprint.mp4) is on the left. The video on the right came out of StepLoupe. At four seconds, look for the box around the Stamp switch, then look below. All three positions in this example were adjusted by hand.

## Try it

1. [Open the editor](https://eeehaule.github.io/StepLoupe/?lang=en) and select **Play demo**. Watch the box move from Sunset to Stamp to Save PNG. Choose **Open my video** to bring in your own recording.
2. Click a thumbnail to jump to that step. Drag the yellow box to move it or pull a corner to resize it. **Draw box** lets you frame an area in one drag. On a touch screen, spread two fingers to zoom in.
3. Choose **Add step** at a numbered cut, pick a frame on the timeline and click the next target in the recording. Press Escape to cancel. Drag a number to change a step’s start time.
4. Choose **Export** and drag either end of the filmstrip to keep just the steps you want. Select **Create video**, check the result and choose **Download video**. A recent desktop Chrome or Edge works best for video export.

[![Select a step, resize the yellow box and draw around the Stamp switch. The phone preview updates as you drag.](assets/editor.gif)](https://eeehaule.github.io/StepLoupe/?lang=en)

[Desktop demo · 15 s](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-gestures-en.mp4) · [Touch gestures · simulated, Chinese interface](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-touch.mp4)

Use **Hide zoom** to compare the result with the whole window scaled down. This leaves your export unchanged. To include the words “Full view” and “Zoomed in” in your video, select **Both** and choose **Video labels**. Labels are off by default for your own files.

The editor runs in your browser. You can use an existing video without a pointer log, an account or an API key. Your recording stays on your device and the editor adds no watermark.

### What if the cursor is missing?

[Compare two exports of the same sign-up demo](https://eeehaule.github.io/StepLoupe/selection/?lang=en). The second action is **Select all**. Look at the bottom of each video. The left one zooms in on **Export**. The right one catches the checkbox.

[Try automatic suggestions](https://eeehaule.github.io/StepLoupe/?lang=en&example=selection). Select a thumbnail to check a step. Click the large image to move the box. With all three steps checked, select **Use 3 steps**. You can undo this change.

For this recording, we checked whether the center of each control appeared in the zoomed area one frame before the action. Version 1.0.0 caught **1 of 3** and version 1.1.0 caught **3 of 3**. Both used the suggested positions without adjustments. [Original MP4](demo/selection.mp4) · [Old edit](demo/selection-v1.0.0.json) · [New edit](demo/selection-v1.1.0.json) · [Test](tests/selection.test.mjs)

### Edit a tutorial about StepLoupe

[Watch the 20-second demo](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-en.mp4) · [Download the editable examples](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip)

The ZIP includes the offline editor, the comparison, and English and Chinese walkthroughs. Each walkthrough includes the source recording, nine manually adjusted steps, subtitles and a 21-second vertical video made with StepLoupe. The pointer is highlighted and some waits are shortened.

Extract the ZIP, open `StepLoupe.html` and use **Open my video** to select `EN/StepLoupe-tour-source.mp4`. Choose **Project → Open saved project** and select `EN/StepLoupe-tour.json`. Try changing the zoom on step four. Compare your result with `EN/StepLoupe-tour.mp4`.

## Controls

A full desktop window shrunk to a phone can make labels tiny. A tight crop can hide where the button was. StepLoupe keeps both views in one 9:16 frame and draws a line between them. Switch to a detail-only shot or the whole frame when that works better.

| Task | Controls |
| --- | --- |
| Find likely moments | **Find steps** looks for small visual changes and pauses. Review, reposition or skip shots before applying them. |
| Refine the motion | Drag a timeline marker or type a start time. Each step has its own zoom. Turn off **Smooth transitions** for hard cuts. |
| Cover a fixed area | **Hide info** applies opaque rectangles to both views for the entire clip. Check moving content and audio separately. |
| Deliver | 720 × 1280 or 1080 × 1920, 30 fps. Export MP4 (H.264) or WebM (VP9), subject to available codecs. |
| Reuse | **Project** saves a 1080 × 1920 PNG, an SRT file or an editable JSON file. Keep the original video with the JSON. |

### Before sharing

- **Codecs.** Start with H.264 MP4 or VP9 WebM. Playback alone does not guarantee the device can re-encode a file. For supported files you can keep the primary audio track or disable it. Preview mute is independent of the export setting.
- **Timing.** Suggestions are based on pixels, with no cloud model or click log. Scrolling, animations, missing cursors and static dialogs may lead to mistakes. All suggestions are editable. The first step always begins at zero.
- **Privacy.** A mask stays in the same source position. It does not follow moving text, redact audio or remove information from the original recording. Edits and captions can contain sensitive text. Review the final file before sharing it.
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
