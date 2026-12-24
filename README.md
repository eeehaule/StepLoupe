# StepLoupe

**Turn a desktop recording into a phone-friendly tutorial.** Keep the whole screen visible and link each action to a magnified close-up below it.

[**Try the editor**](https://eeehaule.github.io/StepLoupe/?lang=en) · [9-second comparison](https://eeehaule.github.io/StepLoupe/selection/?lang=en) · [Download the offline HTML](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe.html) · [简体中文](README.zh-CN.md)

[![A small palette button, a stamp switch and a save button shown in the full desktop recording and the actual vertical export](assets/preview.gif)](https://eeehaule.github.io/StepLoupe/)

The animation pairs the original [9.5-second recording](assets/fieldprint.mp4) with an export from StepLoupe. The included sample has three hand-tuned steps. Select **Find steps** to try automatic suggestions on the same recording.

### Can it follow a click with no cursor?

In [this simulated sign-up table](https://eeehaule.github.io/StepLoupe/selection/?lang=en), the second action is **Select all**. Version 1.0.0 kept zooming in on **Export**. Version 1.1.0 catches the checkbox changing along with the rest of the table.

[**Run the original clip**](https://eeehaule.github.io/StepLoupe/?lang=en&example=selection). The browser analyzes it on your device. Pick a thumbnail, click the larger image to correct the framing, then choose **Use these steps**. You can undo the edit.

On this clip, the target center was in the close-up immediately before **1 of 3** actions in v1.0.0 and **3 of 3** in v1.1.0. Both exports used the suggestions as given. [Original MP4](demo/selection.mp4) · [Old edit](demo/selection-v1.0.0.json) · [New edit](demo/selection-v1.1.0.json) · [Test](tests/selection.test.mjs)

## Make a clip

1. Open a video, or press play on the sample. Use a recent desktop Chrome or Edge browser for the most predictable export support.
2. Click the area you want to magnify. Move forward and **Shift-click** the next target to add a step. Drag the box to fine-tune it. Edit the captions below the player.
3. Select **Compare** to check what would be legible without the detail panel. Choose **Export**, set the time range and create the video. Watch the encoded result before downloading it.

Already have a recording? You do not need to record it again or supply mouse coordinates. The app processes local files in your browser. No account, upload, server-side rendering, watermark or API key.

### Edit a tutorial about StepLoupe

[Download the example pack](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip) (about 14 MB). It includes the offline editor, the comparison, and English and Chinese walkthroughs. Each walkthrough includes a source recording, nine hand-framed steps, subtitles and a 19-second vertical video made in StepLoupe. The pointer is highlighted and some waits are shortened.

Extract the ZIP and open `EN/StepLoupe-tour-source.mp4` in the editor. Choose **Project → Load edits** and select `EN/StepLoupe-tour.json`. Try changing the zoom on step four. Compare your result with `EN/StepLoupe-tour.mp4`.

## What makes the format useful?

A full desktop window shrunk to a phone can make labels tiny. A tight crop can hide where the button was. StepLoupe keeps both views in one 9:16 frame and draws a line between them. Switch to a detail-only shot or the whole frame when that works better.

| Task | Controls |
| --- | --- |
| Find likely moments | **Find steps** looks for small visual changes and pauses. Review, reposition or skip shots before applying them. |
| Refine the motion | Drag a timeline marker or type a start time. Each step has its own zoom. Switch off smooth pan for hard cuts. |
| Cover a fixed area | **Mask** applies opaque rectangles to both views for the entire clip. Check moving content and audio separately. |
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
