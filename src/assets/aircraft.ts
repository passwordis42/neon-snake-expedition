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
      case "swift":
        poly(c, [-34,2, -20,34, 18,20, 44,5, -12,14], paint);
        poly(c, [-5,17, 44,5, 10,19, -19,29], ice, ink, 1.5);
        break;
      case "sawwing":
        plate(c,-24,6,46,15,shell,4);
        c.save();
        c.translate(5,24);
        for(let i=0;i<10;i++) {
          c.rotate(Math.PI/5);
          poly(c, [-6,-13,5,-20,6,-9], paint, ink, 1.5);
        }
        core(c,0,0,13,tint);
        core(c,0,0,6,ink);
        c.restore();
        break;
      case "maul":
        poly(c, [-35,5, -22,31, 7,18, 23,6], shell);
        plate(c, 7,6,27,35,shell,4);
        plate(c, 14,10,17,26,paint,3);
        glowBar(c,29,13,5,20,ice);
        break;
      case "valkyrie":
        poly(c, [-32,0, -22,38, 41,42, 15,26, 6,15, 36,18, 22,5], shell);
        poly(c, [-22,5, -17,33, 41,42, 14,29], paint, ink, 2);
        poly(c, [-20,4, 3,27, 45,8, 10,12], paint, ink, 2);
        poly(c, [0,20, 39,10, 4,24], ice, tint, 1);
        core(c,-12,19,6,"#3bffe1");
        break;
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
