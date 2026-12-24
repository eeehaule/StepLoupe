import { t } from './i18n.mjs';
import { focusRect, setTarget, timecode } from './model.mjs';
import { element, button } from './ui.mjs';

// The frame passed in here is already masked. Keep it immutable, and render
// both the selection and its thumbnail from it after each correction.
export function reviewFocus(proposed, shots) {
  const originals = proposed.map((c) => ({ ...c }));
  const host = element('div', 'reviewFocus');
  const diagram = element('div', 'suggestMap');
  const canvas = element('canvas', '', { id: 'reviewFrame', tabIndex: 0 });
  canvas.setAttribute('role', 'group');
  canvas.setAttribute('aria-label', t('reviewKeys'));
  const line = element('div', 'reviewInfo');
  const status = element('span');
  status.setAttribute('aria-live', 'polite');
  let current = 0;
  const reset = button(t('resetAim'), null, 'mini', () => {
    Object.assign(proposed[current], originals[current]);
    select(current);
    canvas.focus({ preventScroll: true });
  });
  reset.id = 'resetAim';
  line.append(status, reset);
  host.append(diagram, line);
  const thumbs = proposed.map((c, i) => {
    const shot = shots[i];
    if (!shot) return null;
    const thumb = element('canvas', '', { width: 240, height: 130 });
    drawCrop(thumb, shot.clean, c);
    return thumb;
  });
  function drawCrop(thumb, frame, c) {
    const r = focusRect(c, frame.width, frame.height);
    thumb.getContext('2d').drawImage(frame, r.x, r.y, r.w, r.h, 0, 0, thumb.width, thumb.height);
    return r;
  }
  function select(i) {
    current = i;
    const shot = shots[i];
    if (!shot) {
      diagram.replaceChildren();
      reset.disabled = true;
      status.textContent = t('noStill');
      return;
    }
    if (canvas.parentNode !== diagram) diagram.replaceChildren(canvas);
    const { clean, at } = shot;
    const c = proposed[i];
    canvas.width = clean.width;
    canvas.height = clean.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(clean, 0, 0);
    const { x, y, w, h } = drawCrop(thumbs[i], clean, c);
    ctx.fillStyle = '#06191852';
    ctx.beginPath();
    ctx.rect(0, 0, clean.width, clean.height);
    ctx.rect(x, y, w, h);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#142226';
    ctx.lineWidth = 8;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = '#ffbf47';
    ctx.lineWidth = 5;
    ctx.strokeRect(x, y, w, h);
    reset.disabled = c.x === originals[i].x && c.y === originals[i].y;
    const title = t('stillNumber')
      .replace('{n}', String(i + 1))
      .replace('{time}', timecode(at, true));
    status.textContent = title;
    const coordinates = t('boxPosition')
      .replace('{x}', String(Math.round(c.x * 100)))
      .replace('{y}', String(Math.round(c.y * 100)));
    canvas.setAttribute('aria-label', [title, coordinates, t('reviewKeys')].join('. '));
    status.title = coordinates;
  }
  function aim(x, y) {
    setTarget(proposed[current], x, y);
    select(current);
  }
  canvas.onclick = (e) => {
    const bounds = canvas.getBoundingClientRect();
    aim((e.clientX - bounds.left) / bounds.width, (e.clientY - bounds.top) / bounds.height);
  };
  canvas.onkeydown = (e) => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const c = proposed[current],
      d = e.shiftKey ? 0.05 : 0.005;
    aim(
      c.x + (e.key === 'ArrowRight' ? d : e.key === 'ArrowLeft' ? -d : 0),
      c.y + (e.key === 'ArrowDown' ? d : e.key === 'ArrowUp' ? -d : 0)
    );
  };
  return { host, thumbs, select };
}
