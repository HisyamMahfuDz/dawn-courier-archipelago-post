// Arcade flight model: throttle, pitch, banked turns, stall, gusts, fuel.
import { clamp, wrapAngle, STALL_SPEED, MAX_SPEED_BASE, WORLD_RADIUS } from './config.js';
import { terrainHeight, onRunway } from './world.js';

export function makePlane(start, upgrades) {
  return {
    x: start.x, y: start.y, z: start.z,
    heading: start.heading, pitch: 0.02, roll: 0,
    speed: 58, throttle: 0.72, verticalSpeed: 0,
    fuel: 100, hull: 100, stalled: false, grounded: false,
    maxSpeed: MAX_SPEED_BASE + upgrades.engine * 9,
    fuelCapacity: 100 * (1 + upgrades.tank * 0.35),
    armor: upgrades.armor,
    gustPhase: Math.random() * 10,
  };
}

export function stepFlight(plane, input, world, dt, elapsed) {
  const events = [];
  // Throttle spools slowly; the engine note follows it.
  plane.throttle = clamp(plane.throttle + input.throttle * dt * 0.55, 0, 1);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);

  // Pitch and roll answer at every speed, softer when slow.
  const authority = clamp(plane.speed / 55, 0.35, 1.15);
  plane.pitch = clamp(plane.pitch + input.pitch * dt * 0.85 * authority, -0.62, 0.58);
  if (!input.pitch) plane.pitch += (0.02 - plane.pitch) * dt * 0.7;
  plane.roll = clamp(plane.roll + input.roll * dt * 2.1 * authority, -1.15, 1.15);
  if (!input.roll) plane.roll += (0 - plane.roll) * dt * 1.6;

  // Banked turn: heading follows roll, tighter when slow.
  plane.heading = wrapAngle(plane.heading + Math.sin(plane.roll) * dt * (34 / Math.max(30, plane.speed)) * 1.9);

  // Energy: throttle pushes, climbing and drag bleed speed.
  const thrust = plane.throttle * plane.maxSpeed;
  const gravityTrade = -Math.sin(plane.pitch) * 26;
  const drag = (plane.speed - 46) * 0.22 + Math.abs(plane.roll) * 3.2;
  plane.speed = clamp(plane.speed + (thrust - plane.speed) * dt * 0.32 + gravityTrade * dt - drag * dt * 0.4, 12, plane.maxSpeed + 34);

  plane.stalled = plane.speed < STALL_SPEED;
  if (plane.stalled) {
    plane.pitch = clamp(plane.pitch - dt * 0.55, -0.62, 0.58); // nose drops
    events.push('stall');
  }

  // Dawn gusts over the strait shove the airframe sideways.
  plane.gustPhase += dt;
  const gust = Math.sin(elapsed * 0.7 + plane.gustPhase) * Math.sin(elapsed * 0.23) * 6.5;
  const windX = gust + 3.2, windZ = Math.cos(elapsed * 0.41) * 2.4;

  const forward = Math.cos(plane.pitch) * plane.speed;
  plane.verticalSpeed = Math.sin(plane.pitch) * plane.speed - (plane.stalled ? 9 : 0);
  plane.x += (Math.sin(plane.heading) * forward + windX) * dt;
  plane.z += (Math.cos(plane.heading) * forward + windZ) * dt;
  plane.y += plane.verticalSpeed * dt;

  // Soft world edge: a gentle headwind turns you back to the islands.
  const dist = Math.hypot(plane.x, plane.z);
  if (dist > WORLD_RADIUS) {
    plane.x *= WORLD_RADIUS / dist;
    plane.z *= WORLD_RADIUS / dist;
    events.push('edge');
  }

  plane.fuel = Math.max(0, plane.fuel - dt * (0.55 + plane.throttle * 1.55) * (100 / plane.fuelCapacity));

  // Ground contact: runway, meadow, hillside or sea.
  const ground = terrainHeight(world, plane.x, plane.z);
  const strip = onRunway(world, plane.x, plane.z);
  const floor = strip.inside ? world.runway.elevation : Math.max(ground, 0);
  if (plane.y <= floor + 3) {
    const sink = -plane.verticalSpeed;
    const damageScale = 1 - plane.armor * 0.22;
    if (strip.inside && sink < 7 && plane.speed < 78 && Math.abs(plane.roll) < 0.35) {
      plane.y = floor + 3; plane.grounded = true;
      plane.speed = Math.max(0, plane.speed - dt * 26);
      plane.pitch += (0 - plane.pitch) * dt * 4;
      plane.roll += (0 - plane.roll) * dt * 4;
      events.push('touchdown');
    } else if (sink < 4.5 && plane.speed < 52 && ground > 2) {
      plane.y = floor + 3; plane.grounded = true;
      plane.hull -= 6 * damageScale;
      plane.speed = Math.max(0, plane.speed - dt * 30);
      events.push('rough-field');
    } else {
      plane.y = floor + 3;
      plane.hull -= (26 + sink * 3.4 + Math.max(0, plane.speed - 55)) * damageScale;
      plane.speed *= 0.32;
      plane.pitch = Math.abs(plane.pitch) * 0.4;
      events.push(ground > 2 ? 'crash-land' : 'crash-sea');
    }
  } else {
    plane.grounded = false;
  }
  if (plane.grounded && plane.throttle > 0.82 && plane.speed > 44) {
    plane.y += dt * 14; plane.grounded = false; events.push('liftoff');
  }
  return { events, gust, windX, windZ };
}

export function ringPass(plane, ring) {
  const dx = plane.x - ring.x, dy = plane.y - ring.y, dz = plane.z - ring.z;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  return { inside: d < ring.radius, centre: d < ring.radius * 0.42, distance: d };
}
