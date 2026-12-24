import { parseProject, viewAt, visibleRegion } from '../src/model.mjs';

// The first changed frame at 24 fps and the center of the intended control,
// in source pixels. No marker data is passed to the editor.
const actions = [
  [42, 693, 296],
  [114, 292, 410],
  [186, 1310, 155],
];

export function selectionCoverage(json, framesEarly = 1) {
  const project = parseProject(json, { width: 1440, height: 810, duration: 9 });
  return actions.map(([frame, x, y]) => {
    const area = visibleRegion(project, viewAt(project, (frame - framesEarly) / 24));
    return x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.h;
  });
}
