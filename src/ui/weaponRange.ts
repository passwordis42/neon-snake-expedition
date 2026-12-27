import { BOMBER } from "../config/bomber";
import { RARITY } from "../config/perks";
import { WEAPONS, type WeaponId } from "../config/weapons";
import { fusionLabel, MAX_FUSION_POINTS } from "../gameplay/fusionPower";
import { superTraits } from "../gameplay/superTraits";
import { GAIN, variantDesc, variantName, variantRank } from "../gameplay/weaponMods";
import { svgIcon } from "./icons";
import type { RangeAccess } from "../gameplay/rangeAccess";
import { TAIL_RATE, TAILS } from "../gameplay/tail";

export function rangeChoices(id: WeaponId) {
  const base = { id: "", name: WEAPONS[id].evo ? "原版" : variantRank(), desc: WEAPONS[id].desc };
  if (WEAPONS[id].evo) return [base, ...superTraits(id)];
  return [base, ...([3,4] as const).map(tier => ({
    id: String(tier), name: variantRank(tier) + " · " + variantName(id), desc: variantDesc(id, tier),
  }))];
}

export function rangeWeapons({base, supers}: RangeAccess) {
  const weapon = (id: WeaponId) => `<option value="${id}">${WEAPONS[id].name}</option>`;
  const ult = supers.length ? `<optgroup label="终极武器">${supers.map(weapon).join("")}</optgroup>` : "";
  return ult + `<optgroup label="基础武器 · Lv.1">${base.map(weapon).join("")}</optgroup>`;
}

export function rangeTails({tails}: RangeAccess) {
  return tails.map(id => `<option value="${id}">${TAILS[id].name}</option>`).join("");
}

export function rangeHtml(targets: {id:string; name:string}[], access: RangeAccess): string {
  const mode = access.developer ? "开发者 · 全部开放" : "仅已解锁";
  const talents = access.developer ? "满级天赋" : "存档天赋";
  const metric = (id: string, name: string) => `<div><span>${name}</span><b id="range${id}">0</b></div>`;
  return `<header class="rg-head">
    <div class="rg-title">
      <h1>${svgIcon("portal",26)}武器测试场</h1>
      <span class="rg-safe">${mode} · 不存档</span>
    </div>
    <button id="rangeSound" aria-label="开关声音"></button>
    <button id="rangeSpeed" title="切换模拟速度">1×</button>
    <button id="rangePause" title="P 暂停或继续">暂停</button>
    <button id="rangeExit" title="退出测试场，返回主菜单">返回主菜单</button>
  </header>
  <section class="rg-meter" aria-label="实战统计">
    ${metric("Dps","秒伤 DPS · 3秒")}${metric("Total","累计伤害")}${metric("Peak","单次最高")}${metric("Kills","击杀")}
    <button id="rangeReset" title="清零数据，按原布阵重新测试">重测</button>
  </section>
  <div id="rangeField" aria-label="点击战场指定刷怪位置">
    <span class="rg-corner"></span><span class="rg-corner"></span>
    <div class="rg-rules" role="group" aria-label="测试条件">
      <button id="rangeBaseline" aria-pressed="true" title="不应用局外天赋，按原布阵重测">标准</button>
      <button id="rangeTalents" aria-pressed="false" title="应用${talents}，按原布阵重测">${talents}</button>
    </div>
    <button id="rangeTailCast" aria-keyshortcuts="E" hidden>释放尾技</button>
    <button id="rangeTailMode" aria-pressed="false">尾武测试</button>
    <button id="rangeNumbers" aria-pressed="true" title="只影响飘字，伤害统计保持开启">伤害飘字</button>
    <div id="rangeStopped" hidden>已暂停</div>
    <div id="rangeNotice" role="status"></div>
  </div>
  <div class="rg-readout"><span id="rangeLive"></span><span id="rangeHint">点按战场可在指定位置刷怪</span></div>
  <aside class="rg-controls">
    <section class="rg-loadout">
      <div class="rg-label"><strong>试用武器</strong><span id="rangeSpec"></span></div>
      <div class="rg-kit">
        <label class="rg-gun"><span id="rangeIcon"></span><select id="rangeWeapon" aria-label="选择武器">
          ${rangeWeapons(access)}
        </select></label>
        <label class="rg-trait"><select id="rangeTrait" aria-label="选择特性或变种"></select></label>
      </div>
      <div id="rangeGrades" class="rg-grades" role="group" aria-label="武器品质" hidden>
        <span>品质</span>
        ${RARITY.map(({name,color},grade) =>
          `<button type="button" data-grade="${grade}" style="--grade:${color}" aria-pressed="false">${name}</button>`
        ).join("")}
      </div>
      <div class="rg-picks" id="rangePicks" aria-label="快速切换特性"></div>
      <div class="rg-tuning">
        ${[["Reach","射程"], ["Area","范围"]].map(([id, name]) =>
          `<label><select id="range${id}" aria-label="${name}加成">${[0, 25, 50, 100].map(n => `<option value="${n}">${name}+${n}%</option>`).join("")}</select></label>`
        ).join("")}
        <label><select id="rangeSpecial" aria-label="专属改装"></select></label>
        <label hidden><select id="rangeFusion" aria-label="合体品质" title="合体品质共 0–9 点，每点提高基础伤害约 11.1%">
          ${Array.from({length:MAX_FUSION_POINTS+1}, (_, n) => `<option value="${n}">${n === 0 ? "全普通" : n === MAX_FUSION_POINTS ? "全传奇" : n+"点"} ${fusionLabel(n)}</option>`).join("")}
        </select></label>
        ${([["Flight","飞速",GAIN.flightSpeed],["Chill","凝霜",GAIN.chillRate]] as const).map(([id,name,values]) =>
          `<label hidden><select id="range${id}" aria-label="${name}加成">${[0,...values].map(n => `<option value="${n}">${name}+${n}%</option>`).join("")}</select></label>`
        ).join("")}
        <label hidden><select id="rangeLoad" aria-label="载弹量加成">${[0,BOMBER.extra].map(n=>`<option value="${n}">载弹 ${BOMBER.load+n} 枚</option>`).join("")}</select></label>
        <label hidden><select id="rangeTail" aria-label="选择尾武">${rangeTails(access)}</select></label>
        <label hidden><select id="rangeWave" aria-label="尾技收招剑气">
          <option value="0">无剑气</option><option value="1" selected>剑气 I</option><option value="2">剑气 II</option><option value="3">剑气 III</option>
        </select></label>
        <label hidden><select id="rangeMeleeSpeed" aria-label="近战攻速" title="每级接触攻速 +${TAIL_RATE.contact}%，尾技冷却速率 +${TAIL_RATE.skill}%">
          ${[0,1,2,3,4].map(n => `<option value="${n}">攻速+${n*TAIL_RATE.contact}%</option>`).join("")}
        </select></label>
      </div>
      <div class="rg-tuning rg-tail-mods">
        ${[["MeleeReach","延长轴"], ["MeleeArc","横扫扩幅"]].map(([id, name]) =>
          `<label><select id="range${id}" aria-label="${name}等级">${[0,1,2,3].map(n => `<option value="${n}">${name} +${n*15}%</option>`).join("")}</select></label>`
        ).join("")}
      </div>
      <p id="rangeDesc"></p>
    </section>
    <section class="rg-targets">
      <div class="rg-label"><strong>目标部署</strong><span id="rangePopulation"></span></div>
      <div class="rg-types">
        <label><select id="rangeTarget" aria-label="敌人种类">${targets.map(t=>`<option value="${t.id}">${t.name}</option>`).join("")}</select></label>
        <label><select id="rangeCount" aria-label="刷怪数量">${[1,3,5,12,25].map(n=>`<option value="${n}">× ${n}</option>`).join("")}</select></label>
        <label><select id="rangeDistance" aria-label="刷怪距离"><option value="0">适配距离</option><option value="82">近距 82</option><option value="180">中距 180</option><option value="330">远距 330</option></select></label>
      </div>
      <div class="rg-spawn">
        <button id="rangeSpawn">刷怪</button><button id="rangeClear" title="清除所有敌人、弹体和数据">清场</button>
      </div>
      <div class="rg-opts">
        <button id="rangeMotion" aria-pressed="true">敌人行动</button>
        <button id="rangeAuto" aria-pressed="false">自动补怪</button>
        <button id="rangeVolley" title="向蛇头发射一组敌弹，测试拦截">发射敌弹</button>
      </div>
    </section>
    <p class="rg-help">${access.developer ? "全部武器与尾武均可试用。" : "可试用已解锁的主武器、已合成的终极武器与已研发的尾武。"}蛇身固定且无敌，切换后按原布阵重测。伤害含持续、暴击及溢出伤害。<br>0–5 切换特性 · N 刷怪 · C 清场 · P 暂停</p>
  </aside>`;
}
