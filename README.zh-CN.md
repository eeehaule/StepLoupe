# StepLoupe

**把电脑录屏做成手机上能跟着操作的竖屏教程。** 上方保留原界面，下方同步放大操作细节，中间一条线标出特写来自哪里。

[**在线试用**](https://eeehaule.github.io/StepLoupe/?lang=zh) · [看 9 秒取景对比](https://eeehaule.github.io/StepLoupe/selection/?lang=zh) · [下载离线版 HTML](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe.html) · [English](README.md)

[![左侧是原录屏，右侧是 StepLoupe 实际导出的竖屏教程，依次演示换配色、加印章和保存海报](assets/preview.gif)](https://eeehaule.github.io/StepLoupe/?lang=zh)

动图左侧是 [9.5 秒的原始录屏](assets/fieldprint.mp4)，右侧是用 StepLoupe 做出的成片。内置示例的三个步骤经过手动调整。点击“自动找重点”，就能在同一段录屏上试试自动定位。

### 录屏里没有鼠标，怎么找对按钮？

[这段模拟报名表录屏](https://eeehaule.github.io/StepLoupe/selection/?lang=zh)的第二步要勾选“全选本页”，旧版却一直对着“导出所选”。新版能从整张表的变化里，找到复选框打勾这个小动作。

[**用原片试一次**](https://eeehaule.github.io/StepLoupe/?lang=zh&example=selection)。编辑器会在本机分析这段录屏。选中一张缩略图，点大图就能调整取景，满意后点击“采用这些步骤”。采用后可以撤销。

这段录屏有三次操作。看操作前的最后一帧，v1.0.0 有 **1 次**把目标中心拍进特写，v1.1.0 有 **3 次**。两个版本都直接采用了自动建议。可查看[原片](demo/selection.mp4)、[旧版工程](demo/selection-v1.0.0.json)、[新版工程](demo/selection-v1.1.0.json)和[判定测试](tests/selection.test.mjs)。

## 先试一条录屏

1. 点击播放内置示例，或打开自己的视频。建议用新版桌面 Chrome 或 Edge 导出。
2. 在原片上点选要放大的位置。把进度条移到下一步，按住 **Shift** 点击新位置，就能添加步骤并对准目标。拖动取景框可以微调，播放器下方可改字幕。
3. 点击“对比”，检查原界面缩小后哪些字难看清。点击“导出”，选好时间范围，再生成视频。先预览成片，满意后下载。

已有录屏可以直接用，无需重新录制或提供鼠标轨迹。视频在当前浏览器中处理，无需登录或配置 API 密钥。工具不上传素材，也不添加水印。

### 试着改一条 StepLoupe 自己的教程

[下载可编辑示例包](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip)（约 14 MB）。包里有离线编辑器、报名表对比和中英文教程。每套教程都有原录屏、手动调整过的九步工程、字幕和用 StepLoupe 剪出的 19 秒竖屏成片。录屏高亮了光标，剪短了部分等待时间。

解压后，在编辑器里打开 `ZH/StepLoupe-tour-source.mp4`，点击“项目 → 载入编辑”，选择 `ZH/StepLoupe-tour.json`。试试调整第四步的放大倍数，和 `ZH/StepLoupe-tour.mp4` 成片对照。

## 适合哪些画面？

软件界面缩进竖屏后，按钮上的字可能太小。只放大局部，观众又容易找不到按钮。你可以把原界面和特写同时放在一幅 9:16 画面里，也可以只保留其中一幅。

| 你想做什么 | 操作方法 |
| --- | --- |
| 找到操作位置 | 点击“自动找重点”。工具会根据画面局部变化和停顿给出建议。可以逐个改位置，取消勾选不需要的步骤。 |
| 调整镜头 | 拖动时间轴上的标记或输入起始时间。每步可单独调整放大倍数。关闭“平滑移动”后，镜头直接切换。 |
| 遮住固定区域 | 点击“遮挡”，在原片上框出要盖住的区域。全景和特写都会应用遮挡。 |
| 导出竖屏视频 | 可选 720 × 1280 或 1080 × 1920，帧率为 30 fps。浏览器支持时可导出 MP4（H.264）或 WebM（VP9）。 |
| 继续剪辑 | 打开“项目”保存当前画面的高清 PNG、SRT 字幕或 JSON 编辑文件。请单独保存原录屏。 |

## 发布前检查

- **兼容性**　建议先试 H.264 编码的 MP4 或 VP9 编码的 WebM。浏览器能播放某个文件，也可能缺少相应的编码器。导出时可以保留主音轨或关闭原声，预览静音仅影响播放。
- **定位误差**　自动建议来自本地画面分析。滚动页面、动画、没有光标的录屏或长时间静止的弹窗，都可能让判断出错。每个位置都能改。首个步骤固定从零开始。
- **隐私**　遮挡矩形在整段视频中的位置固定，无法跟踪滚动的文字，也不会处理音频。原视频不会改动。字幕和编辑文件可能含有敏感信息，发布前请检查成片。
- **保存**　浏览器暂存导出结果，内存有限时建议分段导出。刷新或关闭页面前先保存编辑。下次先打开原录屏，再载入对应的 JSON 文件。

## 键盘操作

焦点在输入框和按钮以外时，按空格播放或暂停。按 **K** 在当前时间添加步骤。聚焦原片后用方向键移动取景框，按住 **Shift** 加速。**Ctrl/⌘ Z** 撤销，**Ctrl/⌘ Shift Z** 重做。

## 从源码运行

使用 Node.js 22 或更新版本和 npm。

```sh
npm ci --ignore-scripts
npm run build
npm test
```

直接打开 `docs/index.html` 即可。浏览器测试和演示素材的生成方法见[贡献说明](CONTRIBUTING.md)。

## 反馈与合作

如果这套工具帮你做出了教程，欢迎点颗 Star，方便下次找到它。也可以[告诉我哪一步需要手调](https://github.com/eeehaule/StepLoupe/issues/new?template=04-feedback.md)，或[报告可复现的问题](https://github.com/eeehaule/StepLoupe/issues/new?template=01-bug.md)。

我是 [@eeehaule](https://github.com/eeehaule)，与 OpenAI Codex 协作完成了这个项目。我正在找浏览器视频处理、开发者教育或产品演示方面的工作。欢迎[推荐岗位](https://github.com/eeehaule/StepLoupe/issues/new?template=03-role.md)或[洽谈项目](https://github.com/eeehaule/StepLoupe/issues/new?template=02-collaboration.md)。留言需要登录 GitHub，所有人都能看到，请勿附上私人信息或录屏。

StepLoupe 与原创示例采用 [MIT 许可](LICENSE)。[Mediabunny 及第三方说明](THIRD_PARTY.md)。
