import type { AudioEngine } from '../audio/engine.ts';
import { byId } from './dom.ts';

const HINT_KEY = 'tumblehorde.soundHint';

function hintSeen(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === 'seen';
  } catch {
    return true;
  }
}

function markHintSeen(): void {
  try {
    localStorage.setItem(HINT_KEY, 'seen');
  } catch {
    // Private mode: the hint may show again next time.
  }
}

/** The slider runs 0..SLIDER_MAX; the engine takes 0..1. */
const SLIDER_MAX = 100;
/** After sound is turned on, the slider stays out this long (ms) so people find it. */
const SLIDER_SHOW_MS = 2500;
const QUIET_BELOW = 0.35;

function speakerIcon(on: boolean, volume: number): string {
  if (!on || volume === 0) return '🔇';
  return volume < QUIET_BELOW ? '🔈' : '🔊';
}

/**
 * The speaker button in the top right corner (and `M`), with a volume slider that slides out on
 * hover. Sound starts off; the first time the game opens, a small bubble points at the button.
 */
export function setupSoundToggle(audio: AudioEngine): void {
  const button = byId('sound-toggle', HTMLButtonElement);
  const slider = byId('sound-volume', HTMLInputElement);
  const hint = byId('sound-hint');
  let hideSlider: number | undefined;
  const render = (): void => {
    button.textContent = speakerIcon(audio.enabled, audio.volume);
    button.classList.toggle('on', audio.enabled);
    button.title = audio.enabled ? 'Sound on (M) · hover for volume' : 'Sound off (M)';
    slider.value = String(Math.round(audio.volume * SLIDER_MAX));
  };
  const dismissHint = (): void => {
    hint.hidden = true;
    markHintSeen();
  };
  const peekSlider = (): void => {
    slider.classList.add('shown');
    window.clearTimeout(hideSlider);
    hideSlider = window.setTimeout(() => slider.classList.remove('shown'), SLIDER_SHOW_MS);
  };
  const toggle = (): void => {
    audio.setEnabled(!audio.enabled);
    dismissHint();
    if (audio.enabled) peekSlider();
    render();
  };
  slider.addEventListener('input', () => {
    audio.setVolume(Number(slider.value) / SLIDER_MAX);
    // Moving the slider is a clear wish to hear the game.
    if (!audio.enabled) {
      audio.setEnabled(true);
      dismissHint();
    }
    render();
  });
  // Let go of the focus once the slider is released, so the keys steer the commander again.
  slider.addEventListener('change', () => slider.blur());
  button.addEventListener('click', toggle);
  hint.addEventListener('click', dismissHint);
  window.addEventListener('keydown', (e) => {
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (e.code === 'KeyM' && !typing && !e.repeat) toggle();
  });
  // A stored "on" still needs a click or key press before the browser lets audio play.
  if (audio.enabled) {
    const resume = (): void => {
      audio.setEnabled(true);
      window.removeEventListener('pointerdown', resume);
    };
    window.addEventListener('pointerdown', resume);
  }
  hint.hidden = hintSeen() || audio.enabled;
  render();
}
