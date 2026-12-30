// Curling rules and physics, no drawing here: stones slide with friction and curl,
// collide elastically, and are scored at the end of each end. Everything runs in fixed
// 1/60 s steps so a seeded game replays exactly the same way.
import {
  BACK_X, CURL_K, ENDS, FRICTION, HACK_X, HOG_X, MAX_SPEED, MIN_SPEED,
  RESTITUTION, RINGS, SHEET, STEP, STONES_PER_END, STONE_R, STOP_SPEED,
  SWEEP_FRICTION, TEAM_RED, TEAM_YELLOW, clamp, otherTeam,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_SETTLED = 2;
export const EVENT_END = 4;
export const EVENT_OVER = 8;
export const EVENT_THROWN = 16;

const HOUSE_R = RINGS[0].r;

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distToTee(stone) {
  return Math.hypot(stone.x - 780, stone.y - 400);
}

export function createWorld(random) {
  const state = {
    end: 1,
    scores: { red: 0, yellow: 0 },
    hammer: TEAM_RED,
    turn: TEAM_YELLOW,
    throwIndex: 0,
    stones: [],
    phase: 'aim',
    message: '',
    lastScored: null,
    extraEnd: false,
    gameDone: false,
    needsExtra: false,
    movingStone: null,
    sweepTrail: [],
    settleTimer: 0,
    shotsThrown: 0,
  };

  function currentTeam() {
    return state.throwIndex % 2 === 0 ? otherTeam(state.hammer) : state.hammer;
  }

  function startEnd() {
    state.stones = [];
    state.throwIndex = 0;
    state.turn = currentTeam();
    state.phase = 'aim';
    state.movingStone = null;
    state.sweepTrail = [];
    state.lastScored = null;
    state.message = `第 ${state.end} 局 · ${state.turn === TEAM_RED ? '你先投' : '电脑先投'}`;
  }

  function reset() {
    state.end = 1;
    state.scores = { red: 0, yellow: 0 };
    state.hammer = TEAM_RED;
    state.extraEnd = false;
    state.gameDone = false;
    state.needsExtra = false;
    state.shotsThrown = 0;
    startEnd();
  }

  // Power 0..1 maps to launch speed; spin -1/0/1 is the curl direction.
  function throwStone(angle, power, spin) {
    const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * clamp(power, 0, 1);
    const stone = {
      x: HACK_X, y: 400, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      spin, team: state.turn, inPlay: false, active: true, justThrown: true,
    };
    state.stones.push(stone);
    state.movingStone = stone;
    state.phase = 'slide';
    state.shotsThrown += 1;
    state.message = state.turn === TEAM_RED ? '滑行中… 按住鼠标或 S 键擦冰！' : '电脑投石滑行中…';
    return stone;
  }

  function removeOutStones() {
    for (const stone of state.stones) {
      if (!stone.active) continue;
      if (!stone.inPlay) { stone.active = false; continue; }
      if (stone.x < HOG_X) stone.active = false;
    }
  }

  function scoreBreakdown() {
    const inHouse = { red: [], yellow: [] };
    for (const stone of state.stones) {
      if (!stone.active) continue;
      const d = distToTee(stone);
      if (d <= HOUSE_R) inHouse[stone.team].push(d);
    }
    inHouse.red.sort((a, b) => a - b);
    inHouse.yellow.sort((a, b) => a - b);
    const redBest = inHouse.red.length ? inHouse.red[0] : Infinity;
    const yellowBest = inHouse.yellow.length ? inHouse.yellow[0] : Infinity;
    if (redBest === Infinity && yellowBest === Infinity) return { team: null, points: 0 };
    if (redBest < yellowBest) {
      return { team: TEAM_RED, points: inHouse.red.filter((d) => d < yellowBest).length };
    }
    return { team: TEAM_YELLOW, points: inHouse.yellow.filter((d) => d < redBest).length };
  }

  function scoreEnd() {
    const result = scoreBreakdown();
    state.lastScored = result;
    if (result.team) {
      state.scores[result.team] += result.points;
      state.hammer = otherTeam(result.team);
      state.message = result.team === TEAM_RED
        ? `第 ${state.end} 局结束：你得 ${result.points} 分！`
        : `第 ${state.end} 局结束：电脑得 ${result.points} 分。`;
    } else {
      state.message = `第 ${state.end} 局结束：无人得分，空白局。`;
    }
    const tied = state.scores.red === state.scores.yellow;
    if (state.end >= ENDS) {
      if (tied && !state.extraEnd) state.needsExtra = true;
      else state.gameDone = true;
    }
    state.phase = 'end';
    return EVENT_END;
  }

  function nextEnd() {
    if (state.gameDone) {
      state.phase = 'over';
      return EVENT_OVER;
    }
    if (state.needsExtra) {
      state.needsExtra = false;
      state.extraEnd = true;
      state.end = ENDS + 1;
      startEnd();
      state.message = '平局！加赛第 7 局，一局定胜负。';
      return 0;
    }
    state.end += 1;
    startEnd();
    return 0;
  }

  function resolveThrow() {
    removeOutStones();
    state.throwIndex += 1;
    if (state.throwIndex >= STONES_PER_END * 2) return scoreEnd();
    state.turn = currentTeam();
    state.phase = 'aim';
    state.movingStone = null;
    state.message = state.turn === TEAM_RED
      ? `第 ${state.end} 局 · 轮到你投石`
      : `第 ${state.end} 局 · 电脑投石`;
    return EVENT_SETTLED;
  }

  function stepSlide(dt, sweeping) {
    let events = 0;
    const friction = sweeping ? SWEEP_FRICTION : FRICTION;
    const stones = state.stones;
    for (const stone of stones) {
      if (!stone.active) continue;
      const speed = speedOf(stone);
      if (speed <= 0) continue;
      const dir = Math.atan2(stone.vy, stone.vx);
      // Friction slows the stone along its travel direction.
      const nextSpeed = Math.max(0, speed - friction * dt);
      const keep = speed > 0 ? nextSpeed / speed : 0;
      stone.vx *= keep;
      stone.vy *= keep;
      // Curl: sideways push, stronger as the stone slows, weaker while sweeping.
      if (stone.spin !== 0 && nextSpeed > 0) {
        const curlFactor = 1.15 - nextSpeed / MAX_SPEED;
        const push = stone.spin * CURL_K * curlFactor * (sweeping ? 0.3 : 1) * dt;
        stone.vx += -Math.sin(dir) * push;
        stone.vy += Math.cos(dir) * push;
      }
      stone.x += stone.vx * dt;
      stone.y += stone.vy * dt;
      if (!stone.inPlay && stone.x > HOG_X) stone.inPlay = true;
      // Out the back or off the sides: gone.
      if (stone.x > BACK_X || stone.y < SHEET.top || stone.y > SHEET.bottom) {
        stone.active = false;
        stone.vx = 0;
        stone.vy = 0;
      }
    }
    // Pairwise elastic collisions between equal stones.
    for (let i = 0; i < stones.length; i += 1) {
      const a = stones[i];
      if (!a.active) continue;
      for (let j = i + 1; j < stones.length; j += 1) {
        const b = stones[j];
        if (!b.active) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = STONE_R * 2;
        if (dist <= 0 || dist >= minDist) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        a.x -= nx * overlap / 2;
        a.y -= ny * overlap / 2;
        b.x += nx * overlap / 2;
        b.y += ny * overlap / 2;
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const impulse = (-(1 + RESTITUTION) * vn) / 2;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;
          b.spin = 0;
          if (-vn > 30) events |= EVENT_HIT;
        }
      }
    }
    // Sweeping leaves a fading brush trail ahead of the sliding stone.
    const mover = state.movingStone;
    if (sweeping && mover && mover.active && speedOf(mover) > 20) {
      const dir = Math.atan2(mover.vy, mover.vx);
      state.sweepTrail.push({
        x: mover.x + Math.cos(dir) * (STONE_R + 8),
        y: mover.y + Math.sin(dir) * (STONE_R + 8),
        age: 0,
      });
      if (state.sweepTrail.length > 60) state.sweepTrail.shift();
    }
    for (const mark of state.sweepTrail) mark.age += dt;
    state.sweepTrail = state.sweepTrail.filter((mark) => mark.age < 1.2);
    // Everything stopped: brief pause, then resolve the throw.
    const anyMoving = stones.some((stone) => stone.active && speedOf(stone) > STOP_SPEED);
    if (!anyMoving) {
      for (const stone of stones) { stone.vx = 0; stone.vy = 0; }
      state.phase = 'settle';
      state.settleTimer = 0.6;
    }
    return events;
  }

  function step(dt, sweeping) {
    if (state.phase === 'slide') return stepSlide(dt, sweeping);
    if (state.phase === 'settle') {
      state.settleTimer -= dt;
      if (state.settleTimer <= 0) return resolveThrow();
    }
    return 0;
  }

  // Computer opponent: pick a target, work out the throw that lands there, add error.
  function aiChoose() {
    const inHouse = { red: [], yellow: [] };
    for (const stone of state.stones) {
      if (!stone.active) continue;
      const d = distToTee(stone);
      if (d <= HOUSE_R) inHouse[stone.team].push({ stone, d });
    }
    inHouse.red.sort((a, b) => a.d - b.d);
    inHouse.yellow.sort((a, b) => a.d - b.d);
    const oppClosest = inHouse.red.length ? inHouse.red[0].stone : null;
    const roll = random();
    let target;
    let extra = 0;
    if (oppClosest && roll < 0.55) {
      target = { x: oppClosest.x, y: oppClosest.y };
      extra = 150;
    } else if (roll < 0.8) {
      target = { x: 780 + (random() - 0.5) * 40, y: 400 + (random() - 0.5) * 40 };
    } else {
      target = { x: 780 - 180, y: 400 + (random() - 0.5) * 120 };
    }
    const dx = target.x - HACK_X;
    const dy = target.y - 400;
    const dist = Math.hypot(dx, dy) + extra;
    const speed = Math.sqrt(2 * FRICTION * dist) * 1.02;
    let power = (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
    const angle = clamp(Math.atan2(dy, dx) + (random() - 0.5) * 0.05, -0.35, 0.35);
    power = clamp(power + (random() - 0.5) * 0.06, 0.05, 1);
    const spin = random() < 0.5 ? -1 : 1;
    return { angle, power, spin };
  }

  reset();

  return {
    state, reset, startEnd, throwStone, step, nextEnd, scoreBreakdown, currentTeam, aiChoose,
  };
}

export { STEP };
