// Recreate the English counterpart of the original fictional signup demo.
// Four silent states. No real user data, network activity or cursor track.
import { launch } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const ink = '#19203c',
  blue = '#344fe0',
  slate = '#637092',
  pale = '#ecf0fb',
  white = '#fff';
const rect = (x, y, w, h, fill, r = 0, more = '') =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" rx="' +
  r +
  '" fill="' +
  fill +
  '" ' +
  more +
  '/>';
const txt = (x, y, t, size = 21, fill = ink, weight = 500, anchor = 'start') =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  size +
  '" font-weight="' +
  weight +
  '" fill="' +
  fill +
  '" text-anchor="' +
  anchor +
  '">' +
  t +
  '</text>';
const path = (d, stroke, width = 2, fill = 'none', more = '') =>
  '<path d="' +
  d +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  width +
  '" stroke-linejoin="round" stroke-linecap="round" ' +
  more +
  '/>';
const circ = (x, y, r, c) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const check = (x, y, on) =>
  rect(
    x,
    y,
    26,
    26,
    on ? blue : white,
    6,
    'stroke="' + (on ? blue : '#8594b4') + '" stroke-width="2"'
  ) + (on ? path('M' + (x + 6) + ' ' + (y + 13) + ' l5 5 10 -11', white, 3) : '');
function desktop(state) {
  const picked = state >= 2,
    filtered = state >= 1,
    exported = state === 3;
  let a =
    rect(0, 0, 1440, 810, '#f3f6fb') +
    rect(0, 0, 205, 810, '#212b54') +
    rect(26, 36, 36, 36, '#9bcaff', 10) +
    path('M35 55 l6 6 13 -14', '#1b367b', 4) +
    txt(75, 63, 'Events', 25, white, 700);
  ['Home', 'Events', 'Signups', 'Check-in', 'Insights', 'Settings'].forEach((label, j) => {
    const y = 151 + j * 69;
    if (j === 2) a += rect(12, y - 39, 181, 57, '#455fdd', 12);
    a +=
      rect(30, y - 19, 18, 18, 'none', 4, 'stroke="#d9e4ff" stroke-width="2.5"') +
      txt(67, y, label, 20, j === 2 ? white : '#c7d2f6', j === 2 ? 700 : 500);
  });
  a +=
    rect(205, 0, 1235, 75, white) +
    txt(253, 46, 'Events     /     Winter market     /     Signups', 19, slate) +
    circ(1372, 37, 19, '#b6caff') +
    txt(249, 161, 'Winter market signups', 38, ink, 700) +
    rect(1142, 111, 232, 66, exported ? '#116f5b' : picked ? blue : '#e0e7f4', 12) +
    txt(
      1258,
      153,
      exported ? '18 exported' : picked ? 'Export (18)' : 'Export',
      25,
      picked ? white : slate,
      700,
      'middle'
    ) +
    rect(248, 224, 1149, 111, white, 15);
  const tabs = [
    ['All', 128, 375],
    ['Pending', 18, 660],
    ['Confirmed', 110, 947],
  ];
  tabs.forEach(([label, count, x], j) => {
    const on = (filtered ? 1 : 0) === j;
    if (on) a += rect(x - 115, 247, 231, 65, '#e6ebff', 11);
    a += txt(x, 289, label + '  ' + count, 26, on ? blue : ink, 700, 'middle');
  });
  a +=
    rect(248, 362, 1149, 429, white, 12) +
    check(278, 392, picked) +
    txt(326, 415, 'Select all', 23, ink, 700) +
    txt(453, 415, filtered ? '18 entries' : '128 entries', 22, slate, 600);
  if (picked) a += txt(1200, 414, '18 selected', 21, blue, 700);
  a += rect(248, 453, 1149, 56, '#e6ebf6');
  const xs = [330, 545, 802, 1052, 1252];
  ['ID', 'Name', 'Session', 'Sent', 'Status'].forEach((v, j) => {
    a += txt(xs[j], 488, v, 19, slate, 700);
  });
  const samples = [
    ['1068', 'Alex H.', 'Afternoon', '12/23'],
    ['1067', 'Jamie D.', 'Morning', '12/23'],
    ['1066', 'Sam T.', 'Afternoon', '12/22'],
    ['1065', 'Kim A.', 'Morning', '12/22'],
    ['1064', 'Ali L.', 'Afternoon', '12/21'],
    ['1063', 'Alex M.', 'Morning', '12/21'],
  ];
  const visible = !filtered ? samples.slice(0, 4) : samples.filter((e, k) => k !== 0 && k !== 3);
  visible.forEach((row, j) => {
    let y = 548 + 68 * j;
    a += check(278, y - 21, picked) + path('M265 ' + (y + 27) + 'H1380', pale);
    row.forEach((v, k) => {
      a += txt(xs[k], y, v, 21);
    });
    const green = !filtered && (j === 0 || j === 3);
    a +=
      rect(1215, y - 27, 128, 38, green ? '#d7f2e9' : '#fff0d9', 17) +
      txt(
        1279,
        y,
        green ? 'Confirmed' : 'Pending',
        19,
        green ? '#126049' : '#8b4d0c',
        650,
        'middle'
      );
  });
  return a;
}

const browser = await launch();
const dir = resolve('.qa/roster');
try {
  await mkdir(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  await page.context().setOffline(true);
  for (let i = 0; i < 4; i++) {
    await page.setContent(
      '<!doctype html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 810" font-family="Segoe UI,Arial,sans-serif">' +
        desktop(i) +
        '</svg>'
    );
    await page.screenshot({ path: resolve(dir, i + '.png') });
  }
} finally {
  await browser.close();
}
const input = ['-y', '-v', 'error'];
for (const [i, frames] of [42, 72, 72, 30].entries())
  input.push(
    '-loop',
    '1',
    '-framerate',
    '24',
    '-t',
    String(frames / 24),
    '-i',
    resolve(dir, i + '.png')
  );
execFileSync(
  'ffmpeg',
  [
    ...input,
    '-filter_complex',
    '[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0,format=yuv420p',
    '-an',
    '-crf',
    '15',
    '-g',
    '48',
    '-map_metadata',
    '-1',
    '-threads',
    '4',
    '-movflags',
    '+faststart',
    '-c:v',
    'libx264',
    'demo/roster-en.mp4',
  ],
  { windowsHide: true }
);
