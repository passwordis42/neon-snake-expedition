// 在仓库根目录运行 node_modules/.bin/vite-node scripts/playtest/curve.ts
// 可选的 BEFORE / AFTER 是两次 progression.mjs 的 JSONL 文件，使用相同的样本数。
// 无需改动玩家存档或运行正式站。这里只读实际配置，不使用旧版定时出怪近似值。
import {readFileSync} from "node:fs";
import {CAMPAIGN, waveLabel, isBossWave, waveDuration} from "../../src/config/campaign";
import {encounter} from "../../src/config/encounters";
import {ENEMY} from "../../src/config/enemies";
import {eliteChance} from "../../src/config/r3";
import {THREAT,xpToLevel} from "../../src/config/threat";
import {waveSoulBase, SOUL_REWARD_MULTIPLIER} from "../../src/config/souls";
import {clearReward,coinDropChance} from "../../src/gameplay/economy";
import {shopWeaponPrice} from "../../src/gameplay/r15";

type Row = {
  wave:number; seed:number; mode:"normal"|"pace"; cleared:boolean; dead:boolean;
  xp:number; gold:number; kills:number; cards:number; seconds:number; wait:number; end:string;
};
function load(path:string) {
  const rows:Row[] = readFileSync(path,"utf8").trim().split(/\r?\n/).map(line=>JSON.parse(line));
  const index = new Set(rows.map(row=>[row.wave,row.mode,row.seed].join("/")));
  if (index.size !== rows.length || !rows.length || rows.length % (2*CAMPAIGN)
    || rows.some(r=>!["reward","dead","timeout"].includes(r.end))) throw Error("重复样本、异常中断或数据缺失");
  return rows;
}

console.log("| 波次 | 停刷秒数 | 存活数或随从上限 | 精英率 | 清场金币 | 下一站常规武器价 | 累计波次蛇魂 |");
console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
for (let w=0;w<CAMPAIGN;w++) {
  const boss=isBossWave(w);
  console.log("| "+[waveLabel(w),boss?"首领战":waveDuration(w),encounter(w).max,
    Number((eliteChance(w)*100).toFixed(2))+"%",clearReward(w,boss,false),
    boss?"—":shopWeaponPrice(w+1,0,false),waveSoulBase(w+1)*SOUL_REWARD_MULTIPLIER].join(" | ")+" |");
}

console.log("\n| 敌兵 | 首次常规轮换 | 基础生命 | 速度 | 伤害 | 碰撞半径 | 经验 | 首次轮换时金币概率 |");
console.log("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const [id,foe] of Object.entries(ENEMY)) {
  const wave = Array.from({length:CAMPAIGN},(_,i)=>i).find(w=>encounter(w).foes[id]>0);
  const chance = wave===undefined ? "—" : (coinDropChance(foe.gold,wave,false)*100).toFixed(1)+"%";
  console.log("| "+[foe.name,wave===undefined?"特殊":waveLabel(wave),foe.hp,foe.spd,foe.dmg,foe.r,
    foe.xp*THREAT.xpPerKill,chance].join(" | ")+" |");
}
if (process.env.BEFORE && process.env.AFTER) {
  const batches = [load(process.env.BEFORE),load(process.env.AFTER)];
  if (batches[0].length !== batches[1].length) throw Error("两批样本数不同");
  console.log("\n| 波次 | 入场等级 | 下级经验 | 无伤组击杀 | 拾取经验 | 经验选卡 | 最长等卡秒数 | 承伤组过关/阵亡/超时 |");
  console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |");
  for (let wave=1;wave<=CAMPAIGN;wave++) {
    const level = 1+(wave-1)*3;
    const rows = batches.map(list=>{
      const pick = (mode:string) => list.filter(r=>r.wave===wave && r.mode===mode).sort((a,b)=>a.seed-b.seed);
      const pace=pick("pace"),normal=pick("normal");
      if ([pace,normal].some(s=>s.length!==list.length/(2*CAMPAIGN) || s.some((r,i)=>r.seed!==i)))
        throw Error("种子或波次不一致");
      const avg = (k:"xp"|"kills"|"cards"|"wait")=>Number((pace.reduce((n,r)=>n+r[k],0)/pace.length).toFixed(1));
      return [avg("kills"),avg("xp"),avg("cards"),avg("wait"),
        ["reward","dead","timeout"].map(v=>normal.filter(r=>r.end===v).length).join("/")];
    });
    const pair = (a:unknown,b:unknown) => a===b ? String(a) : a+" → "+b;
    console.log("| "+[waveLabel(wave-1),level,pair(Math.round(16+level*3.6),xpToLevel(level)),
      ...rows[0].map((n,i)=>pair(n,rows[1][i]))].join(" | ")+" |");
  }
}
