import { icon } from './icons.mjs';
import { currentLanguage, t } from './i18n.mjs';
export const $ = (id) => document.getElementById(id);
export function text(id, value) {
  $(id).textContent = value;
}
export function label(node, value) {
  node.title = value;
  node.setAttribute('aria-label', value);
}
export function on(id, fn) {
  $(id).onclick = fn;
}
export function element(tag, cls, props) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (props) Object.assign(e, props);
  return e;
}
export function button(title, name, cls = 'btn', handler) {
  const btn = element('button', cls);
  if (name) btn.innerHTML = icon(name);
  if (title) btn.append(document.createTextNode(title));
  if (handler) btn.onclick = handler;
  return btn;
}
let toastTimer;
export function clearToast() {
  clearTimeout(toastTimer);
  $('toast').hidden = true;
}
export function toast(message, error = false, timeout = 3900) {
  clearTimeout(toastTimer);
  const el = $('toast');
  el.textContent = message;
  el.className = error ? 'error' : '';
  el.hidden = false;
  toastTimer = setTimeout(() => (el.hidden = true), timeout);
}
export const warn = (msg) => toast(t(msg), true, 6400);
export function fileStem(name) {
  return (
    name
      .replace(/\.[^.]+$/, '')
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
      .slice(0, 94)
      .trim() || 'recording'
  );
}
export function saveBlob(blob, name) {
  const a = element('a', null, { download: name, href: URL.createObjectURL(blob) });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export function modal(title, html, busy = false) {
  const dlg = $('panel');
  $('closePanel').disabled = busy;
  dlg.oncancel = busy ? (e) => e.preventDefault() : null;
  text('dlgTitle', title);
  $('content').innerHTML = html;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  dlg.querySelector('button:not(:disabled), input, select')?.focus({ preventScroll: true });
  return $('content');
}
export function closeModal() {
  $('panel').close();
}
on('closePanel', closeModal);
$('panel').onclick = (e) => {
  if (e.target !== $('panel') || $('closePanel').disabled) return;
  const r = e.target.getBoundingClientRect();
  if (e.clientY < r.top || e.clientX < r.left || e.clientY > r.bottom || e.clientX > r.right)
    closeModal();
};
export function ask(message, nextFile = '') {
  return new Promise((resolve) => {
    modal(
      t(nextFile ? 'openNext' : 'project'),
      '<p id="askText"></p><div class="dialogActions"><button id="decline" class="btn">' +
        t('cancel') +
        '</button><button id="accept" class="btn primary">' +
        t(nextFile ? 'openAnyway' : 'leave') +
        '</button></div>'
    );
    text('askText', message);
    if (nextFile) $('askText').before(element('bdi', 'nextFile', { textContent: nextFile }));
    let accepted = false;
    $('panel').addEventListener('close', () => resolve(accepted), { once: true });
    on('decline', closeModal);
    on('accept', () => {
      accepted = true;
      closeModal();
    });
    $('decline').focus();
  });
}
export function busyModal(title, note) {
  const ac = new AbortController();
  modal(
    title,
    '<progress id="meter" max="1" value="0" aria-labelledby="dlgTitle"></progress><p id="percent" role="status">0%</p><p class="note" id="note"></p><div class="dialogActions"><button id="abort" class="btn">' +
      t('cancel') +
      '</button></div>',
    true
  );
  text('note', note);
  on('abort', () => {
    $('abort').disabled = true;
    ac.abort();
  });
  let last = -1;
  return {
    signal: ac.signal,
    update: (p) => {
      if (!$('meter')) return;
      const current = Math.floor(p * 100);
      if (last !== current) {
        $('meter').value = p;
        text('percent', current === 99 ? t('verify') : current + '%');
        last = current;
      }
    },
  };
}
export function showGuide() {
  modal(
    t('guideTitle'),
    '<ol>' +
      ($('pictures').hidden
        ? ['guide1', 'guide2', 'guide3', 'guide4']
        : ['pictureHelp', 'pictureHelpTwo']
      )
        .map((k) => '<li>' + t(k) + '</li>')
        .join('') +
      '</ol><p>' +
      t('keys') +
      '</p><p class="note">' +
      t('support') +
      ' ' +
      t('remain') +
      '</p><a href="https://github.com/eeehaule/StepLoupe" target="_blank" rel="noreferrer">StepLoupe · GitHub ↗</a><details><summary>' +
      t('notices') +
      '</summary><pre id="legal"></pre></details>'
  );
  const links = element('div', 'helpActions');
  if (!$('welcome').hidden) {
    const intro = element('p', 'pictureIntro', {
      textContent: t('pictureHelp') + ' ' + t('pictureHelpTwo'),
    });
    $('content').prepend(intro);
  }
  if ($('welcome').hidden) {
    links.append(
      button(t('home'), 'tap', 'btn', () => {
        closeModal();
        $('home').click();
      })
    );
  }
  links.append(
    element('a', 'btn primary', {
      id: 'learnHints',
      href: 'https://eeehaule.github.io/StepLoupe/guide/create-' + currentLanguage() + '.html',
      target: '_blank',
      rel: 'noreferrer',
      textContent: t('learnHints'),
    })
  );
  $('content').prepend(links);
  text('legal', $('notices').textContent);
}
const profile = 'https://github.com/eeehaule';
export function publicLink(key, template) {
  return element('a', '', {
    href: template ? profile + '/StepLoupe/issues/new?template=' + template + '.md' : profile,
    target: '_blank',
    rel: 'noreferrer',
    textContent: t(key) + ' ↗',
  });
}
export function workWithMe() {
  const content = modal(t('workTitle'), '');
  const actions = element('div', 'inquiries');
  actions.append(publicLink('postRole', '03-role'), publicLink('postProject', '02-collaboration'));
  content.append(
    element('p', '', { textContent: t('workAbout') }),
    publicLink('profile'),
    element('p', '', { textContent: t('workAsk') }),
    element('p', 'note', { textContent: t('publicIssue') }),
    actions
  );
}
export async function identity(file) {
  if (!globalThis.crypto?.subtle) return null;
  const size = 65536;
  const a = new Blob([
    file.slice(0, size),
    file.slice(file.size / 2, file.size / 2 + size),
    file.slice(-size),
    String(file.size),
  ]);
  const digest = await crypto.subtle.digest('SHA-256', await a.arrayBuffer());
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('');
}
