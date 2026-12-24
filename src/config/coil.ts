/** 盘踞护盾与蓄力出击：护盾按比例结算，0 为破裂，1 为满。 */

export const COIL = {
  /** 身体收拢时长；收拢完成前松开只会散开，不会出击 */
  gather: 0.24,
  scatter: 0.26,
  /** 护盾容量，随敌人伤害同步增长；第一波约等于 15 发射手子弹 */
  capacity: 125,
  /** 身体越长护盾越厚：8 节为基准，每多一节 +2.5% */
  lengthBase: 0.8,
  lengthAdd: 0.025,
  startMin: 0.25,
  startCost: 0.08,
  /** 撑盾每秒自然消耗 */
  drain: 0.07,
  regen: 0.13,
  regenDelay: 0.8,
  cooldown: 0.5,
  /** 破盾后的破绽：减速、武器停火、不能再盘踞 */
  breakT: 1.7,
  breakSpeed: 0.55,
  low: 0.3,
  /** 不同来源对护盾的伤害倍率 */
  blastMul: 1.3,
  contactMul: 0.6,
  groundMul: 0.7,
  leechDrain: 0.2,
  sourceGap: 0.2,
  contactKnock: 340,
  /** 蓄力：只靠时间最多攒到 holdMax，其余要靠挡弹 */
  holdMax: 0.2,
  holdTime: 1.2,
  chargeBullet: 0.16,
  chargeBlast: 0.12,
  chargeContact: 0.05,
  /** 盘踞超过这个时间，迫击炮和自爆虫会加速逼近 */
  huntAfter: 1.3,
  huntMortar: 2,
  huntBomber: 1.4,
  /** 界面盖住战斗时松开了按键，恢复后留出的反应时间 */
  resumeGrace: 0.8,
  inner: 32,
  pitch: 25,
  pad: 9,
  minRadius: 54,
  settle: 300,
} as const;

export const STRIKE = {
  /** 出击全程均速，先快后慢。8 节身体时射程 162～450，24 节后封顶。 */
  meanSpeed: 900,
  minTime: 0.18,
  maxTime: 0.5,
  lengthCap: 1.4,
  damage: 46,
  damagePerWave: 9,
  chargeMul: 2.6,
  reach: 20,
  knock: 620,
  knockCharge: 280,
  /** 起手震开贴身敌人并清掉护盾边缘的子弹 */
  nova: 26,
  novaCharge: 60,
  novaDamage: 0.35,
  /** 满蓄力落点爆震 */
  burst: 128,
  burstDamage: 0.6,
} as const;

/** 一次爆炸最多伤到的身体节数，离爆心最近的先受伤 */
export const BLAST_SEG_CAP = 4;
