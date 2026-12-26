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
        // 双翼本身就是两把弯刀。朝前的白刃从翼根连续延伸到翼尖。
        poly(c, [-32,4,-17,30,-6,35,22,14,16,4],shell);
        poly(c, [-29,5,-18,24,-12,16,4,12,13,5],paint,ink,2);
        poly(c, [18,4,35,18,38,27,30,36,13,44,-11,45,7,35,11,28,0,20,-18,18,-5,7],paint);
        poly(c, [18,4,35,18,38,27,30,36,13,44,-11,45,17,38,28,29,25,19],ice,ink,1.6);
        poly(c, [9,11,22,21,23,28,12,34,16,26,9,21,-7,17],ink,ink,1);
        core(c,9,15,7,tint);
        break;
      case "sawwing":
        poly(c,[-29,3,-20,21,1,34,23,23,13,4],shell);
        plate(c,-23,4,42,13,paint,4);
        c.save();
        c.translate(6,25);
        c.beginPath();
        for (let i=0;i<12;i++) {
          c.rotate(Math.PI/6);
          c.lineTo(-3,-16); c.lineTo(5,-20.5); c.lineTo(3,-15);
        }
        c.closePath(); c.fillStyle=ice; c.fill(); c.strokeStyle=ink; c.lineWidth=2; c.stroke();
        for (const [r,color] of [[14,tint],[10,ink],[6,"#e96920"]] as const) {
          c.beginPath(); c.arc(0,0,r,0,Math.PI*2); c.fillStyle=color; c.fill();
        }
        core(c,0,0,7,tint);
        c.restore();
        break;
      case "maul":
        // 破城机两块肩甲前端为楔形撞刃，后侧的并列液压缸接入机身。
        poly(c,[-34,7,-19,34,6,26,24,8],shell);
        for (const y of [14,24]) {
          plate(c,-25,y,41,8,paint,3,ink,2);
          glowBar(c,-15,y+2,20,3,ice);
        }
        poly(c,[2,5,27,5,37,11,37,28,30,38,12,44,-6,37,5,29,-2,18],shell);
        poly(c,[9,7,25,7,32,13,32,29,19,39,7,36,14,25],paint,ink,2);
        poly(c,[25,7,39,12,39,29,29,39,11,44,25,32,29,23],ice,ink,1.7);
        for(const y of [13,19,25]) glowBar(c,16,y,9,2,tint);
        break;
      case "valkyrie":
        // 两排鳞刃错开咬合，金色刃口与青色动力核跨尾武使用同一组识别色。
        poly(c,[-32,2,-31,31,-18,43,8,39,24,19,33,4],shell);
        for(let i=0;i<3;i++) {
          c.save();
          c.translate(-2+i*10,34-i*11);
          poly(c,[-24,-6,-11,-9,24,8,0,11,-19,6],paint,ink,2.5);
          poly(c,[-11,-9,24,8,9,7,-8,-3,-18,-4],ice,ink,1.4);
          glowBar(c,-11,1,10,2,"#36ffe0");
          c.restore();
        }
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
  const melee = WEAPONS[id].melee;
  const nose = melee ? 28 : id === "harrier" ? 31 : 42;
  poly(c, [-30, 0, -18, -11, 14, -9, nose, 0, 14, 9, -18, 11], shell);
  poly(c, [-23, 0, -8, -7, 11, -5, nose - 3, 0, 11, 5, -8, 7], paint, ink, 2);
  if (melee) {
    poly(c,[-14,0,-5,-7,8,-6,21,0,8,6,-5,7],ink,ink,1);
    poly(c,[-8,0,0,-4,13,0,0,4],id==="valkyrie" ? "#36ffe0" : tint,ink,1);
  }
  core(c, 1, 0, id === "kite" || id === "carrier" ? 12 : 7, id === "carrier" ? "#38fff6" : tint);
}
