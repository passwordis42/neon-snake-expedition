import type { SupportId } from "../gameplay/support";
import { canvas, metal, rivet as drawRivet } from "./drawUtil";

export type SupportModel = SupportId | "dock";

// 细磨砂叠在机件内部，固定纹理不消耗战斗随机数。
let grain: HTMLCanvasElement | undefined;
function brushedMetal() {
  if (grain) return grain;
  const [tile, ctx] = canvas(64, 64);
  const pixels = ctx.createImageData(64, 64);
  const data = pixels.data;
  let seed = 143;
  for (let p = 0; p < data.length; p += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = seed >>> 24;
    data[p] = data[p+1] = data[p+2] = value;
    data[p+3] = value > 240 ? 31 : value < 16 ? 43 : 13;
  }
  ctx.putImageData(pixels, 0, 0);
  grain = tile;
  return tile;
}

// 俯视机件，128 单位画板。底层是机件自己的下壳，轮廓外留空，不能再叠炮座。
// 只在首次使用时烘焙。16px 图标也保留大块发光面，不靠文字和细线区分类别。
export function makeSupportModel(id: SupportModel) {
  const [image, c] = canvas(256, 256);
  c.scale(2, 2);
  const ink = "#060c18", shadow = "#111e31", white = "#f6ffff", edge = "#c6deef";
  const armor = metal(c, 18, 10, 73, 112, "#16233a", "#546882", "#98aabe");
  const steel = c.createLinearGradient(0, 3, 24, 119);
  for (const [offset, tone] of [[0, "#d6e2ee"], [0.14, "#778ba7"], [0.31, "#bfd0dc"], [0.56, "#35455f"], [0.83, "#8192a5"], [1, "#333a50"]] as const) {
    steel.addColorStop(offset, tone);
  }
  function panel(d: string, fill: string | CanvasGradient, outline = 0) {
    const p = new Path2D(d);
    c.fillStyle = fill;
    c.fill(p);
    if (outline) {
      c.strokeStyle = ink;
      c.lineWidth = outline;
      c.stroke(p);
    }
  }
  function shell(d: string, fill: string | CanvasGradient = armor) {
    c.save();
    c.translate(0, 4);
    panel(d, shadow, 4);
    c.restore();
    panel(d, fill, 2);
    c.save();
    const path = new Path2D(d);
    c.clip(path);
    c.translate(0, -2);
    c.strokeStyle = "#05102a8f";
    c.lineWidth = 3;
    c.stroke(path);
    c.translate(0, 4);
    c.strokeStyle = "#eefaffbb";
    c.lineWidth = 1.6;
    c.stroke(path);
    c.restore();
  }
  function lamp(d: string, color: string) {
    c.shadowColor = color;
    c.shadowBlur = 13;
    panel(d, color);
    c.shadowBlur = 0;
  }
  function round(x: number, y: number, r: number, fill: string | CanvasGradient, width = 0) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fillStyle = fill;
    c.fill();
    if (width) {
      c.strokeStyle = ink;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function rivet(x: number, y: number) {
    drawRivet(c, x, y, 2.6);
  }
  function repeat(count: number, draw: () => void) {
    c.save();
    for (let n = 0; n < count; n++) {
      draw();
      c.translate(64, 64);
      c.rotate(2 * Math.PI / count);
      c.translate(-64, -64);
    }
    c.restore();
  }
  function mirror(draw: () => void) {
    draw();
    c.save();
    c.translate(128, 0);
    c.scale(-1, 1);
    draw();
    c.restore();
  }

  switch (id) {
    case "dock":
    case "medic": {
      // 白甲救护舱。出动后留在蛇身的是折起的充电夹，不在两个位置重复画飞行器。
      if (id === "medic") {
        mirror(() => {
          shell("M43 26L59 38V85L39 98L14 74V44Z");
          round(29, 61, 25, steel, 3);
          round(29, 61, 20, "#2fffaf", 2);
          round(29, 61, 17.5, "#09282f");
          c.save();
          c.translate(-35, -3);
          repeat(6, () => panel("M62 61L53 54Q55 49 65 49L66 60Z", steel, 1));
          c.restore();
          round(29, 61, 6, edge, 2);
          round(29, 61, 3, "#17d99c");
          panel("M6 57Q11 37 33 38Q13 42 6 57Z", white);
        });
      } else {
        repeat(4, () => {
          shell("M25 31L41 9H87L103 31L89 45H39Z");
          panel("M27 30L42 11H86L92 19H45Z", steel);
          panel("M43 17H85L79 28H49Z", ink);
          lamp("M48 19H80L77 24H51Z", "#49ffb8");
        });
      }
      shell("M43 24L55 15H73L85 24L94 56L87 91L74 108H54L41 91L34 56Z", steel);
      mirror(() => {
        panel("M36 56L45 25L56 17H62L50 31L44 57L52 94L42 89Z", edge);
        panel("M34 39L44 30L48 36V83L40 91L32 82L30 49Z", armor, 2);
        panel("M32 47L35 39L43 33L40 45Z", white);
        rivet(39, 81);
      });
      panel("M48 21H80L74 29H54Z", shadow, 1);
      panel("M55 23H60V26H55ZM62 23H67V26H62ZM69 23H74V26H69Z", "#76f6cf");
      panel("M49 31H79L91 44V74L77 91H51L37 74V44Z", shadow, 3);
      panel("M51 35H77L87 47V72L76 86H52L41 72V47Z", "#066955");
      lamp("M56 39H72V52H85V68H72V82H56V68H43V52H56Z", "#42ffad");
      panel("M60 42H68V56H81V64H68V79H60V64H47V56H60Z", white);
      panel("M52 95H76L71 105H57Z", ink);
      lamp("M56 97H72L69 101H59Z", "#47ffc2");
      break;
    }
    case "relay": {
      // 双级加速带，逐级抬升的金色箭簇，两侧为散热鳍。
      mirror(() => {
        shell("M7 33L24 19L43 30V87L17 99L7 73Z");
        panel("M9 34L23 23V32L9 43Z", edge);
        for (let n = 0; n < 4; n++) {
          c.save();
          c.translate(0, 12 * n);
          panel("M9 46L26 35V46L10 54Z", ink);
          panel("M11 47L24 39V43L11 50Z", steel);
          c.restore();
        }
      });
      shell("M22 35L64 6L106 35V92L91 108L64 95L37 108L22 92Z", steel);
      panel("M27 38L64 12L101 38V90L92 99L64 85L36 99L27 90Z", shadow, 2);
      for (const y of [0, 35]) {
        c.save();
        c.translate(0, y);
        panel("M29 42L64 17L99 42V67L64 44L29 67Z", "#a75413", 3);
        lamp("M30 41L64 18L98 41V59L64 37L30 59Z", "#ffb512");
        panel("M30 41L64 18L98 41L64 29L30 51Z", "#fff373");
        panel("M31 42L64 18L98 41L64 24Z", white);
        c.restore();
      }
      mirror(() => {
        rivet(25, 39);
        rivet(25, 85);
        panel("M31 91L61 72L50 88L31 99Z", "#b05900");
        for (const y of [0,35]) {
          c.save();
          c.translate(0,y);
          panel("M32 56L49 44L45 54L32 62Z", "#b45100");
          panel("M32 51L62 32L61 36L32 55Z", "#ffd61c");
          panel("M29 43L33 40V58L29 61Z", steel, 1);
          c.restore();
        }
      });
      panel("M39 100L64 85L89 100L74 113H54Z", armor, 3);
      panel("M48 100L64 90L80 100L64 96Z", edge);
      lamp("M56 103H72L69 108H59Z", "#ffdc46");
      break;
    }
    case "field": {
      // 三瓣悬浮感应器，液态冷光沙漏。
      round(64, 64, 44, armor, 4);
      round(64, 64, 36, "#063e60", 4);
      round(64, 64, 32, "#09233d");
      repeat(3, () => {
        shell("M21 23L47 7H81L107 23L94 39L76 29H52L34 39Z", steel);
        panel("M24 23L48 9H80L95 18L77 13H48Z", white);
        panel("M34 36L29 29L51 17H77L99 29L94 36L76 27H52Z", shadow);
        lamp("M35 28L51 19H77L93 28L91 31L76 24H52L37 31Z", "#24dbff");
        panel("M52 9H75L73 15H55Z", armor, 1);
        panel("M57 10H60V14H57ZM63 10H66V14H63ZM69 10H72V14H69Z", shadow);
        rivet(40, 18);
        rivet(88, 18);
      });
      repeat(2, () => {
        panel("M42 37H86L83 51L64 69L45 51Z", "#00578c", 2);
        lamp("M43 37H85V46L69 64H59L43 46Z", "#25d9ff");
        panel("M46 39H82L80 43H48Z", white);
        panel("M51 45H77L64 58Z", "#0958aa");
      });
      panel("M55 49H73L64 61ZM48 84L64 71L80 84Z", "#b9faff");
      round(64, 65, 3, white);
      break;
    }
    case "amplifier": {
      // 切面红晶由两对斜置的增幅线圈夹持，四边封闭。
      shell("M64 5L120 60L64 117L8 60Z", steel);
      panel("M64 12L112 60L64 109L16 60Z", shadow, 3);
      mirror(() => {
        shell("M7 45L37 17L43 29L20 60L43 91L37 104L7 76Z");
        panel("M9 46L36 20L38 26L11 54Z", edge);
        panel("M10 62L31 88L35 99L9 75Z", "#2a3a52");
        lamp("M11 59L37 32L20 60L37 89Z", "#ff3831");
        panel("M19 41L36 23L37 29L19 49ZM19 73L36 90L35 96L18 78Z", steel, 1);
        panel("M26 36L28 34L32 37L30 39ZM31 31L33 29L37 32L35 34Z", ink);
        rivet(15, 46);
        rivet(15, 75);
      });
      panel("M64 18L98 60L64 103L30 60Z", "#9d1627", 3);
      lamp("M64 20L97 60L64 96L31 60Z", "#ff302d");
      panel("M64 20L31 60L49 57L64 34L80 57L97 60Z", "#ff9780");
      panel("M64 20L31 60L49 57Z", "#ffd2b7");
      panel("M64 94L48 58L31 60ZM64 93L80 57L97 60Z", "#d40634");
      panel("M69 36L46 64H61L56 85L82 54H67Z", "#fffbbe");
      panel("M69 36L46 64L63 56ZM56 85L82 54L66 62Z", white);
      break;
    }
    case "aegis": {
      // 盾形电容，中央亮脊分开左右电芯。
      shell("M64 5L119 24L112 74L93 99L64 117L35 99L16 74L9 24Z", steel);
      panel("M64 12L111 28L105 71L88 94L64 109L40 94L23 71L17 28Z", shadow, 3);
      mirror(() => {
        panel("M10 24L63 6L50 15L17 28L19 51Z", white);
        shell("M8 38L25 43L31 76L20 80L7 65Z");
        panel("M10 40L23 44L25 51L10 47Z", edge);
        lamp("M12 52L23 55L25 67L14 64Z", "#398aff");
        rivet(20, 71);
      });
      panel("M47 11L64 5L81 11L76 18H52Z", steel, 1.8);
      panel("M56 13L64 9L72 13L64 15Z", shadow);
      lamp("M64 18L101 32L96 69L83 88L64 100L45 88L32 69L27 32Z", "#2f8cff");
      panel("M64 18L101 32L95 38L64 27L33 38L32 69L27 32Z", "#bfeaff");
      panel("M64 27L95 38L90 66L78 82L64 92L50 82L38 66L33 38Z", "#0845ba");
      panel("M64 27L64 92L50 82L38 66L33 38Z", "#126cda");
      panel("M64 27L64 92L59 83L56 30Z", "#56caff");
      mirror(() => {
        panel("M38 42L40 62L54 82L42 66Z", "#5bceff");
        panel("M29 75L46 94L56 104L35 91Z", steel, 1);
        rivet(28, 33);
      });
      for (const y of [0, 18]) {
        c.save();
        c.translate(0, y);
        panel("M40 40L64 49L88 40L86 49L64 60L42 49Z", "#aeffff");
        panel("M40 40L64 49L88 40L64 53Z", white);
        c.restore();
      }
      break;
    }
    case "magnet": {
      // 不封口的紫色磁轭，粗短的接触面相向放电。
      shell("M14 31H48V65Q48 79 64 79Q80 79 80 65V31H114V71L104 94L83 111H45L24 94L14 71Z");
      panel("M20 33H44V65Q44 85 64 85Q84 85 84 65V33H108V66Q108 105 64 105Q20 105 20 66Z", shadow, 3);
      lamp("M25 32H40V65Q40 90 64 90Q88 90 88 65V32H103V65Q103 100 64 100Q25 100 25 65Z", "#a148ff");
      panel("M29 35H34V66Q34 93 64 93Q94 93 94 66V35H99V66Q99 97 64 97Q29 97 29 66Z", "#f5cfff");
      mirror(() => {
        shell("M11 21L18 11H43L52 20V38L45 45H18L11 38Z", steel);
        panel("M14 22L19 13H43L19 21L14 33Z", white);
        panel("M20 13L24 21H40L44 13L48 18L44 28H19L15 22Z", armor, 1.4);
        rivet(31, 17);
        panel("M17 31H45V38H17Z", shadow);
        lamp("M18 33H44V36H18Z", "#bf6bff");
        panel("M12 50H21L22 72L13 77L7 65V56Z", steel, 2);
        rivet(15, 61);
      });
      panel("M40 109L45 98H83L88 109L77 116H51Z", steel, 2);
      panel("M47 108L50 102H78L81 108L76 111H52Z", shadow);
      lamp("M53 104H75V108H53Z", "#e8baff");
      lamp("M48 26L70 18L64 29L80 25L57 38L61 27Z", "#f3ceff");
      break;
    }
    case "servo": {
      // 齿圈、橙色绕组和偏心连杆，不沿用尾部的锯片或刀刃。
      round(64, 64, 49, armor, 4);
      repeat(8, () => {
        panel("M46 24L50 8L55 5H73L78 8L82 24L74 30H54Z", steel, 3);
        panel("M48 23L52 9L56 7H74L70 12H57Z", edge);
        panel("M52 21H76V27H52Z", shadow);
        panel("M58 11H70L73 18H55Z", armor, 1.3);
        rivet(64, 14.5);
      });
      round(64, 64, 41, shadow, 2);
      repeat(6, () => {
        panel("M47 32Q64 23 81 32L75 44H53Z", "#ce4707", 2);
        lamp("M48 31Q64 23 80 31L77 39Q64 33 51 39Z", "#ff8509");
        panel("M49 32Q64 24 79 32Q64 29 49 34Z", "#fff6bd");
      });
      round(64, 64, 26, armor, 3);
      round(64, 64, 21, "#ff8620", 3);
      round(64, 64, 16, "#fff3a3");
      panel("M48 51L81 31L91 33L97 40L96 50L76 78L61 82L48 72Z", steel, 3);
      panel("M50 52L81 33L89 34L57 54Z", white);
      round(86, 43, 6, "#ff8a1e", 2);
      panel("M50 65L57 53H70L77 65L70 76H57Z", shadow, 2);
      lamp("M54 65L59 57H68L73 65L68 73H59Z", "#ff9621");
      panel("M58 65L61 60H66L69 65Z", white);
      break;
    }
  }
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = c.createPattern(brushedMetal(), "repeat")!;
  c.fillRect(0, 0, 128, 128);
  return image;
}
