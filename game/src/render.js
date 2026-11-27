// Oven Breakout's renderer: one 2D canvas, everything drawn by hand —
// the tiled kitchen floor, the oven, stove, fridge and counters, the
// turkey and the farmer-chef, the hazards, the pickups, the HUD and the
// title, pause and end screens. No images, no fonts from the network.

import {
  BLAST,
  COUNTERS,
  DOOR,
  FARMER,
  FRIDGE,
  HEAT,
  OVEN,
  OVEN_DOOR_X,
  PALETTE,
  POTS,
  ROOM,
  STOVE,
  TOTAL_DISTANCE_M,
  TURKEY,
  VIEW,
} from './config.js';
import { KIND_CRUMB, KIND_GRAVY, KIND_KEY, KIND_KNIFE, KIND_PIN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function drawFloor(ctx) {
  const tile = 48;
  for (let y = ROOM.y; y < ROOM.y + ROOM.height; y += tile) {
    for (let x = ROOM.x; x < ROOM.x + ROOM.width; x += tile) {
      const even = ((x - ROOM.x) / tile + (y - ROOM.y) / tile) % 2 === 0;
      ctx.fillStyle = even ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(x, y, tile, tile);
    }
  }
  ctx.strokeStyle = PALETTE.floorLine;
  ctx.lineWidth = 1;
  for (let y = ROOM.y; y <= ROOM.y + ROOM.height; y += tile) {
    ctx.beginPath();
    ctx.moveTo(ROOM.x, y);
    ctx.lineTo(ROOM.x + ROOM.width, y);
    ctx.stroke();
  }
  for (let x = ROOM.x; x <= ROOM.x + ROOM.width; x += tile) {
    ctx.beginPath();
    ctx.moveTo(x, ROOM.y);
    ctx.lineTo(x, ROOM.y + ROOM.height);
    ctx.stroke();
  }
  // Warm rug by the back door, showing the way out.
  ctx.fillStyle = '#b8543f';
  ctx.fillRect(DOOR.x - 150, DOOR.y - 8, 150, DOOR.height + 16);
  ctx.strokeStyle = '#8a3a2c';
  ctx.lineWidth = 3;
  ctx.strokeRect(DOOR.x - 150, DOOR.y - 8, 150, DOOR.height + 16);
}

function drawWalls(ctx, state) {
  ctx.fillStyle = PALETTE.wallTop;
  ctx.fillRect(0, 0, VIEW.width, ROOM.y);
  ctx.fillStyle = PALETTE.wall;
  ctx.fillRect(0, ROOM.y + ROOM.height, VIEW.width, VIEW.height - ROOM.y - ROOM.height);
  ctx.fillStyle = PALETTE.wall;
  ctx.fillRect(0, 0, ROOM.x, VIEW.height);
  ctx.fillStyle = PALETTE.wall;
  ctx.fillRect(ROOM.x + ROOM.width, 0, VIEW.width - ROOM.x - ROOM.width, VIEW.height);
  void state;
}

function drawOven(ctx, state) {
  const blast = state.blast;
  const glowing = blast.phase === 'warn' || blast.phase === 'sweep';
  ctx.fillStyle = PALETTE.oven;
  roundRect(ctx, OVEN.x, OVEN.y, OVEN.width, OVEN.height, 10);
  ctx.fill();
  ctx.fillStyle = glowing ? PALETTE.ovenGlow : PALETTE.ovenDoor;
  roundRect(ctx, OVEN.x + 8, OVEN.y + 26, OVEN.width - 16, OVEN.height - 52, 6);
  ctx.fill();
  ctx.fillStyle = '#22222a';
  ctx.fillRect(OVEN.x + 16, OVEN.y + 10, OVEN.width - 32, 8);
  // Oven window: a roasting pan silhouette when it glows.
  if (glowing) {
    ctx.fillStyle = 'rgba(255, 190, 80, 0.85)';
    ellipse(ctx, OVEN.x + OVEN.width / 2, OVEN.y + OVEN.height / 2 + 6, 22, 12);
    ctx.fillStyle = '#5a3a1a';
    ellipse(ctx, OVEN.x + OVEN.width / 2, OVEN.y + OVEN.height / 2 + 2, 14, 7);
  }
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OVEN', OVEN.x + OVEN.width / 2, OVEN.y + OVEN.height - 8);
  // The heat wave, sweeping right from the oven door.
  if (blast.phase === 'warn') {
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 14);
    ctx.fillStyle = `rgba(255, 122, 26, ${0.25 + 0.35 * pulse})`;
    ctx.fillRect(OVEN_DOOR_X, blast.bandY - BLAST.bandHeight / 2, 60, BLAST.bandHeight);
    ctx.fillStyle = PALETTE.red;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('⚠ HEAT WAVE COMING — HIDE!', OVEN_DOOR_X + 70, blast.bandY);
  }
  if (blast.phase === 'sweep') {
    const gradient = ctx.createLinearGradient(blast.bandX - 70, 0, blast.bandX + 40, 0);
    gradient.addColorStop(0, 'rgba(255, 122, 26, 0)');
    gradient.addColorStop(0.6, 'rgba(255, 122, 26, 0.55)');
    gradient.addColorStop(1, 'rgba(255, 60, 10, 0.75)');
    ctx.fillStyle = gradient;
    ctx.fillRect(blast.bandX - 70, blast.bandY - BLAST.bandHeight / 2, 110, BLAST.bandHeight);
  }
}

function drawStove(ctx, state) {
  ctx.fillStyle = PALETTE.stove;
  roundRect(ctx, STOVE.x, STOVE.y, STOVE.width, STOVE.height, 8);
  ctx.fill();
  for (const pot of POTS) {
    const bubbling = 2 + Math.sin(state.time * 9 + pot.x) * 1.5;
    ctx.fillStyle = PALETTE.pot;
    ellipse(ctx, pot.x, pot.y, 26, 18);
    ctx.fill();
    ctx.fillStyle = '#c96a1e';
    ellipse(ctx, pot.x, pot.y - 2, 20, 12);
    ctx.fill();
    ctx.fillStyle = '#e8a34a';
    ellipse(ctx, pot.x - 4, pot.y - 4 + bubbling * 0.4, 5, 3.5);
    ctx.fill();
    ellipse(ctx, pot.x + 7, pot.y - 3 - bubbling * 0.4, 4, 3);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STOVE — HOT!', STOVE.x + STOVE.width / 2, STOVE.y + STOVE.height - 6);
}

function drawFridge(ctx) {
  ctx.fillStyle = PALETTE.fridge;
  roundRect(ctx, FRIDGE.x, FRIDGE.y, FRIDGE.width, FRIDGE.height, 8);
  ctx.fill();
  ctx.strokeStyle = '#8fa8b0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(FRIDGE.x, FRIDGE.y + 44);
  ctx.lineTo(FRIDGE.x + FRIDGE.width, FRIDGE.y + 44);
  ctx.stroke();
  ctx.fillStyle = '#5a7a85';
  ctx.fillRect(FRIDGE.x + FRIDGE.width - 14, FRIDGE.y + 12, 6, 22);
  ctx.fillRect(FRIDGE.x + FRIDGE.width - 14, FRIDGE.y + 56, 6, 22);
  ctx.fillStyle = '#d94f3d';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HIDE', FRIDGE.x + FRIDGE.width / 2, FRIDGE.y + FRIDGE.height - 10);
}

function drawCounters(ctx) {
  for (const counter of COUNTERS) {
    ctx.fillStyle = PALETTE.counter;
    roundRect(ctx, counter.x, counter.y, counter.width, counter.height, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.counterTop;
    roundRect(ctx, counter.x + 4, counter.y + 4, counter.width - 8, counter.height - 18, 6);
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${counter.label} — HIDE`, counter.x + counter.width / 2, counter.y + counter.height - 5);
  }
}

function drawDoor(ctx, state) {
  const glow = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.fillStyle = PALETTE.door;
  ctx.fillRect(DOOR.x, DOOR.y, DOOR.width, DOOR.height);
  ctx.strokeStyle = `rgba(126, 212, 145, ${glow})`;
  ctx.lineWidth = 4;
  ctx.strokeRect(DOOR.x, DOOR.y, DOOR.width, DOOR.height);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(DOOR.x + DOOR.width / 2, DOOR.y + DOOR.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('BACK DOOR →', 0, 4);
  ctx.restore();
  ctx.fillStyle = PALETTE.doorGlow;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('EXIT', DOOR.x - 8, DOOR.y + 16);
}

function drawTurkey(ctx, state) {
  const turkey = state.turkey;
  if (turkey.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0) return;
  const bob = turkey.moving ? Math.sin(state.time * 16) * 2 : Math.sin(state.time * 3) * 1;
  const x = turkey.x;
  const y = turkey.y + bob;
  const dir = turkey.faceX;
  ctx.save();
  ctx.translate(x, y);
  // Tail feathers, fanned behind.
  ctx.fillStyle = PALETTE.turkeyDark;
  for (let index = -2; index <= 2; index += 1) {
    ctx.save();
    ctx.rotate(-dir * (index * 0.45) - (dir > 0 ? Math.PI : 0) + (dir > 0 ? 0.3 : -0.3));
    ellipse(ctx, -dir * 20, 0, 16, 6);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = PALETTE.turkeyBody;
  ellipse(ctx, 0, 0, 20, 15);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ellipse(ctx, -3, -5, 12, 7);
  ctx.fill();
  // Head and beak, facing the run direction.
  ctx.fillStyle = PALETTE.turkeyHead;
  ellipse(ctx, dir * 16, -14, 9, 9);
  ctx.fill();
  ctx.fillStyle = '#d94f3d';
  ellipse(ctx, dir * 16, -6, 3, 5);
  ctx.fill();
  ctx.fillStyle = '#f2b705';
  ctx.beginPath();
  ctx.moveTo(dir * 24, -15);
  ctx.lineTo(dir * 31, -12);
  ctx.lineTo(dir * 24, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ellipse(ctx, dir * 19, -17, 1.8, 1.8);
  ctx.fill();
  // Gobble puff when a pickup is eaten.
  if (turkey.gobble > 0) {
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOBBLE!', 0, -32);
  }
  // Legs, scrambling while moving.
  ctx.strokeStyle = '#f2b705';
  ctx.lineWidth = 2.5;
  const legSwing = turkey.moving ? Math.sin(state.time * 18) * 5 : 0;
  ctx.beginPath();
  ctx.moveTo(-6, 13);
  ctx.lineTo(-6 + legSwing, 20);
  ctx.moveTo(6, 13);
  ctx.lineTo(6 - legSwing, 20);
  ctx.stroke();
  ctx.restore();
  // "HIDDEN" tag while tucked behind the fridge or under a counter.
  if (turkey.hidden) {
    ctx.fillStyle = 'rgba(40, 24, 10, 0.8)';
    roundRect(ctx, turkey.x - 34, turkey.y - 46, 68, 18, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.doorGlow;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIDDEN', turkey.x, turkey.y - 33);
  }
}

function drawFarmer(ctx, state) {
  const farmer = state.farmer;
  const chasing = farmer.mode === 'chase';
  const bob = Math.sin(state.time * (chasing ? 14 : 6)) * 1.5;
  const x = farmer.x;
  const y = farmer.y + bob;
  // Sight range, faint, only while chasing.
  if (chasing) {
    ctx.fillStyle = 'rgba(192, 57, 43, 0.10)';
    ellipse(ctx, x, y, FARMER.sightRange, FARMER.sightRange * 0.7);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  // Legs.
  ctx.strokeStyle = '#2c3e50';
  ctx.lineWidth = 4;
  const legSwing = Math.sin(state.time * (chasing ? 16 : 8)) * 6;
  ctx.beginPath();
  ctx.moveTo(-7, 12);
  ctx.lineTo(-7 + legSwing, 22);
  ctx.moveTo(7, 12);
  ctx.lineTo(7 - legSwing, 22);
  ctx.stroke();
  // Body: blue shirt, white apron.
  ctx.fillStyle = PALETTE.farmerShirt;
  roundRect(ctx, -16, -12, 32, 28, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.farmerApron;
  roundRect(ctx, -11, -4, 22, 20, 5);
  ctx.fill();
  // Head and tall chef hat.
  ctx.fillStyle = PALETTE.farmerSkin;
  ellipse(ctx, 0, -20, 11, 11);
  ctx.fill();
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(-11, -28, 22, 4);
  ctx.fillStyle = PALETTE.farmerHat;
  roundRect(ctx, -13, -44, 26, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ellipse(ctx, -4, -21, 1.6, 1.6);
  ctx.fill();
  ellipse(ctx, 4, -21, 1.6, 1.6);
  ctx.fill();
  // Rolling pin in hand, raised while chasing.
  ctx.save();
  ctx.translate(20, chasing ? -12 : 2);
  ctx.rotate(chasing ? -0.7 : 0.5);
  ctx.fillStyle = PALETTE.pin;
  roundRect(ctx, -16, -4, 32, 8, 4);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  // "SPOTTED!" shout while chasing, and a search "?" while hunting.
  if (farmer.mode === 'chase') {
    ctx.fillStyle = PALETTE.red;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPOTTED!', x, y - 56);
  } else if (farmer.mode === 'search') {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', x, y - 52);
  }
  // Name tag.
  ctx.fillStyle = 'rgba(40, 24, 10, 0.75)';
  roundRect(ctx, x - 42, y + 28, 84, 16, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CHEF GIDEON', x, y + 40);
}

function drawHazards(ctx, state) {
  for (const knife of state.knives) {
    if (knife.warn > 0) {
      // Telegraph: a flashing warning patch on the floor first.
      const pulse = 0.4 + 0.4 * Math.sin(state.time * 20);
      ctx.fillStyle = `rgba(192, 57, 43, ${pulse})`;
      ellipse(ctx, knife.x, ROOM.y + ROOM.height - 14, 26, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.red;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', knife.x, knife.y + 40);
      continue;
    }
    ctx.save();
    ctx.translate(knife.x, knife.y);
    ctx.fillStyle = PALETTE.knife;
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(-6, -8);
    ctx.lineTo(0, -22);
    ctx.lineTo(6, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(-4, 20, 8, 10);
    ctx.restore();
  }
  for (const pin of state.pins) {
    ctx.save();
    ctx.translate(pin.x, pin.y);
    ctx.rotate(pin.spin);
    ctx.fillStyle = PALETTE.pin;
    roundRect(ctx, -28, -9, 56, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#8a5f33';
    ctx.fillRect(-34, -6, 8, 12);
    ctx.fillRect(26, -6, 8, 12);
    ctx.restore();
  }
  for (const splash of state.splashes) {
    ctx.fillStyle = 'rgba(201, 106, 30, 0.9)';
    ellipse(ctx, splash.x, splash.y, splash.radius, splash.radius);
    ctx.fill();
  }
}

function drawPickups(ctx, state) {
  for (const pickup of state.pickups) {
    const bob = Math.sin(pickup.bob * 3) * 2;
    if (pickup.kind === KIND_CRUMB) {
      ctx.fillStyle = PALETTE.crumb;
      ellipse(ctx, pickup.x, pickup.y + bob, 7, 5);
      ctx.fill();
      ctx.fillStyle = '#c98a4b';
      ellipse(ctx, pickup.x - 2, pickup.y + bob - 2, 3, 2);
      ctx.fill();
    } else if (pickup.kind === KIND_GRAVY) {
      ctx.fillStyle = '#e8e0d0';
      ellipse(ctx, pickup.x, pickup.y + bob, 14, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.gravy;
      ellipse(ctx, pickup.x, pickup.y + bob - 1, 10, 5);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+50', pickup.x, pickup.y + bob - 14);
    } else if (pickup.kind === KIND_KEY) {
      const glow = 0.5 + 0.5 * Math.sin(state.time * 5);
      ctx.fillStyle = `rgba(242, 183, 5, ${0.25 + 0.25 * glow})`;
      ellipse(ctx, pickup.x, pickup.y + bob, 26, 26);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = '#8a6a00';
      ctx.lineWidth = 2;
      ctx.save();
      ctx.translate(pickup.x, pickup.y + bob);
      ctx.rotate(-0.5);
      ellipse(ctx, -6, 0, 8, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(0, -3, 16, 6);
      ctx.fillRect(10, 3, 4, 7);
      ctx.fillRect(16, 3, 4, 7);
      ctx.restore();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DOOR KEY', pickup.x, pickup.y + bob - 30);
    }
  }
}

function drawHud(ctx, state, best) {
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, 12, 8, VIEW.width - 24, 44, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`SCORE ${Math.floor(state.score)}`, 26, 30);
  ctx.fillText(`BEST ${Math.floor(Math.max(best, state.score))}`, 190, 30);
  ctx.fillText(`DISTANCE ${state.distanceLeft.toFixed(1)} m`, 330, 30);
  ctx.fillStyle = state.keyCollected ? PALETTE.gold : 'rgba(255, 243, 214, 0.55)';
  ctx.fillText(state.keyCollected ? 'KEY ✓' : 'KEY ✗', 480, 30);
  ctx.fillStyle = PALETTE.cream;
  // Lives as hearts.
  ctx.fillStyle = PALETTE.red;
  ctx.font = '18px sans-serif';
  let hearts = '';
  for (let index = 0; index < 3; index += 1) hearts += index < state.lives ? '♥ ' : '♡ ';
  ctx.fillText(hearts, 560, 30);
  // Heat meter.
  ctx.fillStyle = '#5a3a1a';
  roundRect(ctx, 660, 18, 150, 20, 10);
  ctx.fill();
  const heatFraction = state.heat / HEAT.max;
  ctx.fillStyle = heatFraction > 0.75 ? PALETTE.red : heatFraction > 0.45 ? '#e67e22' : PALETTE.gold;
  if (heatFraction > 0.01) {
    roundRect(ctx, 662, 20, 146 * heatFraction, 16, 8);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('HEAT', 818, 30);
  // "Spotted" banner while the farmer chases.
  if (state.farmer.mode === 'chase') {
    ctx.fillStyle = 'rgba(192, 57, 43, 0.9)';
    roundRect(ctx, VIEW.width / 2 - 110, 58, 220, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ THE CHEF SEES YOU — HIDE!', VIEW.width / 2, 72);
  }
  // "Locked" banner while the turkey rattles the door without its key.
  if (state.doorLockedFlash > 0) {
    ctx.fillStyle = 'rgba(122, 74, 33, 0.92)';
    roundRect(ctx, VIEW.width / 2 - 150, 58, 300, 26, 13);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔒 LOCKED — FIND THE GOLD KEY!', VIEW.width / 2, 72);
  }
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(30, 16, 6, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.cream;
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('OVEN BREAKOUT', VIEW.width / 2, 170);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('A turkey escape from the farmhouse kitchen', VIEW.width / 2, 212);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '17px sans-serif';
  const lines = [
    'Chef Gideon wants you for Thanksgiving dinner. Run for the BACK DOOR!',
    'The door is locked — grab the GOLD KEY first, then run for the exit.',
    'Move: WASD / arrow keys, or hold the mouse — steer toward the pointer.',
    'Dodge the oven\'s heat waves, falling carving knives and rolling pins.',
    'Hide under counters or behind the fridge to break the chef\'s line of sight.',
    'Grab breadcrumbs (+10) and gravy boats (+50) — gravy also cools you down.',
    'Watch the HEAT meter: fill it and you are cooked. You have 3 lives.',
  ];
  lines.forEach((line, index) => {
    ctx.fillText(line, VIEW.width / 2, 262 + index * 26);
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(242, 183, 5, ${pulse})`;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CLICK OR PRESS SPACE TO RUN', VIEW.width / 2, 452);
  if (best > 0) {
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 492);
  }
  ctx.fillStyle = 'rgba(255, 243, 214, 0.75)';
  ctx.font = '14px sans-serif';
  ctx.fillText('P pauses · M mutes · an original game for make.fun', VIEW.width / 2, 530);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(30, 16, 6, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.cream;
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = '18px sans-serif';
  ctx.fillText('Press P or Space to keep running', VIEW.width / 2, VIEW.height / 2 + 30);
}

function drawOver(ctx, state, best) {
  ctx.fillStyle = 'rgba(30, 16, 6, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  if (state.escaped) {
    ctx.fillStyle = PALETTE.doorGlow;
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('ESCAPED!', VIEW.width / 2, 190);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '22px sans-serif';
    ctx.fillText('You burst out the back door — no Thanksgiving dinner today!', VIEW.width / 2, 238);
  } else {
    const title =
      state.reason === 'cooked' ? 'COOKED!'
      : state.reason === 'caught' ? 'CAUGHT!'
      : state.reason === 'sliced' ? 'SLICED!'
      : 'FLATTENED!';
    ctx.fillStyle = '#e74c3c';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(title, VIEW.width / 2, 190);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '22px sans-serif';
    const line =
      state.reason === 'cooked'
        ? 'The kitchen heat got you. The oven wins this round.'
        : state.reason === 'caught'
          ? 'Chef Gideon caught you. The roasting pan awaits…'
          : state.reason === 'sliced'
            ? 'A carving knife found you. Mind the shadows on the floor.'
            : 'A rolling pin flattened you. They roll faster than they look.';
    ctx.fillText(line, VIEW.width / 2, 238);
  }
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`Score ${Math.floor(state.score)}   ·   Best ${Math.floor(Math.max(best, state.score))}`, VIEW.width / 2, 300);
  ctx.font = '18px sans-serif';
  ctx.fillText(
    `Distance covered ${(TOTAL_DISTANCE_M - state.distanceLeft).toFixed(1)} m · Crumbs ${state.crumbsEaten} · Gravy ${state.gravyEaten} · Hits ${state.hitsTaken}`,
    VIEW.width / 2,
    336,
  );
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(242, 183, 5, ${pulse})`;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CLICK OR PRESS SPACE TO RUN AGAIN', VIEW.width / 2, 410);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = window.devicePixelRatio || 1;
  canvas.width = VIEW.width * scale;
  canvas.height = VIEW.height * scale;
  ctx.scale(scale, scale);

  return {
    draw(state, screen, best) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawFloor(ctx);
      drawWalls(ctx, state);
      drawDoor(ctx, state);
      drawOven(ctx, state);
      drawStove(ctx, state);
      drawFridge(ctx);
      drawCounters(ctx);
      drawPickups(ctx, state);
      drawHazards(ctx, state);
      // The turkey hides under a counter: re-draw that spot's top over it.
      drawTurkey(ctx, state);
      if (state.turkey.hidden) {
        const spot = [FRIDGE, ...COUNTERS].find(
          (rect) => state.turkey.x >= rect.x && state.turkey.x <= rect.x + rect.width
            && state.turkey.y >= rect.y && state.turkey.y <= rect.y + rect.height,
        );
        if (spot) {
          ctx.fillStyle = 'rgba(156, 107, 67, 0.55)';
          roundRect(ctx, spot.x, spot.y, spot.width, spot.height, 8);
          ctx.fill();
        }
      }
      drawFarmer(ctx, state);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, state, best);
      if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
      else if (screen === SCREEN_PAUSED) drawPaused(ctx);
      else if (screen === SCREEN_OVER) drawOver(ctx, state, best);
    },
  };
}
