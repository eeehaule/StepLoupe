const phrases = {
  purpose: ['Desktop recording → vertical tutorial', '电脑录屏 → 竖屏教程'],
  compactPurpose: ['Screen to 9:16', '电脑录屏转竖屏教程'],
  work: ['Work with me', '岗位与合作'],
  workTitle: ['Work with eeehaule', '联系 eeehaule'],
  workAbout: [
    'I built StepLoupe with OpenAI Codex. I’m open to roles in browser video tools, developer education and product demos.',
    '我和 OpenAI Codex 一起做了 StepLoupe，想找视频工具开发、开发者教育或产品演示方面的工作。',
  ],
  workAsk: [
    'Hiring? Link to a public job posting. For a tutorial or integration, share the public product page and the step your users struggle with.',
    '招聘请附上公开岗位链接。如果想做教程或集成取景功能，请提供公开的产品页面，告诉我用户容易卡在哪一步。',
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
  local: ['Local processing', '本机处理'],
  actions: ['File and export', '文件与导出'],
  repo: ['View the open-source project on GitHub', '在 GitHub 查看开源项目'],
  changeLanguage: ['切换到中文', 'Switch to English'],
  guide: ['Help & shortcuts', '帮助与快捷键'],
  open: ['Open video', '打开视频'],
  export: ['Export', '导出'],
  workspace: ['Workspace', '工作区'],
  edit: ['Editor', '编辑'],
  preview: ['Preview', '竖屏预览'],
  source: ['Source recording', '原始录屏'],
  example: ['Demo', '示例'],
  maskTip: ['Cover a fixed part of the source throughout the clip', '全片遮挡指定位置'],
  mask: ['Mask', '遮挡'],
  suggestTip: [
    'Suggest steps from visible changes. Review before applying.',
    '根据画面变化建议取景位置，确认后才会应用。',
  ],
  suggest: ['Find steps', '自动找重点'],
  stage: [
    'Move the focus with arrow keys. Hold Shift for larger moves. Shift-click to add a step here.',
    '方向键移动取景框，按住 Shift 加速。按住 Shift 点击原片，可在此处添加步骤。',
  ],
  loading: ['Opening video…', '正在打开视频…'],
  maskHelp: [
    'Drag over a private area or enter percentages. Masks stay fixed for the entire video. Check moving text and audio separately.',
    '拖出遮挡区域，或输入位置和宽高百分比。遮挡固定在全片同一位置，请另外检查移动的文字和音轨。',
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
  silent: ['No audio track', '原片无音轨'],
  instruction: [
    'Click to aim. Shift-click to add a step.',
    '点击或拖动取景，按住 Shift 点击可添加步骤。',
  ],
  undo: ['Undo', '撤销'],
  redo: ['Redo', '重做'],
  project: ['Project', '项目'],
  stepTitle: ['Steps', '步骤'],
  zoom: ['Zoom', '放大'],
  add: ['Add step', '添加步骤'],
  addTip: ['Add a step at the playhead (K)', '在播放位置添加步骤（K）'],
  compare: ['Compare', '对比'],
  compareTip: [
    'Toggle full frame comparison. Does not affect export.',
    '临时切换到整屏缩放效果，导出不受影响。',
  ],
  compareActive: ['Original framing', '原始构图'],
  expand: ['Large preview', '放大预览'],
  layout: ['Layout', '布局'],
  duo: ['Linked', '全景＋特写'],
  detail: ['Detail', '只看特写'],
  overview: ['Overview', '只看全景'],
  title: ['Title', '标题'],
  titlePh: ['Optional video title', '填写视频标题，可留空'],
  theme: ['Style', '配色'],
  night: ['Midnight', '深海'],
  paper: ['Paper', '晨白'],
  sea: ['Lagoon', '松绿'],
  rose: ['Plum', '暮紫'],
  smooth: ['Smooth pan', '平滑移动'],
  captions: ['Show captions', '显示步骤字幕'],
  foot: ['No uploads · No watermark', '素材留在本机 · 不加水印'],
  drop: ['Drop your video here', '松开以导入视频'],
  close: ['Close', '关闭'],
  demoCopy: [
    ['Design a travel poster', 'Choose Sunset', 'Add a stamp', 'Save the poster'],
    ['做一张旅行海报', '选一套日落配色', '盖上纪念章', '保存海报'],
  ],
  cueNum: ['Step', '步骤'],
  at: ['Start time', '起始时间'],
  cueText: ['Caption', '字幕'],
  cuePh: ['Describe this step…', '写下这一步做什么…'],
  del: ['Delete step', '删除步骤'],
  first: ['The first step starts at zero.', '首个步骤从零开始。'],
  go: ['Jump to step', '跳到步骤'],
  removeMask: ['Remove mask', '移除遮挡'],
  badTime: ['Keep steps in order and at least 0.1 s apart.', '步骤需按先后排列，至少相隔 0.1 秒。'],
  duplicate: [
    'Move the playhead at least 0.1 s away from other steps and away from the end.',
    '请把播放位置移到离其他步骤至少 0.1 秒、且未到片尾的地方。',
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
  position: ['Focus position', '取景位置'],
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
  projMenu: ['Project files', '项目文件'],
  saveEdits: ['Save edits', '保存编辑'],
  loadEdits: ['Load edits', '载入编辑'],
  saved: ['Edits saved as a local JSON file.', '编辑记录已保存至本地 JSON 文件。'],
  projectIntro: [
    'The edit file contains captions, positions and timing. Keep the original recording separately.',
    '编辑文件包含文字、位置和时间点，请另存好原始录屏。',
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
  exampleAgain: ['Open the poster example', '打开海报示例'],
  selectionExample: ['Find steps in the sign-up table', '试试自动找重点 · 报名表'],
  reset: ['Reset edits', '重置编辑'],
  cancel: ['Cancel', '取消'],
  back: ['Back', '返回'],
  analyzing: ['Finding on-screen changes…', '正在查找画面变化…'],
  method: [
    'This runs in your browser and looks for visual changes, not recorded mouse events.',
    '在本机分析画面变化，不读取真实的鼠标点击记录。',
  ],
  found: ['Suggested steps', '建议步骤'],
  foundCopy: [
    'Choose a shot, then tap the large frame to correct its focus. Checked shots replace your steps and captions. You can undo this.',
    '选中镜头，点大图就能调整取景。勾选的镜头会替换现有步骤和字幕，可撤销。',
  ],
  reviewKeys: [
    'Tap to refocus, or use the arrow keys. Shift moves faster.',
    '点击或用方向键调整取景，按住 Shift 加速。',
  ],
  resetAim: ['Reset focus', '恢复取景'],
  noStill: ['Frame unavailable', '暂时无法预览这一帧'],
  reason_pause: ['Motion paused', '移动后停留'],
  reason_selection: ['Selection changed', '选中状态变化'],
  reason_change: ['Local change', '局部变化'],
  frameAt: ['Frame', '画面'],
  keep: ['Keep', '保留'],
  checkShot: ['Preview step', '预览步骤'],
  keepCopy: ['Reuse captions by step number', '沿用原编号对应的字幕'],
  detectError: [
    'Could not scan this recording. Set the focus by hand or try another video.',
    '这段录屏无法完成扫描。可手动取景，或换一个文件。',
  ],
  noSuggestions: [
    'No clear step changes found. Add steps manually and click where to zoom.',
    '没找到明显的操作变化。请手动添加步骤，点选要放大的位置。',
  ],
  apply: ['Use these steps', '采用这些步骤'],
  applied: [
    'Review each focus box. Undo brings back the previous list.',
    '请逐个核对取景框。撤销可以恢复原步骤。',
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
    'The overview includes the whole screen. Check names, notifications and private information before sharing.',
    '全景会包含整个画面，分享前请检查姓名、通知和其他隐私信息。',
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
    'Open a desktop recording or use the sample. Play or scrub to the first action.',
    '打开电脑录屏或使用示例，将播放位置移到第一个操作。',
  ],
  guide2: [
    'Click the important area in the source. Drag the box to adjust the shot. Zoom affects this step only.',
    '点选原片中的重点区域，拖动取景框调整位置。放大倍数只作用于当前步骤。',
  ],
  guide3: [
    'Move forward and add a step (K), or try Find steps. Edit the text and start times below the player.',
    '向后移动播放位置后按 K 添加步骤，也可试试自动找重点。在播放器下方修改字幕和时间。',
  ],
  guide4: [
    'Preview your framing and export a short section. Fixed masks apply to both views. Review motion, audio and private details before sharing.',
    '预览构图并导出片段。固定遮挡会应用到两幅画面，分享前请核对运动画面、原声及隐私信息。',
  ],
  keys: [
    'Space plays or pauses. Shift-click the recording to add a step at that point. Arrow keys move the frame, Shift moves faster. Ctrl/⌘ Z undoes an edit. Click a step number to jump.',
    '空格播放或暂停。按住 Shift 点击原片，即可添加步骤并对准该位置。方向键移动取景框，按住 Shift 加速。Ctrl/⌘ Z 撤销。点击步骤序号跳转。',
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
