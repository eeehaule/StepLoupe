// The reader download does not include site links or branding.
const css = `
.demoBar{grid-column:1/-1;width:100%;justify-self:stretch;display:flex;gap:15px;align-items:center;font-size:14px;padding-bottom:14px;border-bottom:1px solid #d6e5df}
.demoBar .sampleHome{display:flex;gap:8px;align-items:center;font-size:19px;letter-spacing:-.04em;font-weight:780;color:var(--forest)}
.demoBar .sampleHome img{width:25px;height:25px}
.demoBar .sample{font-size:13px;color:#506366}
.demoBar .repo{margin-left:auto;text-decoration:underline;text-underline-offset:4px}
.demoBar .openEditor{padding:7px 14px;color:white;background:var(--forest);font-weight:650;border-radius:8px}
.demoBar .openEditor:hover{background:#08685a}
.lesson .sampleNext{padding-top:12px;color:var(--forest);font-weight:650;border-top:1px solid var(--line);font-size:15px}
.lesson .sampleNext:hover{text-decoration:underline}
@media(min-width:750px) and (max-height:825px){
  body{padding-block:14px}
  .lesson .lessonPage{gap:13px;padding:18px 22px}
  .lesson .lessonMap{max-width:calc(max(210px,100svh - 256px) * var(--capture-ratio))}
  .demoBar{padding-bottom:12px}
}
@media(max-width:560px){
  .demoBar{gap:10px;font-size:13px;padding-bottom:10px}
  .demoBar .sampleHome{font-size:16px}
  .demoBar .sample{display:none}
  .demoBar .sampleHome img{width:22px;height:22px}
  .demoBar .openEditor{padding:7px 10px}
}
@media(max-width:370px){
  .demoBar{font-size:12px;gap:7px}
  .demoBar .sampleHome img{display:none}
  .demoBar .openEditor{padding:7px}
}
@media print{.demoBar{display:none}}`;
export async function hostedGuide(page, body, lang, kind) {
  const roster = kind === 'roster',
    create = kind === 'create';
  return await page.evaluate(
    ({ body, css, lang, roster, create }) => {
      const doc = new DOMParser().parseFromString(body, 'text/html');
      doc.title += ' · StepLoupe';
      const style = doc.querySelector('style');
      style.textContent = style.textContent.trimEnd() + css;
      const zh = lang === 'zh';
      const meta = doc.createElement('meta');
      meta.name = 'referrer';
      meta.content = 'no-referrer';
      doc.head.append(meta);
      const pages = doc.querySelectorAll('.lessonPage');
      const anchor = (href, text, cls) => {
        const a = doc.createElement('a');
        a.setAttribute('href', href);
        a.className = cls;
        a.textContent = text;
        return a;
      };
      pages.forEach((section, i) => {
        const step = !!section.querySelector('.lessonMap');
        const editor =
          '../index.html?lang=' +
          lang +
          (roster ? '&example=roster' : '') +
          (create ? '&step=2' : step ? '&step=' + (i + 1) : '&edit=1');
        const bar = doc.createElement('header');
        bar.className = 'demoBar';
        const brand = anchor(
          '../index.html?lang=' + lang + (roster ? '&demo=roster' : ''),
          '',
          'sampleHome'
        );
        brand.textContent = 'StepLoupe';
        const mark = doc.createElement('img');
        mark.alt = '';
        mark.setAttribute('src', document.querySelector('link[rel=icon]').getAttribute('href'));
        brand.prepend(mark);
        const note = doc.createElement('span');
        note.className = 'sample';
        note.textContent = create
          ? zh
            ? '跟着点，学习设置提示'
            : 'Learn to add feedback'
          : zh
            ? '从一段录屏做成的互动练习'
            : 'Hands-on practice from a screen recording';
        const caption = create
          ? zh
            ? '动手制作'
            : 'Open editor'
          : step
            ? zh
              ? '编辑第 ' + (i + 1) + ' 步'
              : 'Edit step ' + (i + 1)
            : zh
              ? '制作教程'
              : 'Make a guide';
        bar.append(
          brand,
          note,
          anchor('https://github.com/eeehaule/StepLoupe', 'GitHub', 'repo'),
          anchor(editor, caption + ' ↗', 'openEditor')
        );
        section.prepend(bar);
        const done = section.querySelector('.outcomeCopy');
        if (done) {
          if (create) {
            done.append(
              anchor(
                editor,
                zh ? '自己为保存按钮写一句提示 →' : 'Add your own hint to the Save button →',
                'sampleNext'
              )
            );
            return;
          }
          const other = roster
            ? zh
              ? '换个任务，做一张日落海报'
              : 'Try the sunset poster'
            : zh
              ? '换个任务，试试只导出 18 人'
              : 'Try exporting 18 signups';
          done.append(
            anchor((roster ? '' : 'practice-') + lang + '.html', other + ' →', 'sampleNext')
          );
        }
      });
      return '<!doctype html>\n' + doc.documentElement.outerHTML;
    },
    { body, css, lang, roster, create }
  );
}
