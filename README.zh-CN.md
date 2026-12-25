# StepLoupe

**把一段录屏做成能动手练的教程。** 读者先跟着黄框点，再隐藏黄框自己试。点错了，当场看到原因。点对了，进入下一步。发给同事的是一个 HTML 文件，用浏览器打开就能练，断网也能用。

[**试一题，导出 18 人的报名表**](https://eeehaule.github.io/StepLoupe/guide/practice-zh.html) · [跟着做日落海报](https://eeehaule.github.io/StepLoupe/guide/zh.html) · [用自己的录屏制作](https://eeehaule.github.io/StepLoupe/?lang=zh) · [下载离线版](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe.html) · [English](README.md)

报名表里有 128 人，只想导出待确认的 18 人。试着先点「全选本页」，再点灰色的「导出所选」。两次操作会得到不同的解释。在截图里随便试，真实名单不会改变。

[![先全选、再筛选，查看误点提示后完成报名表练习](assets/preview-zh.gif)](https://eeehaule.github.io/StepLoupe/guide/practice-zh.html)

适合给新同事演练后台操作、教客户改设置，也适合把反复被问到的步骤做成一页说明。想看过程，可以用同一组步骤导出竖屏视频。想让对方自己做一遍，就发[离线练习](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-practice-zh.html)。练习只在截图间切换，不会登录真实系统，也不记录成绩。

## 给一个容易点错的按钮写提示

[点这里，跟着做一遍](https://eeehaule.github.io/StepLoupe/guide/create-zh.html)。这份九步教程就是用 StepLoupe 做的。[下载示例包](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip)可以拿到它的原录屏和编辑项目。

1. [打开海报教程第 2 步](https://eeehaule.github.io/StepLoupe/?lang=zh&step=2)。黄框里的「印章」是正确答案。可以拉边改大小，或点「自由框选」从任意位置重画。
2. 点「试做这一步」，故意点右上角的「保存海报」。选「给这里写提示」，填上「先打开印章，再保存海报」，点「完成」。手机上点「试做教程」，进入第 2 步再选「自己试」。
3. 点「下载互动网页」。重新打开文件，到第 2 步选「自己试」，再点保存，试试刚写的提示。也可以把「打开时」改成「自己试」，让读者一上来就练。

[![在海报示例中调整选框、为误点单独写提示并下载网页](assets/editor-zh.gif)](https://eeehaule.github.io/StepLoupe/?lang=zh&step=2)

[电脑操作 · 39 秒](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-gestures.mp4) · [手机触控模拟 · 31 秒](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-touch.mp4) · [原录屏](assets/fieldprint-zh.mp4) · [海报教程下载](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-guide-zh.html)

## 换成自己的录屏

[进入编辑器](https://eeehaule.github.io/StepLoupe/?lang=zh)，点「用我的录屏制作」。停在第一次操作前，点一下录屏里的目标按钮或直接拖框，再写一句操作说明。第一步的截图会用你选的那一帧，视频从头开始。点「添加第 2 步」，选另一个时刻，再点下一个按钮。步骤多时可以先用「自动找步骤」。

点「从头试一遍」检查成品。如果某个按钮已经按下，点「换截图」挑一张稍早的画面，视频的切换时间保持不变。录屏在浏览器本地处理，无需鼠标轨迹，无需注册，没有水印。

### 用一段没录到鼠标的录屏试试

[播放对比](https://eeehaule.github.io/StepLoupe/selection/?lang=zh)。模拟报名表的第二步要勾选「全选本页」。看左右两条视频的下半部分，左边放大了「导出所选」，右边放大了要勾选的方框。

[让工具自动找出这三步](https://eeehaule.github.io/StepLoupe/?lang=zh&example=selection)。点小图看每一步。如果黄框没对准，点大图上想放大的位置。三步都勾选时，点「使用选中的 3 步」。之后可以撤销。

对这段录屏，我们检查了每次操作前的最后一帧，看看按钮或复选框的中心有没有出现在放大画面里。v1.0.0 对准了 **1 步**，v1.1.0 对准了 **3 步**。两个版本都直接采用自动建议。可查看[原录屏](demo/selection.mp4)、[旧版项目](demo/selection-v1.0.0.json)、[新版项目](demo/selection-v1.1.0.json)和[判定测试](tests/selection.test.mjs)。

### 打开旧版的九步项目

[看 20 秒演示](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-zh.mp4) · [下载可编辑的示例包](https://github.com/eeehaule/StepLoupe/releases/latest/download/StepLoupe-examples.zip)

示例包里有离线编辑器、报名表对比和中英文操作教程。每套教程都有原录屏、九步剪辑项目、字幕和约 21 秒的竖屏成片。录屏中的鼠标加了高亮，部分等待时间已剪短，九处放大位置都经过手动调整。

解压后打开 `StepLoupe.html`，先打开 `ZH/StepLoupe-tour-source.mp4`，再点「项目文件」里的「打开已保存的项目」，选择 `ZH/StepLoupe-tour.json`。改一下第四步的放大倍数，与 `ZH/StepLoupe-tour.mp4` 对照。

## 常用功能

练习在截图上进行。导出视频时可以选择上下两幅画面，也可以切换到「只看放大」或「只看原图」。

| 你想做什么 | 操作方法 |
| --- | --- |
| 设置提示 | 每步有一条默认提示，还可以标出最多 3 个易错位置，分别说明原因。正确答案优先。 |
| 分享教程 | 可添加完成画面。读者可以跟着点或自己试，也能通过目录跳步、放大截图或打印全部步骤。 |
| 自动选择放大的位置 | 点「自动找步骤」。工具根据画面变化和停顿给出建议。点小图逐步检查，取消勾选不需要的步骤。 |
| 调整切换时间 | 点缩略图回到截图，点时间轴编号回到步骤起点。拖动编号或输入开始时间。取消勾选「平滑切换位置」后，放大画面直接跳到下一处。 |
| 遮住固定区域 | 点「遮挡隐私」，框出要遮住的区域。上下两幅画面都会遮住同一处。 |
| 导出竖屏视频 | 可选 720 × 1280 或 1080 × 1920，帧率为 30 fps。浏览器支持时可导出 MP4（H.264）或 WebM（VP9）。 |
| 继续剪辑 | 在「项目文件」里保存当前画面 PNG、字幕 SRT 或剪辑项目 JSON。请单独保存原录屏。 |

## 发布前检查

- **兼容性**　建议先试 H.264 编码的 MP4 或 VP9 编码的 WebM。浏览器能播放某个文件，也可能缺少相应的编码器。导出时可以保留主音轨或关闭原声，预览静音仅影响播放。
- **定位误差**　自动建议来自本地画面分析。滚动页面、动画、没有光标的录屏或长时间静止的弹窗，都可能让判断出错。点选时找不到控件边缘，黄框会移到点击的位置。每个位置都能改。首个步骤固定从零开始。
- **隐私**　互动网页包含完整截图和放大图，不含原视频和声音。分享前请逐步检查黄框外的内容。遮挡矩形在整段视频中的位置固定，无法跟踪滚动的文字，也不会处理音频。原视频不会改动。提示、字幕和编辑文件可能含有敏感信息，发布前请检查成片。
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
