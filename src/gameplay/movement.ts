import { MOVE } from "../config/movement";
import { angDiff, clamp, normAngle } from "./math";

export function minTurnRadius(speed: number = MOVE.baseSpeed, omega: number = MOVE.turnRate): number {
  return speed / omega;
}

export function turnOmega(dashing: boolean, current: number, desired: number): number {
  let omega = dashing ? MOVE.dashTurnRate : MOVE.turnRate;
  if (Math.abs(angDiff(current, desired)) > MOVE.sharpTurnAngle) omega *= MOVE.sharpTurnMul;
  return omega;
}

export function steerHeading(current: number, desired: number, dt: number, omega: number = MOVE.turnRate): number {
  const d = angDiff(current, desired);
  const max = omega * dt;
  return normAngle(current + clamp(d, -max, max));
}

export function mouseAimHeading(headX: number, headY: number, pointerX: number, pointerY: number, deadzone: number = MOVE.mouseDeadzone): number | null {
  const dx = pointerX - headX;
  const dy = pointerY - headY;
  if (dx * dx + dy * dy < deadzone * deadzone) return null;
  return Math.atan2(dy, dx);
}

export function headingFromKeys(keys: Set<string>): number | null {
  let x = 0;
  let y = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
  if (keys.has("KeyW") || keys.has("ArrowUp")) y -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) y += 1;
  if (x === 0 && y === 0) return null;
  return Math.atan2(y, x);
}

export function applyDashEnergy(energy: number, dashing: boolean, dt: number): number {
  if (dashing && energy > 0) return Math.max(0, energy - MOVE.dashCost * dt);
  if (!dashing) return Math.min(MOVE.energyMax, energy + MOVE.dashRegen * dt);
  return energy;
}

export function nextDashLock(energy: number, locked: boolean): boolean {
  if (energy <= 0) return true;
  if (locked && energy < MOVE.dashHysteresis) return true;
  return false;
}

export function canDash(energy: number, locked: boolean, wantDash: boolean): boolean {
  if (!wantDash || energy <= 0) return false;
  if (locked && energy < MOVE.dashHysteresis) return false;
  return true;
}

export function currentSpeed(dashing: boolean, energy: number, speedMul = 1): number {
  const base = dashing && energy > 0 ? MOVE.dashSpeed : MOVE.baseSpeed;
  return base * speedMul;
}

export function selfCollisionDamage(): number {
  return 0;
}
