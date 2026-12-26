import type { WeaponId } from "../config/weapons";

export interface SuperTrait {
  id: string;
  name: string;
  desc: string;
}

// 存档保存稳定的特性 ID，不依赖卡池中的下标或本地化标题。
const pools: Partial<Record<WeaponId, readonly SuperTrait[]>> = {
  stormgun: [
    { id: "storm_triple", name: "三管齐射", desc: "每轮 2 发变 3 发。连射升温，两侧枪管最多外扩 10°，停火冷却。" },
    { id: "storm_burst", name: "爆炸弹芯", desc: "每发子弹首次命中有 25% 概率爆炸，追加 80% 范围伤害。" },
    { id: "storm_bounce", name: "弹射线圈", desc: "子弹命中后额外向附近敌人弹射 1 次，保留穿透。" },
    { id: "storm_chain", name: "雷暴导线", desc: "每发子弹的电弧从连锁 2 个目标增至 4 个。" },
    { id: "storm_split", name: "分叉弹头", desc: "首次击中敌人后分裂出 2 发子弹，各造成 45% 伤害。" },
  ],
  dragon: [
    { id: "dragon_fan", name: "九首龙息", desc: "扩宽喷射扇面，每轮从 6 枚火球增至 9 枚。" },
    { id: "dragon_wake", name: "熔岩河床", desc: "火球留下的地火从 1.6 秒延长至 3 秒。" },
    { id: "dragon_seek", name: "寻热龙焰", desc: "火球飞行时自动转向，追踪附近的敌人。" },
    { id: "dragon_burn", name: "附着燃料", desc: "爆炸点燃敌人，持续 3 秒，每秒造成火球伤害的 25%。" },
    { id: "dragon_back", name: "逆鳞", desc: "发射龙息时，向炮口后方再射出 3 枚爆裂火球。" },
  ],
  zero: [
    { id: "zero_prism", name: "五棱冰镜", desc: "在最外侧再折射出 2 道冰束，每轮共 5 道。" },
    { id: "zero_deep", name: "冰封殉爆", desc: "被冰束冻结的非首领死亡时，引发半径 112 的冰爆，造成 60% 伤害，叠 1 层寒霜，满层冻 0.75 秒。" },
    { id: "zero_shards", name: "冰晶碎裂", desc: "在目标周围向外发射 8 枚冰锥，造成 30% 伤害，叠 1 层寒霜，满层冻 0.6 秒。" },
    { id: "zero_cross", name: "十字冰架", desc: "在目标处横向贯穿一道冰束，造成 60% 伤害，每轮叠 2 层寒霜，满层冻 1.5 秒。" },
    { id: "zero_guard", name: "凝霜屏障", desc: "每轮发射都清除炮台周围 150 像素内的敌弹。" },
  ],
  cluster: [
    { id: "cluster_swarm", name: "蜂群制导", desc: "5 枚子弹药分别追踪爆心 320 内的其他敌人。未锁定的按原弹道散布。" },
    { id: "cluster_echo", name: "震中复爆", desc: "首爆 0.45 秒后，在原点追加一次 80% 伤害的爆炸。" },
    { id: "cluster_outer", name: "双环封锁", desc: "首轮子弹药爆炸后，外围再落下 5 枚子弹药。" },
    { id: "cluster_fire", name: "燃烧战斗部", desc: "首爆点燃敌人，持续 3 秒，每秒造成导弹伤害的 25%。" },
    { id: "cluster_twin", name: "双弹迂回", desc: "左右各发射 1 枚追踪弹，每枚保留 70% 威力和整组子弹药。" },
  ],
  thousand: [
    { id: "blade_extra", name: "八方刃阵", desc: "环绕护身的巨刃从 6 把增至 8 把，旋转半径从 132 扩至 168。" },
    { id: "blade_return", name: "回旋重斩", desc: "飞刃折返后，回程命中额外造成 60% 伤害。" },
    { id: "blade_frost", name: "寒铁刃", desc: "飞刃叠 1 层寒霜，满层冻 0.7 秒，去程与回程均生效。" },
    { id: "blade_arc", name: "电弧飞刃", desc: "每枚飞刃首次命中时电击附近 2 个目标，各造成 45% 伤害。" },
    { id: "blade_vortex", name: "驻留刃涡", desc: "每枚飞刃在折返点留下 1 秒刃涡，持续造成 80% 范围伤害。" },
  ],
  starbreaker: [
    { id: "star_parallel", name: "副轨点火", desc: "主光柱两侧的导引光束也能贯穿敌人，各造成 35% 伤害。" },
    { id: "star_remnant", name: "恒星余烬", desc: "爆心留下 2 秒辐射区，每秒造成光柱伤害的 35%。" },
    { id: "star_pull", name: "引力坍缩", desc: "牵引 260 内的非首领，0.4 秒后在中心追加 60% 范围伤害，首领也会受伤。" },
    { id: "star_mark", name: "破甲标记", desc: "主目标后续受到的伤害增加 25%，持续 1.5 秒。同类易伤取最高值。" },
    { id: "star_satellite", name: "伴星殉爆", desc: "锁定爆心附近另外 2 名敌人，各引发一次 40% 伤害的爆炸。" },
  ],
  plague: [
    { id: "plague_stack", name: "二次感染", desc: "命中仍在感染中的敌人时，本次施加的侵蚀每秒伤害翻倍。" },
    { id: "plague_charge", name: "回收孢子", desc: "一次毒环命中至少 3 名敌人，大招能量恢复 6 点。" },
    { id: "plague_cloud", name: "毒雾巢穴", desc: "释放毒环时原地留下 2 秒毒雾，每秒造成 35% 伤害。" },
    { id: "plague_slow", name: "黏性菌丝", desc: "减速普通敌人 45%，持续 2 秒。期间毒伤增加 35%，对首领也能增伤。" },
    { id: "plague_shield", name: "寄生供能", desc: "每命中 1 名敌人恢复蛇头 2% 护盾，每轮最多恢复 8%。" },
  ],
  valkyrie: [
    { id: "val_cross", name: "十字断空", desc: "垂直方向追加一刀，造成 70% 伤害。" },
    { id: "val_nova", name: "坠星重击", desc: "落点 108 范围内追加 55% 震荡伤害。" },
    { id: "val_leech", name: "回流装甲", desc: "每次出击命中时恢复蛇头 3% 护盾。" },
    { id: "val_arc", name: "电光连斩", desc: "斩击传向附近最多 3 个其他目标，各造成 50% 伤害。" },
    { id: "val_freeze", name: "寒月封锋", desc: "沿途普通敌人叠 2 层寒霜，满层冻 1 秒，对首领追加 40% 伤害。" },
  ],
  carrier: [
    { id: "carrier_escort", name: "护航机组", desc: "两翼各增设 1 门贯穿炮，副炮各造成 65% 伤害。" },
    { id: "carrier_chain", name: "广域电网", desc: "电网的连锁目标从 4 个增至 8 个。" },
    { id: "carrier_carpet", name: "地毯空袭", desc: "主炸弹两侧追加 2 枚小炸弹，各造成主爆 45% 的伤害。" },
    { id: "carrier_cage", name: "电磁禁锢", desc: "电网为主目标叠 2 层寒霜，满层冻 1.2 秒。" },
    { id: "carrier_guard", name: "近防系统", desc: "每 0.5 秒独立拦截蛇头 240 内最近的 3 枚敌弹。无目标或盘踞时照常运行。" },
  ],
};

export function superTraits(id: WeaponId): readonly SuperTrait[] {
  return pools[id] ?? [];
}
