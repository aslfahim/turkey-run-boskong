// Oven Breakout's world: the turkey, the farmer-chef, the oven's heat
// waves, falling carving knives, rolling pins, boiling-pot splashes and
// the crumbs and gravy boats worth collecting. Everything advances in
// fixed 1/60 s steps from a seeded random source, so the same seed always
// plays the same kitchen.

import {
  BLAST,
  COUNTERS,
  DOOR,
  DOOR_MIDDLE_Y,
  FARMER,
  FRIDGE,
  HEAT,
  HIDING_SPOTS,
  LIVES,
  OVEN,
  OVEN_DOOR_X,
  PIXELS_PER_METRE,
  POTS,
  ROOM,
  SCORE,
  SPAWNS,
  START,
  STOVE,
  TOTAL_DISTANCE_M,
  TURKEY,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_SPOTTED = 16;
export const EVENT_BLAST = 32;

export const KIND_KNIFE = 'knife';
export const KIND_PIN = 'pin';
export const KIND_CRUMB = 'crumb';
export const KIND_GRAVY = 'gravy';
export const KIND_KEY = 'key';

const FARMER_PATROL = 'patrol';
const FARMER_CHASE = 'chase';
const FARMER_SEARCH = 'search';

// Waypoints the farmer walks while nobody is in sight.
const PATROL_POINTS = [
  { x: 420, y: 180 },
  { x: 700, y: 480 },
  { x: 420, y: 480 },
  { x: 760, y: 170 },
  { x: 300, y: 250 },
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function insideRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function pointInHiding(x, y) {
  for (const spot of HIDING_SPOTS) {
    if (insideRect(x, y, spot)) return spot;
  }
  return null;
}

function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** True when the farmer can see the turkey: close, in the open, same room. */
function canSeeFarmer(farmer, turkey) {
  if (turkey.hidden) return false;
  if (turkey.invulnerable > 0) return false;
  return distanceBetween(farmer, turkey) <= FARMER.sightRange;
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    lives: LIVES,
    heat: 0,
    // Metres still to run to the back door.
    distanceLeft: TOTAL_DISTANCE_M,
    bestDistance: 0,
    over: false,
    escaped: false,
    reason: '',
    turkey: { x: START.x, y: START.y, hidden: false, invulnerable: 0, moving: false, faceX: 1, gobble: 0 },
    farmer: {
      x: 700, y: 480, mode: FARMER_PATROL, patrolIndex: 0,
      lastSeen: { x: START.x, y: START.y }, loseSight: 0, searchTime: 0, spottedFlash: 0,
    },
    blast: { timer: 2.2, phase: 'idle', bandY: 300, bandX: OVEN_DOOR_X, warned: false },
    knives: [],
    pins: [],
    splashes: [],
    pickups: [],
    spawnKnife: 1.2,
    spawnPin: 2.0,
    spawnCrumb: 0.8,
    spawnGravy: 9,
    splashTimers: POTS.map(() => random.range(1.5, 3.5)),
    crumbsEaten: 0,
    gravyEaten: 0,
    hitsTaken: 0,
    keyCollected: false,
    doorLockedFlash: 0,
  };

  // The gold key that unlocks the back door: one per run, hidden somewhere
  // in the middle of the kitchen so the turkey must cross the room first —
  // and never on the straight y=300 dash lane, so a careless runner who
  // just sprints right never stumbles onto it.
  function spawnKey() {
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      x = random.range(360, 720);
      y = random.chance(0.5)
        ? random.range(ROOM.y + 110, 240)
        : random.range(380, ROOM.y + ROOM.height - 110);
      if (!pointInHiding(x, y)) break;
    }
    state.pickups.push({ kind: KIND_KEY, x, y, active: true, bob: 0 });
  }
  spawnKey();

  function progress() {
    return clamp(1 - state.distanceLeft / TOTAL_DISTANCE_M, 0, 1);
  }

  function spawnKnife() {
    const x = random.range(ROOM.x + 40, ROOM.x + ROOM.width - 40);
    state.knives.push({ kind: KIND_KNIFE, x, y: ROOM.y - 30, vy: 0, warn: 0.55, width: 14, height: 44, active: true });
  }

  function spawnPin() {
    const fromLeft = random.chance(0.5);
    const y = random.range(ROOM.y + 90, ROOM.y + ROOM.height - 60);
    state.pins.push({
      kind: KIND_PIN,
      x: fromLeft ? ROOM.x - 50 : ROOM.x + ROOM.width + 50,
      y,
      vx: (fromLeft ? 1 : -1) * random.range(230, 300),
      width: 56,
      height: 18,
      active: true,
      spin: 0,
    });
  }

  function spawnCrumb() {
    const x = random.range(ROOM.x + 60, ROOM.x + ROOM.width - 90);
    const y = random.range(ROOM.y + 60, ROOM.y + ROOM.height - 50);
    if (pointInHiding(x, y)) return;
    state.pickups.push({ kind: KIND_CRUMB, x, y, active: true, bob: random.range(0, 6) });
  }

  function spawnGravy() {
    const x = random.range(ROOM.x + 90, ROOM.x + ROOM.width - 120);
    const y = random.range(ROOM.y + 90, ROOM.y + ROOM.height - 80);
    if (pointInHiding(x, y)) return;
    state.pickups.push({ kind: KIND_GRAVY, x, y, active: true, bob: 0 });
  }

  function spawnSplash(potIndex) {
    const pot = POTS[potIndex];
    const count = 5;
    for (let index = 0; index < count; index += 1) {
      const angle = random.range(0, Math.PI * 2);
      const speed = random.range(40, 130);
      state.splashes.push({
        x: pot.x, y: pot.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
        ttl: random.range(0.5, 0.9), radius: random.range(4, 7), active: true,
      });
    }
  }

  function hurtTurkey(cause) {
    if (state.turkey.invulnerable > 0 || state.over) return EVENT_HIT;
    state.lives -= 1;
    state.hitsTaken += 1;
    state.heat = Math.min(state.heat, 40);
    state.turkey.invulnerable = TURKEY.invulnerableSeconds;
    if (state.lives <= 0) {
      state.over = true;
      state.escaped = false;
      state.reason = cause === 'farmer' ? 'caught' : cause === 'knife' ? 'sliced' : 'flattened';
      return EVENT_HIT | EVENT_OVER;
    }
    state.turkey.x = START.x;
    state.turkey.y = START.y;
    return EVENT_HIT;
  }

  function updateBlast(dt) {
    const blast = state.blast;
    if (blast.phase === 'idle') {
      blast.timer -= dt;
      if (blast.timer <= 0) {
        blast.phase = 'warn';
        blast.timer = BLAST.warnSeconds;
        blast.bandY = random.range(ROOM.y + 90, ROOM.y + ROOM.height - 90);
        blast.bandX = OVEN_DOOR_X;
        blast.warned = true;
        return EVENT_BLAST;
      }
      return 0;
    }
    if (blast.phase === 'warn') {
      blast.timer -= dt;
      if (blast.timer <= 0) {
        blast.phase = 'sweep';
        blast.timer = BLAST.sweepSeconds;
        return EVENT_BLAST;
      }
      return 0;
    }
    // Sweeping: the hot band races from the oven door to the right wall.
    blast.bandX += BLAST.speed * dt;
    blast.timer -= dt;
    if (blast.timer <= 0 || blast.bandX > ROOM.x + ROOM.width) {
      blast.phase = 'idle';
      blast.timer = BLAST.cycleSeconds * (1 - progress() * 0.25);
    }
    return 0;
  }

  function blastHitsTurkey() {
    const blast = state.blast;
    if (blast.phase !== 'sweep') return false;
    if (state.turkey.hidden) return false;
    const turkey = state.turkey;
    const inBandY = Math.abs(turkey.y - blast.bandY) < BLAST.bandHeight / 2;
    const inBandX = turkey.x > blast.bandX - 70 && turkey.x < blast.bandX + 40;
    return inBandY && inBandX;
  }

  function nearStove() {
    const turkey = state.turkey;
    return turkey.y < STOVE.y + STOVE.height + 26 && turkey.x > STOVE.x - 20 && turkey.x < STOVE.x + STOVE.width + 20;
  }

  function updateFarmer(dt, events) {
    const farmer = state.farmer;
    const turkey = state.turkey;
    const sees = canSeeFarmer(farmer, turkey);
    if (sees) {
      farmer.lastSeen = { x: turkey.x, y: turkey.y };
      farmer.loseSight = 0;
      if (farmer.mode !== FARMER_CHASE) {
        farmer.mode = FARMER_CHASE;
        farmer.spottedFlash = 0.9;
        events.value |= EVENT_SPOTTED;
      }
    } else if (farmer.mode === FARMER_CHASE) {
      farmer.loseSight += dt;
      if (farmer.loseSight >= FARMER.loseSightSeconds) {
        farmer.mode = FARMER_SEARCH;
        farmer.searchTime = 0;
      }
    }
    if (farmer.spottedFlash > 0) farmer.spottedFlash -= dt;

    let target = null;
    let speed = FARMER.patrolSpeed;
    if (farmer.mode === FARMER_CHASE) {
      target = { x: turkey.x, y: turkey.y };
      speed = FARMER.chaseSpeed;
    } else if (farmer.mode === FARMER_SEARCH) {
      target = farmer.lastSeen;
      speed = FARMER.searchSpeed;
      farmer.searchTime += dt;
      if (distanceBetween(farmer, target) < 24 || farmer.searchTime > 4) {
        farmer.mode = FARMER_PATROL;
      }
    } else {
      target = PATROL_POINTS[farmer.patrolIndex];
      if (distanceBetween(farmer, target) < 26) {
        farmer.patrolIndex = (farmer.patrolIndex + 1) % PATROL_POINTS.length;
        target = PATROL_POINTS[farmer.patrolIndex];
      }
    }
    const dx = target.x - farmer.x;
    const dy = target.y - farmer.y;
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      farmer.x += (dx / length) * speed * dt;
      farmer.y += (dy / length) * speed * dt;
    }
    farmer.x = clamp(farmer.x, ROOM.x + FARMER.radius, ROOM.x + ROOM.width - FARMER.radius);
    farmer.y = clamp(farmer.y, ROOM.y + FARMER.radius, ROOM.y + ROOM.height - FARMER.radius);
  }

  function updateTurkey(dt, move) {
    const turkey = state.turkey;
    const speed = TURKEY.speed;
    const length = Math.hypot(move.x, move.y);
    turkey.moving = length > 0.05;
    if (turkey.moving) {
      turkey.x += (move.x / length) * speed * dt;
      turkey.y += (move.y / length) * speed * dt;
      if (Math.abs(move.x) > 0.2) turkey.faceX = move.x > 0 ? 1 : -1;
    }
    // The oven and stove block the turkey; the fridge and counters are
    // hiding spots, so the turkey slips behind / under them instead.
    const blockers = [OVEN, STOVE];
    for (const rect of blockers) {
      const radius = TURKEY.radius - 4;
      const nearestX = clamp(turkey.x, rect.x, rect.x + rect.width);
      const nearestY = clamp(turkey.y, rect.y, rect.y + rect.height);
      const dx = turkey.x - nearestX;
      const dy = turkey.y - nearestY;
      const dist = Math.hypot(dx, dy);
      if (dist < radius && dist > 0.001) {
        turkey.x = nearestX + (dx / dist) * radius;
        turkey.y = nearestY + (dy / dist) * radius;
      } else if (dist <= 0.001) {
        turkey.y = rect.y - radius;
      }
    }
    turkey.x = clamp(turkey.x, ROOM.x + TURKEY.radius, ROOM.x + ROOM.width - TURKEY.radius);
    turkey.y = clamp(turkey.y, ROOM.y + TURKEY.radius, ROOM.y + ROOM.height - TURKEY.radius);
    turkey.hidden = pointInHiding(turkey.x, turkey.y) !== null;
    if (turkey.invulnerable > 0) turkey.invulnerable -= dt;
    if (turkey.gobble > 0) turkey.gobble -= dt;

    // Distance to the back door shrinks as the turkey runs right.
    const metres = clamp((DOOR.x - turkey.x) / PIXELS_PER_METRE, 0, TOTAL_DISTANCE_M);
    if (metres < state.distanceLeft) {
      const gained = state.distanceLeft - metres;
      // Keep the score fractional while running: rounding each tiny
      // per-step gain to whole points would throw almost all of it away.
      state.score += gained * SCORE.metre;
      state.distanceLeft = metres;
      state.bestDistance = Math.max(state.bestDistance, TOTAL_DISTANCE_M - metres);
    }
    // Reaching the green door, in its doorway, is the escape — but only
    // with the gold key. Without it the door is locked and flashes a warning.
    if (turkey.x > DOOR.x - 26 && Math.abs(turkey.y - DOOR_MIDDLE_Y) < DOOR.height / 2 - 6) {
      if (state.keyCollected) {
        state.over = true;
        state.escaped = true;
        state.reason = 'escaped';
        state.score += SCORE.escapeBonus;
      } else {
        state.doorLockedFlash = 1.2;
      }
    }
    if (state.doorLockedFlash > 0) state.doorLockedFlash -= dt;
  }

  function updateHazards(dt, events) {
    const p = progress();
    state.spawnKnife -= dt;
    if (state.spawnKnife <= 0) {
      spawnKnife();
      state.spawnKnife = (SPAWNS.knifeEvery + (SPAWNS.knifeEveryLate - SPAWNS.knifeEvery) * p) * random.range(0.85, 1.2);
    }
    state.spawnPin -= dt;
    if (state.spawnPin <= 0) {
      spawnPin();
      state.spawnPin = (SPAWNS.pinEvery + (SPAWNS.pinEveryLate - SPAWNS.pinEvery) * p) * random.range(0.85, 1.2);
    }
    state.spawnCrumb -= dt;
    if (state.spawnCrumb <= 0) {
      spawnCrumb();
      state.spawnCrumb = SPAWNS.crumbEvery * random.range(0.8, 1.3);
    }
    state.spawnGravy -= dt;
    if (state.spawnGravy <= 0) {
      spawnGravy();
      state.spawnGravy = SPAWNS.gravyEvery * random.range(0.9, 1.2);
    }
    for (let index = 0; index < state.splashTimers.length; index += 1) {
      state.splashTimers[index] -= dt;
      if (state.splashTimers[index] <= 0) {
        spawnSplash(index);
        state.splashTimers[index] = SPAWNS.splashEvery * random.range(0.8, 1.3);
      }
    }

    const turkey = state.turkey;
    for (const knife of state.knives) {
      if (!knife.active) continue;
      if (knife.warn > 0) {
        knife.warn -= dt;
      } else {
        knife.vy = Math.min(knife.vy + 2600 * dt, 720);
        knife.y += knife.vy * dt;
      }
      if (knife.y > ROOM.y + ROOM.height + 60) knife.active = false;
      // A hidden turkey is tucked under furniture: knives cannot reach it.
      if (knife.warn <= 0 && turkey.invulnerable <= 0 && !turkey.hidden && !state.over) {
        const overlapX = Math.abs(knife.x - turkey.x) < TURKEY.radius + knife.width / 2;
        const overlapY = knife.y + knife.height > turkey.y - TURKEY.radius && knife.y < turkey.y + TURKEY.radius;
        if (overlapX && overlapY) {
          knife.active = false;
          events.value |= hurtTurkey('knife');
        }
      }
    }
    for (const pin of state.pins) {
      if (!pin.active) continue;
      pin.x += pin.vx * dt;
      pin.spin += dt * 9;
      if (pin.x < ROOM.x - 90 || pin.x > ROOM.x + ROOM.width + 90) pin.active = false;
      // A hidden turkey is tucked under furniture: pins roll straight past.
      if (turkey.invulnerable <= 0 && !turkey.hidden && !state.over) {
        const overlapX = Math.abs(pin.x - turkey.x) < TURKEY.radius + pin.width / 2 - 6;
        const overlapY = Math.abs(pin.y - turkey.y) < TURKEY.radius + pin.height / 2 - 2;
        if (overlapX && overlapY) {
          pin.active = false;
          events.value |= hurtTurkey('pin');
        }
      }
    }
    for (const splash of state.splashes) {
      if (!splash.active) continue;
      splash.ttl -= dt;
      splash.vy += 320 * dt;
      splash.x += splash.vx * dt;
      splash.y += splash.vy * dt;
      if (splash.ttl <= 0) splash.active = false;
      if (splash.active && !turkey.hidden && Math.hypot(splash.x - turkey.x, splash.y - turkey.y) < TURKEY.radius + splash.radius) {
        splash.active = false;
        state.heat = Math.min(HEAT.max, state.heat + HEAT.splash);
      }
    }
    state.knives = state.knives.filter((item) => item.active);
    state.pins = state.pins.filter((item) => item.active);
    state.splashes = state.splashes.filter((item) => item.active);
  }

  function updatePickups(dt, events) {
    const turkey = state.turkey;
    for (const pickup of state.pickups) {
      if (!pickup.active) continue;
      pickup.bob += dt;
      if (!state.over && Math.hypot(pickup.x - turkey.x, pickup.y - turkey.y) < TURKEY.radius + 16) {
        pickup.active = false;
        if (pickup.kind === KIND_CRUMB) {
          state.score += SCORE.breadcrumb;
          state.crumbsEaten += 1;
        } else if (pickup.kind === KIND_KEY) {
          state.score += SCORE.doorKey;
          state.keyCollected = true;
        } else {
          state.score += SCORE.gravyBoat;
          state.gravyEaten += 1;
          state.heat = Math.max(0, state.heat - HEAT.gravyCooling);
        }
        turkey.gobble = 0.35;
        events.value |= EVENT_PICKUP;
      }
    }
    state.pickups = state.pickups.filter((item) => item.active);
  }

  function updateHeat(dt) {
    const turkey = state.turkey;
    if (turkey.hidden) {
      state.heat = Math.max(0, state.heat - HEAT.coolPerSecond * 2 * dt);
      return;
    }
    let heating = 0;
    if (blastHitsTurkey()) heating += HEAT.wavePerSecond;
    if (nearStove()) heating += HEAT.stovePerSecond;
    if (heating > 0) state.heat = Math.min(HEAT.max, state.heat + heating * dt);
    else state.heat = Math.max(0, state.heat - HEAT.coolPerSecond * dt);
    if (state.heat >= HEAT.max) {
      state.heat = 40;
      // The turkey is cooked by the heat: same as a hit, but no respawn
      // position change is needed beyond what hurtTurkey already does.
      state.lives -= 1;
      state.hitsTaken += 1;
      state.turkey.invulnerable = TURKEY.invulnerableSeconds;
      if (state.lives <= 0) {
        state.over = true;
        state.escaped = false;
        state.reason = 'cooked';
      } else {
        state.turkey.x = START.x;
        state.turkey.y = START.y;
      }
    }
  }

  function reset() {
    const fresh = createWorld(random);
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh.state);
  }

  /** Advance the world one fixed step. `move` is a normalized {x, y}. */
  function step(dt, move, ambient) {
    const events = { value: 0 };
    state.time += dt;
    if (ambient) {
      // Title-screen background life: the oven warms up and the farmer
      // patrols while the turkey waits by the oven.
      events.value |= updateBlast(dt);
      updateFarmer(dt, events);
      updateHazards(dt, events);
      return events.value;
    }
    if (state.over) return 0;
    updateTurkey(dt, move);
    if (state.over) return EVENT_OVER | (state.escaped ? EVENT_ESCAPED : 0);
    updateFarmer(dt, events);
    events.value |= updateBlast(dt);
    updateHazards(dt, events);
    updatePickups(dt, events);
    updateHeat(dt);
    // The farmer catching the turkey ends the run (or costs a life) —
    // but a hidden turkey cannot be caught: the farmer walks to where he
    // last saw it and finds nobody there.
    if (!state.over && state.turkey.invulnerable <= 0 && !state.turkey.hidden) {
      const farmer = state.farmer;
      if (distanceBetween(farmer, state.turkey) < FARMER.catchRadius + TURKEY.radius - 8) {
        events.value |= hurtTurkey('farmer');
      }
    }
    if (state.over) events.value |= EVENT_OVER;
    return events.value;
  }

  return { state, step, reset };
}
