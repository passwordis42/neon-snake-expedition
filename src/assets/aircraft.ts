import { WEAPONS, type AircraftId } from "../config/weapons";
import { core, glowBar, metal, plate, poly, rivet, shade } from "./drawUtil";

/** 96px 炮塔画布，机首朝右。每侧的轮廓、武器舱和喷口沿中轴镜像。 */
export function drawAircraft(c: CanvasRenderingContext2D, id: AircraftId): void {
  const tint = WEAPONS[id].color;
  const ink = "#070d22";
  const ice = "#e6ffff";
  const shell = metal(c, 0, -20, 0, 5, "#1b2542", "#4b668b", "#cedcee");
  const paint = metal(c, 18, -10, -28, 23, ice, tint, shade(tint, 0.32));
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    switch (id) {
      case "kestrel":
        poly(c, [21, 6, -20, 42, -31, 39, -18, 12, -36, 18, -29, 2], paint);
        poly(c, [4, 16, -24, 35, -13, 11], shell, ink, 2);
        plate(c, 2, 9, 39, 7, shell, 3);
        glowBar(c, 28, 10, 11, 4, ice);
        break;
      case "harrier":
        poly(c, [30, 1, 8, 38, -18, 44, -11, 30, -32, 19, -21, 3], shell);
        poly(c, [26, 3, 6, 34, -12, 38, 2, 21, -8, 5], paint, ink, 2);
        plate(c, -17, 11, 32, 15, ink, 5);
        for (const x of [-9, 0, 9]) core(c, x, 18, 4, tint);
        break;
      case "kite":
        poly(c, [0, 0, -24, 20, 6, 31, 32, 20, 10, 42, -15, 39, -40, 14, -30, 0], paint);
        poly(c, [-20, 8, -14, 17, 22, 12, 31, 4], shell, ink, 2);
        core(c, 23, 16, 7, "#adf9ff");
        core(c, -7, 30, 6, tint);
        break;
      case "carrier":
        poly(c, [39, 2, 15, 14, 22, 39, -17, 43, -38, 9, -28, 0], shell);
        poly(c, [17, 12, 19, 34, -15, 40, -34, 7, -12, 17], paint, ink, 2);
        plate(c, -16, 10, 59, 10, "#2d4675", 4);
        glowBar(c, 4, 12, 37, 5, "#46fff4");
        for (const x of [-10, 0, 10]) core(c, x, 29, 4, "#46fff4");
        break;
    }
    plate(c, -34, 3, 22, 10, shell, 3);
    glowBar(c, -41, 5, 10, 6, "#6cffff");
    rivet(c, -23, 8, 2);
    c.restore();
  }
  const nose = id === "harrier" ? 31 : 42;
  poly(c, [-30, 0, -18, -11, 14, -9, nose, 0, 14, 9, -18, 11], shell);
  poly(c, [-23, 0, -8, -7, 11, -5, nose - 3, 0, 11, 5, -8, 7], paint, ink, 2);
  core(c, 1, 0, id === "kite" || id === "carrier" ? 12 : 7, id === "carrier" ? "#38fff6" : tint);
}
