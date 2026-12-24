// Original canvas demo. The capture script drives these same controls.
const zh = new URLSearchParams(location.search).get('lang') === 'zh';
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const art = document.createElement('canvas');
art.width = 800;
art.height = 880;
let paper = 'day',
  stamp = false,
  saved = false;
let pointer = null;
const type = zh
  ? '"Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
  : '"Segoe UI", Arial, sans-serif';
function box(c, x, y, w, h, r, color) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}
function ring(c, x, y, w, h, r, color, l = 1.5) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.strokeStyle = color;
  c.lineWidth = l;
  c.stroke();
}
function dot(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}
function txt(c, x, y, s, n, b = 500, color = '#1b282a', align = 'left', font = type, space = 0) {
  c.font = b + ' ' + n + 'px ' + font;
  c.letterSpacing = space + 'px';
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(s, x, y);
  c.letterSpacing = '0px';
}
function poly(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y]) => c.lineTo(x, y));
  c.closePath();
  c.fill();
}
const palettes = {
  day: [
    '#87cee4',
    '#ffebba',
    '#fff7e3',
    '#62a9ba',
    '#27768a',
    '#18566b',
    '#123d49',
    '#0c303e',
    '#51b7b2',
    '#137483',
    '#fe742d',
  ],
  dusk: [
    '#f39977',
    '#ffe2a0',
    '#ffe991',
    '#ed8866',
    '#cf525b',
    '#8c3b58',
    '#582d51',
    '#26253e',
    '#ef8e6a',
    '#ac4962',
    '#f9c757',
  ],
  mist: [
    '#85a99a',
    '#f3dda4',
    '#faefc9',
    '#90b7a4',
    '#568675',
    '#326858',
    '#185042',
    '#113e3d',
    '#99c2a3',
    '#42867d',
    '#e25629',
  ],
};
function sky(c, w, h, scheme, withStamp, labels = true) {
  c.save();
  c.scale(w / 800, h / 880);
  c.beginPath();
  c.rect(0, 0, 800, 880);
  c.clip();
  const p = palettes[scheme],
    grad = c.createLinearGradient(0, 0, 0, 580);
  grad.addColorStop(0, p[0]);
  grad.addColorStop(1, p[1]);
  box(c, 0, 0, 800, 880, 0, grad);
  dot(c, 548, 303, 98, p[2]);
  [
    [-70, 225, 350],
    [129, 209, 132],
    [636, 262, 180],
    [59, 325, 220],
    [605, 329, 260],
  ].forEach(([x, y, w]) => {
    box(c, x, y, w, 6, 3, '#fff6e38f');
  });
  for (const [x, y, z] of [
    [260, 270, 1.4],
    [307, 259, 0.92],
    [342, 239, 0.7],
    [228, 291, 0.85],
  ]) {
    c.beginPath();
    c.moveTo(x - 10 * z, y - 3 * z);
    c.quadraticCurveTo(x - 3 * z, y - 4 * z, x, y + 3 * z);
    c.quadraticCurveTo(x + 4 * z, y - 4 * z, x + 10 * z, y - 4 * z);
    c.strokeStyle = p[7];
    c.lineWidth = 2.25 * z;
    c.stroke();
  }
  poly(c, p[3], [
    [-20, 370],
    [89, 307],
    [156, 362],
    [209, 342],
    [272, 385],
    [388, 287],
    [440, 341],
    [527, 401],
    [639, 323],
    [800, 411],
    [800, 622],
    [0, 622],
  ]);
  poly(c, p[4], [
    [0, 560],
    [154, 406],
    [182, 418],
    [260, 362],
    [331, 418],
    [455, 327],
    [592, 431],
    [754, 286],
    [800, 332],
    [800, 589],
  ]);
  poly(c, p[5], [
    [0, 498],
    [121, 416],
    [180, 467],
    [230, 434],
    [391, 555],
    [505, 478],
    [558, 481],
    [655, 400],
    [693, 410],
    [800, 351],
    [800, 591],
    [0, 591],
  ]);
  poly(c, p[6], [
    [0, 437],
    [91, 489],
    [160, 508],
    [241, 554],
    [325, 566],
    [349, 591],
    [800, 591],
    [800, 422],
    [685, 485],
    [561, 558],
    [482, 578],
    [0, 614],
  ]);
  const lake = c.createLinearGradient(0, 580, 0, 849);
  lake.addColorStop(0, p[8]);
  lake.addColorStop(1, p[9]);
  box(c, 0, 579, 800, 301, 0, lake);
  let seed = 45;
  function rnd() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let j = 0; j < 126; j++) {
    const x = rnd() * 800,
      y = 585 + rnd() * 259,
      w = 12 + rnd() * 110;
    box(c, x, y, w, 1.2 + rnd() * 2, 2, j % 4 === 0 ? p[6] + '66' : '#fff9db60');
  }
  for (let j = 0; j < 20; j++) {
    const y = 583 + j * 4.9;
    box(c, 505 + rnd() * 49, y, 14 + rnd() * 65, 2.7, 1, p[2] + 'a8');
  }
  function pine(x, y, h, color) {
    box(c, x - h * 0.012, y - h * 0.83, h * 0.024, h * 0.84, 0, color);
    for (let n = 0; n < 5; n++) {
      let w = h * (0.066 + n * 0.021),
        v = y - h + n * h * 0.151;
      poly(c, color, [
        [x - w, v + h * 0.325],
        [x, v],
        [x + w, v + h * 0.325],
      ]);
    }
  }
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) {
      c.translate(800, 0);
      c.scale(-1, 1);
    }
    const off = side ? 20 : 0;
    poly(c, p[7], [
      [0, 492 + off],
      [101, 547 + off],
      [201, 582 + off],
      [301, 598 + off],
      [208, 611 + off],
      [0, 613 + off],
    ]);
    for (let i = 0; i < 31; i++) {
      const x = i * 8.6;
      pine(x, 550 + x * 0.207 + off, (1 - x / 320) * (45 + 108 * rnd()), p[7]);
    }
    poly(c, p[7], [
      [0, 660 + off],
      [110, 710 + off],
      [210, 808 + off],
      [458, 910],
      [0, 910],
    ]);
    for (let i = 0; i < 15; i++) {
      const x = i * 16;
      pine(x, 681 + x * 0.75 + off, (1 - x / 263) * (125 + 240 * rnd()), p[7]);
    }
    c.restore();
  }
  poly(c, p[10], [
    [375, 668],
    [420, 564],
    [420, 668],
  ]);
  poly(c, '#fffbdf', [
    [426, 591],
    [426, 668],
    [453, 668],
  ]);
  poly(c, p[7], [
    [364, 673],
    [461, 673],
    [446, 685],
    [381, 685],
  ]);
  box(c, 317, 692, 190, 2.5, 2, '#fff2c7ad');
  if (labels) {
    txt(c, 400, 71, zh ? '山野旅行记' : 'THE GREAT OUTDOORS', 18, 700, p[7], 'center', type, 6);
    txt(
      c,
      400,
      167,
      zh ? '阿尔塔湖' : 'ALTA LAKE',
      105,
      900,
      p[7],
      'center',
      zh ? type : 'Arial, sans-serif',
      zh ? 4 : -3
    );
    txt(
      c,
      400,
      837,
      zh ? '湖畔手记     /     第六期' : 'FIELD NOTES     /     NO. 06',
      17,
      700,
      '#fff4cb',
      'center',
      type,
      3.8
    );
  }
  if (withStamp) {
    c.save();
    c.translate(667, 705);
    c.rotate(-0.24);
    dot(c, 0, 0, 74, '#ffe39f');
    ring(c, -65, -65, 130, 130, 65, p[7], 2);
    txt(c, 0, -23, zh ? '纪念' : 'POST', 17, 900, p[7], 'center', type, 4);
    txt(c, 0, 17, '06', 46, 800, p[7], 'center');
    txt(c, 0, 40, zh ? '湖畔' : 'ALTA', 13, 900, p[7], 'center', type, 3);
    c.restore();
  }
  c.restore();
}
function render() {
  const c = ctx;
  box(c, 0, 0, 1600, 900, 0, '#f0f0eb');
  box(c, 0, 0, 1600, 95, 0, '#ffffff');
  box(c, 0, 95, 1600, 2, 0, '#dce2e2');
  box(c, 0, 97, 332, 803, 0, '#fff');
  box(c, 1230, 97, 370, 803, 0, '#fff');
  box(c, 28, 24, 47, 47, 12, '#173e34');
  dot(c, 45, 42, 8, '#f2b267');
  poly(c, '#d9f3d7', [
    [33, 62],
    [48, 49],
    [55, 53],
    [64, 43],
    [72, 62],
  ]);
  txt(c, 88, 59, zh ? '海报编辑器' : 'Fieldprint', 32, 750);
  txt(
    c,
    799,
    56,
    zh ? '旅行海报   /   阿尔塔湖' : 'Travel poster   /   Alta Lake',
    23,
    550,
    '#546465',
    'center'
  );
  box(c, 1351, 18, 218, 60, 13, saved ? '#107a56' : '#173e34');
  txt(
    c,
    1460,
    57,
    saved ? (zh ? '已保存' : 'Saved') : zh ? '保存海报' : 'Save PNG',
    25,
    700,
    '#fff',
    'center'
  );
  txt(c, 31, 157, zh ? '海报配色' : 'Palette', 30, 700);
  for (const [j, v] of ['day', 'dusk', 'mist'].entries()) {
    const y = 189 + j * 167,
      sel = v === paper;
    box(c, 28, y, 276, 145, 12, sel ? '#eef6f3' : '#fff');
    c.save();
    c.translate(36, y + 7);
    c.beginPath();
    c.roundRect(0, 0, 260, 85, 8);
    c.clip();
    sky(c, 260, 104, v, false, false);
    c.restore();
    ring(c, 28, y, 276, 145, 12, sel ? '#185943' : '#e0e5e3', sel ? 3 : 1.5);
    txt(
      c,
      49,
      y + 127,
      (zh ? ['晴天', '日落', '森林'] : ['Daylight', 'Sunset', 'Forest'])[j],
      24,
      650
    );
    if (sel) {
      dot(c, 270, y + 117, 12, '#195441');
      txt(c, 270, y + 125, '✓', 19, 700, 'white', 'center');
    }
  }
  txt(
    c,
    35,
    834,
    zh ? '03   /   湖畔系列' : '03   /   LAKE SERIES',
    16,
    650,
    '#586a65',
    'left',
    type,
    2
  );
  c.save();
  c.shadowColor = '#1b25372b';
  c.shadowBlur = 26;
  c.shadowOffsetY = 10;
  box(c, 454, 131, 654, 733, 2, 'white');
  c.restore();
  sky(art.getContext('2d'), 800, 880, paper, stamp);
  c.drawImage(art, 470, 147, 622, 701);
  txt(c, 1260, 157, zh ? '海报设置' : 'Details', 30, 700);
  txt(c, 1260, 217, zh ? '海报标题' : 'Poster title', 21, 550, '#52605e');
  ring(c, 1260, 240, 310, 63, 10, '#d6ddda', 2);
  txt(c, 1278, 280, zh ? '阿尔塔湖' : 'ALTA LAKE', 24, 650);
  txt(c, 1260, 368, zh ? '装饰' : 'Decorations', 21, 550, '#52605e');
  box(c, 1260, 392, 310, 91, 14, '#f2f4f3');
  txt(c, 1282, 448, zh ? '印章' : 'Stamp', 25, 650);
  box(c, 1462, 416, 81, 42, 21, stamp ? '#176144' : '#afbbb9');
  dot(c, stamp ? 1521 : 1484, 437, 16, '#fff');
  box(c, 1260, 521, 310, 2, 0, '#edf0ef');
  txt(c, 1260, 591, zh ? '导出设置' : 'Output', 25, 650);
  txt(c, 1260, 650, zh ? '尺寸' : 'Size', 21, 550, '#52605e');
  txt(c, 1568, 650, '800 × 880', 22, 650, '#172d28', 'right');
  txt(c, 1260, 712, zh ? '格式' : 'Format', 21, 550, '#52605e');
  txt(c, 1568, 712, 'PNG', 22, 650, '#172d28', 'right');
  if (pointer) {
    const { x, y, pulse } = pointer;
    c.save();
    c.translate(x, y);
    if (pulse > 0) {
      const s = 13 + 31 * pulse;
      c.globalAlpha = 1 - pulse;
      ring(c, -s, -s, 2 * s, 2 * s, s, '#ffb335', 6);
      c.globalAlpha = 1;
    }
    c.beginPath();
    [
      [0, 0],
      [4, 36],
      [12, 27],
      [20, 43],
      [27, 39],
      [19, 24],
      [34, 23],
    ].forEach(([a, b]) => c.lineTo(a, b));
    c.closePath();
    c.strokeStyle = '#fff';
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.stroke();
    c.fillStyle = '#101721';
    c.fill();
    c.restore();
  }
}
canvas.addEventListener('click', (event) => {
  const { left, top, width, height } = canvas.getBoundingClientRect();
  const x = ((event.clientX - left) * 1600) / width,
    y = ((event.clientY - top) * 900) / height;
  if (x >= 28 && x < 304 && y >= 189 && y < 668) {
    paper = ['day', 'dusk', 'mist'][Math.floor((y - 189) / 167)];
    saved = false;
  }
  if (x >= 1260 && x < 1570 && y >= 392 && y < 483) {
    stamp = !stamp;
    saved = false;
  }
  if (x >= 1351 && x <= 1569 && y >= 18 && y < 78) {
    const a = document.createElement('a');
    a.download = 'alta-lake.png';
    a.href = art.toDataURL();
    a.click();
    saved = true;
  }
  render();
});
window.frame = (x, y, pulse) => {
  pointer = { x, y, pulse };
  render();
  return canvas.toDataURL('image/png').split(',')[1];
};
render();
