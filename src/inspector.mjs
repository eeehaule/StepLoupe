import { $, on, text, label } from './ui.mjs';
import { currentLanguage, t } from './i18n.mjs';
import { lessonSteps, lessonOutcome, normalizedBox, timecode } from './model.mjs';
import { locationClue } from './reader.mjs';

export function createInspector({
  strip,
  mobile,
  get,
  pause,
  startInput,
  finishInput,
  draw,
  frame,
  test,
  mistakes,
  trim,
  setStill,
  returnToShot,
  result,
}) {
  let lastKey = '',
    activeRange = null;
  let video = new URLSearchParams(location.search).get('edit') === 'video';
  const title = $('guideName'),
    hint = $('readerClue');
  const active = () => (mobile.matches ? !$('editor').classList.contains('isPreview') : !video);
  const isGuide = () => active() && !get().project?.cues[0].unframed;
  function output(showVideo) {
    video = showVideo;
    $('editor').classList.toggle('guideMode', !video);
    $('guideMode').setAttribute('aria-pressed', String(!video));
    $('videoMode').setAttribute('aria-pressed', String(video));
    lastKey = '';
    draw();
  }
  on('guideMode', () => output(false));
  on('videoMode', () => output(true));
  on('editInstruction', () => {
    const node = $('captionsOffTag').hidden ? $('caption') : $('captionsOffTag');
    node.focus();
    if (node === $('caption')) node.select();
  });
  on('testStep', () => {
    if (!activeRange) trim();
    else test();
  });
  on('changeShot', frame);
  on('mapMistakes', mistakes);
  on('setOutcome', result);
  on('backToShot', () => {
    if (activeRange) returnToShot(activeRange.time);
  });
  on('pinNow', () => {
    if (activeRange) setStill(activeRange);
  });
  const bind = (input, isTitle) => {
    let original;
    input.onfocus = () => {
      pause();
      original = input.value;
    };
    input.oninput = () => {
      const { project, selected } = get();
      startInput(input.id + selected);
      if (isTitle) {
        project.title = input.value;
        $('title').value = input.value;
      } else if (input.value.trim()) project.cues[selected].clue = input.value;
      else delete project.cues[selected].clue;
      draw();
    };
    input.onblur = finishInput;
    input.onkeydown = (event) => {
      if (event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        input.value = original;
        input.oninput();
        input.blur();
      } else if (event.key === 'Enter') input.blur();
    };
  };
  bind(title, true);
  bind(hint, false);

  function refresh(force = false) {
    const { project, selected, inserting, masking, time, paused } = get();
    if (!project) return;
    if (!active()) {
      $('pinLine').hidden = true;
      if (lastKey) strip.inspectFrame(null);
      lastKey = '';
      return;
    }
    const cue = project.cues[selected];
    const key = JSON.stringify([
      currentLanguage(),
      selected,
      cue,
      project.start,
      project.end,
      project.cues.length,
      project.cues[selected + 1]?.t,
      project.captions,
      project.layout,
      project.masks,
      project.title,
      project.outcome,
      inserting,
      masking,
      mobile.matches,
    ]);
    if (key !== lastKey || force)
      activeRange = lessonSteps(project).find((r) => r.index === selected);
    const offer = !!(
      activeRange &&
      !cue.unframed &&
      paused &&
      !inserting &&
      !masking &&
      time >= activeRange.from &&
      time < activeRange.to &&
      Math.abs(activeRange.time - time) > 0.016
    );
    if ($('pinLine').hidden === offer) $('pinLine').hidden = !offer;
    if ($('routeInfo').hidden !== offer) $('routeInfo').hidden = offer;
    if (offer) {
      const value = t('backToShot') + ' ' + timecode(activeRange.time, true);
      if ($('backToShot').textContent !== value) text('backToShot', value);
    }
    if (key === lastKey && !force) return;
    lastKey = key;
    if (mobile.matches) {
      strip.inspectFrame(null);
      return;
    }
    const ranges = lessonSteps(project);
    const index = ranges.findIndex((r) => r.index === selected);
    activeRange = ranges[index];
    const blank = !!cue.unframed;
    const outside = !activeRange;
    const busy = inserting || masking;
    text('readerNumber', t('readerStep').replace('{n}', selected + 1));
    text(
      'liveInstruction',
      !project.captions ? t('hiddenPrompt') : cue.text.trim() || t('directPrompt')
    );
    $('liveInstruction').classList.toggle('placeholder', !cue.text.trim() || !project.captions);
    $('changeShot').disabled = outside || blank || busy;
    $('changeShot').hidden = blank;
    $('changeShot').querySelector('span').textContent =
      t('lessonFrame') + (activeRange ? ' · ' + timecode(activeRange.time, true) : '');
    $('editInstruction').disabled = busy;
    $('mapMistakes').disabled = outside || busy;
    $('mapMistakes').hidden = blank;
    text(
      'mapMistakes',
      t('mapMistakes') + (cue.mistakes?.length ? ' · ' + cue.mistakes.length : ' +')
    );
    title.disabled = hint.disabled = busy;
    if (document.activeElement !== title) title.value = project.title;
    if (document.activeElement !== hint) hint.value = cue.clue || '';
    hint.placeholder = blank ? t('clueBlank') : locationClue(normalizedBox(project, cue));
    $('answerEmpty').hidden = !blank;
    const canvas = $('answerImage');
    canvas.hidden = blank;
    if (blank) strip.inspectFrame(null);
    else {
      const time = activeRange?.time ?? cue.still ?? cue.t;
      label($('changeShot'), t('lessonFrame') + ' · ' + timecode(time, true));
      strip.inspectFrame(canvas, selected, time);
    }
    text(
      'clickResult',
      outside
        ? t('outOfRange')
        : blank
          ? t('waitingForAction')
          : index === ranges.length - 1
            ? t('clickFinish')
            : t('clickNext').replace('{n}', index + 2)
    );
    const outcome = !blank && !outside && index === ranges.length - 1;
    $('setOutcome').hidden = !outcome;
    $('setOutcome').disabled = busy;
    if (outcome)
      text('setOutcome', t(lessonOutcome(project).time == null ? 'addResult' : 'changeResult'));
    $('testStep').hidden = blank;
    $('testStep').disabled = busy;
    $('testStep').querySelector('span').textContent = t(
      outside ? 'showRange' : blank ? 'markFirst' : 'testStep'
    );
  }
  output(video);
  return { refresh, isGuide };
}
