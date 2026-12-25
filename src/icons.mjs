// Small 24x24 line icons. All controls have an accessible text name.
const shapes = {
  tap: 'M8 12V7a2 2 0 1 1 4 0v6-3a1.7 1.7 0 0 1 3.4 0v3-1a1.7 1.7 0 0 1 3.4 0v2a1.6 1.6 0 0 1 3.2 0v2q0 6-6 6h-1c-4 0-5-2-7-4l-4-5q-1-3 2-2l2 1v3M4 6 2 5m4-2L5 1m9 2 1-2M10 2V1',
  sliders:
    'M4 7h3m4 0h9M4 17h9m4 0h3M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M19 9l3 3-3 3M9 19l3 3 3-3',
  rect: 'M3 7V4h3m4 0h4m4 0h3v3m0 4v2m0 4v3h-3m-4 0h-4m-4 0H3v-3m0-4v-2M9 12h6m-3-3v6',
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  minus: 'M4 12h16',
  shield: 'M12 2 3.5 6v5c0 5 3.5 9 8.5 11 5-2 8.5-6 8.5-11V6Z M8.5 11.5l2.5 2.4 4.7-5',
  git: 'M9 21v-4c-3 .5-3.4-1.5-4.7-2M15 21v-3c0-1-.1-2-1-2.5 3.6-.4 6-1.7 6-6a5 5 0 0 0-1.4-3.4c.1-1 .2-2-.3-3.2-1.7.2-3 1-3.7 1.6a12.2 12.2 0 0 0-5.1 0C8 3.4 7 3 5.7 2.9a6 6 0 0 0-.3 3.2A5 5 0 0 0 4 9.5c0 4.3 2.4 5.6 6 6-.6.3-1 1.1-1 2.2',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .45-1 2M12 17h.01',
  folder: 'M3 18V5q0-1 1-1h6l2 3h7q1 0 1 1v1M3 19h16l3-8H6z',
  export: 'M12 2v13m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  video: 'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Zm12 5 6-4v12l-6-4',
  mask: 'M3 8V3h5m8 0h5v5m0 8v5h-5M3 16v5h5M5 9h14v6H5z M7 15l4-6m1 6 4-6',
  focus: 'M3 9V4h5m8 0h5v5m0 6v5h-5M3 15v5h5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  play: 'M6 3.6v16.8L20 12z',
  pause: 'M7.5 5v14M16.5 5v14',
  mute: 'M3 9h4l5-4v14l-5-4H3zM17 10l5 5m0-5-5 5',
  speaker: 'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10.5 10.5 0 0 1 0 14',
  pointer: 'M4 3l5.5 17 2.8-7.7L20 9.5z M13 13l7 7',
  undo: 'M8 4 3 9l5 5M4 9h11a5.5 5.5 0 0 1 0 11h-3',
  redo: 'M16 4l5 5-5 5m4-5H9a5.5 5.5 0 0 0 0 11h3',
  save: 'M4 3h12l5 5v13H3V3ZM8 3v6h8V3m-9 18v-7h10v7',
  zoom: 'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0m-2 6 6 6M7 10h7m-3.5-3.5v7',
  add: 'M12 4v16M4 12h16',
  close: 'M5 5l14 14M19 5 5 19',
  phone: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2zm4 17h2',
  compare: 'M12 2v20M8 5H3v14h5M16 5h5v14h-5',
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  duo: 'M5 3h14v8H5zM5 15h14v6H5z',
  detail: 'M4 4h16v16H4zM9 9h6v6H9z',
  overview: 'M3 6h18v12H3z',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  check: 'M4 12l5 5L20 6',
  image: 'M3 3h18v18H3z M3 16l4-5 4 5 3-3 7 7 M17 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  load: 'M12 15V2m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  text: 'M4 5h16M12 5v15M8 20h8M4 8V5m16 3V5',
  file: 'M5 2h9l5 5v15H5zM14 2v6h5M9 13h6M9 17h6',
  reset: 'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  edit: 'M4 15 16 3l5 5L9 20H4zM13 6l5 5',
  warning: 'M12 3 2 21h20zM12 9v5m0 3h.01',
};
export function icon(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (name === 'play' ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="' +
    (name === 'pause' ? 3.6 : 1.8) +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    shapes[name] +
    '"/></svg>'
  );
}
