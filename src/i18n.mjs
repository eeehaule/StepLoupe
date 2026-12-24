const phrases = {
  demoCopyZh: [
    [
      'Zoom in on each click',
      'Select 日落 for sunset colors',
      'Turn on the 印章 switch',
      'Click 保存海报 to save',
    ],
    [
      '放大录屏里的小按钮',
      '点「日落」，背景变成橙色',
      '打开「印章」，看海报右下角',
      '点右上角的「保存海报」',
    ],
  ],
  playDemo: ['Play demo', '播放示例'],
  openShort: ['Open', '打开'],
  compareShort: ['Preview', '预览'],
  framing: ['Set the zoom area', '选择放大区域'],
  pointTool: ['Move', '移动'],
  pointHint: [
    'Click to focus, drag to move or resize from a corner',
    '点选位置，拖动黄框移动，拖四角调大小',
  ],
  drawTool: ['Draw box', '框选'],
  drawHint: ['Draw a box around the area to enlarge', '在录屏里拖出要放大的范围'],
  prevCue: ['Previous step', '上一步'],
  nextCue: ['Next step', '下一步'],
  zoomOut: ['Zoom out', '减小放大倍数'],
  zoomIn: ['Zoom in', '增大放大倍数'],
  crop: ['Close-up', '放大效果'],
  selectTime: ['Pick a new time on the timeline', '在时间轴上选一个新位置'],
  selectTimeMobile: ['Drag to a new time', '拖动进度条选时间'],
  confirmStep: ['Add here', '在此添加'],
  boxPosition: ['Target at {x}% across and {y}% down', '放大位置距左边 {x}%，距顶部 {y}%'],
  touchPlace: [
    'Tap to focus. Drag the box or resize using its corners.',
    '点选位置，拖动黄框移动，拖四角调大小。',
  ],
  maskPlace: ['This area stays hidden for the entire video.', '整段视频都会遮住这里。'],
  viewBoth: ['Full recording above. Zoomed area below.', '上面是完整录屏，框里的内容在下方放大。'],
  viewDetail: ['Only the area in the box will be shown.', '成片只显示框里放大的内容。'],
  viewFull: ['Full recording only, with no zoom.', '成片只显示完整画面，不做局部放大。'],
  viewComparison: [
    'Zoom is hidden here. Your export won’t change.',
    '这里暂时隐藏放大画面，不影响导出。',
  ],
  backToZoom: ['Show zoom', '恢复放大'],
  shiftHint: [
    'Shift-click at a new time to add a step.',
    '把进度条拖到下个操作，按住 Shift 点录屏就能添加一步。',
  ],
  touchHint: ['Move to the next action, then tap Add step.', '拖到下一个操作，再点「添加步骤」。'],
  labelsTitle: ['Video labels', '画面标注'],
  noLabels: ['Off', '不标注'],
  zhLabels: ['原录屏 / 框内放大', '原录屏 / 框内放大'],
  enLabels: ['Full view / Zoomed in', 'Full view / Zoomed in'],
  useSingle: ['Use 1 step', '使用选中的 1 步'],
  startAt: ['Starts at', '开始时间'],
  reviewWarning: ['This replaces your steps. You can undo it.', '确认后会替换现有步骤，可撤销。'],
  clearWarning: [
    'This replaces your steps and clears all captions. You can undo it.',
    '确认后会替换现有步骤，清空原字幕。可撤销。',
  ],
  moveFirst: ['The first kept step will start at 00:00.', '保留的第一步会从 00:00 开始。'],
  onlyZero: ['Choose at least one step.', '至少勾选一步。'],
  stepNumber: ['Step {n}', '第 {n} 步'],
  stillNumber: ['Step {n} · Still at {time}', '第 {n} 步截图 · {time}'],
  hideStart: [
    'Drag a box on the recording to hide it for the full clip.',
    '在录屏里框出需要遮挡的地方。',
  ],
  purpose: ['Screen recording → vertical tutorial', '把电脑录屏做成竖屏教程'],
  compactPurpose: ['Screen → phone', '电脑录屏转竖屏教程'],
  work: ['Work with me', '岗位与合作'],
  workTitle: ['Work with eeehaule', '联系 eeehaule'],
  workAbout: [
    'I built StepLoupe with OpenAI Codex. I’m open to roles in browser video tools, developer education and product demos.',
    '我和 OpenAI Codex 一起做了 StepLoupe，想找视频工具开发、开发者教育或产品演示方面的工作。',
  ],
  workAsk: [
    'Hiring? Link to a public job posting. For a tutorial or integration, share the public product page and the step your users struggle with.',
    '招聘请附上公开岗位链接。如果想做教程或给产品加上局部放大功能，请提供公开的产品页面，告诉我用户容易卡在哪一步。',
  ],
  publicIssue: [
    'GitHub sign-in required. Posts are public. Leave out private details and recordings.',
    '留言需要登录 GitHub，内容公开可见。请勿附上私人联系方式、内部资料或录屏。',
  ],
  postProject: ['Discuss a project', '洽谈项目'],
  postRole: ['Share a role', '推荐岗位'],
  profile: ['View my profile', '查看个人主页'],
  useReport: ['How did your edit go?', '这次剪得顺手吗？'],
  shareFeedback: ['Share feedback on GitHub', '在 GitHub 反馈使用体验'],
  feedbackHint: [
    'What did you make? Which shot did you have to fix? Feedback is optional. No file or project details are attached.',
    '你剪了什么？哪一步需要手动修正？反馈由你选择是否填写，工具不会附带文件或工程信息。',
  ],
  noSample: [
    'Your browser could not play the sample. Open a local video or try a recent desktop Chrome or Edge.',
    '当前浏览器无法播放示例。可以打开本地视频，或改用新版桌面 Chrome 或 Edge。',
  ],
  privacy: [
    'Your video is processed in this tab. No uploads.',
    '视频在当前浏览器处理，不上传素材。',
  ],
  local: ['On this device', '视频不上传'],
  actions: ['File and export', '文件与导出'],
  repo: ['View the open-source project on GitHub', '在 GitHub 查看开源项目'],
  changeLanguage: ['切换到中文', 'Switch to English'],
  guide: ['Help & shortcuts', '帮助与快捷键'],
  open: ['Open video', '打开录屏'],
  export: ['Export', '导出'],
  workspace: ['Workspace', '工作区'],
  edit: ['Edit recording', '编辑录屏'],
  preview: ['Phone preview', '竖屏预览'],
  source: ['Recording', '原录屏'],
  example: ['Sample', '示例'],
  maskTip: ['Cover a fixed part of the source throughout the clip', '全片遮挡指定位置'],
  mask: ['Hide info', '遮挡隐私'],
  suggestTip: [
    'Find possible steps from changes on screen. You choose which ones to use.',
    '根据画面变化找出可能的操作，先看一遍，再决定保留哪几步。',
  ],
  suggest: ['Find steps', '自动找步骤'],
  stage: [
    'Click where you want to zoom. Arrow keys move the box. Hold Shift to move faster, or Shift-click to add a step.',
    '点一下想放大的位置。方向键微调方框，按住 Shift 加速。按住 Shift 再点录屏可添加步骤。',
  ],
  loading: ['Opening video…', '正在打开视频…'],
  maskHelp: [
    'Draw a box over what you want to hide. It stays there for the whole video. Check for moving text and spoken details.',
    '在录屏上拖出一个框，整段视频都会遮住这里。还要检查会移动的文字和原声。',
  ],
  applyBox: ['Add mask', '添加遮挡'],
  done: ['Done', '完成'],
  wide: ['Width', '宽'],
  high: ['Height', '高'],
  play: ['Play', '播放'],
  pause: ['Pause', '暂停'],
  seek: ['Playhead', '播放位置'],
  mute: ['Mute preview', '关闭预览声音'],
  unmute: ['Unmute preview', '打开预览声音'],
  silent: ['No audio track', '不含音轨'],
  instruction: ['Click anywhere in the recording to zoom in.', '点一下录屏里想放大的地方。'],
  undo: ['Undo', '撤销'],
  redo: ['Redo', '重做'],
  project: ['Project', '项目文件'],
  stepTitle: ['Steps', '步骤'],
  zoom: ['Zoom', '放大倍数'],
  add: ['Add step', '添加步骤'],
  addTip: ['Add a step at the current time (K)', '在当前时间添加一步（K）'],
  compare: ['Hide zoom', '隐藏放大'],
  compareTip: [
    'Temporarily hide the zoom. Your export stays the same.',
    '暂时隐藏放大画面，方便比较。导出效果不变。',
  ],
  compareActive: ['Zoom hidden for comparison', '对比中 · 暂时隐藏放大画面'],
  expand: ['Large preview', '放大预览'],
  layout: ['Layout', '布局'],
  duo: ['Both', '上下对照'],
  detail: ['Zoom only', '只看放大'],
  overview: ['Full only', '只看原图'],
  title: ['Title', '视频标题'],
  titlePh: ['Optional video title', '填写视频标题，可留空'],
  theme: ['Style', '配色'],
  night: ['Midnight', '深海'],
  paper: ['Paper', '晨白'],
  sea: ['Lagoon', '松绿'],
  rose: ['Plum', '暮紫'],
  smooth: ['Smooth transitions', '平滑切换位置'],
  captions: ['Show captions', '显示步骤字幕'],
  foot: ['No uploads · No watermark', '素材留在本机 · 不加水印'],
  drop: ['Drop your video here', '松开以导入视频'],
  close: ['Close', '关闭'],
  demoCopy: [
    [
      'Zoom in on each click',
      'Pick the Sunset palette',
      'Turn on the Stamp switch',
      'Click Save PNG to save',
    ],
    [
      '放大录屏里的小按钮',
      '点 Sunset，换成日落配色',
      '打开 Stamp，给海报盖章',
      '点 Save PNG，保存海报',
    ],
  ],
  cueNum: ['Step', '步骤'],
  at: ['Starts at', '开始时间'],
  cueText: ['On-screen caption', '画面字幕'],
  cuePh: ['What should the viewer do?', '写给观众看，例如「点右上角的保存」'],
  del: ['Delete step', '删除步骤'],
  first: ['The first step starts at zero.', '首个步骤从零开始。'],
  go: ['Jump to step', '跳到步骤'],
  removeMask: ['Remove mask', '移除遮挡'],
  badTime: ['Keep steps in order and at least 0.1 s apart.', '步骤需按先后排列，至少相隔 0.1 秒。'],
  duplicate: [
    'Move the playhead at least 0.1 s away from other steps and away from the end.',
    '请把播放位置移到离其他步骤至少 0.1 秒、且未到片尾的地方。',
  ],
  noRoom: [
    'No space for a new step. Move or remove a step first.',
    '时间不够再加一步。可以先移动或删除已有步骤。',
  ],
  maxSteps: [
    'Up to 120 steps per clip. Remove one before adding another.',
    '每段最多 120 个步骤，请先移除一个。',
  ],
  maskLimit: [
    'Up to 24 fixed masks. Use larger connected areas.',
    '最多支持 24 块遮挡，可合并相邻区域。',
  ],
  smallMask: ['Drag a larger rectangle inside the image.', '请在画面内拖出更大的矩形。'],
  added: ['Step added. Click the part you want to magnify.', '步骤已添加。点一下想放大的位置。'],
  position: ['Area to magnify', '放大位置'],
  noVideo: ['Open an MP4 or WebM recording first.', '请先打开 MP4 或 WebM 录屏。'],
  badVideo: [
    'Could not read this recording. Try an H.264 MP4 or VP9 WebM file.',
    '无法读取这段录屏。请尝试 H.264 编码的 MP4 或 VP9 编码的 WebM 文件。',
  ],
  noDecode: [
    'This browser cannot decode this recording with WebCodecs. Try a recent desktop Chrome or Edge, or use H.264 MP4.',
    '当前浏览器的 WebCodecs 无法解码此录屏。请用新版桌面 Chrome 或 Edge，或换用 H.264 编码的 MP4。',
  ],
  noEncode: [
    'Video encoding is unavailable here. Use a recent desktop Chrome or Edge. PNG export is still available.',
    '浏览器不支持视频编码，请用新版桌面 Chrome 或 Edge。仍可导出 PNG。',
  ],
  tooLarge: [
    'The source is over 35 megapixels per frame. Resize the source before opening it.',
    '单帧超过 3500 万像素，请降低分辨率后再打开。',
  ],
  mp4Unsupported: [
    'MP4 encoding is unavailable. Try WebM or another desktop browser.',
    '当前环境不能编码 MP4。请尝试 WebM 或其他桌面浏览器。',
  ],
  webmUnsupported: [
    'WebM encoding is unavailable. Try MP4 or another desktop browser.',
    '当前环境不能编码 WebM。请尝试 MP4 或其他桌面浏览器。',
  ],
  audioUnsupported: [
    'Audio could not be preserved in this format. Try a different format or explicitly turn off source audio.',
    '当前格式无法保留原音轨。请换一种格式，或主动取消勾选保留原声。',
  ],
  noFrames: [
    'No frames could be read in this time range. Choose another range.',
    '选定的时段内没有读到画面，请调整范围。',
  ],
  verification: [
    'Output did not pass the duration, dimensions or track check. Try another format or a shorter range.',
    '成片的时长、尺寸或音轨未通过复核。请切换格式或缩短导出范围。',
  ],
  encodeFail: [
    'Encoding stopped. Try 720p, another format, or a shorter range. Your edits are still here.',
    '编码中断。请尝试 720p、其他格式或较短时段。编辑内容仍保留。',
  ],
  pending: ['Loading your recording…', '正在读取录屏…'],
  unsaved: [
    'You have unsaved edits. Replace this project?',
    '还有未保存的编辑，确定替换当前项目吗？',
  ],
  projMenu: ['Project files & examples', '项目文件与示例'],
  saveEdits: ['Save project', '保存项目'],
  loadEdits: ['Open saved project', '打开已保存的项目'],
  saved: ['Edits saved as a local JSON file.', '编辑记录已保存至本地 JSON 文件。'],
  projectIntro: [
    'Save the steps, captions and zoom positions in a JSON file. To edit later, open the same recording first, then this file.',
    '项目文件只保存步骤、字幕和放大位置等编辑记录。下次先打开同一段录屏，再打开这个 JSON 文件。',
  ],
  wrongSource: [
    'Open the original video first. This edit file belongs to another recording.',
    '此编辑文件与当前录屏不匹配，请先打开对应的原始视频。',
  ],
  rebased: [
    'Loaded earlier edits. Times now start at the first playable frame. Check the steps and trim range.',
    '已载入旧版编辑记录，时间已换算到可播放的起点。请核对步骤和导出范围。',
  ],
  timelineConflict: [
    'Some earlier edits fall before the recording starts. The current project is unchanged.',
    '旧记录中有步骤或导出范围早于录屏起点，无法完整载入。当前项目保持不变。',
  ],
  invalidProject: [
    'Invalid edit file. Your current project has not changed.',
    '无法识别编辑文件，当前项目保持不变。',
  ],
  restored: [
    'Edits loaded. Review fixed masks before exporting.',
    '编辑记录已载入。导出前请检查固定遮挡位置。',
  ],
  png: ['Save current frame', '保存当前画面'],
  srt: ['Download captions', '下载字幕'],
  emptySrt: ['Add a caption in the selected range first.', '请先在选定时段内填写至少一条字幕。'],
  exampleAgain: ['Try the poster tutorial', '打开示例 · 编辑海报'],
  selectionExample: ['Try finding steps in a sign-up list', '自动找步骤 · 报名表示例'],
  reset: ['Reset edits', '重置编辑'],
  cancel: ['Cancel', '取消'],
  back: ['Back', '返回'],
  analyzing: ['Finding on-screen changes…', '正在查找画面变化…'],
  method: [
    'StepLoupe looks for changes in the recording. Check the results, especially if the pointer is hard to see.',
    'StepLoupe 会根据画面变化推测操作位置。没有明显变化的步骤可能会漏掉。',
  ],
  found: ['Select steps to keep', '勾选要保留的步骤'],
  reviewKeys: [
    'Move the box with the arrow keys. Hold Shift to move faster. Use plus and minus to zoom.',
    '方向键移动黄框，按住 Shift 加速。用加号和减号调大小。',
  ],
  resetAim: ['Reset box', '还原黄框'],
  noStill: ['Frame unavailable', '暂时无法预览这一帧'],
  reason_pause: ['Motion stopped', '移动的部分停了下来'],
  reason_selection: ['A selection changed', '选项发生了变化'],
  reason_change: ['Part of the screen changed', '这里有变化'],
  keep: ['Keep', '保留'],
  keepCopy: ['Keep captions by step number', '按步骤编号保留原字幕'],
  detectError: [
    'Could not scan this recording. Click the recording to choose where to zoom, or try another file.',
    '没能分析这段录屏。可以在录屏上点选要放大的位置，或换一个文件。',
  ],
  noSuggestions: [
    'No clear step changes found. Add steps manually and click where to zoom.',
    '没找到明显的画面变化。请点「添加步骤」，再点录屏里要放大的地方。',
  ],
  apply: ['Use {n} steps', '使用选中的 {n} 步'],
  applied: [
    'Play to check the zoom. Undo restores the previous steps and captions.',
    '点播放检查每一步。点撤销可恢复原来的步骤和字幕。',
  ],
  clip: ['Export video', '导出视频'],
  format: ['Format', '格式'],
  size: ['Dimensions', '视频尺寸'],
  start: ['Start', '起点'],
  end: ['End', '终点'],
  setPlayhead: ['Use playhead', '使用当前时间'],
  whole: ['Entire clip', '完整视频'],
  audio: ['Keep source audio', '保留原声'],
  rangeInvalid: [
    'Enter a valid range inside the clip, e.g. 0 to 8.5.',
    '请填写片长以内的有效范围，例如从 0 到 8.5 秒。',
  ],
  rangeHelp: [
    'Use seconds or mm:ss. Edits outside this range are kept.',
    '可输入秒数或分:秒，范围外的编辑仍会保留。',
  ],
  heavy: [
    'Long exports are held in browser memory. Try a shorter section or 720p if memory is limited.',
    '导出结果会暂存在浏览器内存中。长视频建议分段导出或改用 720p。',
  ],
  privacyWarn: [
    'Check both views for names, notifications and other private details before sharing.',
    '分享前请检查画面里有没有姓名、通知或其他隐私信息。',
  ],
  render: ['Create video', '生成视频'],
  rendering: ['Encoding locally…', '正在本机编码…'],
  canceled: ['Canceled. Your edits are intact.', '已取消，编辑内容已保留。'],
  ready: ['Video ready', '视频已生成'],
  saveVideo: ['Download video', '下载视频'],
  checkOutput: ['Check the exported clip before sharing.', '分享前请预览导出的成片。'],
  kept: ['Source audio', '含原音轨'],
  remain: [
    'This tab holds your work. Save edits before closing it.',
    '工作内容保留在当前标签页，关闭前请保存编辑。',
  ],
  guideTitle: ['Make a vertical tutorial', '制作竖屏教程'],
  guide1: [
    'Open a screen recording, or press Play to watch the sample. The top shows the whole recording. The bottom magnifies the area in the box.',
    '点播放看示例，或点「打开录屏」换成自己的视频。竖屏上方是完整录屏，下方放大框里的内容。',
  ],
  guide2: [
    'Drag the box to move it, pull a corner to resize, or choose Draw box. On touch screens, spread two fingers to zoom in.',
    '拖动黄框换位置，拉四角调大小。也可以点「框选」重新画框。触屏上用双指缩放。',
  ],
  guide3: [
    'Move to the next action and choose Add step. Click a thumbnail to edit that step. Drag a timeline number to change the start time.',
    '拖到下一个操作，点「添加步骤」。点缩略图切换步骤，拖时间轴上的编号改开始时间。',
  ],
  guide4: [
    'Check the phone preview. Use Hide info to cover a fixed area. Check the audio and moving text, then choose Export, Create video and Download video.',
    '看竖屏预览，检查隐私信息和原声。「遮挡隐私」只能挡住固定位置。确认后点「导出」，再点「生成视频」和「下载视频」。',
  ],
  keys: [
    'Space plays or pauses. Shift-click the recording to add a step. Arrow keys move the box. Hold Shift to move faster. Ctrl/⌘ Z undoes an edit. Click a step number to jump to it.',
    '空格播放或暂停。按住 Shift 点录屏可添加一步。方向键移动黄框，按住 Shift 加速。Ctrl/⌘ Z 撤销。点步骤编号跳到该步。',
  ],
  support: [
    'Use a current desktop Chrome or Edge browser for exports. Inputs and codecs depend on this device. No files are sent to a server.',
    '建议用新版桌面 Chrome 或 Edge 导出。支持的输入格式和编码取决于本机环境。应用不向服务器发送文件。',
  ],
  notices: ['Open source & licenses', '开源信息与许可'],
  recording: ['Recording', '录屏'],
  leave: ['Replace', '替换'],
  editFailed: [
    'The current frame is not available yet. Try again when seeking finishes.',
    '画面正在定位，请稍后重试。',
  ],
  largeTitle: ['Vertical preview', '竖屏预览'],
  playFail: [
    'Could not play this file. Try a browser-compatible MP4 or WebM.',
    '当前文件无法播放，请使用浏览器支持的 MP4 或 WebM。',
  ],
  masked: ['Masked', '已遮挡'],
  verify: ['Checking the export…', '正在复核成片…'],
  localOnly: ['The current video stays on this device.', '本段视频留在本机。'],
  fileLimit: ['Open one video at a time.', '请一次打开一个视频。'],
  compact: ['Download or edit later', '下载与保存编辑'],
};
let lang =
  /(?:^|[?&])lang=(zh|en)\b/.exec(location.search)?.[1] ||
  (/^zh/i.test(navigator.language) ? 'zh' : 'en');
export const currentLanguage = () => lang;
export function t(name) {
  if (!Object.hasOwn(phrases, name)) throw new Error('Missing UI text: ' + name);
  return phrases[name][lang === 'zh' ? 1 : 0];
}
export function toggleLanguage() {
  lang = lang === 'zh' ? 'en' : 'zh';
}
export function applyStrings() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title =
    lang === 'zh'
      ? 'StepLoupe · 将电脑录屏做成竖屏教程'
      : 'StepLoupe · Turn screen recordings into vertical tutorials';
  for (const node of document.querySelectorAll('[data-i]')) node.textContent = t(node.dataset.i);
  for (const node of document.querySelectorAll('[data-hint]')) {
    node.title = t(node.dataset.hint);
    node.setAttribute('aria-label', node.title);
  }
  for (const node of document.querySelectorAll('[data-aria]'))
    node.setAttribute('aria-label', t(node.dataset.aria));
  for (const node of document.querySelectorAll('[data-ph]')) node.placeholder = t(node.dataset.ph);
  document.getElementById('locale').textContent = lang === 'zh' ? 'EN' : '中文';
}
