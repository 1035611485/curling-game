// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between title, play, paused, end-of-end and game-over screens.
//
// ?seed=N fixes the random pattern. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
//
// Mouse: move to aim, hold to charge power, release to throw; hold while sliding to sweep.
// Keyboard: arrows aim/power, Q/E curl, Space throw, S sweep, P pause, F fast-forward.
import { BEST_KEY, STEP, clamp } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_END, EVENT_HIT, EVENT_THROWN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_END, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);

let audio = null;
function blip(freq, dur, type, gain) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.value = gain || 0.06;
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch {
    // No audio: the game plays fine silent.
  }
}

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  const ui = { aimAngle: 0, power: 0.55, charging: false, spin: 1, best: readBest(), showAim: true };
  function paint() {
    renderer.draw(world.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let aimAngle = 0;
  let power = 0.55;
  let spin = 1;
  let charging = false;
  let prevDown = false;
  let prevF = false;
  let prevQ = false;
  let prevE = false;
  let timeScale = 1;
  let aiTimer = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    aimAngle = 0;
    power = 0.55;
    spin = 1;
    charging = false;
    aiTimer = 0;
    announce('比赛开始。第 1 局，电脑先投。');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.scores.red > best) {
      best = world.state.scores.red;
      saveBest(best);
    }
    const s = world.state.scores;
    announce(s.red > s.yellow ? `你赢了！比分 ${s.red} 比 ${s.yellow}。` : s.red === s.yellow ? `平局，比分 ${s.red} 比 ${s.yellow}。` : `电脑赢了，比分 ${s.red} 比 ${s.yellow}。`);
  }

  function handleActions(actions) {
    if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? '已暂停。' : '继续比赛。');
      return;
    }
    if (!(actions & ACTION_CONFIRM)) return;
    if (screen === SCREEN_TITLE) startGame();
    else if (screen === SCREEN_END) {
      const event = world.nextEnd();
      if (event & EVENT_OVER || world.state.phase === 'over') endGame();
      else {
        screen = SCREEN_PLAY;
        announce(`第 ${world.state.end} 局开始。`);
      }
    } else if (screen === SCREEN_OVER) {
      startGame();
    }
  }

  function throwPlayerStone() {
    world.throwStone(aimAngle, power, spin);
    blip(220, 0.08, 'triangle', 0.05);
    announce('投石！滑行时按住鼠标或 S 键擦冰。');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PAUSED) {
      renderer.draw(world.state, SCREEN_PAUSED, { aimAngle, power, charging, spin, best, showAim: true });
      last = now;
      accumulator = 0;
      return;
    }
    if (screen === SCREEN_TITLE) {
      renderer.draw(world.state, SCREEN_TITLE, { aimAngle, power, charging, spin, best, showAim: true });
      last = now;
      return;
    }
    if (screen === SCREEN_END || screen === SCREEN_OVER) {
      renderer.draw(world.state, screen, { aimAngle, power, charging, spin, best, showAim: true });
      last = now;
      return;
    }
    // Playing.
    accumulator += Math.min((now - last) / 1000, MAX_FRAME) * timeScale;
    last = now;
    const state = world.state;
    const playerTurn = state.phase === 'aim' && state.turn === 'red';
    const aiTurn = state.phase === 'aim' && state.turn === 'yellow';
    // Fast-forward toggle.
    const fDown = input.keys.has('KeyF');
    if (fDown && !prevF) timeScale = timeScale === 1 ? 2 : 1;
    prevF = fDown;
    // Mouse press / release edges.
    const down = input.mouse.down;
    if (down && !prevDown && playerTurn) {
      charging = true;
      power = 0.12;
    }
    if (!down && prevDown && charging) {
      charging = false;
      throwPlayerStone();
    }
    prevDown = down;
    if (playerTurn) {
      // Mouse aim: point from the hack toward the pointer, clamped to the forward cone.
      const mx = input.mouse.x;
      const my = input.mouse.y;
      if (mx > 140 && mx < 960 && my > 240 && my < 560) {
        aimAngle = clamp(Math.atan2(my - 400, mx - 120), -0.35, 0.35);
      }
      if (input.keys.has('ArrowLeft')) aimAngle = clamp(aimAngle - 0.6 * STEP, -0.35, 0.35);
      if (input.keys.has('ArrowRight')) aimAngle = clamp(aimAngle + 0.6 * STEP, -0.35, 0.35);
      if (input.keys.has('ArrowUp')) power = clamp(power + 0.5 * STEP, 0.05, 1);
      if (input.keys.has('ArrowDown')) power = clamp(power - 0.5 * STEP, 0.05, 1);
      const qDown = input.keys.has('KeyQ');
      if (qDown && !prevQ) spin = spin === -1 ? 0 : -1;
      prevQ = qDown;
      const eDown = input.keys.has('KeyE');
      if (eDown && !prevE) spin = spin === 1 ? 0 : 1;
      prevE = eDown;
      if (charging) power = clamp(power + 0.85 * STEP, 0.05, 1);
      if ((actions & ACTION_CONFIRM) && !charging) throwPlayerStone();
    }
    if (aiTurn) {
      aiTimer += STEP;
      if (aiTimer > 0.9) {
        aiTimer = 0;
        const choice = world.aiChoose();
        world.throwStone(choice.angle, choice.power, choice.spin);
      }
    }
    const sweeping = state.phase === 'slide' && input.sweeping();
    while (accumulator >= STEP && screen === SCREEN_PLAY) {
      const events = world.step(STEP, sweeping);
      if (events & EVENT_HIT) blip(660, 0.05, 'square', 0.04);
      if (events & EVENT_THROWN) blip(220, 0.08, 'triangle', 0.05);
      if (events & EVENT_END) {
        blip(523, 0.15, 'sine', 0.07);
        screen = SCREEN_END;
        announce(state.message);
      }
      accumulator -= STEP;
      if (state.phase === 'end') {
        screen = SCREEN_END;
        break;
      }
    }
    renderer.draw(state, SCREEN_PLAY, {
      aimAngle,
      power: state.turn === 'red' ? power : 0,
      charging,
      spin,
      best,
      showAim: true,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('已暂停。');
    }
  });

  announce('冰壶。点击或按空格开始。');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
