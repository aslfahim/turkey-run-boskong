// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the kitchen's random pattern. ?scene=title|play|play2|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot. The live game also
// exposes window.__ovenBreakout (state, screen, errors) for playtesting.

import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ESCAPED, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_SPOTTED } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { playSound, setStoveHiss, toggleMute, unlockAudio } from './audio.js';
import { stageScene } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// Errors and external requests, collected for the playtest harness.
window.__ovenErrors = [];
window.addEventListener('error', (event) => {
  window.__ovenErrors.push(String(event.message ?? event.error ?? 'error'));
});
window.addEventListener('unhandledrejection', (event) => {
  window.__ovenErrors.push(`rejection: ${String(event.reason ?? 'unknown')}`);
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts one visit.
  }
}

function runScene(name) {
  const staged = stageScene(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, staged.screen, staged.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  window.__ovenBreakout = {
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
    get best() {
      return best;
    },
  };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    playSound('gobble');
    setStoveHiss(true);
    announce(`Playing. ${LIVES} lives. Run for the back door!`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    setStoveHiss(false);
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    playSound(world.state.escaped ? 'escape' : 'caught');
    announce(
      world.state.escaped
        ? `Escaped! Score ${Math.floor(world.state.score)}. Best ${Math.floor(best)}.`
        : `Game over. Score ${Math.floor(world.state.score)}. Best ${Math.floor(best)}.`,
    );
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) unlockAudio();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      setStoveHiss(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      setStoveHiss(true);
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, true);
      return;
    }
    const events = world.step(STEP, input.direction(world.state.turkey.x, world.state.turkey.y), false);
    if (events & EVENT_PICKUP) playSound('pickup');
    if (events & EVENT_SPOTTED) playSound('spotted');
    if (events & EVENT_HIT) {
      playSound('hit');
      announce(
        world.state.lives === 1
          ? 'Hit! 1 life left.'
          : `Hit! ${world.state.lives} lives left.`,
      );
    }
    if (events & EVENT_ESCAPED) playSound('escape');
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      setStoveHiss(false);
      announce('Paused.');
    }
  });

  announce('Oven Breakout. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (scene) runScene(scene);
else runGame();
