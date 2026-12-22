import { MOVE } from "../config/movement";
import { angDiff, clamp, normAngle } from "./math";

export function minTurnRadius(speed = MOVE.baseSpeed, omega = MOVE.turnRate): number {
  return speed / omega;
}

export function steerHeading(current: number, desired: number, dt: number, omega = MOVE.turnRate): number {
  const d = angDiff(current, desired);
  const max = omega * dt;
  return normAngle(current + clamp(d, -max, max));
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

export function currentSpeed(dashing: boolean, energy: number, speedMul = 1): number {
  const base = dashing && energy > 0 ? MOVE.dashSpeed : MOVE.baseSpeed;
  return base * speedMul;
}

export function selfCollisionDamage(): number {
  return 0;
}
