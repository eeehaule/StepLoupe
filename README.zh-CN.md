# StepLoupe

**把电脑录屏做成竖屏教程。** 上半屏保留完整窗口，观众能看到按钮在哪。下半屏同步放大框里的内容，按钮上的字也看得清。

[**在线试用**](https://eeehaule.github.io/StepLoupe/?lang=zh) · [看 9 秒对比](https://eeehaule.github.io/StepLoupe/selection/?lang=zh) · [下载离线版 HTML](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe.html) · [English](README.md)

[![左侧是原录屏，右侧是 StepLoupe 实际导出的竖屏教程，依次演示换配色、加印章和保存海报](assets/preview-zh.gif)](https://eeehaule.github.io/StepLoupe/?lang=zh)

左边是 [9.5 秒电脑录屏](assets/fieldprint-zh.mp4)，右边是用 StepLoupe 导出的同一段视频。看第 4 秒，黄框移到「印章」，下方就放大了这个开关。三个位置都经过手动调整。

## 先试一次

1. [打开编辑器](https://eeehaule.github.io/StepLoupe/?lang=zh)，点「播放示例」。留意「日落」「印章」和「保存海报」三个位置。想剪自己的视频，点「用我的录屏」。
2. 点「印章」缩略图跳到第 2 步。拖黄框换位置，拉四角调大小，也可以点「框选」重新画一个框。手机上用双指缩放，在录屏下方看效果。
3. 停在步骤起点时，点「添加步骤」，在时间轴上选一帧，再点录屏里要放大的位置。按 Esc 可取消。拖动编号能改这一步的开始时间。
4. 点「导出」，拖动缩略图两端选取片段，再点「生成视频」。检查成片后点「下载视频」。建议用新版桌面 Chrome 或 Edge 导出。

[![选中第 2 步，拉动黄框的角，再框选印章开关。右边的竖屏预览跟着变化。](assets/editor-zh.gif)](https://eeehaule.github.io/StepLoupe/?lang=zh)

[电脑操作 · 15 秒](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-gestures.mp4) · [手机触控模拟 · 15 秒](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-touch.mp4)

点「隐藏放大」可以临时看看只保留整幅画面时的效果，不会改变导出结果。想让成片带上「原录屏」「框内放大」这两行字，在「上下对照」里设置「画面标注」。自己的录屏默认不加这两行字。

已有录屏就能用。无需登录、重录或提供鼠标轨迹。视频在浏览器里处理，不上传文件，也不加水印。

### 用一段没录到鼠标的录屏试试

[播放对比](https://eeehaule.github.io/StepLoupe/selection/?lang=zh)。模拟报名表的第二步要勾选「全选本页」。看左右两条视频的下半部分，左边放大了「导出所选」，右边放大了要勾选的方框。

[让工具自动找出这三步](https://eeehaule.github.io/StepLoupe/?lang=zh&example=selection)。点小图看每一步。如果黄框没对准，点大图上想放大的位置。三步都勾选时，点「使用选中的 3 步」。之后可以撤销。

对这段录屏，我们检查了每次操作前的最后一帧，看看按钮或复选框的中心有没有出现在放大画面里。v1.0.0 对准了 **1 步**，v1.1.0 对准了 **3 步**。两个版本都直接采用自动建议。可查看[原录屏](demo/selection.mp4)、[旧版项目](demo/selection-v1.0.0.json)、[新版项目](demo/selection-v1.1.0.json)和[判定测试](tests/selection.test.mjs)。

### 改一改这条操作教程

[看 20 秒演示](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-zh.mp4) · [下载可编辑的示例包](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip)

示例包里有离线编辑器、报名表对比和中英文操作教程。每套教程都有原录屏、九步剪辑项目、字幕和约 21 秒的竖屏成片。录屏中的鼠标加了高亮，部分等待时间已剪短，九处放大位置都经过手动调整。

解压后打开 `StepLoupe.html`，先打开 `ZH/StepLoupe-tour-source.mp4`，再点「项目文件」里的「打开已保存的项目」，选择 `ZH/StepLoupe-tour.json`。改一下第四步的放大倍数，与 `ZH/StepLoupe-tour.mp4` 对照。

## 常用功能

上下两幅画面来自同一刻。需要时可以切换到「只看放大」或「只看原图」。

| 你想做什么 | 操作方法 |
| --- | --- |
| 自动选择放大的位置 | 点「自动找步骤」。工具根据画面变化和停顿给出建议。点小图逐步检查，取消勾选不需要的步骤。 |
| 调整切换时间 | 拖动进度条上的标记或输入开始时间。取消勾选「平滑切换位置」后，放大画面直接跳到下一处。 |
| 遮住固定区域 | 点「遮挡隐私」，框出要遮住的区域。上下两幅画面都会遮住同一处。 |
| 导出竖屏视频 | 可选 720 × 1280 或 1080 × 1920，帧率为 30 fps。浏览器支持时可导出 MP4（H.264）或 WebM（VP9）。 |
| 继续剪辑 | 在「项目文件」里保存当前画面 PNG、字幕 SRT 或剪辑项目 JSON。请单独保存原录屏。 |

## 发布前检查

- **兼容性**　建议先试 H.264 编码的 MP4 或 VP9 编码的 WebM。浏览器能播放某个文件，也可能缺少相应的编码器。导出时可以保留主音轨或关闭原声，预览静音仅影响播放。
- **定位误差**　自动建议来自本地画面分析。滚动页面、动画、没有光标的录屏或长时间静止的弹窗，都可能让判断出错。每个位置都能改。首个步骤固定从零开始。
- **隐私**　遮挡矩形在整段视频中的位置固定，无法跟踪滚动的文字，也不会处理音频。原视频不会改动。字幕和编辑文件可能含有敏感信息，发布前请检查成片。
- **保存**　浏览器暂存导出结果，内存有限时建议分段导出。刷新或关闭页面前先保存编辑。下次先打开原录屏，再载入对应的 JSON 文件。

## 键盘操作

焦点在输入框和按钮以外时，按空格播放或暂停。按 **K** 在当前时间添加步骤。点一下原录屏后用方向键移动方框，按住 **Shift** 加速。**Ctrl/⌘ Z** 撤销，**Ctrl/⌘ Shift Z** 重做。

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
