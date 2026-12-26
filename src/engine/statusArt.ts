/** 状态贴图仅在创建特效图集时绘制。中心留出敌人原画，冰棱与火舌都沿外缘分布。 */
export const FLAMES = ["flame0", "flame1", "flame2", "flame3", "flame4", "flame5", "flame6", "flame7"] as const;
export const JET_FRAMES = ["jet0","jet1","jet2"] as const;
export const STATUS_TEX = ["iceShell", "iceCrack", ...FLAMES, ...JET_FRAMES] as const;
export type StatusTex = typeof STATUS_TEX[number];

type Context = CanvasRenderingContext2D;

function ice(g: Context): void {
  const shell = new Path2D("M-55 -6 L-43 -38 -16 -48 13 -54 42 -35 55 -5 49 27 23 46 -12 50 -43 35 Z");
  const front = g.createLinearGradient(-30, -50, 25, 53);
  front.addColorStop(0, "#a8ffffd9");
  front.addColorStop(0.29, "#28d2ff70");
  front.addColorStop(0.65, "#258dfd52");
  front.addColorStop(1, "#16daffc9");
  g.fillStyle = front;
  g.fill(shell);
  g.lineJoin = "round";
  g.lineWidth = 4;
  g.strokeStyle = "#9cf8ff";
  g.stroke(shell);
  const facet = (path: string, color: string) => {
    g.fillStyle = color;
    g.fill(new Path2D(path));
  };
  facet("M-55 -6 L-43 -38 -16 -48 -35 -16 Z M13 -54 L42 -35 30 -21 Z M49 27 L23 46 29 25 Z", "#beffffba");
  facet("M-55 -6 L-35 -16 -43 35 Z M13 -54 L30 -21 -16 -48 Z M55 -5 L49 27 29 25 Z M23 46 L-12 50 -30 24 Z", "#2a85e8bb");
  facet("M-43 35 L-30 24 -12 50 Z M-16 -48 L-35 -16 -6 -33 Z M42 -35 L55 -5 30 -21 Z", "#63fcffbf");
  facet("M-46 28 L-27 41 23 46 -12 51 Z M-35 -16 L-16 -48 -9 -46 Z M43 -34 L30 -21 35 -10 Z", "#ecffff");
  // 由深蓝的根部向白色棱尖过渡。
  for (const [x, y, angle, size] of [[-39, 29, -0.64, 0.92], [-31, 37, -0.2, 0.64], [34, 38, 0.48, 1.1], [43, 27, 0.73, 0.63], [29, -38, 0.32, 0.58]]) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(size, size);
    facet("M0 7 L-10 -8 0 -34 10 -8 Z", "#defeff");
    facet("M0 7 L-9 -8 0 -29 Z", "#20cafc");
    facet("M0 7 L9 -8 0 -4 Z", "#4984ee");
    g.restore();
  }
}

function flame(g: Context, phase: number): void {
  // 每条火舌有自己的上升周期和偏转，火芯与外焰沿同一条曲线伸缩。
  const halo = g.createRadialGradient(0, 23, 6, 0, 23, 52);
  halo.addColorStop(0, "#ff4f0599");
  halo.addColorStop(1, "#ff310000");
  g.fillStyle = halo;
  g.fillRect(-60, -40, 120, 100);
  const tongues = [[-37, 26, 14, 76, 0.2], [36, 25, 15, 72, 2.7], [-24, 37, 16, 46, 4.3], [19, 39, 18, 52, 1.6], [-5, 42, 18, 33, 3.1]];
  // 同色层统一绘制，让火舌在底部自然相连。外焰透明，明亮区域集中在根部。
  for (const [k, c] of [[1, "#ff2303bc"], [0.84, "#ff5e06ed"], [0.62, "#ffba0c"], [0.36, "#fff986"]] as const) {
    g.fillStyle = c;
    g.beginPath();
    for (const [x, y, width, height, seed] of tongues) {
      const t = phase + seed;
      const h = height * (0.79 + 0.21 * Math.sin(t)) * k;
      const w = width * (0.25 + 0.75 * k);
      const tip = x + k * (Math.sin(t + 1) * 13 + x * 0.12);
      const bend = x + k * Math.cos(t * 2) * 9;
      const bottom = y + k * 10;
      g.moveTo(x, bottom);
      g.bezierCurveTo(x - w * 1.6, y + 4, x - w, y - h * 0.4, bend - w * 0.55, y - h * 0.55);
      g.quadraticCurveTo(tip + 4, y - h * 0.74, tip, y - h);
      g.bezierCurveTo(tip + 2, y - h * 0.61, bend + w, y - h * 0.55, x + w * 0.64, y - h * 0.25);
      g.lineTo(x + w, y - h * 0.42);
      g.quadraticCurveTo(x + w * 1.33, y + 3, x, bottom);
      g.closePath();
    }
    g.fill();
  }
  for (let i = 0; i < 5; i++) {
    const k = (i * 0.39 + phase / (Math.PI * 2)) % 1;
    const x = (i % 2 ? 1 : -1) * (27 + Math.cos(phase + i * 2) * 15);
    const y = 4 - k * 54;
    g.fillStyle = i % 2 ? "#ffdd5c" : "#ff6a0a";
    g.beginPath();
    g.ellipse(x, y, 3.2 - k * 2, 6.5 - k * 4, Math.sin(i + phase) * 0.5, 0, Math.PI * 2);
    g.fill();
  }
}

/** 连续火流的纵向涡卷切面，根部和焰尖均可与相邻切面柔和叠合。 */
function jetCloud(g:Context, phase:number) {
  const k=phase-1;
  for(const [scale, hot] of [[1,"#ff2d05bd"],[.82,"#ff6307ea"],[.56,"#ffb619"],[.32,"#fff293"]] as const){
    g.save();
    g.scale(.68+.32*scale,scale);
    const paint=g.createLinearGradient(-60,0,60,0);
    paint.addColorStop(0,"#ff3d0000");
    paint.addColorStop(.32,hot);
    paint.addColorStop(.66,hot);
    paint.addColorStop(1,"#ff470000");
    g.fillStyle=paint;
    g.beginPath();
    g.moveTo(-60,0);
    g.bezierCurveTo(-56,-27,-30,-20,-33,-46+k*9);
    g.quadraticCurveTo(-22,-26,-12,-32);
    g.bezierCurveTo(9,-57,20,-24+k*8,52,-36);
    g.quadraticCurveTo(33,-13,11,-20+k*10);
    g.quadraticCurveTo(33,-18,61,0);
    g.bezierCurveTo(42,0,38,22,22,18);
    g.quadraticCurveTo(19,33,45,30+k*5);
    g.bezierCurveTo(11,57,4,29,-8,37+k*9);
    g.bezierCurveTo(-26,51,-51,31,-60,0);
    g.fill();
    g.restore();
  }
}

export function paintStatus(g: Context, name: StatusTex): void {
  if (name === "iceShell") ice(g);
  else if (name === "iceCrack") {
    const cracks = new Path2D("M-47 -27 L-26 -14 -24 -4 -2 2 -10 13 -4 27 -12 48 M-2 2 L12 -8 26 -1 51 -9 M12 -8 L7 -27 14 -52 M-10 13 L-23 14 -31 24 M26 -1 L27 10 44 25");
    g.strokeStyle = "#0c5098";
    g.lineWidth = 5;
    g.stroke(cracks);
    g.strokeStyle = "#efffff";
    g.lineWidth = 2.6;
    g.stroke(cracks);
  } else if(name==="jet0" || name==="jet1" || name==="jet2") jetCloud(g,JET_FRAMES.indexOf(name));
  else flame(g, FLAMES.indexOf(name) * Math.PI * 2 / FLAMES.length);
}
