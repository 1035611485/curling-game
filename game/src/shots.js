// The deterministic screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world, steered by the same computer-opponent choices, so the
// frame is what a real game looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_END, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_STEPS = 400000;

function playThrows(world, count, sweeping) {
  let steps = 0;
  let thrown = 0;
  while (thrown < count && steps < MAX_STEPS) {
    const state = world.state;
    if (state.phase === 'aim') {
      const choice = world.aiChoose();
      world.throwStone(choice.angle, choice.power, choice.spin);
      thrown += 1;
    } else if (state.phase === 'slide' || state.phase === 'settle') {
      world.step(STEP, sweeping);
    } else {
      break;
    }
    steps += 1;
  }
  return steps;
}

function playToRest(world, stepsLeft) {
  let steps = 0;
  while (steps < stepsLeft) {
    const state = world.state;
    if (state.phase === 'slide' || state.phase === 'settle') {
      world.step(STEP, false);
      steps += 1;
    } else {
      break;
    }
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title cover: a few stones already sitting in and around the house.
    const spots = [
      { x: 760, y: 380, team: 'red' },
      { x: 800, y: 430, team: 'yellow' },
      { x: 730, y: 450, team: 'red' },
      { x: 830, y: 370, team: 'yellow' },
    ];
    for (const spot of spots) {
      world.state.stones.push({
        x: spot.x, y: spot.y, vx: 0, vy: 0, spin: 0,
        team: spot.team, inPlay: true, active: true, justThrown: false,
      });
    }
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    playThrows(world, 12, false);
    playToRest(world, MAX_STEPS);
    // One more throw, caught mid-slide with the sweepers working.
    const state = world.state;
    if (state.phase === 'aim') {
      const choice = world.aiChoose();
      world.throwStone(choice.angle, choice.power, choice.spin);
      for (let i = 0; i < 72; i += 1) world.step(STEP, true);
    }
    return { screen: SCREEN_PLAY };
  }
  // End: play a whole game through to the final whistle.
  let steps = 0;
  while (world.state.phase !== 'over' && steps < MAX_STEPS) {
    const state = world.state;
    if (state.phase === 'aim') {
      const choice = world.aiChoose();
      world.throwStone(choice.angle, choice.power, choice.spin);
    } else if (state.phase === 'slide' || state.phase === 'settle') {
      world.step(STEP, false);
    } else if (state.phase === 'end') {
      world.nextEnd();
    } else {
      break;
    }
    steps += 1;
  }
  if (world.state.phase === 'end') world.nextEnd();
  return { screen: world.state.phase === 'over' ? SCREEN_OVER : SCREEN_END };
}
