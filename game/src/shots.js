// The staged scenes behind ?scene=title|play|play2|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot, so the frame is what a short game really
// looks like and the same seed always gives the same frame.
//
// The skilled pilot runs for the door, sidesteps knives and rolling pins,
// ducks out of the oven wave's band and grabs crumbs on the way. The
// careless pilot walks straight right and never dodges, so the end scene
// is a real caught (or cooked) run, not a pose.

import { BLAST, DOOR_MIDDLE_Y, HIDING_SPOTS, OVEN_DOOR_X, ROOM, STEP } from './config.js';
import { EVENT_OVER, KIND_KNIFE, KIND_PIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 12;
const PLAY2_SECONDS = 20;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Where a knife or pin will be soon, for danger checks. Knives fall fast
 * and are telegraphed, so 0.5 s ahead is enough; rolling pins are slower
 * but cross the whole room, so they are tracked 1.2 s ahead — including
 * one catching up from behind. Both use the swept path, not a single
 * future point, so a fast hazard cannot jump over the turkey unseen. */
function dangerAt(state, x, y) {
  for (const knife of state.knives) {
    if (knife.warn > 0) continue;
    const seconds = 0.5;
    const futureY = knife.y + knife.vy * seconds + 1300 * seconds * seconds;
    const top = Math.min(knife.y, futureY);
    const bottom = Math.max(knife.y, futureY);
    if (Math.abs(knife.x - x) < 42 && bottom > y - 30 && top < y + 30) return true;
  }
  for (const pin of state.pins) {
    const seconds = 1.2;
    const futureX = pin.x + pin.vx * seconds;
    const left = Math.min(pin.x, futureX) - 52;
    const right = Math.max(pin.x, futureX) + 52;
    if (x > left && x < right && Math.abs(pin.y - y) < 32) return true;
  }
  return false;
}

/** The skilled pilot: run right, dodge, hide from the wave, eat crumbs. */
function skilledPilot(state) {
  const turkey = state.turkey;
  const blast = state.blast;
  const farmer = state.farmer;
  let moveX = 1;
  let moveY = 0;
  let urgent = false;
  // The dodge vector, when a knife or pin is about to land on the turkey.
  let dodgeX = 0;
  let dodgeY = 0;
  let dodging = false;

  // 1. An oven wave is sweeping: get out of its band, up or down. A turkey
  // tucked into a hiding spot is safe from the wave, so it stays put.
  if (!turkey.hidden && (blast.phase === 'sweep' || blast.phase === 'warn')) {
    const inBand = Math.abs(turkey.y - blast.bandY) < BLAST.bandHeight / 2 + 24;
    const waveNear = blast.phase === 'warn' || turkey.x > blast.bandX - 260;
    if (inBand && waveNear) {
      moveY = turkey.y < blast.bandY ? -1 : 1;
      moveX = 0.2;
      urgent = true;
    }
  }
  // 2. A knife or pin is about to be where we are: sidestep.
  if (dangerAt(state, turkey.x, turkey.y)) {
    if (!dangerAt(state, turkey.x, turkey.y - 46)) dodgeY = -1;
    else if (!dangerAt(state, turkey.x, turkey.y + 46)) dodgeY = 1;
    else dodgeX = -0.6;
    dodging = true;
    moveX = dodgeX;
    moveY = dodgeY;
    urgent = true;
  }
  // 3. The farmer is chasing: run away — or duck into the nearest hiding
  // spot and wait him out. While hidden, stay put until he gives up and
  // wanders off; leaving while he is still hunting the spot gets the
  // turkey caught on the doorstep.
  if (turkey.hidden) {
    const farmerDistance = Math.hypot(farmer.x - turkey.x, farmer.y - turkey.y);
    if (farmer.mode !== 'patrol' || farmerDistance < 45) {
      if (dodging) return { x: dodgeX, y: dodgeY };
      return { x: 0, y: 0 };
    }
  }
  if (farmer.mode === 'chase') {
    urgent = true;
    const farmerDistance = Math.hypot(farmer.x - turkey.x, farmer.y - turkey.y);
    // Only dive for cover when the chef is dangerously close; otherwise
    // the turkey simply outruns him toward the door.
    let nearestSpot = null;
    let nearestDistance = 130;
    if (farmerDistance < 140) {
      for (const spot of HIDING_SPOTS) {
        const centreX = spot.x + spot.width / 2;
        const centreY = spot.y + spot.height / 2;
        const distance = Math.hypot(centreX - turkey.x, centreY - turkey.y);
        if (distance < nearestDistance) {
          nearestSpot = { x: centreX, y: centreY };
          nearestDistance = distance;
        }
      }
    }
    if (nearestSpot) {
      moveX = nearestSpot.x > turkey.x + 8 ? 0.9 : nearestSpot.x < turkey.x - 8 ? -0.9 : 0;
      moveY = nearestSpot.y > turkey.y + 8 ? 0.9 : nearestSpot.y < turkey.y - 8 ? -0.9 : 0;
    } else if (farmer.x < turkey.x) {
      // The farmer is behind: sprint for the door, veering away from him.
      moveX = 1;
      moveY = turkey.y < farmer.y ? -0.6 : 0.6;
    } else {
      // The farmer is ahead, blocking the door: sprint past him diagonally.
      moveX = 1;
      moveY = turkey.y < farmer.y ? -0.9 : 0.9;
    }
  }
  if (!urgent) {
    // 4. Without the gold key the door is locked: go and fetch it first.
    if (!state.keyCollected) {
      const key = state.pickups.find((pickup) => pickup.kind === 'key');
      if (key) {
        moveX = key.x > turkey.x + 8 ? 1 : key.x < turkey.x - 8 ? -0.5 : 0.2;
        moveY = key.y > turkey.y + 10 ? 0.9 : key.y < turkey.y - 10 ? -0.9 : 0;
      }
    } else {
      // 5. A crumb is close and the way is clear: drift toward it.
      let nearest = null;
      let nearestDistance = 130;
      for (const pickup of state.pickups) {
        const distance = Math.hypot(pickup.x - turkey.x, pickup.y - turkey.y);
        if (distance < nearestDistance) {
          nearest = pickup;
          nearestDistance = distance;
        }
      }
      if (nearest) moveY = nearest.y > turkey.y + 10 ? 0.8 : nearest.y < turkey.y - 10 ? -0.8 : 0;
    }
  }
  // Stay in the room and steer back to the door's lane near the goal.
  if (turkey.y < ROOM.y + 50) moveY = 0.6;
  if (turkey.y > ROOM.y + ROOM.height - 50) moveY = -0.6;
  if (state.keyCollected && turkey.x > OVEN_DOOR_X + 700) {
    moveY = turkey.y < DOOR_MIDDLE_Y - 12 ? 0.8 : turkey.y > DOOR_MIDDLE_Y + 12 ? -0.8 : 0;
  }
  const length = Math.hypot(moveX, moveY) || 1;
  return { x: moveX / length, y: moveY / length };
}

/** The careless pilot: walk straight right, never dodge, never hide. */
function carelessPilot() {
  return { x: 1, y: 0 };
}

// Exported for playtesting harnesses.
export { skilledPilot, carelessPilot };

/**
 * Set `world` to the named scene (title, play, play2 or end; anything else
 * is title) and return the screen to draw over it and the best score.
 */
export function stageScene(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'play2' && name !== 'end') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const pilot = name === 'end' ? carelessPilot : skilledPilot;
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'play2' ? PLAY2_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, pilot(world.state), false);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
