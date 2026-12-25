import type { WeaponId } from "../config/weapons";

export interface SuperTrait {
  id: string;
  name: string;
  desc: string;
}

// 存档保存稳定的特性 ID，不依赖卡池中的下标或本地化标题。
const pools: Partial<Record<WeaponId, readonly SuperTrait[]>> = {
  stormgun: [
    { id: "storm_triple", name: "三管齐射", desc: "增设中央枪管，每轮从 2 发变为 3 发。" },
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
    { id: "zero_deep", name: "深度冷冻", desc: "普通敌人的基础冻结时间从 1.5 秒延长至 2.4 秒。" },
    { id: "zero_shards", name: "冰晶碎裂", desc: "在目标周围向外发射 8 枚冰锥，造成 30% 伤害并冻结 0.6 秒。" },
    { id: "zero_cross", name: "十字冰架", desc: "在目标处横向贯穿一道冰束，造成 60% 伤害并冻结 1.5 秒。" },
    { id: "zero_guard", name: "凝霜屏障", desc: "每轮发射都清除炮台周围 150 像素内的敌弹。" },
  ],
  cluster: [
    { id: "cluster_swarm", name: "蜂群弹仓", desc: "每枚导弹携带的延时子弹药从 5 枚增至 8 枚。" },
    { id: "cluster_echo", name: "震中复爆", desc: "首爆 0.45 秒后，在原点追加一次 80% 伤害的爆炸。" },
    { id: "cluster_outer", name: "双环封锁", desc: "首轮子弹药爆炸后，外围再落下 5 枚子弹药。" },
    { id: "cluster_fire", name: "燃烧战斗部", desc: "首爆点燃敌人，持续 3 秒，每秒造成导弹伤害的 25%。" },
    { id: "cluster_twin", name: "双弹迂回", desc: "左右各发射 1 枚追踪弹，每枚保留 70% 威力和整组子弹药。" },
  ],
  thousand: [
    { id: "blade_extra", name: "八方刃阵", desc: "每轮向外发射的折返飞刃从 6 枚增至 8 枚。" },
    { id: "blade_return", name: "回旋重斩", desc: "飞刃折返后，回程命中额外造成 60% 伤害。" },
    { id: "blade_frost", name: "寒铁刃", desc: "飞刃命中冻结敌人 0.7 秒，去程与回程均生效。" },
    { id: "blade_arc", name: "电弧飞刃", desc: "每枚飞刃首次命中时电击附近 2 个目标，各造成 45% 伤害。" },
    { id: "blade_vortex", name: "驻留刃涡", desc: "每枚飞刃在折返点留下 1 秒刃涡，持续造成 80% 范围伤害。" },
  ],
  starbreaker: [
    { id: "star_parallel", name: "副轨点火", desc: "主光柱两侧的导引光束也能贯穿敌人，各造成 35% 伤害。" },
    { id: "star_remnant", name: "恒星余烬", desc: "爆心留下 2 秒辐射区，每秒造成光柱伤害的 35%。" },
    { id: "star_pull", name: "引力坍缩", desc: "命中时，将爆心周围 260 像素内的普通敌人拉向中心。" },
    { id: "star_mark", name: "破甲标记", desc: "光柱击中的主目标易伤 1.5 秒，所有武器都能对其增伤。" },
    { id: "star_satellite", name: "伴星殉爆", desc: "锁定爆心附近另外 2 名敌人，各引发一次 40% 伤害的爆炸。" },
  ],
  plague: [
    { id: "plague_stack", name: "二次感染", desc: "命中仍在感染中的敌人时，本次施加的侵蚀每秒伤害翻倍。" },
    { id: "plague_charge", name: "回收孢子", desc: "一次毒环命中至少 3 名敌人，大招能量恢复 6 点。" },
    { id: "plague_cloud", name: "毒雾巢穴", desc: "释放毒环时原地留下 2 秒毒雾，每秒造成 35% 伤害。" },
    { id: "plague_slow", name: "黏性菌丝", desc: "毒环额外减速命中的敌人 2 秒。" },
    { id: "plague_shield", name: "寄生供能", desc: "每命中 1 名敌人恢复蛇头 2% 护盾，每轮最多恢复 8%。" },
  ],
  carrier: [
    { id: "carrier_escort", name: "护航机组", desc: "两翼各增设 1 门贯穿炮，副炮各造成 65% 伤害。" },
    { id: "carrier_chain", name: "广域电网", desc: "电网的连锁目标从 4 个增至 8 个。" },
    { id: "carrier_carpet", name: "地毯空袭", desc: "主炸弹两侧追加 2 枚小炸弹，各造成主爆 45% 的伤害。" },
    { id: "carrier_cage", name: "电磁禁锢", desc: "电网首次接触主目标时，将其冻结 1.2 秒。" },
    { id: "carrier_guard", name: "近防系统", desc: "每轮射击拦截蛇头周围 240 像素内最近的 3 枚敌弹。" },
  ],
};

export function superTraits(id: WeaponId): readonly SuperTrait[] {
  return pools[id] ?? [];
}
