// Small, local walkthrough recorder for the README. Keep the real DOM,
// hit testing and downloads; only add a cursor and compress idle time.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export async function recorder(page, dir, { touch, proof }) {
  await mkdir(dir, { recursive: true });
  const fps = 20,
    log = [],
    file = resolve(dir, 'walkthrough.mp4');
  const ff =
    !proof &&
    spawn(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-framerate',
        String(fps),
        '-f',
        'image2pipe',
        '-vcodec',
        'png',
        '-i',
        'pipe:0',
        '-an',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-threads',
        '4',
        '-crf',
        '13',
        '-preset',
        'fast',
        '-g',
        String(fps),
        '-map_metadata',
        '-1',
        '-movflags',
        '+faststart',
        file,
      ],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] }
    );
  const exit = ff && once(ff, 'close');
  let pos = { x: 245, y: 208 },
    n = 0;
  const send = async (bytes) => {
    if (ff && !ff.stdin.write(bytes)) await once(ff.stdin, 'drain');
    n++;
  };
  const shot = async (pulse = null) => {
    await page.evaluate(
      ({ pos, pulse, touch }) => {
        let el = document.getElementById('demoPointer');
        if (!el) {
          el = document.createElement('div');
          el.id = 'demoPointer';
          el.style.cssText =
            'position:fixed;z-index:2147483647;width:86px;height:86px;pointer-events:none;transform:translate(-43px,-43px);margin:0;padding:0;overflow:visible';
          el.setAttribute('aria-hidden', 'true');
          el.innerHTML =
            '<svg viewBox="-43 -43 86 86" width="86" height="86" style="height:86px;width:86px;display:block;overflow:visible"><circle r="20" cx="0" cy="0" fill="#ffbc3455" stroke="#f59312" stroke-width="4" />' +
            (touch
              ? ''
              : '<path d="M0 0 3 24 8 18 13 30 19 27 13 15 23 15Z" fill="#172329" stroke="white" stroke-width="2" stroke-linejoin="round"/>') +
            '</svg>';
        }
        const dialog = document.querySelector('dialog[open]');
        const holder = dialog || document.body;
        if (el.parentNode !== holder) holder.append(el);
        el.style.left = pos.x + 'px';
        el.style.top = pos.y + 'px';
        const ring = el.querySelector('circle');
        ring.setAttribute('r', pulse == null ? 0 : 7 + 24 * pulse);
        ring.setAttribute('opacity', pulse == null ? 0 : 1 - pulse);
      },
      { pos, pulse, touch }
    );
    return page.screenshot({ type: 'png', caret: 'hide', scale: 'device' });
  };
  async function hold(frames, flash = false) {
    if (proof) {
      n += frames;
      return;
    }
    const count = flash ? Math.min(7, frames - 1) : 0;
    for (let i = 0; i < count; i++) await send(await shot(i / count));
    const still = await shot();
    for (let i = count; i < frames; i++) await send(still);
  }
  async function move(target, frames) {
    const origin = pos;
    for (let i = 1; i <= frames; i++) {
      const a = i / frames,
        k = a * a * (3 - 2 * a);
      pos = {
        x: Math.round(origin.x + (target.x - origin.x) * k),
        y: Math.round(origin.y + (target.y - origin.y) * k),
      };
      if (!touch) await page.mouse.move(pos.x, pos.y);
      if (proof) n++;
      else await send(await shot(touch ? 0.35 : null));
    }
  }
  const target = async (s, x = 0.5, y = 0.5) => {
    const node = page.locator(s + ':visible');
    await node.waitFor();
    await node.scrollIntoViewIfNeeded();
    const box = await node.boundingBox();
    const pt = { x: box.x + box.width * x, y: box.y + box.height * y };
    const size = page.viewportSize();
    assert(pt.x >= 0 && pt.x < size.width && pt.y >= 0 && pt.y < size.height, s + ' is off screen');
    return pt;
  };
  async function click(s, after = 20, x = 0.5, y = 0.5, travel = 11) {
    const pt = await target(s, x, y);
    if (touch) pos = pt;
    else await move(pt, travel);
    if (!proof) {
      for (let i = 0; i < 4; i++) await send(await shot(i / 10));
    } else n += 4;
    if (touch) await page.touchscreen.tap(pos.x, pos.y);
    else await page.mouse.click(pos.x, pos.y);
    await page.waitForTimeout(100);
    await hold(after, true);
  }
  const mark = async (name) => {
    log.push({ name, frame: n, seconds: n / fps });
    await writeFile(resolve(dir, name + '.png'), await shot());
    console.log(name, n / fps);
  };
  const end = async () => {
    if (ff) {
      ff.stdin.end();
      assert.equal((await exit)[0], 0);
    }
    await writeFile(resolve(dir, 'frames.json'), JSON.stringify(log, null, 2));
  };
  function gif(out, from, to) {
    const at = (key) => log.find((row) => row.name === key).seconds;
    if (!proof)
      execFileSync(
        'ffmpeg',
        [
          '-v',
          'error',
          '-y',
          '-ss',
          String(at(from)),
          '-t',
          String(at(to) - at(from)),
          '-i',
          file,
          '-filter_complex',
          'fps=10,scale=1000:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=224:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
          '-loop',
          '0',
          out,
        ],
        { windowsHide: true }
      );
  }
  return { mark, move, click, target, hold, end, gif };
}
