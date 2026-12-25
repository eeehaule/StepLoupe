// Keep the first exercise independent of the user's video decoder.
// Store only the four frames readers can see, with the same timings as the editor.
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { makeProject, rosterProject, lessonSteps, lessonOutcome } from '../src/model.mjs';
const run = (bin, args) => execFileSync(bin, args, { encoding: 'utf8', windowsHide: true });
await mkdir('assets/stills', { recursive: true });
for (const [key, file] of [
  ['poster-en', 'assets/fieldprint.mp4'],
  ['poster-zh', 'assets/fieldprint-zh.mp4'],
  ['roster-en', 'demo/roster-en.mp4'],
  ['roster-zh', 'demo/selection.mp4'],
]) {
  const info = JSON.parse(
    run('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height,duration,avg_frame_rate',
      '-of',
      'json',
      file,
    ])
  ).streams[0];
  const [num, den] = info.avg_frame_rate.split('/').map(Number);
  const sample = (key.startsWith('roster') ? rosterProject : makeProject)(
    { ...info, duration: Number(info.duration) },
    []
  );
  const frames = [...lessonSteps(sample), lessonOutcome(sample)].map((range) =>
    Math.floor((range.time * num) / den + 1e-5)
  );
  run('ffmpeg', [
    '-v',
    'error',
    '-i',
    file,
    '-vf',
    'select=' + frames.map((i) => 'eq(n\\,' + i + ')').join('+') + ',scale=1440:810:flags=lanczos',
    '-fps_mode',
    'passthrough',
    '-c:v',
    'libwebp',
    '-quality',
    '88',
    '-compression_level',
    '6',
    '-y',
    'assets/stills/' + key + '-%d.webp',
  ]);
  console.log(key, frames);
}
