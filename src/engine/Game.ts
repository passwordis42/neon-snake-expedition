import { FOE_SKIN } from "../config/foeSkin";
import { archiveOf, clearMilestone, launch, register, unreadCount } from "../gameplay/archive";
import { openArchive } from "../ui/lineArchive";
import { waveOpen, waveAfter, bossAfter } from "../gameplay/lineRadio";
import { OVERCHARGE, ULT_CHARGE } from "../config/ultCharge";
import { BASE_ATTACK_RATE, nextWeaponCooldown } from "../config/attackSpeed";
import { cruiseBonus, CRUISE_CAP, headImpact, recoveryFloor, regenerate, repairMultiplier, salvageShield } from "../gameplay/survival";
import { highChance, luckBonus } from "../gameplay/rewardOdds";
import { DamageSignals, drawShieldBreak, restartLevel } from "./damageSignals";
import { ALTAR, type AltarResult } from "../gameplay/altar";
import { resolveAltar, drawAltar, altarHud, markAltar, altarBurst } from "./altar";
import { CoinMagnet } from "./coinMagnet";
import { OpeningRoute, openingGems } from "./openingRoute";
import { crateReport, noteCrate, upgradeEffect, type CrateLog, type CrateSource } from "../gameplay/runFeedback";
import { bayPage, enterBayPage, playBayMotion } from "../ui/bayMotion";
import { bayShortcuts, closeBaySheet, openBaySheet } from "../ui/baySheet";
import { bayIcon, launchLogo, launchStage, roster, showMachine } from "../ui/launchBay";
import { showOst } from "../ui/ostPlayer";
import { closeGameDialog } from "../ui/gameDialog";
import { openRepairRules } from "../ui/repairRules";
import { openCampaignRestart } from "../ui/restartCampaign";
import { gunCredit } from "../gameplay/damageLedger";
import { pauseDamage } from "../ui/pauseDamage";
import { recordDamage, damageSummary } from "../gameplay/damageReport";
import { awardTraitPoint, eligibleGuns, placeTraitStation, traitChoices, TRAIT_RADIUS } from "../gameplay/traitStation";
import { drawTraitPad, markTraitPad, traitSignal } from "./traitPad";
import { applyReward, rollRewards, type RewardCard } from "../gameplay/rewards";
import { collectWeaponCrate, hasFreeMount } from "./weaponCrate";
import { hasTrait, packTraits, syncTraitLoadout, traitIds, type SuperTrait, type TraitSelection } from "../gameplay/superTraits";
import { bonusHtml, traitHtml } from "../ui/rewards";
import { ChapterEncounter, damageTower, enterGate, gateCue, layoutChapterRoute, routeLesson } from "./chapterRoute";
import { BAY, repairBay, type RepairPad } from "../gameplay/repairBay";
import { drawLava, drawSystems, leaveLava } from "./combatReadout";
import { loadSupportArt } from "../ui/supportArt";
import { canFitEquipment, supplyMount, syncLoadout } from "../gameplay/bodyCapacity";
import { openingHeadHp } from "../config/meta";
import { openingCore, bodyCell, recharge, fullyCharge, SHIELD_DELAY } from "../gameplay/segmentShields";
import { amplifierPower, magnetReach, shieldRate, supportLevel, SUPPORT_IDS, unitOffer, fieldSpeed, relayRate, repairTick, SUPPORT, type SupportId } from "../gameplay/support";
import { drawSupport, drawRepairDrones, showRepairs, supportArt, supportKey, supportSize } from "./supportView";
import { paintFormation, segmentName, unitIcon } from "../ui/workbench";
import { stationAlert, stationHtml, offerDetails, type StationView } from "../ui/station";
import { Application, Container, RendererType, Sprite, Texture } from "pixi.js";
import { LayeredSpriteRegistry } from "../assets/LayeredSpriteRegistry";
import { clearanceHud, cleanupPursuit } from "./clearance";
import { tickRift, type RiftCombo } from "./valkyrie";
import { CLUSTER, STORM_BURST_CHANCE } from "../config/ultimate";
import { addChill, blizzard, chillSpeed, controlImmune, tickChill, type ChillState } from "../gameplay/chill";
import { PulseBurst, frostRing, refractLaser, reignite, splitWarhead } from "./primarySpecial";
import { RIFT, pocketDeadline, pocketDestination, riftAction, riftHold, tickPocketClock, tickPocketReturn, type PocketRun, type RiftPortal } from "../gameplay/pocketFlow";
import { Assembly } from "./assembly";
import { fusionParts, fusionSnapshot, type FusionSnapshot } from "../gameplay/weaponFusion";
import { drawJet, drawJets, fireLane, type Jet } from "./flameJet";
import { sniperTarget, lobVials, drawVial, tickVial, type Lob } from "./groundPatterns";
import { bladeIntercept, calibrateRound, clearPulse, hookEnemy, mineFragments } from "./groundSpecials";
import { MapFlight } from "./flight";
import { clearReward, coinDropChance, cratePace, creditCoin, saleRefund, startingGold } from "../gameplay/economy";
import { ARENA, MOVE, RAM, SUBGUN } from "../config/movement";
import {
  BOSSES,
  CAMPAIGN,
  CHAPTERS,
  POCKETS,
  WAVE_PICKUP_SECONDS,
  WAVES_PER_CH,
  bossKindFor,
  chapterOf,
  isBossWave,
  waveDuration,
  waveLabel,
  type PocketId,
} from "../config/campaign";
import { canSpawnFoe, encounter, isRanged } from "../config/encounters";
import { ENEMY, enemyPool, scaleDmg, scaleHp } from "../config/enemies";
import { META, supplySlots } from "../config/meta";
import { bodyDefense, syncBodyDefense, type BodyDefense } from "../gameplay/bodyDefense";
import { cacheDue, talentValue, type TalentId } from "../config/talents";
import { GRADES, gradeLabel, sameGun, copyCount, canCombine, canUpgradeGun, supplyTarget, rollGun, grantMod, collectCopy, type GunCard } from "../gameplay/armament";
import { HullFx } from "./hullFx";
import { bladeOuterRadius } from "../gameplay/weaponArea";
import { cardOdds, weaponTuning, variantName, variantRank, type WeaponMods } from "../gameplay/weaponMods";
import { GALE_DRAIN_DISCOUNT, LEGACY_INTERVAL, LEGACY_RATE, RARITY, SCHOLAR_CAP, scholarPercent } from "../config/perks";
import { isAirborne, isAutonomous, MINE_FIELD } from "../config/weapons";
import { away as bomberAway, bombImpact, sortieHud } from "./bomber";
import { wingmates, airPose, drawAirStrike, drawMines, fireWing, drawFlightDeck, flightShadow, recallWing, tickWing } from "./airWing";
import { tailIcon } from "../ui/tailIcon";
import { newTail, tailCost, TAILS, type TailRig } from "../gameplay/tail";
import { dealSupply, skipsAfterRefresh, type ShopSkips, trackedMissing, trackedRecipe, supplyPool, onSale, hasNewSupply, normalizeSupplyOffers, type SupplyCard } from "../gameplay/supply";
import { castTail, drawTail, drawTailAttacks, resetTail, tailSkillState, tickTail } from "./tailBlade";
import { CHIP_RULES, CHIPS, hasChip, type ChipId } from "../config/chips";
import { loadKit, missingSignature, permanentKit, saveKit } from "../gameplay/hangar";
import { renderLab, LAB_TABS, type LabTab } from "../ui/hangar";
import { researchedTails } from "../gameplay/tailResearch";
import { BUILD, chipEffect, chipPower, equippedGrade, pendingChips, confirmChipGrades, traitCapacity, equipChip, linksWeapon, switchChip, utilityDamageMul, type ChipBag, type ChipDrop } from "../gameplay/chipKit";
import { collectChip, dropChip, recoverBossChips } from "./chipLoot";
import { applyBounty, waveReceipt, type BossSeat } from "../save/rewards";
import { branchHudLabel, type BranchSlot } from "../config/branches";
import {
  SEG,
  bodyCapacity,
  heavyMaxHp,
  normalMaxHp,
  scoreToGrow,
  weaponMaxHp,
  type SegKind,
} from "../config/segments";
import { prepareEndlessKit } from "../gameplay/endlessKit";
import { SOUL_REWARD_MULTIPLIER, waveSoulBase } from "../config/souls";
import { SNAKES, SNAKE_IDS, ultPower, type SnakeId } from "../config/snakes";
import {
  BASE_WEAPON_IDS,
  EVOS,
  FUSION_LEVEL, weaponLevel,
  WEAPONS,
  WEAPON_SCHOOLS,
  computeSynergy,
  countSchool,
  findEvolution,
  ingredients,
  triadProgress,
  type TriadProgress,
  schoolBond,
  weaponCooldown,
  weaponDamage,
  weaponSchool,
  type WeaponId,
} from "../config/weapons";
import { triadHud } from "../ui/triads";
import { mulberry32 } from "../gameplay/r8";
import { arsenalFor, KILL_MILESTONES, startingWeapons } from "../gameplay/arsenal";
import { dailyContent, heatContent, jumpSettings, medalContent, renderBayPage, settingsContent } from "../ui/bayPages";
import { codexContent, codexPage, selectCodexEntry, type CodexTab } from "../ui/codex";
import { arsenalNoticeHtml } from "../ui/arsenal";
import { BRACE, GAS, ROCK } from "../config/caves";
import { caveAt, layoutRocks, type Cave, type RockLayout } from "../gameplay/caves";
import { coilPose, createRig, finishCoil, moveCoil, moveStrike, resetCoil, shieldBullet, shieldContact, shieldCovers, shieldTake, stepCoil, striking, underShield, aimLocked } from "./coilControl";
import { aimedTarget, drawSight, gunAngle, impactPoint, sightFor, type Sight } from "./fireControl";
import { drawSaw, landAcid } from "./triadWeapons";
import { fireSuper, scatterCluster, toxicRing } from "./superWeapons";
import type { WeaponRange } from "./weaponRange";
import { createTrialSave, createRangeSave } from "../save/preview";
import { fusionSummary } from "../ui/fusionShow";
import { developerModeEnabled, rangeUrl, trialUrl } from "../gameplay/developerMode";
import { developerSetting, toggleDeveloperMode } from "../ui/developerMode";
import { RANGE_TARGET_CAP } from "./rangeTargets";
import { onIceDeath, guideCluster, drawIceCluster, drawClusterShot, type ClusterFx } from "./iceCluster";
import { drawStarPlague } from "./starPlague";
import { drawWingBlade, drawWingBladeShot, tickCarrierGuard } from "./wingBlade";
import { coolBarrels, drawStormDragonShot, drawStormDragon, drawLavaBed, dragonImpact, stormImpact, stormJump } from "./stormDragon";
import { drawCoil } from "./coilView";
import { DashWake } from "./dashView";
import { bossExtra, drawFoeTells, separateFoes, updateFoe, updateStrikes, type FoeMind, type Spiral, type Strike } from "./foes";
import { perimeterSpawn } from "../gameplay/perimeterSpawn";
import { createDirector, deployment, reinforcementSlots, pickSquad, squadSpots, type DirectorState } from "../gameplay/director";
import { BOSS_EXTRA, FOE, DRAFT, HOTBARREL_RATE, PACTS, THREAT, threatDmg, threatHp, weaponSlots, levelCost, transferXp, type PactId } from "../config/threat";
import type { CombatToastKind, FirstToastKind } from "../config/r14";
import { Tactics, type FoeNav } from "./tactics";
import { TerrainMap } from "./terrainMap";
import { TerrainView, type TerrainActor } from "./terrainView";
import { ArenaView } from "./arenaView";
import { FieldMarkers } from "./fieldMarkers";
import { SegmentHits } from "./segmentHits";
import { HeadVitals } from "./headVitals";
import { VITALS } from "../gameplay/headVitals";
import { drawMount, drawOrbitBlades, MOUNTS } from "./weaponView";
import { HintLayer } from "./hintLayer";
import { SkinShop, type SkinSpec } from "./skins";
import { BARREL, GRASS, WALL, WATER } from "../config/terrain";
import { barrelDamage, debrisDamage, emptyTerrain, grassAt, ignite, isCold, isElectric, layoutTerrain, openGround, poolAt, pushOutOfWalls, restockTerrain, slamDamage, tickGrass, wallAlive, wallAt, wallBetween, wetMul, type Barrel, type Pool, type Terrain, type Wall } from "../gameplay/terrain";
import { drawEnemyStatus, fireContact, shatterIce } from "./enemyStatus";
import { FxSystem } from "./fx";
import { COIL, STRIKE } from "../config/coil";
import { blocksCharge, strikeReady, unwindSpeed } from "../gameplay/coil";
import { HITSTOP, SLOWMO, feelOf, requestHitstop, type WeaponFeel } from "../config/juice";
import { addKnock, decayKnock, knockResist, ramDamage, ramEnergyCost, ramKnock, ramResultText } from "../gameplay/ram";
import {
  applyShopReroll,
  bladeArray,
  bladeCount,
  campaignClearBonus,
  chargePlan,
  contactDue,
  dailyStreams,
  enemyDisplayWidth,
  rollDistrict,
  furnacePlan,
  openLane,
  laserPlan,
  pickupDisplayWidth,
  pickSafeSpawn,
  pocketExitPlan,
  prunePendingBranches,
  rearWeaponMul,
  settlementRecap,
  headMarkPoints,
  settleWeaponRows,
  shopRerollQuote,
  shopWeaponPrice,
  starPlan,
  tickCharger,
  tickSummoner,
  ventCenter,
  type AttackPlan,
  type ChargerState,
  type PocketSource,
} from "../gameplay/r15";
import { CAMERA_LEAD, CHARGER, HEAD_MARK, LANE, SPAWN_SAFE, TUTORIAL } from "../config/r15";
import { BOSS_P2, ELITE, ELITE_MODS, ELITE_SHIELD, GRAVITY, MEDIC, SKILLS, eliteChance, type EliteAffix } from "../config/r3";
import { applyEliteShield, medicAnchor, shielderDamageMul } from "../gameplay/r3";
import {
  AURA_BY_AFFIX,
  BOSS_CUTIN_KEYS,
  BULLET_CAP,
  DECAL_BY_CHAPTER,
  ENEMY_BULLET_CAP,
  EVENTS,
  EVENT_RULES,
  HEAT_LEVELS,
  PARTICLE_CAP,
  ROUTES,
  SCHOOL_ICON,
  SCHOOL_NAME,
  VFX_CAP,
  type EventId,
  type PresetId,
  type RouteId,
} from "../config/r4";
import {
  applyFormationPreset,
  clampHeat,
  createEvent,
  eventTriggerDelay,
  eventWindow,
  heatMods,
  pickEvent,
  pickRift,
  repairCostOf,
  tickEmpStorm,
  tickOrbitalDrop,
  unlockedHeat,
  type EventState,
} from "../gameplay/r4";
import { r34Icon } from "../ui/r34";
import { ACHIEVEMENTS } from "../config/achievements";
import { ACH_CATEGORY_MEDAL, ACH_CATEGORY_NAME, ACH_CATEGORY_OF, JUICE, RANK_MEDAL, SNAKE_R6 } from "../config/r6";
import { BOSS_PART_NAME, BOSS_WARN, COMBO, PART_BREAK } from "../config/r8";
import { SKILL_READY } from "../config/r9";
import { CRIT_FLOAT, DAILY_RULES, GIZMO, SPEEDLINE } from "../config/r10";
import {
  affixIdsOf,
  applyDailyRecord,
  capacitorDamage,
  dailyBrief,
  dailyModsOf,
  dailyRng,
  gizmoHudLabel,
  heatVentHurtsPlayer,
  inspectWeaponHtml,
  placeChapterGizmos,
  shouldSpeedLines,
  tickCapacitor,
  tickFrostPillar,
  tickGravityAnchor,
  tickHeatVent,
  utc8DateKey,
  type DailyMods,
  type Gizmo,
} from "../gameplay/r10";
import { DASH_GHOST, FUSION_SHOW, MAGNETIC_FIELD, R11_MUTATORS, type R11MutatorId } from "../config/r11";
import { PROTOCOLS, PROTOCOL_IDS, WEATHER, type ProtocolId } from "../config/r12";
import { CTRL_HELP, TURN_FEEL_HINT, V10_RETICLE } from "../config/r13";
import { NO_PAD, clampCamera, keepCoilVisible, touchCameraPad } from "../gameplay/camera";
import { isTouchUiHint } from "../gameplay/r13";
import { PROTOCOL_BRIEF, R14_TOAST } from "../config/r14";
import {
  autoPauseOnHide,
  bossP2Hint,
  bossWarnText,
  consumeBossP2Cue,
  copyPlainText,
  createActionGate,
  createFirstToastFlags,
  createToastQueue,
  enqueueCombatToast,
  formatBattleReport,
  protocolBriefOf,
  releaseGate,
  shouldPlayBossAlarm,
  stayPausedOnShow,
  takeFirstToast,
  tickCombatToast,
  tryAcquireGate,
  type ActionGate,
  type CombatToastQueue,
  type FirstToastFlags,
} from "../gameplay/r14";
import {
  WeatherPool,
  activeProtocol,
  applyTurnFeel,
  bossReticleTargets,
  dashRegenWithProtocol,
  grazeUltCapOf,
  headHpWithProtocol,
  lowHpWarnActive,
  weatherDrawAlpha,
  protocolDmgMul,
  protocolRateMul,
  smoothDesiredHeading,
  topWeaponShares,
  turnDampOf,
  turnFeelOf,
  weaponShareName,
  type ProtocolMods,
} from "../gameplay/r12";
import { pauseHeader, pauseBuild, pauseDetails } from "../ui/pauseInventory";
import {
  assignEliteTraits,
  bumpBounty,
  canSplitCore,
  collectGrazeThreats,
  createBounty,
  fusionShowcaseEnabled,
  inMagneticField,
  magneticSlowMul,
  mirrorShieldMul,
  overdriveCritAdd,
  overdriveSpdMul,
  shouldStartBounty,
  splitCoreSpawn,
  tickBounty,
  tryGraze,
  type BountyState,
} from "../gameplay/r11";
import {
  createGuideState,
  guideCopy,
  resolveHotkey,
  startGuide,
  tickGuide,
  volumeTier,
  type GuideState,
  type HotkeyContext,
} from "../gameplay/r7";
import {
  bossPartVulnMul,
  bumpCombo,
  comboGoldMul,
  comboMagnetMul,
  comboTier,
  grantChapterFreeRefresh,
  HIGHLIGHT_COPY,
  partBrokenLabel,
  tickCombo,
  type HighlightKind,
} from "../gameplay/r8";
import {
  abandonButtonLabel,
  applyEmpSurviveHeal,
  clickAbandon,
  comboGoldBonusPct,
  comboGoldLabel,
  comboGoldTier,
  createAbandonConfirm,
  newlyReadySkills,
  resetAbandonConfirm,
  settleBuildSummary,
  skillReadyFlags,
  tickAbandonConfirm,
  type AbandonConfirmState,
  type SkillReadyFlags,
} from "../gameplay/r9";
import { ENDLESS_SHOP, HEAT_FAIR, HYPER_CORE, type GameSettings, type ShakeLevel } from "../config/r5";
import { dashVisual, gradeRun, isSharpTurn, sparkCount } from "../gameplay/r6";
import { bumpAchievement, claimAllAchievements } from "../gameplay/achievements";
import { mergeBlastFloat, mergeFloats, ParticlePool, type DamageFloat } from "../gameplay/particles";
import {
  bossHealthPool,
  bountyHpMulFor,
  campaignBossWeaponMul,
  campaignSpdMul,
  campaignSpawnRate,
  capEnemySpdMul,
  capShotSpdMul,
  displayedWaveOf,
  endlessBossMode,
  endlessShopPrice,
  endlessSpdMul,
  isEndlessWave,
  shakeAmp,
} from "../gameplay/r5";
import { loadSettings, persistSettings } from "../gameplay/settings";
import { applyFusionPlan, fuseNormals, heavySubgunMul, planFusionById } from "../gameplay/fusion";
import { applyAppleHeal, appleHealAmount, missingHp, repairAll, restartIfRepaired } from "../gameplay/heal";
import {
  appleSurgeRateOf,
  applySynergyBoost,
  detonateBonus,
  fusionThresholdOf,
  goldMulOf,
  magnetRadiusOf,
  overclockRateMul,
  shockVulnMul,
  subgunPierceOf,
  superconductMul,
  ultRefundOf,
} from "../gameplay/chips";
import { absorbShield, beginHeadChipWave, lastStandRateOf, onHeadDamage, tickHeadChips } from "../gameplay/headChips";
import { canDash, currentSpeed, mouseAimHeading, nextDashLock, steerHeading, turnOmega } from "../gameplay/movement";
import { PathTrail, sampleBody } from "../gameplay/path";
import { attackTargets, touchedCore } from "./bossTargets";
import { angDiff, circlesHit, clamp, dist, pick, rnd, segDist } from "../gameplay/math";
import { STAGES, type Checkpoint, type Stage } from "../save/expedition";
import { SaveManager } from "../save/SaveManager";
import { AudioBus } from "./audio";
import { adjustMix, resetMix, mixPanel } from "../ui/mixPanel";
import { Dispatch, opening, craftCall, phaseCalls, squadCall, type Call, type Line } from "../gameplay/dispatch";
import { dispatchHtml, showDispatch } from "../ui/dispatch";
import { battleTrack } from "./music";
import { Input } from "./input";
import { bindDualStick, drawStickStatus } from "./dualStick";
import { TouchTutorial } from "./touchTutorial";
import { beginPen, commitPen, fadedPen, penLayer, type Pen, type PenLayer } from "./shapes";
import { SpriteBook } from "./spriteBook";
import { patchHtml } from "./htmlPatch";
import { Quality, QUALITY_NAME, type QualitySetting } from "./quality";
import { perkIcon } from "../ui/perkIcons";
import { segIcon, snakeIcon, svgIcon, weaponIcon } from "../ui/icons";
import { chipIcon } from "../ui/chipIcons";
import { handleChipFusion } from "../ui/chipFusion";
import { chipPackDetails } from "../ui/chipPack";
import { bindInspection, positionHint } from "../ui/inspection";
import { drawHead, drawHull } from "../assets/procedural";
import { paintWeaponArt } from "../ui/weaponArt";
import { assetUrl } from "../assets/assetUrl";

type GameState = "menu" | "play" | "pause" | "ui" | "cutin" | "dying";

export interface Seg {
  bodyDefense?: BodyDefense;
  mountVersion?: number;
  support?: SupportId;
  supportLevel?: number;
  medicTwin?: boolean;
  /** 在有顶盖的山洞里，敌方弹体打不到 */
  cover?: boolean;
  /** 正贴着岩体 */
  brace?: boolean;
  id: number;
  kind: SegKind;
  hp: number;
  maxHp: number;
  radius: number;
  invuln: number;
  armor: number;
  paralyzed: boolean;
  weaponId: WeaponId | null;
  weaponLv: number;
  mods?: WeaponMods;
  superTrait?: TraitSelection;
  guardT?: number;
  barrelHeat?: number;
  barrelGrace?: number;
  twin?: boolean;
  grade?: 0 | 1 | 2 | 3;
  fusionPoints?: number;
  copies?: 1 | 2;
  bladeClockT?: number;
  bladePose?: { x: number; y: number; ang: number }[];
  cd: number;
  overclock: number;
  x: number;
  y: number;
  ang: number;
  aim: number;
  recoil: number;
  flash?: number;
  hpLag?: number;
  branch3?: string;
  branch5?: string;
  shield?: number;
  shieldMax?: number;
  coreCapacity?: number;
  legacyGrowth?: boolean;
  /** 旧断点已计入的长度加成，读档时移除标记并保留实际生命。 */
  bodyHp?: number;
  weaponShield?: number;
  shieldFlash?: number;
  shieldDelay?: number;
  counterCd?: number;
  lastStandUsed?: boolean;
  overloadT?: number;
  /** 仅本节进入干扰场时生效 */
  slowFireT?: number;
  trial?: boolean;
}

export interface Enemy extends ChillState {
  twinBoss?: boolean;
  rangeDummy?: boolean;
  iceBurst?: { credit?: string; damage: number; left: number };
  brandT?: number;
  starMarkT?: number;
  plagueSlowT?: number;
  plagueStack?: 1 | 2;
  id: number;
  type: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  spd: number;
  dmg: number;
  r: number;
  color: string;
  xp: number;
  gold: number;
  elite: boolean;
  boss: boolean;
  kind: number;
  ang: number;
  atk: number;
  slowT: number;
  vulnT: number;
  shockT: number;
  poisonT: number;
  poisonDps: number;
  burnSrc?: string;
  burnCredit?: string;
  /** 仅用于显示火焰接触，不延长伤害。 */
  fireTouchT?: number;
  infection?: { credit?: string; src: "shockwave" | "plague"; t: number; dps: number };
  flash: number;
  dead: boolean;
  phase?: number;
  segs?: { x: number; y: number; hp: number; maxHp: number }[];
  trail?: { x: number; y: number }[];
  windup?: number;
  charge?: number;
  cx?: number;
  cy?: number;
  affix?: EliteAffix;
  affix2?: EliteAffix;
  bounty?: boolean;
  convoy?: boolean;
  shieldHp?: number;
  shieldMax?: number;
  shieldIdle?: number;
  gravT?: number;
  gravOn?: number;
  healT?: number;
  fireMul?: number;
  p2?: boolean;
  stunT?: number;
  clone?: boolean;
  trueEye?: boolean;
  part?: "core" | "valve" | "node" | "turret" | "wreck" | "carapace" | "eye";
  partHp?: number;
  mount?: { dx: number; dy: number; node?: number };
  nextFlame?: number;
  wormPath?: PathTrail;
  parentId?: number;
  broken?: boolean;
  p2Hold?: number;
  partVuln?: boolean;
  skillWarn?: number;
  skillKind?: "charge" | "laser" | "star" | "furnace";
  slowMul?: number;
  burnMulT?: number;
  mutators?: R11MutatorId[];
  splitChild?: boolean;
  grazed?: boolean;
  armT?: number;
  charger?: ChargerState;
  summonWind?: number;
  summonLive?: number;
  summonOwner?: number;
  attackPlan?: AttackPlan;
  noLoot?: boolean;
  kx?: number;
  ky?: number;
  dotAcc?: number;
  dotT?: number;
  hitAng?: number;
  flashAt?: number;
  hitSrc?: string;
  /** 潮湿剩余时间 */
  wetT?: number;
  mind?: FoeMind;
  nav?: FoeNav;
  rushT?: number;
  /** 首领：已施放技能数、在场时间、是否狂暴 */
  skillN?: number;
  age?: number;
  enraged?: boolean;
}

interface HitOpts {
  credit?: string;
  core?: Enemy;
  chill?: number;
  chillOnce?: Set<number>;
  iceBurst?: number;
  slow?: number;
  freeze?: number;
  syn?: ReturnType<typeof computeSynergy>;
  src?: string;
  critRate?: number;
  critDmg?: number;
  fromX?: number;
  fromY?: number;
  flame?: boolean;
  explosive?: boolean;
  ram?: boolean;
  ignoreShield?: boolean;
  /** 受力方向，缺省时由 fromX/fromY 推出 */
  ang?: number;
  /** 持续伤害：不触发闪白、顿帧和命中音，数字合并显示 */
  dot?: boolean;
}

interface Bullet {
  credit?: string;
  lob?: Lob;
  jet?: Jet;
  returnChill?: Set<number>;
  chillOnce?: Set<number>;
  chill?: number;
  special?: number;
  specialRange?: number;
  superTrait?: TraitSelection;
  bounce?: number;
  linked?: boolean;
  arc?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  r: number;
  pierce: number;
  color: string;
  alpha: number;
  enemy?: boolean;
  homing?: boolean;
  guidedId?: number;
  slow?: number;
  freeze?: number;
  aoe?: number;
  split?: number;
  burn?: number;
  src?: string;
  critRate?: number;
  critDmg?: number;
  flame?: boolean;
  orb?: boolean;
  boomer?: boolean;
  ret?: boolean;
  out?: number;
  trav?: number;
  returnSegId?: number;
  hit: Set<number>;
  grazed?: boolean;
}

interface Pickup {
  sideCoin?: boolean;
  crateSource?: CrateSource;
  x: number;
  y: number;
  kind: "gem" | "coin" | "apple" | "crate" | "relic" | "magnet";
  v: number;
  chip?: ChipDrop & { seat?: BossSeat };
  pull?: boolean;
  vx?: number;
  vy?: number;
}

interface Footing {
  pool: Pool | null;
  ice: boolean;
  hidden: boolean;
}

interface Hazard {
  kind: "boost" | "vent" | "gate" | "tower";
  x: number;
  y: number;
  w: number;
  h: number;
  hp?: number;
  dir?: number;
  t?: number;
  warn?: number;
  pair?: number;
  cd?: number;
}

interface Zone {
  credit?: string;
  side?: "player" | "enemy" | "terrain";
  landingDelay?:number;
  special?: number;
  airDrop?: { x: number; y: number; duration: number };
  clusterFx?: ClusterFx;
  rift?: RiftCombo;
  superTrait?: TraitSelection;
  blast?: number;
  x: number;
  y: number;
  r: number;
  t: number;
  dps: number;
  color: string;
  kind: string;
}

export interface Run {
  crateLog?: CrateLog;
  cacheWave?: number;
  magnetWave?: number;
  routeGold?: number;
  runId?: number;
  tail?: TailRig;
  char: SnakeId;
  segs: Seg[];
  heading: number;
  energy: number;
  gold: number;
  score: number;
  xp: number;
  level: number;
  campaignCurve?: boolean;
  pendingLv: number;
  pacts: PactId[];
  rerolls: number;
  paidRerolls?: number;
  wave: number;
  kills: number;
  ult: number;
  perks: Record<string, number>;
  salvageKills?: number;
  chargeKills?: number;
  revive: boolean;
  wavesCleared: number;
  bosses: number;
  goldEarned: number;
  coinCarry: number;
  endless: boolean;
  endlessCleared: number;
  heat: number;
  uid: number;
  chips: ChipId[];
  chipPulse: Partial<Record<ChipId, number>>;
  dmgByWeapon: Record<string, number>;
  damageLedger?: Record<string, number>;
  freezeCoverage?: number;
  combo: number;
  maxCombo: number;
  comboT: number;
  partsBroken: number;
  appleSurgeT: number;
  nanobotT: number;
  pendingBranches: { segId: number; slot: BranchSlot }[];
  chipBag?: ChipBag;
  chipInUse?: ChipBag;
  chipFinds?: ChipId[];
  /** 自动攻击芯片的触屏临时切换，卸下后恢复玩家的常规设置。 */
  manualChipAim?: boolean;
  bagUnlocked?: boolean;
  socketUpgrades?: number;
  runT: number;
  dashLocked: boolean;
  route: RouteId | null;
  pendingRift?: PocketId;
  shopWave: number;
  shopModSeed?: number;
  /** 首波免费强化的随机种子。沿用旧档字段，v9.8.0 已在开场领过的局没有此值。 */
  openingDraft?: number;
  reward?: { seed: number; boss: boolean; hyper: boolean; luck: number; pocketReturn?: "fight" | "rest" };
  traits?: Partial<Record<WeaponId, TraitSelection>>;
  traitBonus?: number;
  traitPoints?: number;
  traitSeed?: number;
  arsenal?: WeaponId[];
  shopOffers: SupplyCard[];
  shopSkips?: ShopSkips;
  leftShop?: boolean;
  supplySize: number;
  shopFreeRefresh: number;
  shopRerollN: number;
  trackedRecipe?: WeaponId;
  chapterRefreshWave: number;
  blackMarket: boolean;
  eliteZone: boolean;
  repairZone: boolean;
  overclockMods: number;
  nanoArmor: number;
  hyperDmg: number;
  hyperSlots: number;
  ramKills: number;
  waveHurt: boolean;
  flawlessWaves: number;
  dmgAcc: number;
  partDamage?: number;
  overkill?: number;
  legacyDamage?: boolean;
  overflowSkip: number;
  neonDashT: number;
  daily: boolean;
  dailyDate: string;
  dailyAffixes: string[];
  shopBuys: number;
  gizmoFireT: number;
  appleDropT: number;
  bountyDone: boolean[];
  bountyWins: number;
  bountyGold: number;
  bountySouls: number;
  grazeCount: number;
  grazeUltWave: number;
  protocol: ProtocolId;
  gizmosTriggered: number;
  shopDiscount: boolean;
  nextWaveBlackMarket: boolean;
  challengeScore: number;
  campaignCleared: boolean;
  claimedCampaign: boolean;
  settled?: boolean;
  purchaseWave?: number;
  triads: TriadProgress[];
  lastHitSrc: string;
  lastHitFrom: string;
  ramHits: number;
  shopUndo: { tail?: TailRig; purchaseWave?: number; segs: Seg[]; gold: number; buys: number; offers: SupplyCard[] } | null;
}

const WEAPON_OPACITY = .5;
const isWeaponZone = (z: Zone) => z.side === undefined || z.side === "player";

/** 弹道会被护墙挡下的武器：索敌时跳过墙后的目标 */
const DIRECT_FIRE = new Set<WeaponId>(["blaster", "shotgun", "flamer", "dragon", "frost", "sniper", "stormgun", "missile", "cluster", "sunwheel"]);

/** 要用到渲染器的操作，渲染器就绪前先记下，就绪后补做 */
const ENGINE_ACTS = new Set(["start", "restartCampaign", "confirmNew", "dailyStart", "endlessHome", "practiceSticks"]);
const WAVE_GATE_MS = 15000;

/** 条形宽度保留一位小数，看不出的变化不去碰 DOM */
const barPct = (v: number) => Math.round(v * 10) / 10;

/** 等到浏览器真正画完一帧；后台标签页不触发 rAF，用定时器兜底。 */
function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 120);
    requestAnimationFrame(() => setTimeout(resolve));
  });
}

const $ = (id: string) => document.getElementById(id)!;

/** 第二触点或快速滑动后，浏览器可能不合成 click。只处理在原按钮内抬起的手指，并阻止重复点击。 */
function bindHudTap(btn: HTMLElement, action: () => void): void {
  btn.onclick = action;
  btn.addEventListener("touchend", e => {
    e.preventDefault();
    const t = e.changedTouches[0];
    if (t && !btn.matches(":disabled") && btn.contains(document.elementFromPoint(t.clientX, t.clientY))) action();
  }, { passive: false });
}

// 圆形范围与直接碰撞使用相同的多节敌人轮廓。一次攻击对同一个敌人只结算一次。
function touchesEnemy(e: Enemy, x: number, y: number, r: number): boolean {
  return circlesHit(x, y, r, e.x, e.y, e.r) || !!e.segs?.some(p => circlesHit(x, y, r, p.x, p.y, e.r * 0.8));
}

export class Game {
  app = new Application();
  world = new Container();
  arenaView = new ArenaView();
  skins = new SkinShop((key) => this.registry.image(key));
  lvOpts: RewardCard[] = [];
  private waveOpts: RewardCard[] = [];
  private traitOffer?: { gun: Seg; choices: SuperTrait[] };
  private traitStation: { x: number; y: number } | null = null;
  private traitStationVisited = false;

  get traitPad() {
    const r = this.run;
    return r?.traitPoints && !this.pocket && !this.range ? this.traitStation : null;
  }
  readonly hullFx = new HullFx();
  strikes: Strike[] = [];
  spirals: Spiral[] = [];
  director: DirectorState = createDirector();
  terrain: Terrain = emptyTerrain();
  terrainView = new TerrainView();
  tactics = new Tactics();
  terrainMap = new TerrainMap();
  private grassActors: TerrainActor[] = [];
  private roofAlpha = (c: Cave) => this.tactics.roofAlpha(this, c);
  /** 蛇头所在的地形，决定移速、转向和隐蔽 */
  footing: Footing = { pool: null, ice: false, hidden: false };
  splashT = 0;
  weatherFx!: PenLayer;
  private scenePen!: PenLayer;
  private weaponPen!: Pen;
  fx!: Pen;
  dangerFx!: PenLayer;
  headMark!: PenLayer;
  actorLayer = new Container();
  fxTop!: PenLayer;
  reticleLayer = new Container();
  reticleSprites = new Map<string, Sprite>();
  weather = new WeatherPool(WEATHER.cap);
  aimSmooth: number | null = null;
  registry = new LayeredSpriteRegistry();
  readonly range: WeaponRange | null;
  save: SaveManager;
  audio = new AudioBus();
  private archiveBefore = 0;

  private recordsEnabled(): boolean {
    return !this.range && !this.trial && !!this.run && !this.run.daily && !this.run.settled;
  }

  private recordEnemy(type: string, killed: boolean): void {
    // Persist only first contact and first kill, even if the run ends before rewards.
    if (this.recordsEnabled() && register(archiveOf(this.save.data), "enemy:" + type, killed)) this.save.persist();
  }

  private archiveButton(shortcut = false): string {
    if (this.trial || this.range) return "";
    const count = unreadCount(archiveOf(this.save.data));
    const badge = shortcut
      ? (count ? `<i class="bay-unread line-dot" aria-label="${count} 份未读档案"></i>` : "")
      : `<small class="line-count">${count || ""}</small>`;
    return `<button type="button" class="${shortcut ? "bay-toggle" : "line-entry"}" data-act="archive" aria-haspopup="dialog">${bayIcon("library")}档案馆${badge}</button>`;
  }

  private showArchive(): void {
    if (this.trial || this.range || !document.querySelector(".menu-panel,.pause-panel,.settle-panel,.wave-reward,.line-win")) return;
    const state = () => archiveOf(this.save.data);
    openArchive(state, id => {
      const a = state();
      if (!a.unlocked.includes(id) || a.read.includes(id)) return;
      a.read.push(id);
      if (!this.save.persist()) this.showBanner("本机空间不足，阅读进度暂未保存");
    }, () => {
      const count = unreadCount(state());
      document.querySelectorAll(".line-count").forEach(el => el.textContent = count ? String(count) : "");
      const dot = document.querySelector(".line-dot");
      if (!count) dot?.remove();
      else dot?.setAttribute("aria-label", count + " 份未读档案");
      document.querySelectorAll(".line-gain").forEach(el => el.textContent = "档案馆　›");
    }, document.querySelector(".line-gain") ? state().unlocked.slice(this.archiveBefore) : []);
  }

  private dispatch = new Dispatch(mulberry32(Date.now()));
  private arrival?: Call;
  private recent: Line[] = [];
  private stationText = "";
  private stationWave = -1;
  private resumedBrief = false;
  private freshIntro = false;

  private clearDispatch(): void {
    this.arrival = undefined;
    this.dispatch.clear();
    showDispatch();
  }

  private remember(lines: Line[]): void {
    this.recent.push(...lines);
    if (this.recent.length > 12) this.recent.splice(0, this.recent.length - 12);
  }

  private logLines(lines: Line[]): string {
    if (!this.settings.battleText || this.range || !lines.length) return "";
    this.remember(lines);
    return dispatchHtml(lines);
  }

  private story(lines: Line[]): string {
    if (!this.settings.battleText || this.range || !lines.length) return "";
    if (!this.run?.daily) this.save.data.dispatchRead = this.dispatch.history;
    return this.logLines(lines);
  }

  // Flight, selection screens and pause must never leave a stale warning on the field.
  report(key: Call, variant?: number): void {
    if (!this.settings.battleText || !this.run || this.range || this.run.settled || this.flight.active ||
        this.touchTutorial.active || this.assembly.active || (this.state !== "play" && this.state !== "cutin")) return;
    const message = this.dispatch.offer(key, this.time, variant);
    if (!message) return;
    this.remember([message.line]);
    showDispatch(message.line, message.urgent);
    $("battleDispatch").toggleAttribute("data-threat", /^boss[0-9]/.test(key));
    this.hints.place(this);
  }

  private checkDispatch(): void {
    if (!this.run || !this.settings.battleText || this.state !== "play" || this.bossCutin ||
        this.phase === "rest" || this.phase === "return" || this.pickupT !== undefined ||
        this.pocket?.returnT !== undefined || this.flight.active) return;
    const r = this.run, head = r.segs[0];
    const key = this.dispatch.scan(this.time, head.hp / head.maxHp, this.enemies, head, r.heading, r.char);
    if (key) this.report(key);
  }

  private briefStation(): string {
    const r = this.run!;
    if (!this.settings.battleText || this.shopView !== "home") return "";
    if (this.stationWave !== r.wave) {
      this.stationWave = r.wave;
      const head = r.segs[0];
      // Keep the train conversation on a readable screen. Live warnings keep the HUD.
      const next = r.wave + 1;
      const lines = r.daily ? [] : this.dispatch.dialogue("before", next,
        waveOpen(next, r.char, r.segs.some(s => s.kind === "ultimate")));
      if (!lines.length) lines.push(...this.dispatch.station(r.wave, head.hp / head.maxHp, r.gold, !!r.pendingRift, true));
      if (this.resumedBrief) lines.unshift(...this.dispatch.intro(r.wave, true, false));
      this.resumedBrief = false;
      this.stationText = this.story(lines);
    }
    return this.stationText;
  }

  input = new Input();
  readonly touchTutorial = new TouchTutorial();
  trail = new PathTrail();
  state: GameState = "menu";
  run: Run | null = null;
  enemies: Enemy[] = [];
  bullets: Bullet[] = [];
  pickups: Pickup[] = [];
  coinMagnet = new CoinMagnet();
  hazards: Hazard[] = [];
  private readonly chapterEncounter = new ChapterEncounter();
  gizmos: Gizmo[] = [];
  runRng: () => number = Math.random;
  inspectHtml = "";
  inspectPinned = false;
  private inspectOrigin?: HTMLElement;
  speedLineT = 0;
  comboPrev = 0;
  lastDaily = false;
  dailyRefresh = false;
  dailyFirstClear = false;
  dailyPending: ReturnType<typeof dailyBrief> | null = null;
  zones: Zone[] = [];
  portals: RiftPortal[] = [];
  altars: { x: number; y: number; life: number }[] = [];
  private altarResult?: AltarResult;
  ghosts: { x: number; y: number; t: number; ang?: number }[] = [];
  lava: { x: number; y: number; t: number }[] = [];
  cam = { x: ARENA.width / 2, y: ARENA.height / 2 };
  camPad = NO_PAD;
  camPadStale = true;
  hints = new HintLayer();
  readonly fieldMarkers = new FieldMarkers();
  readonly headVitals = new HeadVitals();
  private readonly segmentHits = new SegmentHits();
  time = 0;
  waveT = 0;
  clearBonus = 0;
  /** 仅用于主线与无尽波；异界的返航倒计时由 pocket.returnT 管理。 */
  pickupT?: number;
  private stationDismissed = false;
  private stationHold = 0;
  waveDur = 40;
  phase: "fight" | "cleanup" | "return" | "rest" | "pocket" = "fight";
  blood = 0;
  spawnAcc = 0;
  crateT = cratePace(0).first;
  station = { x: ARENA.width / 2, y: ARENA.height / 2 };
  private pocketField?: {
    landing: { x: number; y: number };
    field: Pick<Game, "terrain" | "hazards" | "gizmos" | "pickups" | "marketMark" | "altars" | "liveEvent" |
      "enemies" | "bossParts" | "spawnAcc" | "decals" | "magFields">;
  };
  pocket: PocketRun | null = null;
  spawnRng: () => number = Math.random;
  lootRng: () => number = Math.random;
  timedCrateRng: () => number = Math.random;
  shopRng: () => number = Math.random;
  contactClock = new Map<string, number>();
  bladeClock = new Map<string, number>();
  ramClock = new Map<number, number>();
  dashRam = { hits: 0, kills: 0, volley: false, called: false };
  camLead = 0;
  ramLesson: "idle" | "active" | "done" = "idle";
  tutorialHint = "";
  tutorialT = 0;
  signals = new DamageSignals();
  openingRoute = new OpeningRoute();
  tutorialStarted = false;
  firstShotTrail = false;
  turretFlash = 0;
  cutinSeen = { ult: false, fusion: false };
  lastHitLog = { src: "", from: "" };
  stash: unknown = null;
  banner = "";
  bannerT = 0;
  cutin: { title: string; sub: string; color: string; t: number; snake: SnakeId } | null = null;
  dashWake = new DashWake((key) => this.registry.get(key));
  sprites = new SpriteBook(this.actorLayer, (key) => this.registry.get(key));
  hudTick = 0;
  shopSel = -1;
  private readonly upgradeTargets = new WeakMap<GunCard,number>();
  private shopView: StationView = "home";
  dragFrom = -1;
  last = 0;
  empT = 0;
  ultFx: { type: string; t: number; tick: number } | null = null;
  viewW = 1280;
  viewH = 720;
  zoom = 1;
  shake = 0;
  particles = new ParticlePool(PARTICLE_CAP);
  floats: DamageFloat[] = [];
  fuseRing: { x: number; y: number; r: number; t: number } | null = null;
  hitstop: { left: number; gate: number } = { left: 0, gate: 0 };
  slowmo = { t: 0, scale: 1 };
  floatEls: HTMLDivElement[] = [];
  camKick = { x: 0, y: 0 };
  fxs = new FxSystem();
  readonly pulseBurst = new PulseBurst();
  highlight = "";
  highlightT = 0;
  clearKills = 0;
  clearT = 0;
  dashHeld = false;
  coil = createRig();
  chipTarget: ChipId | null = null;
  chipTip: ChipId | null = null;
  edgeFlash = 0;
  bossHitGate = 0;
  vfx: { key: string; x: number; y: number; size: number; t: number; max: number; rot: number }[] = [];
  overexpose = 0;
  healLinks: { x1: number; y1: number; x2: number; y2: number; t: number }[] = [];
  bossParts: Enemy[] = [];
  p2Banner = 0;
  liveEvent: EventState | null = null;
  eventTried = false;
  eventDelay = 16;
  bossCutin: { t: number; kind: number } | null = null;
  decals: { x: number; y: number; rot: number; a: number }[] = [];
  minimapOpen = false;
  shopTabOffersReady = false;
  repairPad: RepairPad | null = null;
  marketMark: { x: number; y: number } | null = null;
  bountyId: number | null = null;
  surgeT = 0;
  evoOpen = false;
  codexTab: CodexTab = "weapons";
  settings: GameSettings = loadSettings(undefined, isTouchUiHint() ? "fx" : "numbers");
  quality = new Quality();
  engineReady = false;
  waveGateUntil = 0;
  goLocked = false;
  hudEls: Record<"tl" | "tc" | "combo" | "map" | "bc", HTMLElement> | null = null;
  private tailButton?: HTMLButtonElement;
  private ultButton?: HTMLButtonElement;
  private autoAttackButton?: HTMLButtonElement;
  /** 待预热的贴图和敌人外观，趁空闲逐个上传显存 */
  readonly flight = new MapFlight();
  readonly assembly = new Assembly();
  warmJobs: (() => void)[] = [];
  queuedAct: { act: string; arg: string } | null = null;
  achToast: { text: string; html?: string; t: number } | null = null;
  achFilter: "all" | "done" | "todo" = "all";
  pendingHyper = false;
  settingsFrom: "menu" | "pause" = "menu";
  dashFxT = 0;
  dashVis = 0;
  tailWhip = 0;
  sparkCd = 0;
  recoilClock = 0;
  lastRank: "S" | "A" | "B" = "B";
  lastWin = false;
  lastChar: SnakeId = "neon";
  guide: GuideState = createGuideState();
  abandonConfirm: AbandonConfirmState = createAbandonConfirm();
  skillReadyPrev: SkillReadyFlags = { ult: false, dash: true };
  skillReadyPulse: Record<string, number> = { ult: 0, dash: 0 };
  comboGoldPulse = 0;
  comboGoldPrevTier: 0 | 10 | 25 | 50 = 0;
  bounty: BountyState | null = null;
  bountyFlashT = 0;
  waveEventFired = false;
  grazeCd = 0;
  magFields: { x: number; y: number; r: number; t: number }[] = [];
  private fusionBannerT = 0;
  fusionShow: { t: number; name: string; x: number; y: number } | null = null;
  dashGhosts: { x: number; y: number; t: number; layer: number }[] = [];
  heatVentLatch = new Set<number>();
  firstToasts: FirstToastFlags = createFirstToastFlags();
  combatToasts: CombatToastQueue = createToastQueue();
  actionGate: ActionGate = createActionGate();
  private lastChipTap?: { id: string; time: number };
  overlayTouch: { id: number; x: number; y: number } | null = null;
  overlayFingers = new Map<number, { x: number; y: number; dragged: boolean }>();
  suppressOverlayClick = false;
  suppressOverlayClickTimer = 0;
  pausedByHide = false;
  p2CueShown = false;
  p2Shock: { x: number; y: number; t: number; max: number } | null = null;
  copyFlashT = 0;
  lastReportText = "";

  readonly trial: boolean;
  constructor(range: WeaponRange | null = null, trial=false) {
    this.range = range;
    this.trial = trial && !range && developerModeEnabled();
    this.save = range ? createRangeSave(developerModeEnabled()) : this.trial ? createTrialSave() : new SaveManager();
  }

  async boot(): Promise<void> {
    this.audio.setEnabled(this.save.data.sound);
    this.applySettings();
    this.viewW = $("app").clientWidth;
    this.viewH = $("app").clientHeight;
    document.documentElement.classList.toggle("touch-ui", this.isTouchUi());
    document.documentElement.style.setProperty("--hangar", `url("${new URL(assetUrl("bg/hangar_hero.webp"), document.baseURI).href}")`);
    this.audio.bindUnlock();
    if (this.range) {
      this.range.loading();
    } else {
      this.bindUi();
      this.showMenu();
      this.hideSplash();
    }
    this.registry.onTexture = (key, tex) => {
      this.warmJobs.push(() => this.app.renderer.texture.initSource(tex.source));
      if (key.startsWith("tiles/")) this.arenaView.invalidate();
      this.syncAssetBar();
    };
    const assets = this.registry.load();
    const modules = loadSupportArt();
    void this.registry.worldReady.then(() => {
      // onTexture 比该张贴图的计数更新早，最后再同步一次，避免首页停在 99%。
      this.syncAssetBar();
      this.queueFoeSkins();
    });
    // 菜单先画出来再建渲染器，建渲染器会占住主线程几百毫秒
    await nextPaint();
    await Promise.all([this.bootRenderer(), modules, this.range ? this.registry.worldReady : undefined]);
    this.exposeDebug();
    const queued = this.queuedAct;
    this.queuedAct = null;
    this.engineReady = true;
    this.applyQuality();
    if (this.range) {
      this.startRun();
      this.hideSplash();
    } else if (queued) this.onAct(queued.act, queued.arg);
    void assets.then(() => import("../styles/font-full.css"));
  }

  /** 敌人的描边外观和受击白影原本在第一次出场时才画，提前画好并上传 */
  queueFoeSkins(): void {
    const warm = (e: Pick<Enemy, "type" | "kind" | "boss" | "color" | "p2">) => {
      const foe = e as Enemy;
      this.warmJobs.push(() => {
        const tex = this.enemyTexKey(foe);
        const up = (key: string) => this.registry.textures.has(key) && this.app.renderer.texture.initSource(this.registry.textures.get(key)!.source);
        up(this.foeSkin(foe, tex).key);
        up(this.whiteOf(tex));
      });
    };
    for (const [type, d] of Object.entries(ENEMY)) warm({ type: type as Enemy["type"], kind: 0, boss: false, color: d.color, p2: false });
    BOSSES.forEach((b, kind) => {
      for (const p2 of [false, true]) warm({ type: "boss" as Enemy["type"], kind, boss: true, color: b.color, p2 });
    });
  }

  /** 战斗中一帧只做一件，菜单和过场里多做一些 */
  tickWarm(): void {
    const until = performance.now() + (this.state === "play" ? 0 : 5);
    do this.warmJobs.shift()?.();
    while (this.warmJobs.length && performance.now() < until);
  }

  hideSplash(): void {
    const el = document.getElementById("splash");
    if (!el) return;
    el.classList.add("gone");
    setTimeout(() => el.remove(), 220);
  }

  async bootRenderer(): Promise<void> {
    await this.app.init({
      resizeTo: $("app"),
      background: 0x07060d,
      // 矢量特效自己做边缘柔化，精灵贴图自带透明边，不需要多重采样
      antialias: false,
      autoDensity: true,
      resolution: this.quality.resolution(window.devicePixelRatio || 1),
      // 默认闲置一分钟就卸载显存，首领和章节贴图会在战斗中途重新上传
      gcMaxUnusedTime: 30 * 60 * 1000,
    });
    $("stage").appendChild(this.app.canvas);
    this.world.addChild(this.arenaView.root);
    this.world.addChild(this.terrainView.root);
    const webgl = this.app.renderer.type === RendererType.WEBGL;
    this.fxs.init(webgl);
    this.weatherFx = penLayer(this.fxs.atlas, webgl);
    this.scenePen = penLayer(this.fxs.atlas, webgl);
    this.weaponPen = fadedPen(this.scenePen, WEAPON_OPACITY);
    this.fx = this.scenePen;
    this.dangerFx = penLayer(this.fxs.atlas, webgl);
    this.headMark = penLayer(this.fxs.atlas, webgl, 256);
    this.fxTop = penLayer(this.fxs.atlas, webgl, 64);
    this.world.addChild(this.weatherFx);
    this.world.addChild(this.scenePen);
    this.world.addChild(this.fxs.under);
    this.world.addChild(this.dashWake.layer);
    this.world.addChild(this.actorLayer);
    this.world.addChild(this.fxs.status);
    this.world.addChild(this.terrainView.roof);
    this.world.addChild(this.fxs.over);
    this.world.addChild(this.fieldMarkers.root);
    this.world.addChild(this.headVitals.root);
    this.world.addChild(this.dangerFx);
    this.world.addChild(this.headMark);
    this.app.stage.addChild(this.world);
    this.app.stage.addChild(this.fxTop);
    this.app.stage.addChild(this.reticleLayer);
    this.app.canvas.addEventListener("webglcontextrestored", () => this.arenaView.invalidate());
    if (!this.range) this.input.attach(this.app.canvas, () => this.acceptsCombatInput(), () => this.useTailSkill());
    this.last = performance.now();
    document.getElementById("bossCutin")?.addEventListener("click", () => this.skipBossCutin());
    this.app.ticker.add(() => this.frame());
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("orientationchange", () => this.resize());
    document.addEventListener("visibilitychange", () => this.onVisibilityChange());
    window.addEventListener("blur", () => this.onWindowBlur());
    window.addEventListener("focus", () => this.onWindowFocus());
    this.resize();
  }

  resize(): void {
    const wasTall = this.viewH > this.viewW;
    this.viewW = $("app").clientWidth;
    this.viewH = $("app").clientHeight;
    const touch = this.isTouchUi(), tall = this.viewH > this.viewW;
    // 竖屏让左右两侧也有预警距离。浏览器地址栏伸缩时保留双指，真正转屏时再清除旧坐标。
    this.zoom = touch && tall ? Math.max(.68, Math.min(1, this.viewW / 520))
      : Math.max(0.92, Math.min(1.45, Math.min(this.viewW / 980, this.viewH / 640)));
    if (touch && wasTall !== tall) this.clearCombatInput();
    document.documentElement.classList.toggle("touch-ui", touch);
    this.camPadStale = true;
    try {
      this.app.renderer.resize(this.viewW, this.viewH);
    } catch {
      /* renderer may not be ready during boot */
    }
    if (this.range) {
      this.range.fit(this);
      return;
    }
    this.renderHud();
    this.syncCombatToastDom();
    this.syncTouchChrome();
    if (this.shopView === "bench") paintFormation(this);
  }

  overlayBlocksCombat(): boolean {
    const overlay = document.getElementById("overlay");
    if (!overlay || overlay.classList.contains("hidden")) return false;
    if (overlay.classList.contains("play")) return false;
    return true;
  }

  // 大招的短暂特写会暂停模拟，保持双手的指针归属，避免特写结束时突然失控。
  acceptsCombatInput(): boolean {
    return !!this.run && !this.range && (this.state === "play" || (this.state === "cutin" && !!this.cutin)) && !this.overlayBlocksCombat();
  }

  clearCombatInput(): void {
    $("stage").classList.remove("mouse-aim");
    this.touchTutorial.resetPointers();
    this.input.clearAll();
    this.stationHold = 0;
    for (const portal of this.portals) portal.hold = 0;
    this.dashHeld = false;
  }

  /** 武器使用世界方向；触屏松手后沿最后的方向开火，鼠标随相机与蛇头重新投影。 */
  manualAim(): number | null {
    if (!this.run || this.range) return null;
    if (this.input.touchAim !== null) return this.input.touchAim;
    const target = this.mouseVector();
    return target ? mouseAimHeading(0, 0, target.x, target.y, 2) : null;
  }

  manualAimDistance(): number | null {
    const target = this.mouseVector();
    if (!target) return null;
    const d = Math.hypot(target.x, target.y);
    return d < 2 ? null : d;
  }

  private mouseVector(): { x: number; y: number } | null {
    if (!this.run || this.range || this.input.touchAim !== null || !this.input.mouseAim) return null;
    const head = this.run.segs[0];
    return {
      x: (this.input.mouseX - this.viewW / 2) / this.zoom + this.cam.x - head.x,
      y: (this.input.mouseY - this.viewH / 2) / this.zoom + this.cam.y - head.y,
    };
  }

  onVisibilityChange(): void {
    if (document.hidden) {
      if (this.run) this.save.persist();
      this.autoPauseForBackground();
    } else this.keepPausedAfterShow();
  }

  onWindowBlur(): void {
    this.clearCombatInput();
    this.autoPauseForBackground();
  }

  onWindowFocus(): void {
    this.keepPausedAfterShow();
  }

  autoPauseForBackground(): void {
    this.clearDispatch();
    if (this.range) { this.range.pause(true); return; }
    // 选卡已生效，待合体决定后再结清本次升级。切到后台必须保留这个事务。
    if (this.assembly.active) {
      this.clearCombatInput();
      this.assembly.suspended = true;
      return;
    }
    this.flight.skip();
    const snap = autoPauseOnHide({
      state: this.state,
      overlayOpen: this.overlayBlocksCombat(),
      pausedByHide: this.pausedByHide,
    });
    this.clearCombatInput();
    if (snap.state === "pause" && this.state === "play" && this.run) {
      this.pausedByHide = true;
      this.state = "pause";
      this.abandonConfirm = resetAbandonConfirm();
      this.renderPause();
      this.syncBgm();
    }
  }

  keepPausedAfterShow(): void {
    if (this.range) return;
    if (this.assembly.active) {
      this.last = performance.now();
      this.assembly.suspended = false;
      return;
    }
    const snap = stayPausedOnShow({
      state: this.state,
      overlayOpen: this.overlayBlocksCombat() || this.state === "pause",
      pausedByHide: this.pausedByHide,
    });
    if (snap.pausedByHide && this.run) {
      this.state = "pause";
      this.renderPause();
    }
  }

  bindUi(): void {
    bindInspection(this);
    bindHudTap($("pauseBtn"), () => this.togglePause());
    $("soundBtn").onclick = () => {
      this.save.data.sound = !this.save.data.sound;
      this.audio.setEnabled(this.save.data.sound);
      this.save.persist();
      this.syncChromeIcons();
      this.syncBgm();
    };
    this.syncChromeIcons();
    $("nextBtn").onclick = () => this.departFromField();
    $("backToShop").onclick = () => {
      if (this.phase === "rest" && this.canAdvanceWave()) this.showShop();
    };
    bindDualStick(this);
    window.addEventListener("keydown", (e) => {
      if (document.querySelector(".line-archive[open], .repair-rules[open], .restart-dialog[open]")) return;
      if (this.assembly.active || (e.repeat && (/^Digit/.test(e.code) || e.code === "KeyR"))) return;
      if (this.inspectHtml && e.code==="Escape") {
        e.preventDefault();
        this.hideInspect(true);
        return;
      }
      if (this.inspectPinned) return;
      const ctx = this.hotkeyContext();
      if (ctx === "shop") {
        if (document.querySelector(".station-alert[open]")) return;
        if ((e.code === "Enter" || e.code === "Space") && e.target instanceof HTMLButtonElement) return;
        if (this.shopView !== "home") {
          if (e.code === "Escape") this.onAct("closeBench", "");
          return;
        }
      }
      // 键盘选中结算按钮时，交给按钮本身处理 Enter，不能同时触发再来一局。
      if (ctx === "settle" && e.code === "Enter" && e.target instanceof HTMLButtonElement) return;
      const action = resolveHotkey(ctx, e.code);
      if (e.code === "KeyE" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing) {
        this.useTailSkill();
        return;
      }
      if (e.code === "KeyQ" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing) {
        this.tryUlt();
        return;
      }
      if (e.code === "Escape" || e.code === "KeyP") {
        e.preventDefault();
        if (!this.guardAction()) return;
        this.handleEscapeOrPause(e.code);
        this.releaseAction();
        return;
      }
      if (action.type === "choice") {
        const el = document.querySelector(`[data-hot="${action.index}"]`) as HTMLElement | null;
        el?.click();
        return;
      }
      if (action.type === "shopReroll") {
        e.preventDefault();
        this.rerollShop();
        return;
      }
      if (action.type === "shopNext") {
        e.preventDefault();
        if (!this.guardAction()) return;
        this.depart();
        this.releaseAction();
        return;
      }
      if (action.type === "settleRetry") {
        e.preventDefault();
        this.retrySameSnake();
        return;
      }
      if (e.code === "KeyM") $("soundBtn").click();
      if (e.code === "KeyN" && !e.repeat) this.departFromField();
      if (!overlayHidden() && /^Digit[1-9]$/.test(e.code) && ctx !== "choice") {
        const el = document.querySelector(`[data-hot="${e.code.slice(5)}"]`) as HTMLElement | null;
        el?.click();
      }
    });
    const overlay = $("overlay");
    overlay.addEventListener("input", e => {
      if (!(e.target instanceof HTMLInputElement) || !adjustMix(e.target, this.settings)) return;
      this.audio.setMix(this.settings);
      if (!this.range && !this.trial) persistSettings(this.settings);
    });
    overlay.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      this.overlayTouch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    overlay.addEventListener("pointerover", (e) => {
      if (e.pointerType !== "mouse") return;
      const el = (e.target as HTMLElement).closest("[data-act]:not(:disabled)");
      if (el && !el.contains(e.relatedTarget as Node | null)) this.audio.hover();
    });
    overlay.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse") return;
      const start = this.overlayTouch;
      this.overlayTouch = null;
      // 一次新按下并抬起是独立操作。重绘可能吞掉上次的合成 click，不能连下次触摸也屏蔽。
      if (!start || start.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 16) return;
      const el = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
      if (!el || el.matches(":disabled")) return;
      this.armOverlayClickSuppress();
      this.onAct(el.dataset.act || "", el.dataset.arg || "");
    });
    overlay.addEventListener("pointercancel", () => {
      this.overlayTouch = null;
    });
    overlay.addEventListener(
      "touchstart",
      (e) => {
        for (const t of e.changedTouches) {
          this.overlayFingers.set(t.identifier, { x: t.clientX, y: t.clientY, dragged: false });
        }
      },
      { passive: true },
    );
    overlay.addEventListener(
      "touchmove",
      (e) => {
        for (const t of e.changedTouches) {
          const start = this.overlayFingers.get(t.identifier);
          if (!start) continue;
          if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > 16) start.dragged = true;
        }
      },
      { passive: true },
    );
    overlay.addEventListener(
      "touchend",
      (e) => {
        const pointerOwned = !!this.overlayTouch || this.suppressOverlayClick;
        let picked: HTMLElement | null = null;
        for (const t of e.changedTouches) {
          const start = this.overlayFingers.get(t.identifier);
          this.overlayFingers.delete(t.identifier);
          if (pointerOwned || picked || !start || start.dragged) continue;
          if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > 16) continue;
          const el = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
          if (el && !el.matches(":disabled")) picked = el;
        }
        if (!picked) return;
        this.armOverlayClickSuppress();
        this.onAct(picked.dataset.act || "", picked.dataset.arg || "");
      },
      { passive: true },
    );
    overlay.addEventListener(
      "touchcancel",
      (e) => {
        for (const t of e.changedTouches) this.overlayFingers.delete(t.identifier);
      },
      { passive: true },
    );
    // 抬手切页后，浏览器合成的 click 可能命中新菜单的遮罩，甚至正下方的武器详情。
    // 在捕获阶段拦截这一次点击，新的按下和键盘激活仍可立即操作。
    for (const layer of [overlay, $("hud")]) {
      layer.addEventListener("pointerdown", () => { this.suppressOverlayClick = false; }, true);
      layer.addEventListener("click", e => {
        if (!this.suppressOverlayClick || e.detail === 0) return;
        this.suppressOverlayClick = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }, true);
    }
    overlay.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
      if (!el) return;
      this.onAct(el.dataset.act || "", el.dataset.arg || "");
    });
    $("hud").addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
      if (!el) return;
      this.onAct(el.dataset.act || "", el.dataset.arg || "");
    });
    document.getElementById("inspectLayer")?.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
      if (!el) return;
      this.onAct(el.dataset.act || "", el.dataset.arg || "");
    });
  }

  frame(): void {
    const now = performance.now();
    // 低帧率下，转场按前台实际耗时计，物理步长仍限制在 50ms。
    const elapsed = Math.min(0.25, Math.max(0, (now - this.last) / 1000));
    const real = Math.min(0.05, elapsed);
    const frameMs = now - this.last;
    this.last = now;
    if (this.touchTutorial.active) {
      this.touchTutorial.step(real);
      return;
    }
    if (this.state === "play" && this.quality.sample(frameMs, !this.range && !this.trial)) this.applyQuality();
    this.hitstop.gate = Math.max(0, this.hitstop.gate - real);
    // 开战后只留很小的预算补冰面，开战前尽快把水面画完
    if (this.run) this.terrainView.step(this.state === "play" ? 1.5 : 7);
    if (this.goLocked) this.syncAssetBar();
    if (this.warmJobs.length) this.tickWarm();
    if (this.range) {
      if (this.run && this.state === "play") this.range.frame(this, real);
      return;
    }
    if (this.assembly.active) {
      $("stage").classList.remove("mouse-aim");
      this.assembly.step(elapsed);
      return;
    }
    if (this.flight.active) {
      this.flight.step(elapsed);
      return;
    }
    // 合体结果在暂停页和补给站也能读到，不能依赖只在战斗中运行的计时。
    if (this.fusionBannerT > 0 && !document.hidden && (this.fusionBannerT -= elapsed) <= 0) {
      document.getElementById("fusionBanner")?.classList.add("hidden");
    }
    if (this.hitstop.left > 0) {
      this.hitstop.left = Math.max(0, this.hitstop.left - real);
      this.fxs.tick(real * 0.2);
      this.decayShake(real);
      this.renderWorld();
      return;
    }
    this.slowmo.t = Math.max(0, this.slowmo.t - real);
    const dt = this.slowmo.t > 0 ? real * this.slowmo.scale : real;
    this.time += dt;
    if (this.hints.waiting("dispatch")) this.dispatch.defer(dt);
    if (this.dispatch.expire(this.time)) {
      showDispatch();
      this.hints.place(this);
    }
    if (this.cutin) {
      this.cutin.t -= dt;
      this.syncCutinDom();
      if (this.cutin.t <= 0) {
        this.cutin = null;
        this.hideCutinDom();
        if (this.state === "cutin") this.state = "play";
      }
    }
    if (this.bossCutin) {
      this.bossCutin.t -= dt;
      this.syncBossCutinDom();
      if (this.bossCutin.t <= 0) this.skipBossCutin();
    }
    if (this.state === "cutin" && this.cutin && this.cutin.t <= 0.6 && this.run) {
      this.state = "play";
    }
    this.tickAbandonTimer(dt);
    if (this.state === "play" && this.run) {
      if (this.arrival && !this.bossCutin) {
        const key = this.arrival;
        this.arrival = undefined;
        if (key !== "return" || this.enemies.some(e => !e.dead)) {
          this.report(key, key === "boss4" ? Number(this.run.wave > CAMPAIGN + WAVES_PER_CH - 1) : undefined);
        }
      }
      this.updatePlay(dt);
      this.checkDispatch();
      const h = this.run.segs[0];
      this.audio.setIntensity(0.3 + Math.min(0.5, this.enemies.length / 50) + (h.hp < h.maxHp * 0.35 ? 0.25 : 0) + (this.enemies.some((e) => e.boss) ? 0.4 : 0), dt);
    } else {
      if (this.coil.s.phase === "gather" || this.coil.s.phase === "hold") this.coil.s.grace = COIL.resumeGrace;
      if (this.state === "dying" && this.run) {
        this.bannerT -= dt;
        if (this.bannerT <= 0) this.runEnd(!!this.run.campaignCleared);
      }
    }
    this.renderWorld();
    this.tickGuideBar(dt);
    this.tickToast(dt);
    this.tickR14(dt);
    this.hudTick += dt;
    if (this.hudTick > 0.08) {
      this.hudTick = 0;
      this.renderHud();
    }
    this.syncTouchChrome();
  }

  updatePlay(dt: number): void {
    this.hullFx.tick(this,dt);
    const R = this.run!;
    // 最后一帧只模拟剩余战斗时间，防止低帧率给首领多算一次超时后的命中。
    if (this.pocket && this.pocket.returnT === undefined) dt = Math.min(dt, this.pocket.timeLeft);
    // 超时这一帧也不能再通过召唤、分裂或传送门改变需要击败的敌人。
    this.checkWaveDeadline(dt);
    const head = R.segs[0];
    const want = this.input.desiredHeading();
    R.dashLocked = nextDashLock(R.energy, R.dashLocked);
    const x0 = head.x;
    const y0 = head.y;
    const coil = stepCoil(this, want, dt);
    const dashWant = coil === "free" && (this.input.dashing || performance.now() / 1000 - this.input.dashPressedAt <= SKILLS.buffer);
    const dashing = canDash(R.energy, R.dashLocked, dashWant);
    if (dashing) this.input.dashPressedAt = -Infinity;
    const wasDash = this.dashHeld;
    this.dashHeld = dashing;
    const prevHeading = R.heading;
    const feel = turnFeelOf(this.settings.turnFeel);
    if (coil !== "free") this.aimSmooth = R.heading;
    else if (want !== null) {
      this.aimSmooth = smoothDesiredHeading(this.aimSmooth, want, turnDampOf(feel), dt);
      const omega = applyTurnFeel(turnOmega(dashing, R.heading, this.aimSmooth), feel) * (this.footing.ice ? WATER.iceTurnMul : 1);
      R.heading = steerHeading(R.heading, this.aimSmooth, dt, omega * (1 + this.talent("rudder") / 100));
    } else this.aimSmooth = R.heading;
    this.tickTurnJuice(prevHeading, R.heading, dt, want !== null && Math.abs(want - prevHeading) > MOVE.sharpTurnAngle);
    this.dashVis = dashVisual(this.dashVis, dashing, dt);
    this.tailWhip += ((this.sparkCd > 0 ? 1 : 0) - this.tailWhip) * Math.min(1, dt * 10);
    R.neonDashT = Math.max(0, R.neonDashT - dt);
    this.sparkCd = Math.max(0, this.sparkCd - dt);
    if (dashing && !wasDash) {
      this.dashRam = { hits: 0, kills: 0, volley: false, called: false };
      this.audio.dash();
      this.onDashStart();
      if (R.char === "neon") this.report("passive_neon");
      this.dashWake.start(this.trail.length);
      if (!this.settings.reduceMotion) this.spawnVfx("dash_trail", head.x, head.y, 54, 0.22);
    }
    if (dashing && R.char === "neon") R.neonDashT = SNAKE_R6.neonDashDur;
    if (dashing && !this.settings.reduceMotion) this.spawnDashTrail(head.x, head.y, R.heading, dt);
    let spd = currentSpeed(dashing, R.energy, dashing ? 1 : 1+(cruiseBonus(R.perks)+this.talent("cruiseDrive"))/100);
    if (coil !== "coil") R.energy = this.applyDashEnergyDaily(R.energy, dashing, dt);
    R.dashLocked = nextDashLock(R.energy, R.dashLocked);
    R.runT += dt;
    R.appleSurgeT = Math.max(0, R.appleSurgeT - dt);
    R.gizmoFireT = Math.max(0, R.gizmoFireT - dt);
    this.speedLineT = Math.max(0, this.speedLineT - dt);
    this.syncSpeedLines();
    const comboNext = tickCombo({ n: R.combo, t: R.comboT, max: R.maxCombo }, dt);
    R.combo = comboNext.n;
    R.comboT = comboNext.t;
    R.maxCombo = comboNext.max;
    this.syncComboGoldTier();
    this.comboGoldPulse = Math.max(0, this.comboGoldPulse - dt);
    this.tickSkillReady(dt);
    this.highlightT = Math.max(0, this.highlightT - dt);
    this.clearT = Math.max(0, this.clearT - dt);
    if (this.clearT <= 0) this.clearKills = 0;
    for (const id of Object.keys(R.chipPulse) as ChipId[]) {
      R.chipPulse[id] = Math.max(0, (R.chipPulse[id] || 0) - dt);
    }
    spd *= this.boostMul(head.x, head.y);
    const inMag = this.magFields.some((f) => inMagneticField(head.x, head.y, f.x, f.y, f.r));
    spd *= magneticSlowMul(inMag, dashing);
    spd *= this.footingMul(dashing) * (this.hasPact("bulwark") ? 0.86 : 1);
    if (this.coil.s.phase === "broken") spd *= COIL.breakSpeed;
    else if (!dashing && this.coil.unwind) spd *= unwindSpeed(this.trail, this.coil.unwind);
    if (dashing && this.hasPact("burnrush")) head.hp = Math.max(1, head.hp - head.maxHp * 0.05 * dt);
    const freeDt = coil === "strike" ? moveStrike(this, dt, spd) : dt;
    if (coil === "coil") moveCoil(this, spd, dt);
    else if (freeDt > 0) {
      // 加速带叠加冲刺时仍逐段检查护墙和岩体。
      const steps = dashing ? Math.ceil(spd * freeDt / 12) : 1;
      for (let i = 0; i < steps; i++) {
        head.x = clamp(head.x + Math.cos(R.heading) * spd * freeDt / steps, ARENA.margin, ARENA.width - ARENA.margin);
        head.y = clamp(head.y + Math.sin(R.heading) * spd * freeDt / steps, ARENA.margin, ARENA.height - ARENA.margin);
        this.collideHeadWalls(dashing);
        this.trail.push(head.x, head.y);
      }
    }
    this.syncBody();
    finishCoil(this, x0, y0, dt);
    if (dashing && R.char === "neon") {
      const ang = this.dashWake.imprint(this.trail.length, R.heading);
      this.ghosts.push({ x: head.x, y: head.y, t: 1.5, ang });
    }
    if (R.char === "ember" && this.phase !== "rest" && this.phase !== "return") leaveLava(this);
    for (const s of R.segs) s.slowFireT = isAirborne(s.weaponId) ? 0 : Math.max(0, (s.slowFireT || 0) - dt);
    this.updateHazards(dt);
    this.updateTerrain(dt);
    this.updateGizmos(dt);
    this.updateSupport(dt);
    this.fxs.weaponPass = true;
    this.tickWeaponTraits(dt);
    if (this.coil.s.phase !== "broken" && this.phase !== "return" && this.phase !== "rest" && this.pickupT === undefined) this.updateWeapons(dt);
    else {
      this.input.touchFireTap = false;
      this.autoFocus = null;
      for (const seg of R.segs) if (seg.bladePose) delete seg.bladePose;
    }
    this.fxs.weaponPass = false;
    this.updateBullets(dt);
    // 瞬移之后不沿起点与出口之间的连线造成撞击。
    if (dashing) {
      if (dist(x0, y0, head.x, head.y) <= spd * dt + 1) this.updateRam(x0, y0);
      else this.updateRam();
    }
    this.tactics.update(this, dt);
    this.updateEnemies(dt);
    separateFoes(this);
    updateStrikes(this, dt);
    this.tryWorldGraze();
    // 最后一帧先结算撤离或胜利，再拾取。此时弹出升级卡也不能给首领额外的战斗帧。
    const expired = this.pocket && this.pocket.returnT === undefined && this.pocket.timeLeft <= dt + 1e-6;
    if (expired) this.updatePocket(dt);
    this.updatePickups(dt);
    if (this.assembly.active || this.state !== "play") return;
    this.updatePassives(dt);
    this.tickAchievements();
    this.updateUltFx(dt);
    this.updateR3(dt);
    this.updateR4(dt);
    this.tickR11(dt);
    this.tickR12(dt);
    if (!this.pocket) this.updateWave(dt);
    else if (!expired) this.updatePocket(dt);
    const turning = want !== null && Math.abs((want || 0) - prevHeading) > 0.08;
    this.camLead += ((turning ? 0 : 1) - this.camLead) * Math.min(1, dt * 3.2);
    const lead = (this.viewW / Math.max(0.2, this.zoom)) * CAMERA_LEAD * this.camLead;
    const k = 1 - Math.exp(-dt * (coil === "strike" ? STRIKE.cameraLerp : MOVE.cameraLerp));
    this.cam.x += (head.x + Math.cos(R.heading) * lead - this.cam.x) * k;
    this.cam.y += (head.y + Math.sin(R.heading) * lead - this.cam.y) * k;
    Object.assign(this.cam, clampCamera(this.cam.x, this.cam.y, this.viewW, this.viewH, this.zoom, this.camPad));
    if(coil==="coil")keepCoilVisible(this.cam,head,this.coil.r,this.viewW,this.viewH,this.zoom,this.camPad);
    const refill = shieldRate(R.segs)*(1+((R.perks.recharge||0)+this.talent("shieldAmp"))/100);
    for (const s of R.segs) {
      if (s.paralyzed) restartIfRepaired(s);
      recharge(s, dt, refill);
      s.invuln = Math.max(0, s.invuln - dt);
      s.flash = Math.max(0, (s.flash || 0) - dt);
      if ((s.hpLag || s.hp) > s.hp) s.hpLag = Math.max(s.hp, (s.hpLag || s.hp) - dt * s.maxHp * 0.55);
      else s.hpLag = s.hp;
    }
    this.signals.sync(this);
    this.tickTutorial(dt);
    this.bannerT = Math.max(0, this.bannerT - dt);
    this.empT = Math.max(0, this.empT - dt);
    this.ghosts = this.ghosts.filter((g) => (g.t -= dt) > 0);
    this.lava = this.lava.filter((g) => (g.t -= dt) > 0);
    this.updateFx(dt);
    for (const s of R.segs) s.recoil = Math.max(0, s.recoil - dt);
  }

  syncBody(): void {
    const R = this.run!;
    syncLoadout(R.segs);
    const posed = coilPose(this) || sampleBody(
      this.trail,
      R.segs.map((s) => s.kind),
    );
    for (let i = 0; i < R.segs.length; i++) {
      R.segs[i].x = posed[i].x;
      R.segs[i].y = posed[i].y;
      R.segs[i].ang = posed[i].ang;
    }
    R.segs[0].x = this.trail.points[this.trail.points.length - 1]?.x ?? R.segs[0].x;
    R.segs[0].y = this.trail.points[this.trail.points.length - 1]?.y ?? R.segs[0].y;
    R.segs[0].ang = R.heading;
  }

  boostMul(x: number, y: number): number {
    for (const h of this.hazards) {
      if (h.kind !== "boost") continue;
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        const along = Math.cos(this.run!.heading - (h.dir || 0));
        if (along > 0.35) {
          this.report("env_boost");
          return 1.35;
        }
      }
    }
    return 1;
  }

  /** 局外供弹和本局全体攻速按百分点相加，主炮与副炮共用。 */
  private fireRateBonus(): number {
    return this.talent("rapidFeed") + (this.run?.perks.allRate || 0);
  }

  globalRange(): number {
    return 1 + (this.run?.perks.allRange || 0) / 100;
  }

  globalArea(): number {
    return 1 + (this.run?.perks.allArea || 0) / 100;
  }

  dmgMul(): number {
    const R = this.run!;
    let m = 1 + 0.06 * (this.range && !this.range.useTalents ? 0 : this.save.meta("dmg")) + 0.12 * (R.perks.power || 0) + 0.4 * (R.perks.overlord || 0);
    m *= utilityDamageMul(R) * (1 + (R.perks.allDamage || 0) / 100);
    m *= 1 + 0.01 * (R.perks.longbody || 0) * R.segs.length;
    if (R.perks.overheat && R.segs[0].hp < R.segs[0].maxHp * 0.4) m *= 1.5;
    if (R.char === "midas") m *= 1 + Math.min(0.4, Math.floor(R.gold / 50) * 0.04);
    m *= 1 + R.hyperDmg * HYPER_CORE.dmg;
    m *= 1 + R.overclockMods * ENDLESS_SHOP.overclock.dmg;
    if (R.gizmoFireT > 0) m *= GIZMO.heatvent.fireMul;
    if (this.hasPact("glass")) m *= 1.6;
    return m;
  }

  // 只显示一个准星，优先标记第一座能开火的主炮。锁定信息不写入远征快照。
  autoFocus: Enemy | null = null;

  private gunReach(id: WeaponId, synergy: number, reach: number): number {
    return WEAPONS[id].range * synergy * reach * (1 + 0.15 * (this.run!.perks.eagle || 0)) * (this.hasPact("volatile") ? 0.78 : 1);
  }

  private gunTarget(s: Seg, range: number, auto: boolean): Enemy | null {
    // 普通节副炮和实弹不能穿墙。电弧与手动瞄准一样，需要可见的首个落点。
    const id = s.weaponId;
    if (id === "sniper") return sniperTarget(this,s,range,auto);
    const direct = !id || DIRECT_FIRE.has(id) || (auto && id === "tesla");
    return this.nearest(s.x, s.y, range, direct, undefined, auto);
  }

  fireSubguns(dt: number, sight = sightFor(this), trigger = true): Enemy | null {
    const R = this.run!;
    const range = SUBGUN.range * this.globalRange();
    let focus: Enemy | null = null;
    let delay = 0;
    for (let i = 1; i < R.segs.length; i++) {
      const s = R.segs[i];
      if (s.kind !== "normal" && s.kind !== "heavy") continue;
      s.cd -= dt;
      if (!trigger) continue;
      let a: number;
      if (sight) {
        if (s.cd > 0 || (!sight.manual && !this.enemies.length)) continue;
        a = gunAngle(s, sight);
      } else {
        if (this.range || (s.cd > 0 && focus)) continue;
        const target = this.gunTarget(s, range, true);
        if (!target) continue;
        focus ??= target;
        if (s.cd > 0) continue;
        a = Math.atan2(target.y - s.y, target.x - s.x);
      }
      const shots = s.kind === "heavy" ? SUBGUN.heavyShots : 1;
      const dmg = SUBGUN.damage * protocolDmgMul(this.dmgMul(), this.protocolMods()) * (s.kind === "heavy" ? heavySubgunMul(s.overclock) : 1);
      const pierce = subgunPierceOf(R.chips);
      for (let k = 0; k < shots; k++) {
        this.spawnBullet(s.x, s.y, a + (k - (shots - 1) / 2) * 0.12, {
          spd: SUBGUN.bulletSpeed,
          dmg,
          r: 4,
          color: "#8aa8a0",
          alpha: SUBGUN.bulletAlpha,
          life: range / SUBGUN.bulletSpeed,
          pierce,
          src: "subgun",
        });
      }
      const layers = R.segs.reduce((n, x) => n + (x.kind === "heavy" ? x.overclock : 0), 0);
      const snakeAdd = R.char === "neon" && R.neonDashT > 0 ? SNAKE_R6.neonDashRate - 1 : 0;
      const chipAdd = overclockRateMul(layers, R.chips) - 1 + (appleSurgeRateOf(R.chips, R.appleSurgeT) - 1);
      let rate = 1 + R.overclockMods * ENDLESS_SHOP.overclock.rate;
      rate = protocolRateMul(rate, this.protocolMods(), snakeAdd, chipAdd) * lastStandRateOf(R.segs[0]);
      rate *= 1 + this.fireRateBonus() / 100;
      if (this.hasPact("hotbarrel")) rate *= 1 + HOTBARREL_RATE / 100;
      if ((s.slowFireT || 0) > 0) rate *= FOE.jammer.rate;
      s.cd = SUBGUN.cooldown / Math.max(0.2, rate) + delay;
      this.audio.shoot("sub");
      delay += SUBGUN.staggerMs / 1000;
      s.aim = a;
    }
    return focus;
  }

  updateSupport(dt: number): void {
    if (!this.run || this.state !== "play") return;
    const unit = this.run.segs.find(s => s.support === "medic");
    if (!unit) return;
    const targets = repairTick(this.run.segs, unit, dt, repairMultiplier(this.run.perks) + this.talent("medicPower") / 100);
    if (targets.length) {
      this.fxs.weaponPass = true;
      showRepairs(this, unit, targets);
      this.fxs.weaponPass = false;
    }
  }

  // 飞行追击、近防雷达与散热按战斗时间运转，独立于武器攻速和瞄准。
  tickWeaponTraits(dt: number): void {
    for (const s of this.run!.segs) {
      tickWing(this, s, dt);
      if (s.weaponId === "carrier") tickCarrierGuard(this, s, dt);
      if (s.weaponId === "stormgun" && hasTrait(s.superTrait, "storm_triple")) coolBarrels(s, dt);
    }
  }

  updateWeapons(dt: number): void {
    // 收身和撑盾时，输入只控制出击方向。副炮与脉冲枪待发的连射一并停下。
    const autonomousOnly = aimLocked(this);
    if (!autonomousOnly) this.pulseBurst.update(this, dt);
    const R = this.run!;
    const sight = autonomousOnly ? null : sightFor(this);
    // 关闭自动攻击时，松手保留射向但停火，武器冷却照常计时。飞行、环刃等独立武器保留自身机制。
    const trigger = !!this.range || !this.isTouchUi() || this.autoAttackEnabled() ||
      this.input.touchAiming || this.input.touchFireTap || this.input.mouseAim;
    this.input.touchFireTap = false;
    this.autoFocus = null;
    const auxiliary = !autonomousOnly && !this.range && R.segs.some(s => s.weaponId && !s.paralyzed) ? this.fireSubguns(dt, sight, trigger) : null;
    for (let i = 1; i < R.segs.length; i++) {
      const s = R.segs[i];
      if ((s.kind !== "weapon" && s.kind !== "ultimate") || !s.weaponId) continue;
      if (s.paralyzed) continue;
      const left = R.segs[i - 1]?.weaponId || null;
      const right = R.segs[i + 1]?.weaponId || null;
      const syn = applySynergyBoost(computeSynergy(i, s.weaponId, left, right), R.chips);
      const bond = schoolBond(countSchool(R.segs.map((x) => x.weaponId), weaponSchool(s.weaponId!)));
      const br = weaponTuning(s);
      br.cd /= GRADES[s.grade ?? 0].rate;
      let rate = 1 + (LEGACY_RATE.rapid * (R.perks.rapid || 0) + LEGACY_RATE.ammo * (R.perks.ammo || 0)) / 100;
      rate /= bond.cdMul;
      rate *= 1 + R.overclockMods * ENDLESS_SHOP.overclock.rate;
      if (this.surgeT > 0) rate *= EVENT_RULES.surgeFire;
      const snakeAdd = (R.char === "volt" && ((left && !R.segs[i-1].paralyzed) || (right && !R.segs[i+1].paralyzed)) ? 0.1 : 0) + (R.char === "neon" && R.neonDashT > 0 ? SNAKE_R6.neonDashRate - 1 : 0);
      const chipAdd = appleSurgeRateOf(R.chips, R.appleSurgeT) - 1;
      rate = protocolRateMul(rate, this.protocolMods(), snakeAdd, chipAdd) * lastStandRateOf(R.segs[0]);
      rate *= 1 + this.fireRateBonus() / 100;
      if (this.hasPact("hotbarrel")) rate *= 1 + HOTBARREL_RATE / 100;
      if (!isAirborne(s.weaponId) && (s.slowFireT || 0) > 0) rate *= FOE.jammer.rate;
      rate *= relayRate(R.segs, i);
      if (s.weaponId === "blade" || s.weaponId === "thousand") {
        const speed = BASE_ATTACK_RATE * rate / br.cd;
        s.bladeClockT = (s.bladeClockT ?? 0) + dt * speed;
        this.tickBlades(s, i, syn.dmgMul * rearWeaponMul(i) * amplifierPower(R.segs, i), speed);
        if (s.weaponId === "blade") continue;
      }
      // 千刃风暴的护身刃已独立结算，向外投掷的折返刃仍需瞄准。
      const directed = !isAutonomous(s.weaponId);
      if (autonomousOnly && directed) continue;
      if (sight && !isAirborne(s.weaponId)) s.aim = gunAngle(s, sight);
      if (directed && !sight && !this.range && !this.autoFocus) {
        // 仅对准星所在炮台逐帧跟踪。其余炮台在发射时独立索敌，长蛇也不会因瞄点在背后而空转。
        this.autoFocus = this.gunTarget(s, this.gunReach(s.weaponId, syn.rangeMul, br.rangeMul * this.globalRange()), true);
        if (this.autoFocus) s.aim = Math.atan2(this.autoFocus.y - s.y, this.autoFocus.x - s.x);
      }
      // 鹞式回收整队后才开始装填，飞行、投弹和返航不吃装填冷却。
      if (s.weaponId === "harrier" && bomberAway(s)) continue;
      const previous = s.cd;
      const elapsed = dt * rate;
      s.cd = Math.max(0, previous - elapsed);
      if (s.cd > 0 || (directed && !trigger)) continue;
      const fired = this.fireWeapon(s, i, syn, sight);
      if (fired) {
        s.recoil = JUICE.recoilMs / 1000;
        const feel = feelOf(s.weaponId);
        if (!isAirborne(s.weaponId)) {
          const tip = MOUNTS[s.weaponId].muzzle;
          this.fxs.muzzle(s.x + Math.cos(s.aim) * tip, s.y + Math.sin(s.aim) * tip, s.aim, feel);
        }
        this.kickCamera(s.aim + Math.PI, feel.kick);
      }
      s.cd = fired ? nextWeaponCooldown(previous, elapsed, weaponCooldown(s.weaponId, s.weaponLv) * syn.cdMul * br.cd) : 0.12;
    }
    this.autoFocus ??= auxiliary;
    if (R.perks.drone) {
      (R as Run & { droneT?: number }).droneT = ((R as Run & { droneT?: number }).droneT || 0) - dt;
      if (((R as Run & { droneT?: number }).droneT || 0) <= 0) {
        const h = R.segs[0];
        const t = this.nearest(h.x, h.y, 280, true);
        if (t) this.spawnBullet(h.x, h.y, Math.atan2(t.y - h.y, t.x - h.x), { spd: 540, dmg: 12 * this.dmgMul(), r: 4, color: "#7dff9a", alpha: 0.8, life: 0.6 });
        (R as Run & { droneT?: number }).droneT = LEGACY_INTERVAL.drone;
      }
    }
    if (R.perks.thunder) {
      (R as Run & { thT?: number }).thT = ((R as Run & { thT?: number }).thT ?? LEGACY_INTERVAL.thunder) - dt;
      if (((R as Run & { thT?: number }).thT || 0) <= 0) {
        const t = this.nearest(R.segs[0].x, R.segs[0].y, 320);
        if (t) {
          this.fxs.bolt(t.x + rnd(-40, 40), t.y - 320, t.x, t.y, 0xbfe9ff, 5, 0.22);
          this.fxs.flash(t.x, t.y, 0x8af6ff, 120, 0.16);
          this.hurtEnemy(t, 50 * this.dmgMul(), { src: "thunder" });
        }
        (R as Run & { thT?: number }).thT = LEGACY_INTERVAL.thunder;
      }
    }
  }

  tickBlades(s: Seg, index: number, dmgMul: number, speed = BASE_ATTACK_RATE * relayRate(this.run!.segs, index) * GRADES[s.grade ?? 0].rate / weaponTuning(s).cd): void {
    const br = weaponTuning(s);
    const copies = s.twin ? 2 : 1;
    const expanded = s.weaponId === "thousand" && hasTrait(s.superTrait, "blade_extra");
    const n = expanded ? 8 : copies * bladeCount(s.weaponId || "blade", Math.min(s.weaponLv, FUSION_LEVEL), br.blades);
    const def = WEAPONS[s.weaponId!];
    const reach = br.rangeMul * this.globalRange();
    const thirdRing = s.weaponId === "blade" && s.mods?.variant === 4;
    const rad = s.weaponId === "blade" ? bladeOuterRadius(reach, thirdRing ? 0 : s.mods?.orbit)
      : (expanded ? 168 : def.orbitRadius ?? def.range) * reach;
    const bladeRadius = 10 * br.aoeMul * this.globalArea();
    const dmg = weaponDamage(s.weaponId!, s.weaponLv) * GRADES[s.grade ?? 0].damage * protocolDmgMul(this.dmgMul(), this.protocolMods()) * dmgMul * br.dmg;
    const time = s.bladeClockT ?? this.time;
    const blades = bladeArray({ x: s.x, y: s.y, time, count: n, radius: rad });
    if (s.weaponId === "blade" && s.mods?.variant) {
      const count = copies * 2;
      blades.push(...bladeArray({ x: s.x, y: s.y, time: -time, count, radius: WEAPONS.blade.range * reach * 0.55 }));
      if (thirdRing) blades.push(...bladeArray({ x: s.x, y: s.y, time, count, radius: bladeOuterRadius(reach, s.mods.orbit, s.mods.variant) }));
    }
    s.bladePose = blades;
    if (s.weaponId === "blade" && s.mods?.special) bladeIntercept(this, s, bladeRadius);
    for (const [i, blade] of blades.entries()) {
      for (const e of this.enemies) {
        if (e.dead || (e.armT || 0) > 0) continue;
        if (!circlesHit(blade.x, blade.y, bladeRadius, e.x, e.y, e.r)) continue;
        const key = `${s.id}:${e.id}:${i % copies}`;
        if (!contactDue(this.bladeClock.get(key) || -Infinity, this.time, 0.12 / speed)) continue;
        this.bladeClock.set(key, this.time);
        this.hurtEnemy(e, dmg * 0.55, { src: s.weaponId || "blade", credit: gunCredit(s), critRate: br.critRate, critDmg: br.critDmg, fromX: s.x, fromY: s.y });
      }
    }
  }

  fireWeapon(s: Seg, index: number, syn: ReturnType<typeof computeSynergy>, sight = sightFor(this)): boolean {
    const fired = s.twin && !isAirborne(s.weaponId) && !WEAPONS[s.weaponId!].evo
      ? this.fireTwin(s, index, syn, sight) : this.fireSingle(s, index, syn, sight);
    if (fired && s.weaponId) this.audio.shoot(s.weaponId);
    return fired;
  }

  private fireTwin(s: Seg, index: number, syn: ReturnType<typeof computeSynergy>, sight: Sight | null): boolean {
    const target = sight ? null : this.gunTarget(s, Infinity, !this.range);
    const aim = sight ? gunAngle(s, sight) : target ? Math.atan2(target.y - s.y, target.x - s.x) : s.ang;
    // 两个独立炮口共用同一节的等级、变种和冷却。光束、闪电等即时攻击也独立结算。
    const barrel = (side: number) => ({ ...s, x: s.x - Math.sin(aim) * side, y: s.y + Math.cos(aim) * side });
    const left = barrel(-10);
    const right = barrel(10);
    const a = this.fireSingle(left, index, syn, sight);
    const b = this.fireSingle(right, index, syn, sight);
    s.aim = a && b ? aim : a ? left.aim : right.aim;
    return a || b;
  }

  private fireSingle(s: Seg, index: number, syn: ReturnType<typeof computeSynergy>, sight: Sight | null): boolean {
    const id = s.weaponId!;
    const def = WEAPONS[id];
    const br = weaponTuning(s);
    // 射程决定索敌、弹道和光束长度，范围决定横向宽度、连锁和爆炸半径。
    br.aoeMul *= this.globalArea();
    const reach = br.rangeMul * this.globalRange();
    const range = id === "shockwave" ? def.range : id === "plague" ? def.range * br.aoeMul
      : this.gunReach(id, syn.rangeMul, reach);
    const bond = schoolBond(countSchool(this.run!.segs.map((x) => x.weaponId), weaponSchool(id)));
    const dmg = weaponDamage(id, s.weaponLv) * GRADES[s.grade ?? 0].damage * protocolDmgMul(this.dmgMul(), this.protocolMods()) * syn.dmgMul * br.dmg * bond.dmgMul * rearWeaponMul(index) * amplifierPower(this.run!.segs, index);
    if (isAirborne(id)) return fireWing(this, s, id, range, dmg, br.aoeMul, syn);
    const radial = id === "shockwave" || id === "plague";
    // 测试场和手机自动模式按炮台索敌。环形武器始终检查半径。
    const near = !sight || radial
      ? this.gunTarget(s, id === "shockwave" ? range * br.aoeMul : range, !sight && !this.range) : null;
    const parried = id === "shockwave" && s.mods?.special && clearPulse(this, s, range * br.aoeMul);
    if (id !== "mine" && !parried && ((!sight || radial) ? !near : !sight.manual && !this.enemies.length)) return false;
    const aim = s.aim = sight ? gunAngle(s, sight) : near ? Math.atan2(near.y-s.y,near.x-s.x) : s.ang;
    let t = near;
    if (sight && id === "tesla") t = aimedTarget(this, s, aim, range, 10, 0.32, true);
    if (sight && (id === "starbreaker" || id === "zero" || ((id === "poison" || id === "acidrain" || id === "sunwheel") && !sight.focus))) {
      t = aimedTarget(this, s, aim, range, id === "starbreaker" ? 27 : 20);
    }
    if (def.evo) return fireSuper(this, s, id, t, range, dmg, sight);
    const power = (s.mods?.variant ?? 2) - 2; // 0 基础，1 一阶，2 二阶
    const linked = this.run!.triads.some((p) => p.active && p.ev.a === id);
    const extra = (this.run!.perks.multi || 0) + br.extraShots;
    const credit = gunCredit(s);
    const hitOpt = { credit, syn, slowed: syn.superconduct, src: id, critRate: br.critRate, critDmg: br.critDmg, slow: br.slow || undefined };
    const shot = { credit, linked, special: s.mods?.special, split: br.split, burn: br.burn, src: id, critRate: br.critRate, critDmg: br.critDmg };
    const special = s.mods?.special ?? 0;
    switch (id) {
      case "blaster": {
        const n = 1 + extra;
        const payload = { spd: 620, dmg, r: 5 * br.aoeMul, color: def.color, alpha: 0.85, life: range / 620, ...shot, arc: linked ? 1 : 0, bounce: power, pierce: br.pierce };
        for (let i = 0; i < n; i++) this.spawnBullet(s.x, s.y, aim + (i - (n - 1) / 2) * 0.12, payload);
        if (special) this.pulseBurst.queue(this.run!.segs[index], s, aim, payload, special);
        return true;
      }
      case "shotgun": {
        const n = 6 + extra;
        const spread = 0.38 * (1 - Math.min(.75, .3 * special));
        const speed = 1 + 0.1 * special;
        for (let i = 0; i < n; i++) {
          const spd = rnd(420,560)*speed;
          this.spawnBullet(s.x,s.y,aim+spread*(2*i/(n-1)-1),{
            spd, dmg, r:4*br.aoeMul, color:def.color, alpha:.85, life:range/spd, ...shot,
            burn:linked?2:br.burn, pierce:power+br.pierce
          });
        }
        return true;
      }
      case "laser": {
        const chillOnce = linked ? new Set<number>() : undefined;
        const icy = { ...hitOpt, chillOnce };
        this.beam(s.x, s.y, aim, range, (linked ? 14 : 10) * br.aoeMul, dmg, linked ? 0.6 : 0, icy,
          special ? first => refractLaser(this, first, special, br.aoeMul, dmg, linked ? 0.6 : 0, chillOnce, credit) : undefined);
        for (let k = 1; k <= power; k++) for (const side of [-1, 1]) {
          this.beam(s.x, s.y, aim + side * k * 0.21, range, 6 * br.aoeMul, dmg * 0.5, linked ? 0.6 : 0, icy);
        }
        return true;
      }
      case "missile": {
        const guidedId = sight ? aimedTarget(this, s, aim, range, 6, 0.48, true)?.id ?? -1 : this.range ? undefined : near?.id;
        const payload = { spd: 280, dmg, r: 7, color: def.color, alpha: 0.9, life: 2.4 * reach, homing: true, guidedId, aoe: 64 * br.aoeMul, specialRange: 220 * br.aoeMul, ...shot, pierce: br.pierce };
        this.spawnBullet(s.x, s.y, aim, payload);
        for (let i = 0; i < power; i++) {
          this.spawnBullet(s.x, s.y, aim + (i ? 1 : -1) * 1.25, { ...payload, dmg: dmg * 0.5, r: 5 });
        }
        if (linked) this.spawnBullet(s.x, s.y, aim + 0.68, { ...payload, dmg: dmg * 0.6, r: 5, spd: 320 });
        return true;
      }
      case "tesla": {
        if (!t) return false;
        this.fxs.bolt(s.x + Math.cos(aim) * 20, s.y + Math.sin(aim) * 20, t.x, t.y, feelOf(id).color, 3.4);
        this.hurtEnemy(t, dmg, { ...hitOpt, ang: aim });
        this.chain(t, 3 + br.chain + special, dmg * 0.7, id, undefined, br.aoeMul * (1 + 0.2 * special), credit);
        if (power && !t.dead) {
          this.fxs.bolt(t.x, t.y, s.x, s.y, 0xffffff, 2.6);
          this.hurtEnemy(t, dmg * 0.6 * power, { ...hitOpt, ang: aim });
        }
        return true;
      }
      case "flamer": {
        if (linked) this.spawnBullet(s.x, s.y, aim, {
          credit, linked, src: id, spd: 425, life: range / 425, r: 13 * br.aoeMul,
          pierce: 99, dmg: dmg * .8, color: "#ff9836", alpha: 1,
        });
        const jet = fireLane(this.run!.segs[index] ?? s,s,aim,range,8*br.aoeMul);
        const bend = .065 * Math.sin(this.run!.runT * 10 + s.id);
        const spray = (lane:number, off:number, amount:number) => this.spawnBullet(s.x,s.y,aim+bend+off,{
          spd:320, dmg:dmg*amount, r:jet.radius, color:def.color, alpha:.8, life:jet.duration,
          flame:true, jet:{...jet,lane}, ...shot, pierce:8+br.pierce
        });
        for (const side of [-1,1]) {
          spray(side,side*.085,1);
          for (let k=1;k<=power;k++) spray(side*(k+1),side*(.085+.155*k),.5);
        }
        return true;
      }
      case "frost": {
        this.spawnBullet(s.x, s.y, aim, { spd: 480, dmg, r: 6 * br.aoeMul, color: def.color, alpha: 0.85, life: range / 480, ...shot, specialRange: (special >= 3 ? 180 : special === 1 ? 90 : 135) * br.aoeMul, pierce: 2 + br.pierce, chillOnce: special ? new Set<number>() : undefined, chill: 1 + (s.mods?.chillRate || 0) / 100, freeze: power === 2 ? 1.5 : power === 1 ? 1 : 0.3, slow: br.slow });
        return true;
      }
      case "mine": {
        const tail = this.run!.segs[this.run!.segs.length - 1];
        const r = 28 * br.aoeMul;
        // 所有布雷器共享场上限额，替换时只回收最早的己方地雷，不触发爆炸。
        let excess = (power?3:1) - MINE_FIELD.capacity;
        for (const z of this.zones) if (z.kind.startsWith("mine:")) excess++;
        for (let i=0;excess>0 && i<this.zones.length;) {
          if (!this.zones[i].kind.startsWith("mine:")) { i++; continue; }
          this.zones.splice(i,1);
          excess--;
        }
        for (const side of power ? [-1, 0, 1] : [0]) {
          const x = tail.x - Math.sin(tail.ang) * side * 1.8 * r;
          const y = tail.y + Math.cos(tail.ang) * side * 1.8 * r;
          this.zones.push({ credit, x, y, r, t: MINE_FIELD.lifetime, dps: 0, color: def.color, special: shot.special, kind: "mine:" + (side ? dmg * power * 0.5 : dmg) });
        }
        return true;
      }
      case "sniper": {
        this.spawnBullet(s.x, s.y, aim, { spd: 980, dmg, r: 5 * br.aoeMul, color: def.color, alpha: 0.95, life: range / 980, ...shot, pierce: 3 + br.pierce, split: br.split + power * 2 });
        if (linked) this.spawnBullet(s.x, s.y, aim, { credit, src: id, linked, spd: 350, dmg: dmg * 0.55, r: 13 * br.aoeMul, color: "#df79ff", alpha: 0.92, life: range / 350, orb: true, pierce: 99 });
        return true;
      }
      case "boomerang": {
        const offsets = linked ? [-0.09, 0.09] : [0];
        if (power) offsets.push(-0.36, 0.36);
        for (const offset of offsets) {
          this.spawnBullet(s.x, s.y, aim + offset, { spd: 380, dmg: Math.abs(offset) > 0.1 ? dmg * power * 0.5 : dmg, r: 10 * br.aoeMul, color: def.color, alpha: 0.9, life: 3 * reach, boomer: true, out: range, trav: 0, returnSegId: s.id, ...shot, slow: linked ? 1.6 : undefined, pierce: 99 });
        }
        return true;
      }
      case "poison": {
        const landing = t ?? impactPoint(s, sight, aim, range);
        lobVials(this,s,landing,power,br.aoeMul,dmg,def.color,range,linked);
        return true;
      }
      case "plasma": {
        for (const side of power ? [-1, 0, 1] : [0]) {
          const x = s.x - side * Math.sin(aim) * 32;
          const y = s.y + side * Math.cos(aim) * 32;
          this.spawnBullet(x, y, aim, { spd: 180, dmg: side ? dmg * power * 0.5 : dmg, r: (side ? 10 : 16) * br.aoeMul, color: def.color, alpha: 0.85, life: range / 180, orb: true, ...shot, arc: linked ? 2 : 0, specialRange: 75 * br.aoeMul, pierce: 99 });
        }
        return true;
      }
      case "shockwave": {
        if (power) {
          const echo = range * br.aoeMul * 1.35;
          this.fxs.ring(s.x, s.y, 0xffdd73, 14, echo, 0.48);
          for (const e of this.enemies) {
            if (e.dead || dist(e.x, e.y, s.x, s.y) > echo + e.r) continue;
            this.hurtEnemy(e, dmg * 0.5 * power, { ...hitOpt, fromX: s.x, fromY: s.y });
          }
        }
        if (linked) {
          toxicRing(this, s, range * br.aoeMul, dmg, id, br.knock * 8);
          return true;
        }
        this.shockwaveFx(s.x, s.y, range * br.aoeMul, feelOf(id), false);
        for (const e of this.enemies) {
          if (e.dead || dist(e.x, e.y, s.x, s.y) > range * br.aoeMul + e.r) continue;
          this.hurtEnemy(e, dmg, { ...hitOpt, fromX: s.x, fromY: s.y });
          this.knockEnemy(e, Math.atan2(e.y - s.y, e.x - s.x), br.knock * 8);
        }
        return true;
      }
      default:
        return false;
    }
  }

  beam(x: number, y: number, a: number, len: number, width: number, dmg: number, freeze: number, opt: HitOpts & { src: string }, onFirst?: (target: Enemy) => void): void {
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    const feel = feelOf(opt.src);
    this.fxs.beam(x, y, a, len, width, freeze ? 0x55e6ff : feel.color, opt.src === "starbreaker" ? 0.42 : opt.src === "zero" ? 0.3 : 0.2);
    if (opt.src === "starbreaker") {
      this.fxs.flash(x, y, 0xffffff, 320, 0.3);
      this.slowmoFor(0.1, 0.4);
    }
    let first: Enemy | undefined;
    let nearest = Infinity;
    const hit = (e: Enemy) => segDist(e.x, e.y, x, y, x2, y2) < e.r + width;
    for (const {target: e, core} of attackTargets(this.enemies, this.bossParts, hit)) {
      if (onFirst) {
        const along = (e.x - x) * (x2 - x) + (e.y - y) * (y2 - y);
        if (along < nearest) { nearest = along; first = e; }
      }
      this.hurtEnemy(e, dmg, { ...opt, core, freeze, ang: a });
    }
    for (const h of this.hazards) if (h.kind === "tower" && segDist(h.x+h.w/2,h.y+h.h/2,x,y,x2,y2)<width+h.w/2) damageTower(this,h,dmg);
    for (const b of this.terrain.barrels) if (!b.dead && segDist(b.x, b.y, x, y, x2, y2) < BARREL.r + width) this.hitBarrel(b, dmg, true);
    for (const w of this.terrain.walls) if (wallAlive(w) && segDist(w.x + w.w / 2, w.y + w.h / 2, x, y, x2, y2) < WALL.thick / 2 + width) this.damageWall(w, dmg * WALL.shotMul, a);
    if (freeze) for (const p of this.terrain.pools) if (segDist(p.x, p.y, x, y, x2, y2) < p.reach * 0.5) this.freezePool(p);
    if (first) onFirst?.(first);
  }

  shockwaveFx(x: number, y: number, r: number, feel: WeaponFeel, toxic: boolean): void {
    this.fxs.ring(x, y, feel.color, r * 0.15, r * 1.08, 0.36, 1, true);
    this.fxs.ring(x, y, feel.hot, r * 0.1, r * 0.82, 0.26, 0.8);
    this.fxs.flash(x, y, feel.color, r * 1.5, 0.18);
    this.fxs.scorch(x, y, r * 0.6, toxic ? 0x2f4a10 : 0x07080e, 0.4, 4);
    if (toxic) this.fxs.smoke(x, y, 0x86d63a, 8, r * 0.7, 0.42, 1.2);
    else this.fxs.sparks(x, y, feel.color, 14, r * 5);
  }

  chain(src: Enemy, n: number, dmg: number, weapon = "tesla", trait?: TraitSelection, area = this.globalArea(), credit?: string): void {
    const arc = chipPower(this.run, "arc_core");
    n += arc;
    dmg *= 1 + arc * BUILD.jumpDamage / 100;
    let cur = src;
    const used = new Set<number>([src.id]);
    for (let i = 0; i < n; i++) {
      let best: Enemy | null = null;
      let bd = (180 * area) ** 2;
      for (const e of this.enemies) {
        if (e.dead || used.has(e.id)) continue;
        const d = (e.x - cur.x) ** 2 + (e.y - cur.y) ** 2;
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (!best) break;
      used.add(best.id);
      if (hasTrait(trait, "storm_chain")) stormJump(this, cur, best);
      else if (weapon === "stormgun" && trait) {
        const tint = hasTrait(trait, "storm_burst") ? 0xffaa42 : hasTrait(trait, "storm_split") ? 0xe989ff : hasTrait(trait, "storm_bounce") ? 0x48ffb2 : 0x83edff;
        this.fxs.bolt(cur.x, cur.y, best.x, best.y, tint, 1.65, 0.13);
      } else this.fxs.bolt(cur.x, cur.y, best.x, best.y, feelOf(weapon).color, 2.6);
      this.hurtEnemy(best, dmg, { src: weapon, credit, fromX: cur.x, fromY: cur.y });
      cur = best;
    }
  }

  ignite(e: Enemy, duration: number, dps: number, src?: string, credit?: string): void {
    if (e.dead) return;
    if (e.poisonT <= 0 || dps >= e.poisonDps) {
      e.poisonDps = dps;
      e.burnSrc = src;
      e.burnCredit = credit;
    }
    e.poisonT = Math.max(e.poisonT, duration);
  }

  /** 在弹体命中敌人、首领部件或墙时复用同一套爆炸效果。 */
  detonateShot(b: Bullet, hitId?: number): void {
    const zones = this.zones;
    this.explode(b.x, b.y, b.aoe!, b.dmg, b.src, b.credit);
    if (this.zones !== zones) return; // 首领死亡已经换场
    if (b.src === "missile" && b.special && hitId !== undefined) splitWarhead(this, b, hitId);
    if (b.burn) {
      const radius = b.aoe! * (1 + chipPower(this.run, "blast_core") * BUILD.blastRadius / 100);
      for (const e of this.enemies) {
        if (e.dead || !touchesEnemy(e, b.x, b.y, radius)) continue;
        this.ignite(e, b.burn, b.dmg * 0.25, b.src, b.credit);
        if (hasTrait(b.superTrait, "dragon_burn")) {
          if ((e.brandT ?? 0) <= 2.85) this.fxs.emit("drakeBrand","body",e.x,e.y,{w0:16,w1:40,life:0.28,color:0xff9a42});
          e.brandT = b.burn;
        }
      }
    }
    if (b.src === "cluster") scatterCluster(this, b.x, b.y, Math.atan2(b.vy, b.vx), b.dmg, b.aoe! / CLUSTER.blast, b.superTrait, hitId, b.credit);
    if (b.flame && b.superTrait) dragonImpact(this, b);
    if (b.flame) this.zones.push({ credit:b.credit, superTrait: b.superTrait, x: b.x, y: b.y, r: b.aoe!, t: hasTrait(b.superTrait, "dragon_wake") ? 3 : 1.6, dps: b.dmg * 0.36, color: "#ff7a22", kind: "dragon", side: "player" });
  }

  spawnBullet(
    x: number,
    y: number,
    a: number,
    o: { credit?: string; lob?: Lob; jet?: Bullet["jet"]; returnChill?: Set<number>; chillOnce?: Set<number>; chill?: number; special?: number; specialRange?: number; superTrait?: TraitSelection; linked?: boolean; arc?: number; bounce?: number; freeze?: number; spd: number; dmg: number; r: number; color: string; alpha: number; life: number; pierce?: number; homing?: boolean; guidedId?: number; aoe?: number; flame?: boolean; orb?: boolean; boomer?: boolean; out?: number; trav?: number; returnSegId?: number; slow?: number; enemy?: boolean; split?: number; burn?: number; src?: string; critRate?: number; critDmg?: number },
  ): void {
    if (o.enemy) {
      const enemyShots = this.bullets.reduce((n, b) => n + (b.enemy ? 1 : 0), 0);
      if (enemyShots >= Math.min(ENEMY_BULLET_CAP, encounter(this.run?.wave ?? 0).shots)) return;
    } else if (this.bullets.length >= BULLET_CAP) this.bullets.shift();
    if (o.enemy && this.run) o = { ...o, spd: o.spd * capShotSpdMul(heatMods(this.run.heat).shotSpd, this.run.wave) };
    this.bullets.push({
      x,
      y,
      vx: Math.cos(a) * o.spd,
      vy: Math.sin(a) * o.spd,
      life: o.life,
      dmg: o.dmg,
      r: o.r,
      pierce: (o.pierce || 0) + (o.enemy ? 0 : this.run?.perks.pierce || 0),
      linked: o.linked,
      special: o.special,
      specialRange: o.specialRange,
      superTrait: o.superTrait,
      arc: o.arc,
      bounce: o.bounce,
      freeze: o.freeze,
      chill: o.chill,
      chillOnce: o.chillOnce,
      lob:o.lob, jet:o.jet,
      returnChill: o.returnChill,
      split: o.split,
      burn: o.burn,
      src: o.src, credit: o.credit,
      critRate: o.critRate,
      critDmg: o.critDmg,
      color: o.color,
      alpha: o.alpha,
      enemy: o.enemy,
      homing: o.homing,
      // 手动发射的制导弹只锁定发射方向扇区内的目标，未锁定时直飞。
      guidedId: o.guidedId,
      aoe: o.aoe,
      flame: o.flame,
      orb: o.orb,
      boomer: o.boomer,
      out: o.out,
      trav: o.trav,
      returnSegId: o.returnSegId,
      slow: o.slow,
      hit: new Set(),
    });
  }

  updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (!b) continue;
      this.fxs.weaponPass = !b.enemy;
      if (b.lob) {
        if (tickVial(this,b,b.lob,dt)) this.bullets.splice(i,1);
        continue;
      }
      if (b.jet) b.r = b.jet.radius*(1+1.6*clamp(1-(b.life-dt)/b.jet.duration,0,1));
      if (b.homing) {
        const t = b.guidedId === undefined ? this.nearest(b.x, b.y, 420)
          : b.guidedId < 0 ? null : this.enemies.find(e => e.id === b.guidedId && !e.dead);
        if (t) {
          const want = Math.atan2(t.y - b.y, t.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          const na = cur + clamp(angDiff(cur, want), -6 * dt, 6 * dt);
          const sp = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(na) * sp;
          b.vy = Math.sin(na) * sp;
        }
      }
      if (b.boomer) {
        b.trav = (b.trav || 0) + Math.hypot(b.vx, b.vy) * dt;
        if (!b.ret && (b.trav || 0) >= (b.out || 200)) {
          b.ret = true;
          b.hit.clear();
          b.chillOnce = b.returnChill; // 同轮飞刃分去、回两个阶段累积，每个阶段每个目标只结算一次。
          if (hasTrait(b.superTrait, "blade_return")) b.dmg *= 1.6;
          if (hasTrait(b.superTrait, "blade_vortex")) {
            const radius = 74 * this.globalArea();
            this.fxs.ring(b.x, b.y, 0xd483ff, 10, radius, 0.35);
            this.zones.push({ credit:b.credit, x: b.x, y: b.y, r: radius, t: 1, dps: b.dmg * 0.8, color: b.color, kind: "thousand" });
          }
        }
        if (b.ret && this.run) {
          const p = this.run.segs.find((seg) => seg.id === b.returnSegId) ?? this.run.segs[0];
          const a = Math.atan2(p.y - b.y, p.x - b.x);
          b.vx = Math.cos(a) * 420;
          b.vy = Math.sin(a) * 420;
          if (dist(p.x, p.y, b.x, b.y) < 18) {
            this.bullets.splice(i, 1);
            continue;
          }
        }
      }
      const collapse = b.src === "plasma" && b.life <= dt ? b.special : undefined;
      const travel = collapse ? b.life : dt;
      b.x += b.vx * travel;
      b.y += b.vy * travel;
      b.life -= dt;
      let dead = b.life <= 0;
      if (collapse) {
        this.explode(b.x, b.y, b.specialRange ?? 75, b.dmg * 0.8 * collapse, "plasma", b.credit);
      } else if (b.enemy) {
        if (this.empT > 0) {
          this.bullets.splice(i, 1);
          continue;
        }
        if (this.tactics.stopsShot(this, b.x, b.y)) dead = true;
        else if (this.run && underShield(this, b.x, b.y, b.r)) {
          shieldBullet(this, b);
          dead = true;
        } else if (this.run) {
          // 同一发弹只结算碰到的一个部位，重叠时优先保护蛇头的判定。
          const h = this.run.segs.find(s => !s.cover && !s.paralyzed && !isAirborne(s.weaponId) && circlesHit(b.x, b.y, b.r, s.x, s.y, s.radius));
          if (h) {
            dead = true;
            if (!striking(this)) {
              this.hurtSeg(h, b.dmg, "敌弹");
              if (b.split) {
                for (let k = 0; k < 3; k++) this.spawnBullet(b.x, b.y, Math.atan2(b.vy, b.vx) + (k - 1) * (35 * Math.PI) / 180, { spd: Math.hypot(b.vx, b.vy), dmg: b.dmg * 0.55, r: 5, color: "#ffd24a", alpha: 1, life: 1.4, enemy: true });
                b.split = 0;
              }
            }
          }
        }
      } else {
        const impactDamage = b.src === "sniper" && b.special && !b.orb ? calibrateRound(this, b, dt) : b.dmg;
        for (const part of this.bossParts) {
          if (part.dead || part.part === "core" || part.part === "wreck" || part.broken || b.hit.has(part.id)) continue;
          if (circlesHit(b.x, b.y, b.r, part.x, part.y, part.r)) {
            if (b.aoe && b.src !== "poison") {
              this.detonateShot(b, b.src === "missile" ? part.parentId : undefined);
              dead = true;
              break;
            }
            this.hurtBossPart(part, impactDamage, b.src, b.credit);
            if (b.src === "frost") frostRing(this, b, part);
            this.tryStormBurst(b);
            this.fxs.impact(b.x, b.y, Math.atan2(b.vy, b.vx), feelOf(b.src));
            b.hit.add(part.id);
            if (b.pierce-- <= 0 && !b.orb) {
              dead = true;
              break;
            }
          }
        }
        if (dead) {
          const at = this.bullets[i] === b ? i : this.bullets.indexOf(b);
          if (at >= 0) this.bullets.splice(at, 1);
          continue;
        }
        for (const e of this.enemies) {
          if (e.dead || b.hit.has(e.id)) continue;
          const core = e.boss ? touchedCore(e, this.bossParts, p => circlesHit(b.x, b.y, b.r, p.x, p.y, p.r)) : undefined;
          if (core || touchesEnemy(e, b.x, b.y, b.r)) {
            if (b.aoe) {
              this.detonateShot(b, e.id);
              dead = true;
              break;
            }
            let directDamage = impactDamage;
            if (b.src === "flamer" && b.special) directDamage *= reignite(this, e, b.special);
            this.hurtEnemy(e, directDamage, { core, slow: b.slow, freeze: b.freeze, chill: b.chill, chillOnce: b.chillOnce, src: b.src, credit:b.credit, critRate: b.critRate, critDmg: b.critDmg, fromX: b.x, fromY: b.y, ang: b.boomer || b.orb ? undefined : Math.atan2(b.vy, b.vx), flame: b.flame });
            if (b.src === "boomerang" && b.ret && b.special) hookEnemy(this, b, e);
            if (b.src === "frost") frostRing(this, b, e);
            if (b.arc) {
              if (hasTrait(b.superTrait, "storm_chain")) stormImpact(this, b, "storm_chain");
              this.chain(e, b.arc, b.dmg * (b.src === "stormgun" ? 0.65 : 0.45), b.src, b.superTrait, undefined, b.credit);
              b.arc = 0;
            }
            this.tryStormBurst(b);
            if (b.burn) this.ignite(e, b.burn, b.dmg * 0.25, b.src, b.credit);
            if (b.split) {
              if (hasTrait(b.superTrait, "storm_split")) stormImpact(this, b, "storm_split");
              for (let k = 0; k < b.split; k++) {
                this.spawnBullet(b.x, b.y, Math.atan2(b.vy, b.vx) + (k - (b.split - 1) / 2) * 0.4, { spd: 420, dmg: b.dmg * 0.45, r: 3, color: b.color, alpha: 0.8, life: 0.35, src: b.src, credit:b.credit, superTrait: b.superTrait });
                this.bullets[this.bullets.length - 1].hit.add(e.id);
              }
              b.split = 0;
            }
            b.hit.add(e.id);
            if (e.type === "shielder" && shielderDamageMul(e.ang, b.x, b.y, e.x, e.y) < 1) {
              dead = true;
              break;
            }
            if (b.bounce) {
              const target = this.nearest(b.x, b.y, 240, true, b.hit);
              if (target) {
                const a = Math.atan2(target.y - b.y, target.x - b.x);
                const speed = Math.hypot(b.vx, b.vy);
                if (hasTrait(b.superTrait, "storm_bounce")) stormImpact(this, b, "storm_bounce", target);
                b.bounce--;
                b.vx = Math.cos(a) * speed;
                b.vy = Math.sin(a) * speed;
                b.life = Math.max(b.life, 0.45);
                this.fxs.ring(b.x, b.y, 0x3dffd0, 5, 28, 0.2);
                break;
              }
            }
            if (b.pierce-- <= 0 && !b.orb) {
              dead = true;
              break;
            }
          }
        }
        for (const h of this.hazards) {
          if (dead) break;
          if (h.kind === "tower" && (h.hp || 0) > 0 && b.x >= h.x && b.x <= h.x + h.w && b.y >= h.y && b.y <= h.y + h.h) {
            damageTower(this,h,b.dmg);
            dead = true;
          }
        }
      }
      if (!dead) dead = this.bulletTerrain(b);
      if (!dead) continue;
      // 爆炸、碎墙会在遍历途中增删弹体，下标可能已经错位
      const at = this.bullets[i] === b ? i : this.bullets.indexOf(b);
      if (at >= 0) this.bullets.splice(at, 1);
    }
    // 地雷炸死首领会当场换场并清空区域，这里只遍历进入时的那一份
    const zones = this.zones;
    let ground: Map<Seg, Map<string, {dps: number; dt: number}>> | undefined;
    for (let i = zones.length - 1; i >= 0 && this.zones === zones; i--) {
      const z = zones[i];
      this.fxs.weaponPass = isWeaponZone(z);
      if (z.clusterFx) guideCluster(z);
      const liveDt = z.landingDelay === undefined ? dt : Math.max(0,dt-z.landingDelay);
      if (z.landingDelay !== undefined) z.landingDelay = undefined;
      const exposure = Math.min(z.t, liveDt);
      z.t -= liveDt;
      if (z.kind === "poison" && liveDt <= 0) continue;
      if (z.rift) tickRift(this, z);
      else if (z.kind === "acidrain" && z.airDrop) {
        if (z.t <= 0) landAcid(this,z);
      } else if ((z.kind === "starbreaker" && z.blast !== undefined) || z.kind === "cluster" || z.kind === "heat_core" || z.kind === "harrier" || z.kind === "carrier") {
        if (z.t <= 0) this.explode(z.x, z.y, z.r, z.blast!, z.kind, z.credit);
      } else if (z.kind.startsWith("mine:")) {
        const dmg = Number(z.kind.slice(5));
        if (this.enemies.some((e) => !e.dead && dist(e.x, e.y, z.x, z.y) < z.r + e.r)) {
          this.explode(z.x, z.y, z.r * 2.5, dmg, "mine", z.credit);
          if (z.special && this.zones === zones) mineFragments(this, z, dmg);
          z.t = 0;
        }
      } else {
        const slow = hasTrait(z.superTrait, "acid_slow") ? 1 : z.kind === "poison" && z.special ? 1.5 * z.special : undefined;
        if (z.side !== "enemy") {
          for (const e of this.enemies) if (!e.dead && dist(e.x, e.y, z.x, z.y) < z.r + e.r) this.hurtEnemy(e, z.dps * liveDt, { dot: true, src: z.kind, credit:z.credit, slow });
        }
        if (this.run && exposure > 0 && (z.side === "enemy" || z.side === "terrain")) {
          // 一节装甲踩到同类重叠的火区只受一次持续伤害。
          const source = z.kind === "fire" ? "巨蟒尾焰" : z.side === "enemy" ? "燃烧弹" : "岩浆喷口";
          for (const s of this.run.segs) {
            if (dist(s.x, s.y, z.x, z.y) >= z.r + s.radius) continue;
            ground ??= new Map();
            let contacts = ground.get(s);
            if (!contacts) ground.set(s, contacts = new Map());
            const prior = contacts.get(source);
            if (!prior || z.dps * exposure > prior.dps * prior.dt) contacts.set(source, { dps: z.dps, dt: exposure });
          }
        }
      }
      if (z.t <= 0) zones.splice(i, 1);
    }
    this.fxs.weaponPass = false;
    if (ground && this.zones === zones) {
      for (const [s, contacts] of ground) for (const [source, dose] of contacts) this.groundDamage(s, dose.dps, dose.dt, source);
    }
  }

  /** 爆炸弹芯只判定首次碰撞，保留原本的电弧和穿透。 */
  private tryStormBurst(b: Bullet): void {
    if (hasTrait(b.superTrait, "storm_burst") && !b.hit.size && this.runRng() < STORM_BURST_CHANCE) {
      stormImpact(this, b, "storm_burst");
      this.explode(b.x, b.y, 68 * this.globalArea(), b.dmg * 0.8, "stormgun", b.credit);
    }
  }

  explode(x: number, y: number, r: number, dmg: number, src?: string, credit?: string): void {
    const blast = src === "bomber" || src === "barrel" ? 0 : chipPower(this.run, "blast_core");
    r *= 1 + blast * BUILD.blastRadius / 100;
    dmg *= 1 + blast * BUILD.blastDamage / 100;
    const feel = feelOf(src === "heat_core" ? "flamer" : src);
    // 多弹同帧引爆时压低白芯亮度，保留弹芯轮廓、锁定框和危险预警。
    const volley = src === "stormgun" || src === "starbreaker" || src === "cluster" || src === "dragon" || src === "carrier";
    const color = src === "stormgun" ? 0xff982c : src === "starbreaker" ? 0xc394ff : src ? feel.color : 0xff9a3c;
    if (src === "harrier") bombImpact(this, x, y, r);
    else this.fxs.explosion(x, y, r, color, feel.hot, volley ? (this.settings.reduceMotion ? 0.24 : 0.42) : 1, src!=="bomber" && src!=="barrel");
    this.audio.explode(r);
    this.addShake(src==="harrier" ? Math.min(2.4, r*.022) : 3 + r * 0.05);
    for (const {target, core} of attackTargets(this.enemies, this.bossParts, e => touchesEnemy(e, x, y, r))) {
      this.hurtEnemy(target, dmg, { explosive: true, fromX: x, fromY: y, src, credit, core });
    }
    this.blastTerrain(x, y, r, dmg);
  }

  /** sight 为真时跳过被护墙挡住的目标，直射武器用它避免对着墙开火。 */
  nearest(x: number, y: number, range: number, sight = false, exclude?: Set<number>, armedOnly = false): Enemy | null {
    let best: Enemy | null = null;
    let bd = range * range;
    for (const e of this.enemies) {
      if (e.dead || exclude?.has(e.id) || (armedOnly && (e.armT ?? 0) > 0)) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd && !(sight && wallBetween(this.terrain, x, y, e.x, e.y))) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private damageAfterShield(e: Enemy, dmg: number, opt?: HitOpts): number | null {
    if ((e.affix === "elite_shield" || e.affix2 === "elite_shield") && (e.shieldHp || 0) > 0) {
      const next = applyEliteShield(e.shieldHp || 0, dmg, !!(opt?.flame || opt?.explosive || opt?.src === "flamer" || opt?.src === "dragon" || opt?.src === "missile"));
      // 无尽首领的初始护盾属于击破预算，结算计入实际削除量，穿透部分在下方计入本体。
      if (e.boss && this.run && !this.range) {
        const absorbed = (e.shieldHp || 0) - next.shield;
        recordDamage(this.run, absorbed, absorbed, opt?.src, false, opt?.credit);
      }
      e.shieldHp = next.shield;
      e.shieldIdle = 0;
      if (!next.leftover && !opt?.dot) this.shieldHit(e, opt);
      return next.leftover || null;
    }
    return dmg;
  }

  hurtEnemy(e: Enemy, dmg: number, opt?: HitOpts): void {
    if (e.dead) return;
    if (opt?.src === "tail_blade") dmg *= 1 + this.talent("tailDrive") / 100;
    if (opt?.ram && opt.src === "ram") dmg *= 1 + this.talent("ramCore") / 100;
    if (e.part) {
      this.hurtBossPart(e, dmg, opt?.src, opt?.credit);
      return;
    }
    const chips = this.run?.chips || [];
    const cryo = chipPower(this.run, "cryo_core");
    if (e.freezeT > 0) dmg *= 1 + cryo * BUILD.frozenDamage / 100;
    const edge = chipPower(this.run, "edge_core");
    if (edge && (opt?.src === "tail_blade" || linksWeapon("edge_core", opt?.src))) {
      dmg *= 1 + edge * BUILD.edgeDamage / 100;
      if (!controlImmune(e)) e.slowT = Math.max(e.slowT, 0.6);
    }
    const kineticCrit = !opt?.explosive && linksWeapon("kinetic_core", opt?.src) ? chipPower(this.run, "kinetic_core") * BUILD.crit / 100 : 0;
    const overCrit = e.mutators?.includes("overdrive_frenzy") ? overdriveCritAdd(e.hp, e.maxHp) : 0;
    const critRoll = !opt?.dot && this.lootRng() < 0.08 + this.talent("precision") / 100 + 0.08 * (this.run?.perks.crit || 0) + (opt?.critRate || 0) + overCrit + kineticCrit + this.protocolMods().critAdd + (this.hasPact("hunter") ? 0.2 : 0);
    if (critRoll) dmg *= 2 + this.talent("critBoost") / 100 + (opt?.critDmg || 0) + (this.hasPact("hunter") ? 0.6 : 0);
    if (e.type === "shielder") dmg *= shielderDamageMul(e.ang, opt?.fromX, opt?.fromY, e.x, e.y, opt);
    if (e.mutators?.includes("mirror_shield")) {
      dmg *= mirrorShieldMul({ enemyAng: e.ang, fromX: opt?.fromX, fromY: opt?.fromY, ex: e.x, ey: e.y, ram: !!opt?.ram });
    }
    const remaining = this.damageAfterShield(e, dmg, opt);
    if (remaining === null) return;
    dmg = remaining;
    if (e.boss && e.p2 && e.kind === 0 && (e.stunT || 0) > 0) {
      const core = opt?.core;
      if (core && core.parentId === e.id) {
        // 计入弱点倍率之前的有效命中。超出门槛的进度保留，单击最多掉一个苹果。
        const total = (core.partHp ?? 0) + Math.min(e.hp, dmg);
        core.partHp = total % BOSS_P2.beetleCoreHp;
        core.flash = 0.08;
        if (!this.range && total >= BOSS_P2.beetleCoreHp) {
          this.pickups.push({ x: core.x, y: core.y, kind: "apple", v: 1 });
        }
        dmg *= BOSS_P2.beetleCoreVuln;
      } else dmg *= BOSS_P2.beetleStunVuln;
    }
    const baseGunMul = e.boss && this.run && !this.range && !this.pocket && !this.trial && !e.rangeDummy
      ? campaignBossWeaponMul(this.run.wave, opt?.credit, this.run.segs) : 1;
    if (e.boss) dmg *= bossPartVulnMul(!!e.partVuln) * baseGunMul;
    const vulnerability = e.vulnT > 0 ? (this.run?.char === "frost" ? SNAKE_R6.frostUltVuln : 1.5) : 1;
    dmg *= (e.starMarkT ?? 0) > 0 ? Math.max(1.25, vulnerability) : vulnerability;
    if ((e.plagueSlowT ?? 0) > 0 && (opt?.src === "poison" || opt?.src === "acidrain" || opt?.src === "plague" || (opt?.dot && opt.src === "shockwave"))) dmg *= 1.35;
    dmg *= shockVulnMul(e.shockT);
    dmg *= wetMul((e.wetT || 0) > 0, opt?.src);
    if (e.freezeT > 0 && this.run?.char === "frost") dmg *= SNAKE_R6.frostFreezeVuln;
    if (this.run?.char === "ember" && this.isBurningTarget(e) && opt?.src && (Object.hasOwn(WEAPONS,opt.src) || opt.src === "subgun")) dmg *= 1 + SNAKE_R6.emberBurnBonus;
    if (opt?.syn?.superconduct && (e.slowT > 0 || chillSpeed(e) < 1)) dmg *= superconductMul(chips);
    if (opt?.syn?.detonate && (e.poisonT > 0 || e.infection)) dmg += detonateBonus(chips);
    this.applyResolvedHit(e, dmg, critRoll && dmg > 0, opt, cryo, baseGunMul);
  }

  // 暴击、易伤等倍率已结算。按首领生命上限扣血的大招也共用阶段切换、伤害统计和击杀。
  private applyResolvedHit(e: Enemy, dmg: number, crit: boolean, opt?: HitOpts, cryo = 0, baseGunMul = 1): void {
    if (e.boss) {
      this.bossHitGate -= 0.016;
      const ratio = e.hp / e.maxHp;
      const phase = ratio <= heatMods(this.run?.heat || 0).bossP2Ratio ? 2 : ratio < 0.7 ? 1 : 0;
      if ((e.phase || 0) !== phase) {
        e.phase = phase;
        this.impact("boss", 0.052, 7);
        if (phase === 2) this.enterBossP2(e);
      } else if (this.bossHitGate <= 0 && dmg >= 40) {
        this.bossHitGate = 0.45;
        this.impact("boss", 0.04, 5);
      }
    }
    // 记录结算后的伤害，训练靶不扣耐久，但照常触发暴击、冻结、灼烧和击中特效。
    if (this.range) this.range.hit(dmg, opt?.src);
    if (!e.rangeDummy) {
      if (this.run) recordDamage(this.run, e.hp, dmg, opt?.src, false, opt?.credit);
      e.hp -= dmg;
    }
    const touch = fireContact(opt?.src, opt?.flame, opt?.dot);
    if (touch && dmg > 0) e.fireTouchT = Math.max(e.fireTouchT ?? 0, touch);
    if (opt?.dot) this.dotTick(e, dmg, opt.src);
    else this.hitFeedback(e, dmg, crit, opt);
    if ((e.wetT || 0) > 0 && opt?.src && !opt.dot) this.wetReaction(e, dmg, opt.src);
    if (opt?.slow && !controlImmune(e)) e.slowT = Math.max(e.slowT, opt.slow);
    // 一次齐射的多道冰束可以分别造成伤害，但同一目标只积累一次寒霜。
    const freeze = (opt?.freeze || (opt?.src === "frost" ? 0.3 : 0)) * (1 + cryo * BUILD.freeze / 100);
    if (freeze > 0 && !opt?.dot && !opt?.chillOnce?.has(e.id)) {
      opt?.chillOnce?.add(e.id);
      const amount = opt?.chill ?? (opt?.src === "zero" && !opt.explosive ? 2 : 1);
      if (addChill(e, amount, freeze, opt?.src === "zero") && opt?.iceBurst && !e.boss) e.iceBurst = { credit:opt.credit, damage: opt.iceBurst, left: e.freezeT };
    }
    if (!opt?.dot && linksWeapon("heat_core", opt?.src) && chipPower(this.run, "heat_core")) this.ignite(e, 2, dmg * 0.2 / baseGunMul, opt?.src, opt?.credit);
    if (e.boss) this.maybeEnterBossP2(e);
    if (e.hp <= 0) this.killEnemy(e, opt?.src);
  }

  hitAngle(e: Enemy, opt?: HitOpts): number {
    if (opt?.ang !== undefined) return opt.ang;
    if (opt?.fromX !== undefined && opt.fromY !== undefined) return Math.atan2(e.y - opt.fromY, e.x - opt.fromX);
    const h = this.run?.segs[0];
    return h ? Math.atan2(e.y - h.y, e.x - h.x) : 0;
  }

  hitFeedback(e: Enemy, dmg: number, crit: boolean, opt?: HitOpts): void {
    const feel = feelOf(opt?.src);
    const ang = this.hitAngle(e, opt);
    const px = e.x - Math.cos(ang) * e.r * 0.7;
    const py = e.y - Math.sin(ang) * e.r * 0.7;
    if (this.time - (e.flashAt ?? -1) > (e.boss ? 0.2 : 0.13)) {
      e.flash = e.boss ? 0.07 : 0.1;
      e.flashAt = this.time;
    }
    e.hitAng = ang;
    e.hitSrc = opt?.src;
    this.fxs.impact(px, py, ang, feel, crit ? 1.5 : 1);
    this.knockEnemy(e, ang, feel.knock * (crit ? 1.35 : 1));
    this.triggerHitstop(feel.hitstop * (crit ? 1.3 : 1));
    this.addShake(feel.shake * (crit ? 1.3 : 1));
    this.audio.hit(feel.impact, crit);
    if (opt?.src==="mine" || opt?.src==="heat_core") {
      if (this.settings.dmgNumbers && dmg>=.5) mergeBlastFloat(this.floats,opt.fromX??e.x,(opt.fromY??e.y)-20,dmg);
    } else if (dmg >= 0.5) this.spawnFloat(e.x, e.y - e.r, String(Math.round(dmg)), crit ? CRIT_FLOAT.color : "#ffffff", crit ? CRIT_FLOAT.scale : 1, dmg);
  }

  shieldHit(e: Enemy, opt?: HitOpts): void {
    const ang = this.hitAngle(e, opt);
    e.flash = 0.05;
    this.fxs.sparks(e.x - Math.cos(ang) * e.r, e.y - Math.sin(ang) * e.r, 0x7dd3fc, 4, 220, ang + Math.PI, 0.8);
    this.audio.hit("shock", false);
  }

  dotTick(e: Enemy, dmg: number, src?: string): void {
    e.dotAcc = (e.dotAcc || 0) + dmg;
    e.hitSrc = src;
    if (this.time - (e.dotT ?? -1) < 0.36) return;
    e.dotT = this.time;
    const feel = feelOf(src === "fire" || src === "vent" || src === "lava" ? "flamer" : src);
    this.fxs.impact(e.x + rnd(-e.r, e.r) * 0.6, e.y + rnd(-e.r, e.r) * 0.6, 0, feel, 0.7);
    if (e.dotAcc >= 1) this.spawnFloat(e.x, e.y - e.r, String(Math.round(e.dotAcc)), "#" + feel.color.toString(16).padStart(6, "0"), 0.8, e.dotAcc);
    e.dotAcc = 0;
  }

  deathFx(e: Enemy): void {
    const key = this.enemyTexKey(e);
    const size = e.boss ? 148 : enemyDisplayWidth(e.type, e.r, false);
    const color = parseInt(e.color.slice(1), 16);
    const ang = e.hitAng ?? this.hitAngle(e);
    this.fxs.death(this.registry.get(key), key, e.x, e.y, e.ang, size, color, ang, feelOf(e.hitSrc).impact, e.boss || e.elite);
    this.audio.kill(e.boss ? 3 : e.elite ? 2 : e.r > 20 ? 1 : 0);
    if (e.boss) {
      this.triggerHitstop(HITSTOP.bossKill, true);
      this.slowmoFor(SLOWMO.bossKill, SLOWMO.bossScale);
      this.addShake(16);
      this.fxs.explosion(e.x, e.y, 170, color, 0xffffff);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.fxs.emit("glow", "over", e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60, { w0: 40, w1: 190, color, life: 0.3, delay: 0.08 + i * 0.07 });
      }
    } else if (e.elite) {
      this.triggerHitstop(HITSTOP.eliteKill);
      this.slowmoFor(SLOWMO.elite, SLOWMO.eliteScale);
      this.addShake(7);
      this.fxs.explosion(e.x, e.y, 64, color, 0xffffff);
    } else this.addShake(e.r > 20 ? 4 : 2.2);
  }

  // 测试场也复用死亡攻击和分裂行为。正常远征保留先结算本次掉落、再处理连锁击杀的顺序。
  private detonateBomber(e: Enemy): void {
    if (e.type === "bomber" && !e.mind?.n) this.explode(e.x, e.y, FOE.bomber.deathBlast, e.dmg * 1.6, "bomber");
  }

  private splitOnDeath(e: Enemy): void {
    if (e.type === "splitter") for (let i = 0; i < 2; i++) {
      const a = (e.hitAng ?? 0) + (i ? 1 : -1) * 1.1;
      const mini = this.spawnEnemy("mini", false, { x: e.x + Math.cos(a) * 20, y: e.y + Math.sin(a) * 20 });
      if (mini) this.knockEnemy(mini, a, 260);
    }
  }

  private removeBossAttachments(e: Enemy): void {
    if (!e.boss) return;
    this.bossParts = this.bossParts.filter(p => p.parentId !== e.id);
    if (e.kind === 4) {
      for (const c of this.enemies) if (c.clone && c.parentId === e.id) c.dead = true;
    }
  }

  killEnemy(e: Enemy, src?: string): void {
    if (e.dead) return;
    e.dead = true;
    if (!e.boss && !(e.type === "bomber" && e.mind?.n === 1 && e.mind.phase === "fuse")) this.recordEnemy(e.type, true);
    if (e.iceBurst) onIceDeath(this, e);
    if (e.infection?.src === "plague") {
      this.fxs.ring(e.x, e.y, 0xb6ff62, 12, 85, 0.42);
      this.fxs.smoke(e.x, e.y, 0x86d63a, 4, 54, 0.48, 1.4);
      this.zones.push({ x: e.x, y: e.y, r: 85, t: 2.5, credit:e.infection.credit, dps: e.infection.dps * 0.6, color: "#b6ff62", kind: "plague" });
    }
    const heat = chipPower(this.run, "heat_core");
    if (heat && (e.poisonT > 0 || (e.fireTouchT || 0) > 0)) {
      // 错开殉爆，避免密集火场同步递归整波击杀。
      this.zones.push({ x: e.x, y: e.y, r: 70, t: 0.08, dps: 0, color: CHIPS.heat_core.color, kind: "heat_core", blast: heat * BUILD.heatDamage * this.dmgMul() });
    }
    if (e.freezeT > 0) shatterIce(this, e);
    this.deathFx(e);
    if (this.range) {
      this.detonateBomber(e);
      this.splitOnDeath(e);
      this.removeBossAttachments(e);
      if (src === this.range.weapon) this.range.kills++;
      return;
    }
    const firstDefeat = dropChip(this, e);
    if (this.run) {
      this.run.kills++;
      salvageShield(this.run);
      const charge = this.talent("killCharge");
      if (charge && !e.noLoot && !e.part && !e.clone && !e.splitChild && (e.xp || e.gold)) {
        this.run.chargeKills = ((this.run.chargeKills ?? 0) + 1) % 10;
        if (!this.run.chargeKills) this.run.ult = Math.min(100, this.run.ult + charge);
      }
      if (firstDefeat) {
        const kills = ++this.save.data.stats.kills;
        // 与首领芯片共用首杀凭据，未捡芯片就读档或双子逆序重打也不会重复发点。
        if (e.boss && !e.clone && !e.part && !e.splitChild && !e.noLoot) {
          this.save.data.stats.bosses++;
          if (!this.trial) {
            this.save.data.weaponPoints++;
            this.showBanner(`武器点 +1 · 已存 ${this.save.data.weaponPoints} 点`);
          }
          if (!this.save.persist()) this.showBanner("本机空间不足，首领奖励待保存");
        } else if (KILL_MILESTONES.has(kills)) this.save.persist();
      }
      this.bumpRunCombo(1);
      this.clearKills++;
      this.clearT = COMBO.clearWindow;
      if (this.clearKills >= COMBO.clearKills) this.triggerHighlight("clear");
    }
    const xpMul = e.elite && !e.boss ? ELITE.xpMul : 1;
    if (!e.noLoot && e.xp) this.pickups.push({ x: e.x, y: e.y, kind: "gem", v: e.xp * xpMul * (this.blood > 0 ? 2 : 1) });
    if (!e.noLoot && e.gold && (e.boss || this.lootRng() < coinDropChance(e.gold, this.run?.wave || 0, e.elite))) {
      this.pickups.push({ x: e.x + 8, y: e.y, kind: "coin", v: (e.boss ? 3 : 1) * comboGoldMul(this.run?.combo || 0) });
    }
    this.coinMagnet.drop(this, e);
    if (e.convoy) this.pickups.push({ x: e.x, y: e.y, kind: "apple", v: 1 });
    if (e.bounty && e.id === this.bountyId && this.liveEvent?.id === "bounty_hunter" && this.run) {
      this.run.gold += EVENT_RULES.bountyGold;
      this.run.goldEarned += EVENT_RULES.bountyGold;
      this.liveEvent.done = true;
    }
    this.detonateBomber(e);
    if (this.hasPact("blood") && this.run) this.run.segs[0].hp = Math.min(this.run.segs[0].maxHp, this.run.segs[0].hp + 0.6);
    if (this.hasPact("volatile") && !e.boss && Math.random() < 0.22) this.explode(e.x, e.y, 82, 26 * this.dmgMul(), "missile");
    if (!e.noLoot && e.type === "goldbug") {
      for (let i = 0; i < 4; i++) this.pickups.push({ x: e.x + rnd(-30, 30), y: e.y + rnd(-30, 30), kind: "coin", v: comboGoldMul(this.run?.combo || 0) });
      this.dropCrate(e.x, e.y, "goldbug");
    }
    this.splitOnDeath(e);
    if (e.mutators?.includes("magnetic_field")) {
      this.magFields.push({ x: e.x, y: e.y, r: MAGNETIC_FIELD.radius, t: MAGNETIC_FIELD.duration });
    }
    if (canSplitCore(e)) this.spawnSplitCore(e);
    if (e.elite && !e.boss && !e.splitChild) this.noteBounty("elite_hunter", 1);
    if (!e.noLoot && e.type !== "goldbug" && e.elite && !e.boss && !e.splitChild &&
        this.lootRng() < cratePace(this.run?.wave ?? 0, !!this.pocket).elite) {
      this.dropCrate(e.x, e.y, this.pocket?"pocket":"elite");
    }
    if (e.clone) {
      const heal = this.run ? this.run.segs.reduce((a, s) => a + s.maxHp, 0) * BOSS_P2.abyssCloneHeal : 0;
      if (this.run && heal > 0) applyAppleHeal(this.run.segs, heal);
      this.spawnVfx("heal_pulse", e.x, e.y, 72, 0.4);
    }
    this.removeBossAttachments(e);
    if (e.boss) this.onBossDead(e);
    if (this.run?.perks.vamp && Math.random() < 0.04 * (this.run.perks.vamp || 0)) this.run.segs[0].hp = Math.min(this.run.segs[0].maxHp, this.run.segs[0].hp + 3);
  }

  onBossDead(e: Enemy): void {
    if (!this.run) return;
    this.run.bosses++;
    if (!this.pocket && endlessBossMode(this.run.wave) && !this.enemies.some((x) => x.boss && !x.dead && x.id !== e.id)) {
      this.pendingHyper = true;
    }
    if (e.kind === 3) {
      for (let i = 0; i < 8; i++) this.pickups.push({ x: e.x + rnd(-40, 40), y: e.y + rnd(-40, 40), kind: "apple", v: 1 });
    }
    if (this.enemies.some((x) => x.boss && !x.dead && x.id !== e.id)) return;
    // 最后一名首领被击破时播放一次。最终波的通关面板、续玩和结算不重复触发。
    if (!this.range) {
      this.audio.stinger("ST04");
      this.clearDispatch();
      if (this.pocket) this.report(`boss_down_${this.run.char}`);
    }
    if (this.pocket) {
      this.pocket.won = true;
      this.checkWaveDeadline(0);
    } else this.beginCleanup();
  }

  private groundTimers = new WeakMap<Seg, Map<string, number>>();

  /** 只累计实际暴露时间，每半秒结算一次，保留小数余量。环境与直接命中各自计时。 */
  private groundDamage(s: Seg, dps: number, dt: number, from: string): void {
    if (s.paralyzed || isAirborne(s.weaponId) || this.range || dt <= 0 || this.phase === "rest" || this.phase === "return" ||
        this.pickupT !== undefined || this.pocket?.returnT !== undefined || striking(this)) return;
    let timers = this.groundTimers.get(s);
    if (!timers) this.groundTimers.set(s, timers = new Map());
    const elapsed = (timers.get(from) ?? 0) + dt;
    const ticks = Math.floor((elapsed + 1e-8) / 0.5);
    timers.set(from, Math.max(0, elapsed - ticks * 0.5));
    for (let i = 0; i < ticks; i++) this.hurtSeg(s, dps * 0.5, from, true);
  }

  hurtSeg(s: Seg, dmg: number, from = "接触", ground = false): void {
    if (this.range) return;
    if (this.phase === "return" || this.phase === "rest" || this.pickupT !== undefined || this.pocket?.returnT !== undefined) return;
    if (!this.run || isAirborne(s.weaponId) || s.paralyzed || (!ground && s.invuln > 0) || s.hp <= 0 || !this.run.segs.includes(s)) return;
    if (striking(this) || (from !== GAS && shieldCovers(this, s.x, s.y, dmg, from))) return;
    const head = s.kind === "head";
    const armor = this.save.meta("armor") + (this.run.perks.armor || 0) + s.armor + (s.bodyDefense?.armor ?? 0) + this.run.nanoArmor * ENDLESS_SHOP.nano.armor + (this.hasPact("bulwark") ? 5 : 0);
    let dealt = head && !ground && this.run.campaignCurve && !this.run.endless ? headImpact(dmg, armor) : Math.max(1, dmg - armor);
    if (s.brace) dealt *= BRACE.mul;
    // 在护甲后、蓝盾吸收前结算，穿盾的部分不会再次减伤。
    if (this.dashHeld) dealt *= (100 - this.talent("dashGuard")) / 100;
    s.shieldDelay = this.shieldDelay();
    const shieldBefore = s.shield || 0;
    if (!ground) s.invuln = head ? heatMods(this.run.heat).headInvuln : SEG[s.kind === "support" ? "normal" : s.kind].invuln;
    dealt = absorbShield(s, dealt);
    const shieldLoss = shieldBefore - (s.shield || 0);
    if (shieldLoss > 0) {
      const broken = !s.shield;
      s.shieldFlash = broken ? 0.35 : 0.18;
      this.fxs.ring(s.x, s.y, broken ? 0xb9edff : 0x42deff, s.radius, s.radius + (broken ? 22 : 10), s.shieldFlash);
      this.fxs.sparks(s.x, s.y, 0x55daff, broken ? 8 : 3, 180);
      this.audio.shieldHit(broken,head);
      if (broken && head && s.hp > .28 * s.maxHp) this.report("shield");
    }
    if (dealt <= 0) {
      this.segmentHits.record(s, this.run.runT, shieldLoss, 0);
      return;
    }
    const hpBefore = s.hp;
    s.hpLag = s.hpLag ?? s.hp;
    s.hp -= dealt;
    s.flash = 0.14;
    this.fxs.sparks(s.x, s.y, 0xff5d78, head ? 9 : 4, 260);
    this.fxs.flash(s.x, s.y, 0xff3355, head ? 96 : 48, 0.13);
    if (!head) {
      this.segmentHits.record(s, this.run.runT, shieldLoss, Math.min(hpBefore, dealt));
      if (s.hp <= 0) this.breakSeg(s);
      else this.audio.bodyHit();
      return;
    }
    this.run.lastHitSrc = from;
    this.run.lastHitFrom = from;
    this.lastHitLog = { src: from, from };
    this.addShake(7);
    this.triggerHitstop(0.045);
    this.run.waveHurt = true;
    this.onHeadChipHit(s);
    // 濒死芯片保留的生命没有损失，复活补给和溢出伤害也不计入本次扣血。
    this.segmentHits.record(s, this.run.runT, shieldLoss, hpBefore - Math.max(0, s.hp));
    this.audio.hurt();
    if (this.run.char === "ember") {
      if (s.hp > 0) this.report("passive_ember");
      this.fxs.ring(s.x,s.y,0xff7322,17,70,0.32,0.95);
      for (const e of this.enemies) if (!e.dead && dist(e.x, e.y, s.x, s.y) < 70) this.hurtEnemy(e, 8);
    }
    if (this.run.perks.thorns) {
      for (const e of this.enemies) if (!e.dead && dist(e.x, e.y, s.x, s.y) < 40) this.hurtEnemy(e, 25 * this.dmgMul());
    }
    if (s.hp <= 0) this.breakSeg(s);
  }

  private onHeadChipHit(h: Seg): void {
    const { saved, reboot, counter } = onHeadDamage(this.run!);
    if (saved) {
      this.pulseChip("last_stand");
      this.showBanner("濒死过载");
      this.report("saved");
      this.fxs.ring(h.x, h.y, 0xff7a22, 32, 105, 0.42, 1);
    }
    if (reboot) this.pulseChip("quick_reboot");
    if (!counter) return;
    this.pulseChip("explode_normal");
    const radius = CHIP_RULES.explodeRadius;
    this.explode(h.x, h.y, radius, CHIP_RULES.explodeDamage * this.dmgMul());
    for (const e of this.enemies) {
      if (!e.dead && dist(e.x, e.y, h.x, h.y) < radius + e.r) this.knockEnemy(e, Math.atan2(e.y - h.y, e.x - h.x), 300);
    }
  }

  breakSeg(s: Seg): void {
    if (isAirborne(s.weaponId)) return;
    const R = this.run;
    if (!R || !R.segs.includes(s)) return;
    if (s.kind !== "head") {
      if (s.paralyzed) return;
      this.hullFx.break(this,s);
      if (s.kind === "normal" || s.kind === "heavy") {
        R.segs = R.segs.filter(other => other !== s);
        this.syncBody();
      } else {
        s.hp = 0;
        s.paralyzed = true;
        s.shield = 0;
        this.signals.offline(s);
        this.showBanner(segmentName(s) + " 停机 · 修至 " + restartLevel(s) + "% 重启");
        this.report("offline");
      }
      this.audio.segmentBreak();
      return;
    }
    if (R.perks.phoenix) {
      R.perks.phoenix--;
      repairAll(R.segs);
      fullyCharge(R.segs);
      this.showBanner("凤凰涅槃");
      this.report("revive");
    } else if (R.revive) {
      R.revive = false;
      s.hp = Math.ceil(s.maxHp / 2);
      this.showBanner("不死图腾");
      this.report("revive");
    } else {
      this.state = "dying";
      this.clearDispatch();
      if (!R.daily) this.save.finishRun(R.endless);
      this.bannerT = 1.2;
      this.showBanner("远征失败");
    }
  }

  updateEnemies(dt: number): void {
    if (!this.run) return;
    // 同时冻结多名敌人只累计一份战斗时间，末帧按实际剩余秒数计。
    let frozen=0;
    const field = this.run.segs.find(s => s.support === "field" && !s.paralyzed);
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.flash -= dt;
      e.slowT -= dt;
      if (e.slowT <= 0 && e.slowMul !== undefined) delete e.slowMul;
      if (e.freezeT > 0) {
        frozen=Math.max(frozen,Math.min(dt,e.freezeT));
        if (e.freezeT <= dt) shatterIce(this, e);
      }
      tickChill(e, dt);
      const immune = controlImmune(e);
      if (immune) {
        // 清掉冻结期间积压的控制。首领破甲后的机制硬直与攻击控制分开处理。
        if (!e.boss) e.stunT = 0;
        e.kx = e.ky = e.slowT = 0;
        delete e.slowMul;
      }
      if (e.iceBurst && (e.iceBurst.left -= dt) <= 0) delete e.iceBurst;
      if (e.brandT) e.brandT = Math.max(0, e.brandT - dt);
      if (e.starMarkT) e.starMarkT = Math.max(0, e.starMarkT - dt);
      if (e.plagueSlowT) e.plagueSlowT = Math.max(0, e.plagueSlowT - dt);
      if (e.fireTouchT) e.fireTouchT = Math.max(0, e.fireTouchT - dt);
      e.vulnT -= dt;
      e.shockT -= dt;
      if (e.infection) {
        const poison = e.infection;
        this.hurtEnemy(e, poison.dps * Math.min(poison.t, dt), { src: poison.src, credit:poison.credit, dot: true });
        poison.t -= dt;
        if (poison.t <= 0) { e.infection = undefined; e.plagueStack = undefined; }
        if (e.dead) continue;
      }
      if (e.poisonT > 0) {
        const burn = e.poisonDps * Math.min(dt, e.poisonT) * ((e.burnMulT || 0) > 0 ? GIZMO.heatvent.burnMul : 1);
        this.hurtEnemy(e, burn, { dot: true, src: e.burnSrc, credit:e.burnCredit, flame: true });
        e.poisonT -= dt;
        e.burnMulT = Math.max(0, (e.burnMulT || 0) - dt);
        if (e.dead) continue;
      }
      if (e.rangeDummy || this.range?.stationary) {
        e.kx = e.ky = 0;
        continue;
      }
      const pool = e.boss || e.type === "ghost" ? null : poolAt(this.terrain, e.x, e.y);
      const iced = !!pool && pool.iceT > 0;
      e.wetT = pool && !iced ? WATER.wetT : Math.max(0, (e.wetT || 0) - dt);
      if (e.kx || e.ky) {
        this.slideKnocked(e, dt, iced);
        if (e.dead) continue;
      }
      if (e.freezeT > 0 && !e.boss) continue;
      if ((e.stunT || 0) > 0) {
        e.stunT = (e.stunT || 0) - dt;
        continue;
      }
      const at = this.tactics.guide(this, e, dt);
      const { ux, uy, d } = at;
      e.ang = Math.atan2(uy, ux);
      const baseSpd = ENEMY[e.type]?.spd || e.spd;
      const slowMul = immune ? 1 : Math.min(chillSpeed(e), !e.boss && (e.plagueSlowT ?? 0) > 0 ? 0.55 : e.slowT > 0 ? (e.slowMul ?? 0.55) : 1);
      const frenzyMul = e.mutators?.includes("overdrive_frenzy") ? overdriveSpdMul(e.hp, e.maxHp) : 1;
      if ((e.armT || 0) > 0) {
        e.armT = (e.armT || 0) - dt;
        continue;
      }
      const rawSpd = e.spd * slowMul * frenzyMul * (this.surgeT > 0 ? EVENT_RULES.surgeEnemySpd : 1) * (this.run.nextWaveBlackMarket ? 1.18 : 1) * this.dailyMods().enemySpdMul * (this.hasPact("hunter") ? 1.14 : 1);
      const sp = fieldSpeed(field, e) * (e.boss ? rawSpd : Math.min(rawSpd, baseSpd * 1.45)) * (pool && !iced ? WATER.enemyMul : 1);
      e.rushT = Math.max(0, (e.rushT || 0) - dt);
      const pursuing = this.phase === "cleanup" && cleanupPursuit(e, d);
      if (pursuing) {
        // 最后一批远程怪、逃跑的甲虫和召唤师也会沿寻路方向进入射程。
        e.x += ux * sp * dt;
        e.y += uy * sp * dt;
      } else if (this.run.wave===1 && this.openingRoute.approach(this,e,dt,slowMul)) {
        // 追兵练习仍受减速、冻结、地形与正常武器命中影响。
      } else if (e.boss) this.bossAI(e, dt, ux, uy, d);
      else if (updateFoe(this, e, dt, sp * (e.rushT > 0 ? FOE.commander.spd : 1), ux, uy, d)) {
        /* 专属招式已处理位移 */
      } else if (e.type === "charger") this.updateCharger(e, dt, ux, uy, d, sp);
      else if (e.type === "summoner") this.updateSummoner(e, dt, ux, uy, d, sp);
      else if (e.type === "medicDrone") {
        this.updateMedic(e, dt, at.x, at.y, sp);
      } else if (e.type === "goldbug") {
        e.x += (-ux * 0.8 + Math.cos(this.time + e.id)) * sp * dt;
        e.y += (-uy * 0.8 + Math.sin(this.time + e.id)) * sp * dt;
      } else if (e.type === "worm" || (e.boss && e.kind === 3)) {
        this.moveWorm(e, dt, sp, at.x, at.y);
      } else {
        e.x += ux * sp * dt;
        e.y += uy * sp * dt;
      }
      // 离群重甲按实际半径绕岩，额外的贴岩保护距离会将它反复推出寻路通道。
      if (!pursuing) this.tactics.keepRoom(this, e);
      this.collideEnemyWalls(e, dt, sp, ux, uy);
      e.x = clamp(e.x, 20, ARENA.width - 20);
      e.y = clamp(e.y, 20, ARENA.height - 20);
      if (shieldContact(this, e)) continue;
      this.enemyContact(e);
    }
    if (frozen>0 && !this.range) this.run.freezeCoverage=(this.run.freezeCoverage??0)+frozen;
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.bossParts = this.bossParts.filter((p) => !p.dead || p.part === "wreck" || p.broken);
  }

  /** 冲撞和普通接触共用同一敌人的受击间隔。冲撞已做沿途检测，直接命中蛇头。 */
  private enemyContact(e: Enemy, ramHead?: Seg): void {
    if (e.dmg <= 0 || e.type === "bomber" || e.mind?.phase === "latched") return;
    const hunt = e.type === "headhunter";
    if (hunt && e.mind?.phase !== "leap") return;
    // 接触只命中一节，避免一只敌人在转弯处同时擦掉多层盾。
    const target = ramHead ?? this.run!.segs.find(s => (!hunt || s.kind === "head") && !s.paralyzed && !s.cover &&
      !isAirborne(s.weaponId) && circlesHit(e.x, e.y, e.r, s.x, s.y, s.radius));
    if (!target || target.cover) return;
    const key = `${e.id}:contact`;
    if (!contactDue(this.contactClock.get(key) ?? -Infinity, this.time)) return;
    this.contactClock.set(key, this.time);
    this.hurtSeg(target, e.dmg * (target.kind === "head" ? 1 : 0.7), ENEMY[e.type]?.name || "接触");
  }

  moveWorm(e: Enemy, dt: number, sp: number, tx: number, ty: number): void {
    const want = Math.atan2(ty - e.y, tx - e.x);
    e.ang += clamp(want - e.ang, -2.2 * dt, 2.2 * dt);
    e.x += Math.cos(e.ang) * sp * dt;
    e.y += Math.sin(e.ang) * sp * dt;
    // 巨蟒按路径距离跟随，炮位与尾焰不能取决于一秒更新多少帧。
    if (e.boss && e.kind === 3 && e.segs) {
      if (!e.wormPath) {
        e.wormPath = new PathTrail();
        for (let i = e.segs.length - 1; i >= 0; i--) e.wormPath.push(e.segs[i].x, e.segs[i].y);
      }
      e.wormPath.push(e.x, e.y);
      for (let i = 0; i < e.segs.length; i++) {
        const at = e.wormPath.sampleBehind((i + 1) * BOSS_P2.pythonGap);
        e.segs[i].x = at.x;
        e.segs[i].y = at.y;
      }
      return;
    }
    e.trail = e.trail || [];
    e.trail.push({ x: e.x, y: e.y });
    if (e.trail.length > 80) e.trail.shift();
    const n = e.segs?.length || 0;
    e.segs = [];
    for (let i = 1; i <= n; i++) {
      const p = e.trail[Math.max(0, e.trail.length - 1 - i * 6)];
      e.segs.push({ x: p.x, y: p.y, hp: 1, maxHp: 1 });
    }
  }

  bossAI(e: Enemy, dt: number, ux: number, uy: number, d: number): void {
    if ((e.stunT || 0) > 0) return;
    e.age = (e.age || 0) + dt;
    if (!e.enraged && !e.clone && (e.age > BOSS_EXTRA.enrageAt || e.hp < e.maxHp * BOSS_EXTRA.enrageHp)) {
      e.enraged = true;
      e.spd *= BOSS_EXTRA.enrageSpd;
      this.showBanner("首领狂暴");
      this.fxs.ring(e.x, e.y, 0xff2e4d, 40, 320, 0.6, 1, true);
      this.addShake(10);
    }
    if ((e.p2Hold || 0) > 0) {
      e.p2Hold = (e.p2Hold || 0) - dt;
      return;
    }
    const chargeSpd = e.p2 && e.kind === 0 ? BOSS_P2.beetleChargeSpd : 280;
    const walkSpeed = e.spd * chillSpeed(e);
    if (e.kind === 3) this.moveWorm(e, dt, walkSpeed, this.run!.segs[0].x, this.run!.segs[0].y);
    else if ((e.charge || 0) > 0) {
      e.charge = (e.charge || 0) - dt;
      e.x += (e.cx || 0) * chargeSpd * dt;
      e.y += (e.cy || 0) * chargeSpd * dt;
      if (e.p2 && e.kind === 0 && (e.charge || 0) <= 0 && (e.phase || 0) < 3) {
        e.phase = 3;
        e.windup = BOSS_P2.beetleChargeGap;
        e.cx = ux;
        e.cy = uy;
      }
    } else if ((e.windup || 0) > 0) {
      e.windup = (e.windup || 0) - dt;
      if ((e.windup || 0) <= 0) e.charge = e.p2 && e.kind === 0 ? 0.85 : 0.7;
    } else if ((e.skillWarn || 0) > 0) {
      e.skillWarn = (e.skillWarn || 0) - dt;
      if (e.attackPlan && (e.skillWarn || 0) > 0.2) {
        const aim = Math.atan2(uy, ux);
        if (e.kind === 1) e.attackPlan = openLane(furnacePlan(!!e.p2, e.x, e.y, e.attackPlan.dirs[0] || this.time), e.attackPlan.lane);
        if (e.kind === 2) e.attackPlan = laserPlan(!!e.p2, e.x, e.y, aim, this.time);
        if (e.kind === 4) e.attackPlan = openLane(starPlan(!!e.p2, e.x, e.y, e.attackPlan.dirs[0] || this.time), e.attackPlan.lane);
      }
      if ((e.skillWarn || 0) <= 0) this.fireBossSkill(e, ux, uy);
    } else {
      e.x += ux * walkSpeed * dt;
      e.y += uy * walkSpeed * dt;
    }
    e.atk -= dt;
    if (e.atk > 0) return;
    if ((e.windup || 0) > 0 || (e.charge || 0) > 0 || (e.skillWarn || 0) > 0) return;
    const rate = (e.p2 && e.kind === 1 ? BOSS_P2.furnaceRate : 1) * (e.fireMul || 1);
    e.atk = (BOSS_EXTRA.every * (e.enraged ? BOSS_EXTRA.enrageRate : 1)) / rate;
    this.audio.windup(true);
    if (bossExtra(this, e)) return;
    if (e.kind === 0) {
      e.windup = e.p2 ? BOSS_P2.beetleWarn : BOSS_WARN.charge;
      e.skillKind = "charge";
      this.report("charge");
      e.attackPlan = chargePlan(e.x, e.y, Math.atan2(uy, ux));
      e.cx = Math.cos(e.attackPlan.dirs[0]);
      e.cy = Math.sin(e.attackPlan.dirs[0]);
      e.phase = e.p2 ? 2 : e.phase;
      if (e.p2) for (let i = 0; i < 5; i++) this.spawnBullet(e.x, e.y, (i / 5) * Math.PI * 2, { spd: 180, dmg: e.dmg * 0.6, r: 6, color: "#ff4d9a", alpha: 1, life: 3, enemy: true });
    } else if (e.kind === 1) {
      e.skillKind = "furnace";
      e.skillWarn = BOSS_WARN.furnace;
      e.attackPlan = openLane(furnacePlan(!!e.p2, e.x, e.y, this.time), this.pickLane(ux, uy));
    } else if (e.kind === 2) {
      e.skillKind = "laser";
      e.skillWarn = e.p2 ? BOSS_P2.voidWarn : BOSS_WARN.laser;
      this.report("laser");
      e.attackPlan = laserPlan(!!e.p2, e.x, e.y, Math.atan2(uy, ux), this.time);
    } else if (e.kind === 3) {
      this.fireBossSkill(e, ux, uy);
    } else {
      e.skillKind = "star";
      e.skillWarn = e.p2 ? BOSS_P2.abyssWarn : BOSS_WARN.star;
      e.attackPlan = openLane(starPlan(!!e.p2, e.x, e.y, this.time * 1.4), this.pickLane(ux, uy));
    }
    void d;
  }

  /** 安全通道开在玩家侧面，需要走几步才进得去 */
  pickLane(ux: number, uy: number): number {
    return Math.atan2(uy, ux) + (Math.random() < 0.5 ? -1 : 1) * LANE.offset;
  }

  fireBossSkill(e: Enemy, ux: number, uy: number): void {
    if (e.kind === 1) {
      const plan = e.attackPlan || furnacePlan(!!e.p2, e.x, e.y, this.time);
      for (const dir of plan.dirs) this.spawnBullet(e.x, e.y, dir, { spd: plan.spd, dmg: e.dmg * 0.55, r: plan.radius, color: "#ff7a22", alpha: 1, life: plan.duration, enemy: true });
      if (this.lootRng() < 0.5) this.spawnEnemy("bomber");
    } else if (e.kind === 2) {
      const plan = e.attackPlan || laserPlan(!!e.p2, e.x, e.y, Math.atan2(uy, ux), this.time);
      for (const dir of plan.dirs) this.spawnBullet(e.x, e.y, dir, { spd: plan.spd, dmg: e.dmg, r: plan.radius, color: "#c9b6ff", alpha: 1, life: plan.duration, enemy: true });
      if (this.run) {
        this.run.segs[0].x -= ux * 18;
        this.run.segs[0].y -= uy * 18;
      }
    } else if (e.kind === 3) {
      const live = this.bossParts.filter(p => p.parentId === e.id && p.part === "turret" && !p.dead && !p.broken);
      if (live.length && e.segs?.length) this.report("turrets");
      for (const turret of live) {
        // bossAI 已经移动了巨蟒，此时取本帧炮位而非上一帧的部件坐标。
        const node = turret.mount?.node;
        const s = node === undefined ? undefined : e.segs?.[node];
        if (!s) continue;
        const head = this.run!.segs[0];
        this.spawnBullet(s.x, s.y, Math.atan2(head.y - s.y, head.x - s.x), { spd: 200, dmg: e.dmg * 0.5, r: 5, color: "#2dffd2", alpha: 1, life: 2.5, enemy: true });
      }
    } else if (e.kind === 4) {
      const plan = e.attackPlan || starPlan(!!e.p2, e.x, e.y, this.time * 1.4);
      for (const dir of plan.dirs) this.spawnBullet(e.x, e.y, dir, { spd: plan.spd, dmg: e.dmg * 0.7, r: plan.radius, color: e.clone ? "#c084fc" : "#ff4d9a", alpha: 1, life: plan.duration, enemy: true });
      if (Math.random() < 0.5) this.spawnEnemy("ghost");
    }
    e.skillWarn = 0;
  }

  spawnEnemy(type: string, elite = false, pos?: { x: number; y: number }, fromEdge = !pos): Enemy | null {
    const D = ENEMY[type];
    if (!D || !this.run || this.phase === "cleanup" || this.phase === "return") return null;
    if (this.range ? this.enemies.length >= RANGE_TARGET_CAP : !canSpawnFoe(this.run.wave, type, this.enemies)) return null;
    const h = this.run.segs[0];
    if (type === "headhunter") elite = false;
    const radius = D.r * (elite ? ELITE.radiusMul : 1);
    // 增援和编队在镜头外入场。原地分裂、测试靶有自己的坐标，保留原有安全检查。
    let p: { x: number; y: number };
    let telegraph = false;
    if (fromEdge && !this.range) {
      const edge = perimeterSpawn(this, radius, pos);
      if (!edge) return null;
      p = edge;
      telegraph = edge.telegraph;
    } else {
      const raw = pos ?? { x: h.x + 460, y: h.y };
      const safe = this.range ? { ...raw, telegraph:false } : pickSafeSpawn(raw, i => {
        const ang = this.spawnRng() * Math.PI * 2, rad = 460 + i * 18;
        return { x: clamp(h.x + Math.cos(ang) * rad, 40, ARENA.width - 40), y: clamp(h.y + Math.sin(ang) * rad, 40, ARENA.height - 40) };
      }, { headX: h.x, headY: h.y, body: this.run.segs, enemyR: radius });
      p = openGround(this.terrain, safe.x, safe.y, radius + 6);
      telegraph = safe.telegraph;
    }
    const w = this.run.wave;
    const traits = assignEliteTraits({ wave: w, heat: this.run.heat, elite });
    const affix = traits.r3[0];
    const mods = affix ? ELITE_MODS[affix] : null;
    const hp = D.hp * scaleHp(w) * threatHp(w) * (mods ? mods.hp : 1) * heatMods(this.run.heat).enemyHp;
    const e: Enemy = {
      id: this.run.uid++,
      type,
      x: p.x,
      y: p.y,
      hp,
      maxHp: hp,
      spd: D.spd * capEnemySpdMul((mods ? mods.spd : 1) * campaignSpdMul(w) * (isEndlessWave(w) ? endlessSpdMul(w) : 1)),
      dmg: D.dmg * scaleDmg(w) * threatDmg(w) * (mods ? mods.dmg : 1) * heatMods(this.run.heat).enemyDmg,
      r: radius,
      color: D.color,
      xp: D.xp * THREAT.xpPerKill,
      gold: D.gold,
      elite,
      boss: false,
      kind: 0,
      ang: 0,
      atk: rnd(0.6, 1.8),
      slowT: 0,
      freezeT: 0,
      vulnT: 0,
      shockT: 0,
      poisonT: 0,
      poisonDps: 0,
      flash: 0,
      dead: false,
      affix,
      affix2: traits.r3[1],
      mutators: traits.r11,
      fireMul: mods ? mods.fire : 1,
      armT: telegraph ? SPAWN_SAFE.telegraph : 0,
      shieldHp: mods?.shield ? hp * mods.shield : 0,
      shieldMax: mods?.shield ? hp * mods.shield : 0,
      shieldIdle: 0,
      gravT: affix === "elite_gravity" ? 2.2 : 0,
      healT: type === "medicDrone" ? 1.2 : 0,
    };
    if (type === "worm") {
      e.trail = [];
      e.segs = Array.from({ length: 6 }, () => ({ x: p.x, y: p.y, hp: 1, maxHp: 1 }));
    }
    if (traits.all.length > (this.run.heat >= 7 ? 2 : 1)) {
      e.affix2 = undefined;
      e.mutators = (e.mutators || []).slice(0, Math.max(0, (this.run.heat >= 7 ? 2 : 1) - (e.affix ? 1 : 0)));
    }
    this.enemies.push(e);
    this.recordEnemy(type, false);
    return e;
  }

  spawnBoss(kind: number): void {
    if (!this.run) return;
    if (!this.range && !this.repairPad?.bay) {
      const h = this.run.segs[0];
      // 纵屏在蛇头上/下方保留入口和价签，横屏横向错开首领出生点。
      const vertical = this.viewH > this.viewW;
      const x = h.x + (h.x > ARENA.width/2 ? -1 : 1) * (vertical ? 50 : 205);
      const y = h.y + (h.y > ARENA.height/2 ? -1 : 1) * (vertical ? 190 : 100);
      this.repairPad = { ...openGround(this.terrain,x,y,BAY.radius), bay: {left:BAY.capacity,wait:0,paid:false} };
    }
    const B = BOSSES[kind];
    const hpMul = heatMods(this.run.heat).bossHp;
    const { main: hp, shield, twin: twinHp } = bossHealthPool(this.run.wave, kind, hpMul);
    const e: Enemy = {
      id: this.run.uid++,
      type: "boss",
      x: this.run.segs[0].x + 280,
      y: this.run.segs[0].y,
      hp,
      maxHp: hp,
      spd: B.speed,
      dmg: B.dmg * THREAT.bossDmg * heatMods(this.run.heat).enemyDmg,
      r: B.radius,
      color: B.color,
      xp: 40,
      gold: 20,
      elite: true,
      boss: true,
      kind,
      ang: 0,
      atk: 1.5,
      slowT: 0,
      freezeT: 0,
      vulnT: 0,
      shockT: 0,
      poisonT: 0,
      poisonDps: 0,
      flash: 0,
      dead: false,
    };
    if (kind === 3) {
      e.trail = [];
      e.segs = Array.from({ length: 12 }, (_, i) => ({ x: e.x - (i + 1) * BOSS_P2.pythonGap, y: e.y, hp: hp / 18, maxHp: hp / 18 }));
    }
    const mode = endlessBossMode(this.run.wave);
    if (mode === "dual") {
      e.affix = "elite_frenzy";
      e.affix2 = "elite_shield";
      // 盾占总耐久的一部分。只给首领一次，不参与普通护盾精英的自动回充。
      e.shieldHp = e.shieldMax = shield;
    }
    this.enemies.push(e);
    this.spawnBossParts(e);
    if (mode === "twin") {
      const twin: Enemy = { ...e, twinBoss: true, id: this.run.uid++, x: e.x - 80, y: e.y + 120, hp: twinHp, maxHp: twinHp, clone: false };
      if (e.segs) {
        twin.segs = e.segs.map(s => ({ ...s, x: s.x + twin.x - e.x, y: s.y + twin.y - e.y, hp: twinHp / 18, maxHp: twinHp / 18 }));
        twin.trail = [];
      }
      this.enemies.push(twin);
      this.spawnBossParts(twin);
    }
    if (!this.range) this.showBanner((mode === "twin" ? "双子首领 " : mode === "dual" ? "双词条首领 " : "") + B.name + " 降临");
  }

  updatePickups(dt: number): void {
    if (!this.run) return;
    const h = this.run.segs[0];
    const pullSpeed = 420 * (1 + this.talent("tractor") / 100);
    const mag = magnetRadiusOf(90 + magnetReach(this.run.segs) + 24 * this.save.meta("magnet") + 36 * (this.run.perks.magnet || 0), this.run.chips) * comboMagnetMul(this.run.combo);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      const d = dist(p.x, p.y, h.x, h.y);
      if (p.kind === "gem" || p.kind === "coin" || p.kind === "relic") {
        if (d < mag) p.pull = true;
        if (p.pull) {
          p.x += ((h.x - p.x) / (d || 1)) * pullSpeed * dt;
          p.y += ((h.y - p.y) / (d || 1)) * pullSpeed * dt;
        }
      }
      if (d < 26) {
        this.pickups.splice(i, 1);
        this.collect(p);
        // 吸取经验可能触发选卡，此时不能同帧进入异界或祭坛。批量移除后也要放弃旧索引。
        if (this.assembly.active || this.state !== "play") return;
        if (p.kind === "magnet") break;
      }
    }
    for (let i = this.portals.length - 1; i >= 0; i--) {
      const p = this.portals[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.portals.splice(i, 1);
        continue;
      }
      const inside = dist(p.x, p.y, h.x, h.y) <= RIFT.radius;
      if (inside && this.phase === "fight" && !p.hold) this.report("rift_entry");
      const holding = this.coil.s.phase === "hold" && this.input.coiling;
      p.hold = riftHold(p.hold ?? 0, inside, holding, dt);
      if (p.hold === RIFT.hold && this.phase === "fight" && this.canAdvanceWave()) {
        this.enterPocket(p.type, "combat");
        return;
      }
    }
    for (let i = this.altars.length - 1; i >= 0; i--) {
      const a = this.altars[i];
      a.life -= dt;
      if (a.life <= 0) this.altars.splice(i, 1);
      else if (dist(a.x, a.y, h.x, h.y) < ALTAR.radius) {
        this.altars.splice(i, 1);
        this.useAltar(a);
      }
    }
    if (this.repairPad?.bay) {
      const service = repairBay(this.run, this.repairPad, this.coil.s.phase === "hold", dt);
      if (service === "started") {
        this.showBanner("维修启动 · 留在绿圈内恢复武器");
        this.report("repair");
      }
      if (service === "done") {
        this.showBanner("维修结束 · 平台已回收");
        this.repairPad = null;
      }
    } else if (this.repairPad && dist(h.x, h.y, this.repairPad.x, this.repairPad.y) < 48) {
      for (const s of this.run.segs) s.hp = Math.min(s.maxHp, s.hp + 18);
      this.repairPad = null;
      this.showBanner("临时修复站已启用");
    }
    this.visitTraitStation();
    if (this.phase === "rest" && this.state === "play") {
      if (this.run.pendingRift) {
        const inside = dist(h.x, h.y, this.station.x, this.station.y) <= RIFT.radius;
        this.stationHold = riftHold(this.stationHold, inside, this.coil.s.phase === "hold" && this.input.coiling, dt);
        if (this.stationHold === RIFT.hold) this.departFromField();
        return;
      }
      // 从补给站返回时蛇头通常还在圈内，离开后再允许进圈出发。
      if (dist(h.x, h.y, this.station.x, this.station.y) >= 70) this.stationDismissed = false;
      else if (!this.stationDismissed) this.departFromField();
    }
  }

  addWeaponXp(amount: number): void {
    const R = this.run!;
    R.xp += amount;
    while (R.xp >= levelCost(R)) {
      R.xp -= levelCost(R);
      R.level++;
      R.pendingLv++;
    }
    if (R.pendingLv > 0 && this.state === "play") this.openLevelUp();
  }

  /** 蓝色零件兼作经验球。先结算原始生长值，再加经验和排队选卡。 */
  collectGem(value: number): number {
    const r = this.run!;
    const gain = value * (1 + 0.1 * this.save.meta("xp") + scholarPercent(r.perks.scholar) / 100);
    r.score += value;
    r.challengeScore = (r.challengeScore || 0) + gain;
    this.audio.experience();
    this.tryGrow();
    const xp = gain * (this.hasPact("greed") ? 1.25 : 1);
    this.addWeaponXp(xp);
    return xp;
  }

  collect(p: Pickup): void {
    const R = this.run!;
    if (p.kind === "gem") {
      this.collectGem(p.v);
    } else if (p.kind === "magnet") {
      this.coinMagnet.collect(this);
    } else if (p.kind === "coin") {
      const bonus = 0.1 * this.save.meta("greed") + 0.15 * (R.perks.greedy || 0) + (goldMulOf(R.chips) - 1)
        + (R.char === "midas" ? 0.3 : 0) + (R.perks.midas ? 1 : 0) + (this.hasPact("greed") ? 1 : 0);
      const { add, carry } = creditCoin(p.v, bonus, R.coinCarry);
      R.coinCarry = carry;
      if(p.sideCoin) this.openingRoute.sideGold+=add;
      if (R.char === "midas" && R.gold < 500 && Math.floor(R.gold / 50) < Math.floor((R.gold + add) / 50)) this.report("passive_midas");
      R.gold += add;
      R.goldEarned += add;
    } else if (p.kind === "apple") {
      applyAppleHeal(R.segs, appleHealAmount(chapterOf(R.wave), R.heat) * (repairMultiplier(R.perks) + this.talent("fieldRepair") / 100) * this.dailyMods().appleHealMul * (this.hasPact("blood") ? 0.3 : 1));
      const head = R.segs[0], shield = this.talent("appleShield");
      if (head.shieldMax && shield) head.shield = Math.min(head.shieldMax, (head.shield || 0) + shield);
      const bonuses = (R.perks.harvest || 0) + (R.perks.ultpower || 0);
      R.ult = Math.min(100, R.ult + ULT_CHARGE.apple + this.talent("battery") + bonuses * ULT_CHARGE.appleBonus);
      if (hasChip(R.chips, "apple_surge")) {
        R.appleSurgeT = CHIP_RULES.appleSurgeDur;
        this.pulseChip("apple_surge");
      }
      this.audio.pick();
    } else if (p.kind === "crate") {
      if(p.crateSource)noteCrate(R,p.crateSource,"picked");
      collectWeaponCrate(this);
    } else if (p.kind === "relic") {
      if (p.chip) collectChip(this, p.chip);
    }
  }

  tryGrow(): void {
    const R = this.run!;
    // 同一件机械零件同时提供经验和生长值。经验加成不缩短身体成长路径。
    const cap = this.bodySlots();
    while (R.segs.length - 1 < cap) {
      const need = scoreToGrow(R.segs.length);
      if (R.score < need || !this.addNormal()) break;
      R.score -= need;
      this.hullFx.assemble(R.segs.at(-1)!, "grow");
      if(!R.wave && !R.daily && !this.openingRoute.growthShown && !this.armoryFull()){
        this.openingRoute.growthShown=true;
        this.tutorialHint="";
        if(this.isTouchUi())this.pushCombatToast("lesson","有空节了，武器箱能装新炮");
        else this.showBanner("有空节了，武器箱能装新炮");
      } else this.showBanner(`蛇身 +1 · ${R.segs.length-1}/${cap} 节`);
    }
    if (R.segs.length - 1 >= cap) R.score = 0;
  }

  bodySlots(): number {
    return bodyCapacity(this.save.meta("slots"));
  }

  canMountBody(): boolean {
    return !!this.run && canFitEquipment(this.run.segs, this.bodySlots()) &&
      this.run.segs.some(s=>s.kind==="normal" || s.kind==="heavy");
  }

  /** 装备只能复用已长出的蛇节。主动购买可把重甲改为挂架，自动拾取只能使用普通节。 */
  obtainMount(): Seg | undefined {
    if (!this.run || !this.canMountBody()) return;
    const { segs, wave } = this.run;
    const heavy = supplyMount(segs);
    if (heavy?.kind !== "heavy") return heavy;
    const hp = normalMaxHp(wave) + (heavy.bodyDefense?.hp ?? 0);
    const { shieldMax } = bodyCell(false, heavy.bodyDefense?.shield);
    Object.assign(heavy, {
      kind: "normal", hp, maxHp: hp, armor: SEG.normal.armor, radius: SEG.normal.radius, overclock: 0,
      shieldMax, shield: Math.min(heavy.shield ?? 0, shieldMax),
    });
    return heavy;
  }

  private refreshBodyDefense(): void {
    const r = this.run!;
    syncBodyDefense(r.segs, bodyDefense(r.wave, this.save.data.meta), r.wave);
  }

  addNormal(): boolean {
    const R = this.run;
    if (!R || R.segs.length - 1 >= this.bodySlots()) return false;
    const hp = normalMaxHp(R.wave);
    const tail = R.segs[R.segs.length - 1];
    R.segs.push({
      id: R.uid++,
      kind: "normal",
      ...bodyCell(),
      hp,
      maxHp: hp,
      radius: SEG.normal.radius,
      invuln: 0,
      armor: 0,
      paralyzed: false,
      weaponId: null,
      weaponLv: 1,
      cd: 0.4,
      overclock: 0,
      x: tail.x,
      y: tail.y,
      ang: tail.ang,
      aim: 0,
      recoil: 0,
    });
    this.refreshBodyDefense();
    syncLoadout(R.segs);
    return true;
  }

  applyFusion(force: boolean): void {
    const R = this.run!;
    const beforeHeavy = R.segs.filter((s) => s.kind === "heavy").length;
    const plan = planFusionById(R.segs, R.wave, force, this.fusionNeed());
    if (!plan) return;
    if (!plan.createdHeavy) {
      for (const s of R.segs) {
        const next = plan.segs.find((x) => x.id === s.id);
        if (!next) continue;
        s.overclock = next.overclock;
        s.maxHp = next.maxHp;
        s.hp = next.hp;
      }
      R.segs = R.segs.filter((s) => !plan.consumedIds.includes(s.id));
    } else {
      R.segs = applyFusionPlan(
        R.segs,
        plan,
        (insertAt) => {
          const anchor = R.segs[Math.min(insertAt, R.segs.length - 1)] || R.segs[0];
          const maxHp = heavyMaxHp(R.wave, 0);
          return {
            id: R.uid++,
            kind: "heavy" as const,
            ...bodyCell(true),
            hp: maxHp,
            maxHp,
            radius: SEG.heavy.radius,
            invuln: 0,
            armor: SEG.heavy.armor,
            paralyzed: false,
            weaponId: null,
            weaponLv: 1,
            cd: 0.3,
            overclock: 0,
            x: anchor.x,
            y: anchor.y,
            ang: anchor.ang,
            aim: 0,
            recoil: 0,
          };
        },
        R.wave,
      );
    }
    this.refreshBodyDefense();
    this.syncBody();
    void fuseNormals;
    if (R.segs.filter((s) => s.kind === "heavy").length > beforeHeavy || force) {
      this.audio.fuse();
      this.impact("fuse", 0.04, 5);
      const tail = R.segs[R.segs.length - 1];
      this.fuseRing = { x: tail.x, y: tail.y, r: 70, t: 0.45 };
      this.spawnVfx("vfx_hi/fusion_burst", tail.x, tail.y, 148, 0.48);
    }
  }

  talent(id: TalentId): number {
    return talentValue(id, this.range && !this.range.useTalents ? 0 : this.save.meta(id));
  }

  shieldDelay(): number {
    return SHIELD_DELAY - this.talent("fastReset");
  }

  armorySlots(): number {
    return weaponSlots(this.save.meta("armory"));
  }

  armoryUsed(): number {
    return this.run!.segs.filter((s) => s.weaponId).length;
  }

  armoryFull(): boolean {
    return this.armoryUsed() >= this.armorySlots();
  }

  /** 测试场景显式搭建所需的蛇节，正常掉落、抽卡与购买一律走已有挂架。 */
  grantTestGun(id: WeaponId, lv = 1): boolean {
    if (!this.run || !this.unlockedWeapons().includes(id) || this.armoryFull() || WEAPONS[id].evo ||
        this.run.segs.some(s=>s.weaponId===id)) return false;
    if (!this.canMountBody()) this.addNormal();
    return this.giveWeapon(id,lv);
  }

  giveWeapon(id: WeaponId, lv: number, grade: 0|1|2|3 = 0, additional = false): boolean {
    if (!this.run || !this.unlockedWeapons().includes(id) || WEAPONS[id].evo || this.armoryFull()) return false;
    const R = this.run;
    if (!additional && sameGun(R.segs,{kind:"weapon",id,grade})) return false;
    const mount = this.obtainMount();
    if (!mount) return false;
    lv = weaponLevel(lv);
    const hp = weaponMaxHp(lv) + (mount.bodyDefense?.hp ?? 0);
    recallWing(mount);
    Object.assign(mount, {
      kind: "weapon", weaponId: id, mountVersion:(mount.mountVersion??0)+1, grade, fusionPoints:undefined, copies:1, weaponLv: lv, mods: undefined, twin: false, superTrait: undefined,
      cd: 0.3, hp, maxHp: hp, radius: SEG.weapon.radius, paralyzed: false,
    });
    this.showBanner("装备 " + WEAPONS[id].name);
    this.checkEvolve();
    R.pendingBranches = prunePendingBranches(R.segs, R.pendingBranches);
    return true;
  }

  equippedWeapons() {
    return this.run!.segs.flatMap((s) => s.weaponId ? [{ id: s.weaponId, lv: s.weaponLv, trial: s.trial }] : []);
  }

  /** 仅在装备变化时刷新。开火、HUD 和补给站都复用这一份进度。 */
  checkEvolve(): WeaponId[] {
    const R = this.run!;
    syncLoadout(R.segs);
    const prev = R.triads;
    R.triads = triadProgress(this.equippedWeapons());
    const ready = R.triads.filter((p, i) => p.ready && !prev[i]?.ready);
    const link = R.triads.find((p, i) => p.active && !prev[i]?.active);
    if (ready.length) this.showBanner(`可合体 · ${WEAPONS[ready[0].ev.to].name} · 暂停查看`);
    else if (link) this.showBanner(`同协 · ${link.ev.name} · ${link.ev.effect}`);
    return ready.map(p => p.ev.to);
  }

  confirmEvolve(to?: WeaponId): void {
    const R = this.run;
    if (!R) return;
    const ev = findEvolution(this.equippedWeapons(), to);
    if (!ev) return;
    const parts = fusionParts(R.segs, ev);
    if (!parts) return;
    const { main, second, third } = parts;
    const snap = fusionSnapshot(parts);
    for (const part of [main, second, third]) recallWing(part);
    if (R.trackedRecipe === ev.to) delete R.trackedRecipe;
    const hp = SEG.ultimate.hp + (main.bodyDefense?.hp ?? 0);
    Object.assign(main, {
      kind: "ultimate", weaponId: ev.to, mountVersion:(main.mountVersion??0)+1, weaponLv: 1, fusionPoints:snap.points, grade:undefined, copies:undefined, mods: undefined, twin: false, superTrait: undefined, maxHp: hp, hp,
      radius: SEG.ultimate.radius, armor: SEG.ultimate.armor, branch3: undefined, branch5: undefined,
      paralyzed: false, cd: 0, recoil: 0, hpLag: hp,
    });
    R.segs = R.segs.filter((s) => s !== second && s !== third);
    R.pendingBranches = prunePendingBranches(R.segs, R.pendingBranches);
    R.shopUndo = null;
    this.shopSel = -1;
    this.checkEvolve();
    syncTraitLoadout(R, traitCapacity(R));
    this.save.data.evos[ev.to] = true;
    this.save.persist();
    this.syncBody();
    this.hullFx.assemble(main,"merge");
    this.playFusionShowcase(WEAPONS[ev.to].name, main.x, main.y, snap);
    if (this.settings.battleText && !this.range) {
      const key = craftCall(R.char, ev.to);
      if (document.querySelector(".shop-panel")) {
        this.stationText = this.logLines([this.dispatch.pick(key)]);
      } else if (this.state === "pause") {
        this.remember([this.dispatch.pick(key)]);
      } else if (this.assembly.active || this.state === "ui") {
        this.arrival = key;
      } else this.report(key);
    }
    this.audio.evo();
    this.spawnVfx("vfx_hi/fusion_burst", main.x, main.y, 168, 0.55);
    this.renderHud();
    if (this.state === "pause") this.renderPause();
    else if (this.state === "ui" && document.querySelector(".shop-panel")) this.renderShop();
  }

  knockEnemy(e: Enemy, ang: number, power: number): void {
    const resist = knockResist(e);
    if (e.dead || resist <= 0 || controlImmune(e)) return;
    const v = addKnock({ x: e.kx || 0, y: e.ky || 0 }, ang, power * resist);
    e.kx = v.x;
    e.ky = v.y;
  }

  updateRam(x0 = this.run!.segs[0].x, y0 = this.run!.segs[0].y): void {
    const R = this.run!;
    if (!this.dashHeld) return;
    const h = R.segs[0];
    const dmg = ramDamage({
      wave: R.wave,
      dmgMul: protocolDmgMul(this.dmgMul(), this.protocolMods()),
      perk: R.perks.ram || 0,
      protocolAdd: this.protocolMods().ramDmgAdd,
      dailyMul: this.dailyMods().ramMul * (this.hasPact("burnrush") ? 2.5 : 1),
      chips: R.chips,
    });
    const hit = (e: Enemy) => segDist(e.x, e.y, x0, y0, h.x, h.y) < h.radius + RAM.reach + e.r;
    for (const {target: e, core} of attackTargets(this.enemies, this.bossParts, hit)) {
      if ((e.armT || 0) > 0) continue;
      if (!contactDue(this.ramClock.get(e.id) ?? -Infinity, this.time, RAM.cooldown)) continue;
      this.ramClock.set(e.id, this.time);
      // 以撞击前的状态判定接触。即使这一撞击杀、击飞或冻结了敌人，也要结算这次受击。
      const active = !(e.freezeT > 0 && !e.boss) && !(e.stunT && e.stunT > 0);
      this.ramHit(e, dmg, core);
      if (active) this.enemyContact(e, h);
    }
    if (hasChip(R.chips, "ram_volley") && !this.dashRam.volley && this.dashRam.hits >= RAM.volleyHits) this.ramVolley();
    if (!this.dashRam.called && this.dashRam.hits >= RAM.highlightHits) {
      this.dashRam.called = true;
      this.triggerHighlight("ram");
      this.showBanner(ramResultText(this.dashRam.hits, this.dashRam.kills));
    }
  }

  ramHit(e: Enemy, dmg: number, core?: Enemy): void {
    const R = this.run!;
    const h = R.segs[0];
    const heavy = e.boss || e.elite || !!e.part || e.type === "tank" || e.type === "shielder";
    R.energy = Math.max(0, R.energy - ramEnergyCost(heavy, R.chips));
    R.ramHits++;
    this.dashRam.hits++;
    if (hasChip(R.chips, "ram_shock")) {
      e.shockT = Math.max(e.shockT, CHIP_RULES.shockDur);
      this.pulseChip("ram_shock");
    }
    const side = Math.atan2(e.y - h.y, e.x - h.x);
    this.hurtEnemy(e, dmg, { core, src: "ram", ram: true, ignoreShield: true, fromX: h.x, fromY: h.y });
    this.knockEnemy(e, R.heading + clamp(angDiff(R.heading, side), -0.9, 0.9), ramKnock(R.chips));
    if (R.char === "frost" && !e.boss && !e.dead) {
      if (addChill(e, 2, RAM.frostFreeze)) this.report("passive_frost");
    }
    if (e.dead) {
      R.ramKills++;
      this.dashRam.kills++;
      this.noteBounty("ram_kill_5", 1);
      if (hasChip(R.chips, "ram_siphon")) {
        applyAppleHeal(R.segs, CHIP_RULES.ramSiphonHeal);
        this.pulseChip("ram_siphon");
      }
    }
    if (heavy && hasChip(R.chips, "ram_volley") && !this.dashRam.volley) this.ramVolley();
    this.audio.ram();
    this.kickCamera(R.heading, heavy ? 9 : 4);
    if (heavy) this.impact("ram", 0.06, 8);
    this.noteFirstToast("ram");
    this.markRamEver();
    if (this.ramLesson === "active") {
      this.ramLesson = "done";
      this.tutorialHint = "";
    }
  }

  ramVolley(): void {
    const R = this.run!;
    this.dashRam.volley = true;
    this.pulseChip("ram_volley");
    this.fxs.weaponPass = true;
    for (let i = 1; i < R.segs.length; i++) {
      const s = R.segs[i];
      if ((s.kind !== "weapon" && s.kind !== "ultimate") || !s.weaponId || s.paralyzed) continue;
      const left = R.segs[i - 1]?.weaponId || null;
      const right = R.segs[i + 1]?.weaponId || null;
      this.fireWeapon(s, i, applySynergyBoost(computeSynergy(i, s.weaponId, left, right), R.chips));
    }
    this.fxs.weaponPass = false;
  }

  updatePassives(dt: number): void {
    const R = this.run!;
    regenerate(R.segs[0],R.perks,dt,this.phase==="fight" || this.phase==="pocket" || (this.phase==="cleanup" && this.pickupT===undefined && this.pocket?.returnT===undefined));
    if (R.char === "neon") {
      for (const e of this.enemies) if (!e.dead && this.ghosts.some(g => dist(e.x, e.y, g.x, g.y) < 22)) this.hurtEnemy(e, 80 * dt, { dot: true, src: "trail" });
    }
    if (R.char === "ember") {
      for (const e of this.enemies) if (!e.dead && this.lava.some(z => dist(e.x, e.y, z.x, z.y) < 22)) this.hurtEnemy(e, 36 * dt, { dot: true, src: "lava" });
    }
    const repaired = tickHeadChips(R, dt);
    if (repaired > 0) {
      const h = R.segs[0];
      this.pulseChip("auto_nanobot");
      this.fxs.ring(h.x, h.y, 0x9dff4a, 16, 44, 0.3, 0.8);
    }
    this.fxs.weaponPass = true;
    tickTail(this, dt);
    if (R.char === "volt") {
      for (let i = 1; i < R.segs.length - 1; i++) {
        const a = R.segs[i];
        const b = R.segs[i + 1];
        if (a.weaponId && b.weaponId && !a.paralyzed && !b.paralyzed && this.runRng() < dt * 0.4) {
          const t = this.nearest((a.x + b.x) / 2, (a.y + b.y) / 2, 160);
          if (t) {
            this.report("passive_volt");
            this.fxs.bolt(a.x, a.y, t.x, t.y, 0x8af6ff, 2);
            this.hurtEnemy(t, 8, { src: "tesla" });
          }
        }
      }
    }
    this.fxs.weaponPass = false;
  }

  // ---- 可交互地形 ----

  buildTerrain(chapter: number): void {
    const seed = Math.floor((this.run?.daily ? this.runRng() : Math.random()) * 2 ** 31);
    const rng = mulberry32(seed);
    const route = this.run?.route;
    const district = this.pocket?.type ?? (route && route !== "rift_zone" ? route : undefined);
    const rocks = this.pocket ? { rocks: [], caves: [] } : layoutRocks(chapter, rng);
    this.clearRocks(rocks);
    const keep = [
      { x: this.station.x, y: this.station.y, r: 210 },
      ...this.hazards.map((h) => ({ x: h.x + h.w / 2, y: h.y + h.h / 2, r: Math.max(h.w, h.h) / 2 + 40 })),
      ...this.gizmos.map((g) => ({ x: g.x, y: g.y, r: 110 })),
    ];
    if (this.pocket?.type === "cursed" || (this.run && isBossWave(this.run.wave))) {
      keep.push({ x: this.station.x + 280, y: this.station.y, r: 100 });
    }
    this.terrain = layoutTerrain(chapter, rng, keep, rocks, district);
    layoutChapterRoute(this);
    this.loadTerrain();
  }

  private loadTerrain(): void {
    const chapter = this.terrain.chapter;
    this.tactics.reset();
    this.footing = { pool: null, ice: false, hidden: false };
    this.terrainView.build(this.terrain, CHAPTERS[chapter].accent, this.app.renderer.type === RendererType.WEBGL);
  }

  /** 机关和危险区避开岩体与山洞，挪到最近的空地。 */
  clearRocks(rocks: RockLayout): void {
    // 洞口外的一段也留空，出洞时不会踩进传送门或机关
    const aprons = rocks.caves.flatMap((c) => c.mouths).map((m): Wall => {
      const x = m.x + Math.cos(m.ang) * m.r;
      const y = m.y + Math.sin(m.ang) * m.r;
      return { id: 0, x: x - m.r, y: y - m.r, w: m.r * 2, h: m.r * 2, round: m.r, hp: 1, maxHp: 1, shakeT: 0 };
    });
    const ground = { ...emptyTerrain(), walls: [...rocks.rocks.flatMap((r) => r.walls), ...aprons], caves: rocks.caves };
    for (const h of this.hazards) {
      // 喷口会伤人，不能压在贴岩和进洞的路线上
      const p = openGround(ground, h.x + h.w / 2, h.y + h.h / 2, h.kind === "vent" ? ROCK.ventGap : 64);
      h.x = p.x - h.w / 2;
      h.y = p.y - h.h / 2;
    }
    for (const g of this.gizmos) Object.assign(g, openGround(ground, g.x, g.y, 64));
  }

  /** 不压在护墙上、也不在山洞里的随机点。 */
  openSpot(margin: number): { x: number; y: number } {
    let p = { x: 0, y: 0 };
    for (let i = 0; i < 12; i++) {
      p = { x: rnd(margin, ARENA.width - margin), y: rnd(margin, ARENA.height - margin) };
      if (!wallAt(this.terrain, p.x, p.y, 26) && !caveAt(this.terrain, p.x, p.y)) return p;
    }
    return openGround(this.terrain, p.x, p.y, 26);
  }

  footingMul(dashing: boolean): number {
    if (this.footing.ice) return WATER.iceSnakeMul;
    if (!this.footing.pool) return 1;
    return dashing ? (1 + WATER.snakeMul) / 2 : WATER.snakeMul;
  }

  canSee(e: Enemy, d: number): boolean {
    return this.tactics.sees(this, e, d);
  }

  collideHeadWalls(dashing: boolean, strike = false): boolean {
    const R = this.run!;
    const h = R.segs[0];
    const hit = pushOutOfWalls(this.terrain, h.x, h.y, h.radius);
    if (!hit.wall) return false;
    if (!strike && !underShield(this, h.x, h.y) && this.tactics.headBlocked(this, hit, dashing)) return true;
    const solid = blocksCharge(hit.wall);
    if ((dashing || strike) && !solid) {
      if (dashing) R.energy = Math.max(0, R.energy - (WALL.ramEnergy - this.talent("breach")));
      this.breakWall(hit.wall, R.heading);
      if (this.terrain.chapter === 0) this.report("env_wall_break");
      this.audio.ram();
      this.kickCamera(R.heading, 10);
      this.triggerHitstop(0.05);
      return false;
    }
    h.x = clamp(hit.x, ARENA.margin, ARENA.width - ARENA.margin);
    h.y = clamp(hit.y, ARENA.margin, ARENA.height - ARENA.margin);
    if (strike) {
      this.fxs.sparks(h.x - hit.nx * h.radius, h.y - hit.ny * h.radius, 0xffc76a, 12, 420, Math.atan2(hit.ny, hit.nx), 1);
      this.audio.ram();
      this.addShake(6);
      return true;
    }
    if (!solid) this.noteFirstToast("wall");
    if (Math.random() < 0.3) this.fxs.sparks(h.x - hit.nx * h.radius, h.y - hit.ny * h.radius, 0xffc76a, 2, 220);
    return solid;
  }

  damageWall(w: Wall, dmg: number, ang: number): void {
    if (!wallAlive(w) || w.indestructible) return;
    w.shakeT = Math.max(w.shakeT, 0.12);
    if (w.hp - dmg <= 0) this.breakWall(w, ang);
    else w.hp -= dmg;
  }

  /** 碎片沿受力方向飞出，隔着墙也能打到后面的敌人。crush 是首领碾碎岩体，不产生我方碎片。 */
  breakWall(w: Wall, ang: number, crush = false): void {
    if (w.indestructible && !crush) return;
    w.hp = 0;
    const x = w.x + w.w / 2;
    const y = w.y + w.h / 2;
    if (w.indestructible) {
      this.fxs.shards(x, y, 0x8a8480, 9, 340, 12, ang, 1.4);
      this.fxs.smoke(x, y, 0x6b6660, 4, 54, 0.45, 0.7);
      this.addShake(2.5);
      return;
    }
    const dmg = debrisDamage(this.run?.wave || 0) * this.dmgMul();
    for (let i = 0; i < WALL.debris; i++) {
      this.spawnBullet(x, y, ang + (i / (WALL.debris - 1) - 0.5) * 1.5 + rnd(-0.08, 0.08), { spd: rnd(420, 660), dmg, r: 6, color: "#a9b8d6", alpha: 0.9, life: rnd(0.28, 0.5), pierce: 1, src: "debris" });
    }
    this.fxs.shards(x, y, 0x8a99b8, 16, 420, 11, ang, 1.1);
    this.fxs.shards(x, y, 0x3a4660, 12, 300, 14, ang, 1.6);
    this.fxs.smoke(x, y, 0x6b7690, 7, 70, 0.5, 0.8);
    this.fxs.sparks(x, y, 0xffc76a, 12, 520, ang, 1.2);
    this.fxs.flash(x, y, 0xffd9a0, 150, 0.14);
    this.addShake(7);
    this.audio.wallBreak();
  }

  hitBarrel(b: Barrel, dmg: number, mine: boolean): void {
    if (b.dead || b.fuse > 0) return;
    b.hp -= dmg;
    if (b.hp > 0) return;
    b.fuse = mine ? BARREL.chainDelay : BARREL.enemyFuse;
    b.mine = mine;
    this.noteFirstToast("barrel");
  }

  blowBarrel(b: Barrel): void {
    b.dead = true;
    b.fuse = 0;
    ignite(this.terrain, b.x, b.y, BARREL.blast * 0.9);
    if (this.terrain.chapter === 1) this.report("env_barrel");
    this.explode(b.x, b.y, BARREL.blast, barrelDamage(this.run?.wave || 0) * this.dmgMul(), "barrel");
    this.triggerHitstop(0.05);
    if (b.mine || !this.run) return;
    this.blastSnake(b.x, b.y, BARREL.blast * 0.8, 1, BARREL.snakeDmg * heatMods(this.run.heat).enemyDmg, "爆燃罐");
  }

  /** 盘踞先拦截爆炸，普通爆炸最多波及两个身节。 */
  blastSnake(x: number, y: number, r: number, edge: number, dmg: number, from: string): void {
    const h = this.run?.segs[0];
    if (!h) return;
    if (underShield(this, x, y, r)) {
      shieldTake(this, dmg * COIL.blastMul, x, y, COIL.chargeBlast);
      return;
    }
    const hit = (s: Seg) => !s.paralyzed && !isAirborne(s.weaponId) && dist(s.x, s.y, x, y) < r + s.radius * edge;
    if (hit(h)) this.hurtSeg(h, dmg, from);
    const nearby = this.run!.segs.slice(1).filter(hit).sort((a,b) => dist(a.x,a.y,x,y) - dist(b.x,b.y,x,y));
    for (const s of nearby.slice(0, 2)) this.hurtSeg(s, dmg * 0.6, from);
  }

  blastTerrain(x: number, y: number, r: number, dmg: number): void {
    for (const b of this.terrain.barrels) if (!b.dead && dist(b.x, b.y, x, y) < r + BARREL.r) this.hitBarrel(b, dmg, true);
    for (const w of this.terrain.walls) {
      if (!wallAlive(w)) continue;
      const px = clamp(x, w.x, w.x + w.w);
      const py = clamp(y, w.y, w.y + w.h);
      if (dist(px, py, x, y) < r) this.damageWall(w, dmg, Math.atan2(w.y + w.h / 2 - y, w.x + w.w / 2 - x));
    }
  }

  freezePool(p: Pool): void {
    if (p.iceT < 0.3) {
      this.fxs.ring(p.x, p.y, 0xcdf5ff, 20, p.reach, 0.4, 0.9, true);
      for (const e of this.enemies) if (!e.dead && !e.boss && poolAt(this.terrain, e.x, e.y) === p) addChill(e, 1, 1.1);
      this.noteFirstToast("ice");
    }
    p.iceT = WATER.freezeT;
  }

  /** 潮湿联动：电击在同一片水里传导，冰霜把水面冻住。 */
  wetReaction(e: Enemy, dmg: number, src: string): void {
    const pool = poolAt(this.terrain, e.x, e.y);
    if (!pool || pool.iceT > 0) return;
    if (isCold(src)) {
      this.freezePool(pool);
      return;
    }
    if (!isElectric(src) || pool.shockGate > 0) return;
    pool.shockGate = WATER.conductGap;
    pool.shockT = WATER.electricT;
    this.noteFirstToast("water");
    for (const o of this.enemies) {
      if (o === e || o.dead || o.boss || (o.wetT || 0) <= 0 || poolAt(this.terrain, o.x, o.y) !== pool) continue;
      this.fxs.bolt(e.x, e.y, o.x, o.y, 0xbdf8ff, 2.4);
      this.hurtEnemy(o, dmg * WATER.conduct, { src: "thunder", fromX: e.x, fromY: e.y });
      if (!controlImmune(o)) o.stunT = Math.max(o.stunT || 0, 0.25);
    }
  }

  /** 返回 true 表示子弹被地形挡下。 */
  bulletTerrain(b: Bullet): boolean {
    const ang = Math.atan2(b.vy, b.vx);
    for (const k of this.terrain.barrels) {
      if (k.dead || !circlesHit(b.x, b.y, b.r, k.x, k.y, BARREL.r)) continue;
      this.hitBarrel(k, Math.max(b.dmg, 4), !b.enemy);
      if (!b.boomer && !b.orb) return true;
    }
    if (b.flame && Math.random() < 0.4 && !poolAt(this.terrain, b.x, b.y)) ignite(this.terrain, b.x, b.y, b.r + 22);
    if (b.boomer || b.orb || b.src === "debris") return false;
    const w = wallAt(this.terrain, b.x, b.y, b.r * 0.5);
    if (!w) return false;
    if (b.aoe) this.detonateShot(b);
    else {
      this.fxs.impact(b.x, b.y, ang, feelOf(b.src), 0.6);
      this.damageWall(w, b.dmg * WALL.shotMul, ang);
    }
    return true;
  }

  slideKnocked(e: Enemy, dt: number, iced: boolean): void {
    const speed = Math.hypot(e.kx || 0, e.ky || 0);
    e.x = clamp(e.x + (e.kx || 0) * dt, 20, ARENA.width - 20);
    e.y = clamp(e.y + (e.ky || 0) * dt, 20, ARENA.height - 20);
    const v = decayKnock({ x: e.kx || 0, y: e.ky || 0 }, dt * (iced ? WATER.iceSlide : 1));
    e.kx = v.x;
    e.ky = v.y;
    for (const b of this.terrain.barrels) if (!b.dead && speed > WALL.slamSpeed && circlesHit(e.x, e.y, e.r, b.x, b.y, BARREL.r)) this.hitBarrel(b, BARREL.hp, true);
    const hit = pushOutOfWalls(this.terrain, e.x, e.y, e.r);
    if (!hit.wall) return;
    e.x = hit.x;
    e.y = hit.y;
    const into = -((e.kx || 0) * hit.nx + (e.ky || 0) * hit.ny);
    const dmg = slamDamage(into, e.maxHp, this.run?.wave || 0) * this.dmgMul();
    e.kx = 0;
    e.ky = 0;
    if (dmg <= 0) return;
    const ang = Math.atan2(-hit.ny, -hit.nx);
    this.fxs.ring(e.x, e.y, 0xffe2b0, 8, e.r * 3.4, 0.24, 1, true);
    this.fxs.sparks(e.x - hit.nx * e.r, e.y - hit.ny * e.r, 0xffd08a, 10, 420, ang + Math.PI, 1.4);
    e.stunT = Math.max(e.stunT || 0, WALL.slamStun);
    this.damageWall(hit.wall, WALL.hp * 0.4, ang);
    this.hurtEnemy(e, dmg, { src: "slam", ignoreShield: true });
  }

  /** 首领直接撞碎护墙；幽灵和蠕虫穿墙；其余敌人贴墙绕行。 */
  collideEnemyWalls(e: Enemy, dt: number, sp: number, ux: number, uy: number): void {
    if (e.type === "ghost" || e.type === "worm" || e.mind?.phase === "latched") return;
    const hit = pushOutOfWalls(this.terrain, e.x, e.y, e.r);
    if (!hit.wall) return;
    if (e.boss) {
      this.breakWall(hit.wall, Math.atan2(-hit.ny, -hit.nx), true);
      if(e.kind===0 && e.p2 && (e.charge??0)>0 && !this.pocket && this.run?.wave===4) {
        e.x=hit.x;
        e.y=hit.y;
        this.exposeBeetle(e);
      }
      return;
    }
    e.x = hit.x;
    e.y = hit.y;
    if (e.mind?.phase === "leap") {
      e.mind.phase = "rest";
      e.mind.t = 0.7;
    }
    const w = hit.wall;
    const h = this.run!.segs[0];
    const tx = -hit.ny;
    const ty = hit.nx;
    const along = ux * tx + uy * ty;
    const side = Math.abs(along) > 0.25 ? Math.sign(along) : Math.sign((h.x - w.x - w.w / 2) * tx + (h.y - w.y - w.h / 2) * ty) || (e.id % 2 ? 1 : -1);
    e.x += tx * side * sp * dt * (1 - Math.abs(along));
    e.y += ty * side * sp * dt * (1 - Math.abs(along));
  }

  updateTerrain(dt: number): void {
    const R = this.run!;
    const h = R.segs[0];
    const T = this.terrain;
    const pool = poolAt(T, h.x, h.y);
    const wasWet = !!this.footing.pool && !this.footing.ice;
    this.footing = { pool, ice: !!pool && pool.iceT > 0, hidden: !this.dashHeld && !!grassAt(T, h.x, h.y, 34) };
    const wet = !!pool && !this.footing.ice;
    this.splashT -= dt;
    if (wet !== wasWet || (wet && this.splashT <= 0)) {
      this.splashT = this.dashHeld ? 0.09 : 0.24;
      this.fxs.ring(h.x, h.y, 0xa8ecff, 6, wet !== wasWet ? 74 : 46, 0.5, 0.65);
      if (wet !== wasWet || this.dashHeld) {
        this.fxs.sparks(h.x, h.y, 0xbdf2ff, wet !== wasWet ? 12 : 4, 300);
        this.audio.splash();
      }
    }
    if (wet) this.noteFirstToast("water");
    else if (this.footing.ice) {
      this.noteFirstToast("ice");
      if (T.chapter === 2) this.report("env_ice", 0);
    }
    else if (this.footing.hidden) this.noteFirstToast("grass");

    for (const p of T.pools) {
      p.iceT = Math.max(0, p.iceT - dt);
      p.shockT = Math.max(0, p.shockT - dt);
      p.shockGate = Math.max(0, p.shockGate - dt);
    }
    for (const w of T.walls) w.shakeT = Math.max(0, w.shakeT - dt);
    for (const b of T.barrels) {
      if (b.dead) continue;
      if (this.dashHeld && circlesHit(h.x, h.y, h.radius + 6, b.x, b.y, BARREL.r)) this.hitBarrel(b, BARREL.hp, true);
      if (b.fuse > 0 && (b.fuse -= dt) <= 0) this.blowBarrel(b);
    }
    tickGrass(T, dt);
    const dps = GRASS.burnDps + GRASS.burnDpsPerWave * R.wave;
    for (const e of this.enemies) {
      if (e.dead || e.boss || (e.wetT || 0) > 0) continue;
      if (grassAt(T, e.x, e.y, 32)?.state === "burning") this.hurtEnemy(e, dps * dt, { dot: true, src: "fire" });
    }
    for (const seg of R.segs) {
      if (grassAt(T, seg.x, seg.y, seg.radius + 4)?.state === "burning")
        this.groundDamage(seg, GRASS.snakeDps * heatMods(R.heat).enemyDmg, dt, "燃烧的草");
    }
  }

  drawTerrain(): void {
    const hw = this.viewW / (2 * this.zoom);
    const hh = this.viewH / (2 * this.zoom);
    const actors = this.grassActors;
    actors.length = 0;
    if (this.run) for (const s of this.run.segs) actors.push(s);
    for (const e of this.enemies) if (!e.dead) actors.push(e);
    this.terrainView.sync(this.terrain, this.time, 1 / 60, { x0: this.cam.x - hw, y0: this.cam.y - hh, x1: this.cam.x + hw, y1: this.cam.y + hh }, actors, this.fxs, this.roofAlpha);
    this.tactics.draw(this);
    for (const b of this.terrain.barrels) {
      if (b.dead || b.fuse <= 0 || b.mine) continue;
      const k = 1 - b.fuse / BARREL.enemyFuse;
      this.dangerFx.circle(b.x, b.y, BARREL.blast * 0.8).fill({ color: 0xff3355, alpha: 0.1 + k * 0.16 }).stroke({ width: 3, color: 0xff5d78, alpha: 0.9 });
    }
  }

  updateHazards(dt: number): void {
    const ch = chapterOf(this.run?.wave || 0);
    if (ch === 1) {
      for (const h of this.hazards) {
        if (h.kind !== "vent") continue;
        h.t = (h.t || 0) + dt;
        if ((h.t || 0) > 4.2 / heatMods(this.run?.heat || 0).hazardFreq) {
          h.t = 0;
          this.zones.push({ x: h.x + h.w / 2, y: h.y + h.h / 2, r: 54, t: 1.1, dps: 22, color: "#ff5a22", kind: "vent", side: "terrain" });
        }
        const warned = h.warn;
        h.warn = (h.t || 0) > 2.7 / heatMods(this.run?.heat || 0).hazardFreq ? 1 : 0;
        const head = this.run?.segs[0];
        if (head && !warned && h.warn && dist(head.x, head.y, h.x + h.w / 2, h.y + h.h / 2) < 260) this.report("env_lava");
      }
    }
    if (ch === 2 && this.run) {
      const gates = this.hazards.filter((h) => h.kind === "gate");
      for (const g of gates) g.cd = Math.max(0, (g.cd || 0) - dt);
      const head = this.run.segs[0];
      for (const g of gates) {
        if ((g.cd || 0) > 0) continue;
        if (dist(head.x, head.y, g.x + 20, g.y + 20) < 28) {
          if (enterGate(this,g)) break;
        }
      }
    }
  }

  private checkWaveDeadline(dt: number): void {
    if (this.pocket) {
      if (this.phase === "pocket" && pocketDeadline(this.pocket, dt)) {
        this.pocket.t = 0;
        this.beginCleanup();
      }
      return;
    }
    if (this.phase !== "fight" || !this.run || isBossWave(this.run.wave)) return;
    if (this.waveT + dt < this.waveDur) return;
    this.waveT = this.waveDur;
    this.beginCleanup();
  }

  private beginCleanup(): void {
    this.phase = "cleanup";
    this.pickupT = undefined;
    this.spawnAcc = 0;
    this.portals = [];
    this.altars = [];
  }

  /** 原波和异界共用清场规则，隔墙和离群的敌人仍要实际击败。 */
  private fieldCleared(): boolean {
    return !this.enemies.some(e => !e.dead);
  }

  /** 保留掉落物和玩家移动，清除上一场战斗的威胁。 */
  private clearFieldThreats(): void {
    this.magFields = [];
    this.bullets = [];
    this.strikes = [];
    this.spirals = [];
    this.zones = [];
    this.hazards = [];
    this.gizmos = [];
    this.bossParts = [];
    this.pulseBurst.clear();
  }

  /** 暂停、选卡和合体冻结计时。悬浮详情不延长拾取或异界战斗时间。 */
  private canResolveField(): boolean {
    return this.state === "play" && !this.flight.active && !this.assembly.active && !document.hidden && overlayHidden();
  }

  private canAdvanceWave(): boolean {
    return !this.pocket && !this.inspectHtml && this.canResolveField();
  }

  private departFromField(): void {
    if (this.phase === "rest" && this.canAdvanceWave()) this.depart();
  }

  /** 出发时就准备好目标战场。飞行动画独占帧循环，落地即恢复战斗计时。 */
  private depart(): void {
    const r = this.run;
    if (!r || this.flight.active || this.pocket || r.reward) return;
    const chapter = chapterOf(r.wave);
    const zone = r.route;
    this.stationDismissed = false;
    this.stationHold = 0;
    this.state = "play";
    $("overlay").classList.add("hidden");
    $("overlay").replaceChildren();
    this.hideInspect(false);
    this.portals = [];
    this.altars = [];
    this.repairPad = null;
    this.marketMark = null;
    this.fxs.clear();
    this.buildArena(chapter);
    this.ensureFloor(chapter);
    this.placeDecals(chapter);
    this.landAt(this.station);
    if (zone === "rift_zone") {
      r.route = null;
      const id = r.pendingRift ?? pickRift(this.runRng);
      delete r.pendingRift;
      this.enterPocket(id, "wave");
    } else {
      this.startWave();
      this.flight.play(this, undefined, zone ?? undefined);
    }
  }

  private landAt(pos: { x: number; y: number }): void {
    const { x, y } = pos;
    Object.assign(this.run!.segs[0], { x, y });
    Object.assign(this.cam, { x, y });
    this.resetTrail();
  }

  updateWave(dt: number): void {
    if (!this.run || this.pocket || this.range || this.flight.active) return;
    this.syncRestNextBtn();
    if (this.phase === "rest" || this.phase === "return") return;
    this.checkWaveDeadline(dt);
    if (this.phase === "cleanup") {
      if (!this.canResolveField()) return;
      if (!this.fieldCleared()) {
        this.pickupT = undefined;
        return;
      }
      if (this.pickupT === undefined) {
        // 清场当帧不扣时。即便最后一击被慢动作或升级打断，也有完整的拾取窗口。
        this.pickupT = WAVE_PICKUP_SECONDS;
        this.clearFieldThreats();
        if (this.liveEvent?.id !== "orbital_drop") this.liveEvent = null;
        this.syncEventBar();
        this.bounty = null;
        this.repairPad = null;
        this.bannerT = 0;
        this.audio.wave();
        if (!isBossWave(this.run.wave)) {
          this.audio.stinger("ST02");
          const h = this.run.segs[0];
          this.clearDispatch();
          if (h.hp <= h.maxHp * .28) this.report("close");
        }
        return;
      }
      if (this.pickupT > dt + 1e-6) this.pickupT -= dt;
      else {
        if (this.inspectHtml) this.hideInspect();
        this.endWave(isBossWave(this.run.wave));
      }
      return;
    }
    this.waveT += dt;
    const w = this.run.wave;
    // 开场教学和事件优先占用本波名额，避免普通增援抢光追兵的位置。
    if (w < 2) this.openingRoute.tick(this, dt);
    const beat = deployment(this.director, w, this.waveT, dt);
    // 事件敌人先使用空位。首领随从保留原本的间歇节拍，普通战斗按存活缺口补员。
    this.updateR4Events(dt);
    const bossWave = isBossWave(w);
    let slots: number;
    if (bossWave) {
      this.spawnAcc += campaignSpawnRate(w) * beat.rate * (this.blood > 0 ? 1.35 : 1) * dt;
      slots = Math.floor(this.spawnAcc);
      this.spawnAcc -= slots;
    } else {
      if (beat.squad) this.director.pendingSquad = true;
      slots = reinforcementSlots(w, this.waveT, this.enemies);
      if (slots && this.director.pendingSquad) {
        this.director.pendingSquad = false;
        this.spawnSquad();
        slots = reinforcementSlots(w, this.waveT, this.enemies);
      }
    }
    // 不循环等待空地。极端视野或地形下，本帧找不到安全位置就留到下一帧。
    for (let i = 0; i < slots; i++) {
      if (!canSpawnFoe(w, "grunt", this.enemies)) break;
      const type = this.director.opening ? enemyPool(w)[0][0] : this.rollEnemy(w);
      const elite = !this.director.opening && this.runRng() < this.eliteRate();
      if (!this.chapterEncounter.deploy(this,type,elite) && !this.spawnEnemy(type,elite)) break;
      this.director.opening = false;
    }
    this.crateT -= dt;
    if (this.crateT <= 0) {
      // 首次投放也参与抽取，没出箱仍开启下一轮计时，短波与长波的期望数量一起减半。
      const [min, max] = cratePace(w).gap;
      this.crateT = min + this.timedCrateRng() * (max - min);
      if (this.timedCrateRng() < THREAT.timedCrateChance) {
        const at = this.openSpot(200);
        this.dropCrate(at.x, at.y, "timed");
      }
    }
    if (this.blood > 0) this.blood -= dt;
    if (this.dailyMods().appleDrop) {
      this.run.appleDropT -= dt;
      if (this.run.appleDropT <= 0) {
        this.run.appleDropT = DAILY_RULES.appleDropInterval;
        this.pickups.push({ ...this.openSpot(80), kind: "apple", v: 1 });
      }
    } else if (this.pickups.filter((p) => p.kind === "apple").length < THREAT.apples.cap + 2 * (this.run.perks.harvest || 0) && Math.random() < (dt * THREAT.apples.rate) / heatMods(this.run.heat).appleInterval) {
      this.pickups.push({ ...this.openSpot(80), kind: "apple", v: 1 });
    }
  }

  eliteRate(): number {
    const R = this.run!;
    return Math.min(0.92, eliteChance(R.wave, R.heat) * (R.eliteZone ? 2 : 1) * this.dailyMods().eliteMul * (this.hasPact("greed") ? 1.8 : 1));
  }

  /** 高潮节拍投放一支成队敌人，从玩家行进方向周围切入。 */
  spawnSquad(): void {
    const R = this.run!;
    const squad = pickSquad(R.wave, this.director.lastSquad, this.runRng);
    this.director.lastSquad = squad.id;
    const roster = squad.members.flatMap(([type, n]) => Array.from({ length: n }, () => type));
    const before = this.enemies.length;
    const h = R.segs[0];
    squadSpots(squad.formation, roster.length, R.heading, this.spawnRng).forEach((p, i) => {
      const e = this.spawnEnemy(roster[i], !!squad.elite && i === 0, {
        x: clamp(h.x + Math.cos(p.a) * p.d, 50, ARENA.width - 50),
        y: clamp(h.y + Math.sin(p.a) * p.d, 50, ARENA.height - 50),
      }, true);
      if (e) e.armT = Math.max(e.armT || 0, 0.45);
    });
    if (this.enemies.length === before) return;
    const group = this.enemies.slice(before);
    const key = squadCall(squad.id, group);
    if (key) this.report(key);
    this.showBanner(squad.name);
    this.audio.wave();
  }

  hasPact(id: PactId): boolean {
    return !!this.run?.pacts.includes(id);
  }

  rollEnemy(w: number): string {
    const ranged = canSpawnFoe(w, "shooter", this.enemies);
    const p = enemyPool(w).filter(([type]) => ranged || !isRanged(type));
    let r = this.spawnRng() * p.reduce((a, b) => a + b[1], 0);
    for (const [t, wt] of p) {
      r -= wt;
      if (r <= 0) return t;
    }
    return "grunt";
  }

  randomEvent(): void {
    const r = Math.random();
    if (r < 0.28) {
      const type = pick(Object.keys(POCKETS) as PocketId[]);
      const at = this.openSpot(200);
      this.portals.push({ ...openGround(this.terrain, at.x, at.y, RIFT.radius), type, life: 28 });
      this.showBanner(POCKETS[type].name + " · 圈内盘踞进入");
    } else if (r < 0.52) {
      this.spawnEnemy("goldbug");
      this.showBanner("黄金甲虫出现");
    } else if (r < 0.76) {
      this.blood = 16;
      this.showBanner("血月降临");
    } else {
      this.altars.push({ ...this.openSpot(200), life: ALTAR.life });
    }
  }

  useAltar(at?: { x: number; y: number }): void {
    if (!this.run) return;
    this.altarResult = resolveAltar(this);
    altarBurst(this, at ?? this.run.segs[0], this.altarResult);
  }

  enterPocket(type: PocketId, source: PocketSource = "combat"): void {
    if (!this.run || this.pocket || this.flight.active) return;
    // 主世界原地冻结。异界用独立的地形和掉落，回程时不重置主世界的破墙、首领或事件进度。
    const { x, y } = this.run.segs[0];
    const { terrain, hazards, gizmos, pickups, marketMark, altars, liveEvent, enemies, spawnAcc, decals } = this;
    // 保留主世界存活首领的装甲和破损状态。失去所属首领的残件不带回战场。
    const bossParts = this.bossParts.filter(p => enemies.some(e => e.boss && !e.dead && e.id === p.parentId));
    this.pocketField = { landing: { x, y }, field: { terrain, hazards, gizmos, pickups, marketMark, altars, liveEvent, enemies, bossParts, spawnAcc, decals, magFields:this.magFields } };
    this.magFields = [];
    this.pocket = {
      repairPad: this.repairPad,
      type,
      t: POCKETS[type].dur,
      timeLeft: RIFT.combat,
      won: false,
      source,
      wave: this.run?.wave || 0,
      waveT: this.waveT,
      phase: this.phase === "rest" ? "rest" : "fight",
    };
    this.repairPad = null;
    this.phase = "pocket";
    this.syncRestNextBtn();
    this.syncBgm();
    this.audio.stinger("ST03");
    this.clearDispatch();
    this.dispatch.begin(this.run.segs[0].hp / this.run.segs[0].maxHp);
    this.arrival = type;
    this.hazards = [];
    this.gizmos = [];
    this.pickups = [];
    this.altars = [];
    this.decals = [];
    this.marketMark = null;
    this.liveEvent = null;
    this.spawnAcc = 0;
    this.buildTerrain(chapterOf(this.run.wave));
    this.terrainView.finish();
    this.ensureFloor(this.terrain.chapter);
    this.landAt(this.station);
    this.enemies = [];
    this.bullets = [];
    this.zones = [];
    this.bossParts = [];
    this.fxs.clear();
    this.strikes = [];
    this.spirals = [];
    this.portals = [];
    if (type === "treasure") {
      const crate = this.openSpot(200);
      this.dropCrate(crate.x, crate.y, "vault");
      for (let i = 0; i < 12; i++) this.pickups.push({ ...this.openSpot(200), kind: "coin", v: 1 });
      for (let i = 0; i < 3; i++) this.spawnEnemy("tank", true);
    } else if (type === "orchard") {
      for (let i = 0; i < 28; i++) this.pickups.push({ ...this.openSpot(200), kind: "apple", v: 1 });
    } else if (type === "cursed") this.spawnBoss(Math.min(4, chapterOf(this.run!.wave)));
    this.bannerT = 0; // 唯一撤离时钟已包含目标与返程，不叠加第二条限时提示。
    this.flight.play(this, { id: type, returning: false });
  }

  /** 撤离只移除战斗对象，不能走击杀、分裂、成就或首领奖励结算。 */
  private withdrawPocketFoes(pk: PocketRun): void {
    if (this.inspectHtml) this.hideInspect();
    pk.retreat = "foes";
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.boss && !e.clone) {
        pk.retreat = "boss";
        const body = this.foeSkin(e, this.enemyTexKey(e));
        const size = 148 * body.grow;
        this.fxs.emit(this.registry.get(body.key), "body", e.x, e.y, {
          life:.9, w0:size, w1:this.settings.reduceMotion ? size : 6,
          vy:this.settings.reduceMotion ? 0 : -95, rot:e.ang,
        });
        this.fxs.ring(e.x, e.y, 0xc29aff, 12, 180, .85);
      } else this.fxs.ring(e.x, e.y, 0x72eaff, e.r * 2, 3, .38);
    }
    this.enemies = [];
    this.bossParts = [];
    this.p2Shock = null;
    this.p2Banner = 0;
    this.skipBossCutin();
    // 返航栏已经持续显示撤退原因与倒计时，清掉上一条战斗横幅。
    this.bannerT = 0;
  }

  updatePocket(dt: number): void {
    if (!this.pocket || !this.run || !this.canResolveField()) return;
    this.checkWaveDeadline(dt);
    const room = this.pocket;
    if (room.returnT === undefined && !room.won) {
      if (room.timeLeft > 30 && room.timeLeft - dt <= 30) this.report("rift_halfway");
      if (room.timeLeft > 10 && room.timeLeft - dt <= 10) this.report("riftClock");
    }
    if (tickPocketClock(this.pocket, dt) && this.enemies.some(e => !e.dead)) {
      this.withdrawPocketFoes(this.pocket);
      this.clearDispatch();
      this.report("retreat");
    }
    if (this.phase === "cleanup") {
      const clear = this.fieldCleared();
      if (clear && this.pocket.returnT === undefined) {
        this.clearFieldThreats();
        if (!this.pocket.retreat) {
          this.audio.wave();
          if (!this.pocket.won) {
            this.audio.stinger("ST02");
            this.clearDispatch();
            this.report("riftClear");
          }
        }
      }
      if (tickPocketReturn(this.pocket, clear, dt)) this.exitPocket();
      return;
    }
    this.pocket.t -= dt;
    this.spawnAcc += dt * (this.pocket.type === "trial" ? 2.4 : 1.2);
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      this.spawnEnemy(this.pocket.type === "orchard" ? "runner" : this.rollEnemy(this.run.wave), this.pocket.type === "trial" && Math.random() < 0.08);
    }
  }

  exitPocket(): void {
    if (!this.pocket || !this.run || this.pocket.returnT !== 0 || !this.canResolveField() || this.enemies.some(e => !e.dead)) return;
    if (this.inspectHtml) this.hideInspect();
    recoverBossChips(this);
    const pk = this.pocket;
    this.repairPad = pk.repairPad ?? null;
    const plan = pocketExitPlan({ ...pk, source: pk.source, wave: pk.wave, waveT: pk.waveT, phase: pk.phase });
    this.pocket = null;
    this.bullets = [];
    this.zones = [];
    this.fxs.clear();
    this.strikes = [];
    this.spirals = [];
    if (this.pocketField) {
      const { field, landing } = this.pocketField;
      this.pocketField = undefined;
      Object.assign(this, field);
      this.loadTerrain();
      this.terrainView.finish();
      this.ensureFloor(this.terrain.chapter);
      this.landAt(landing);
    } else {
      this.enemies = [];
      this.bossParts = [];
    }
    this.phase = plan.phase;
    if (plan.restoreWave) {
      this.run.wave = pk.wave;
      this.waveT = pk.waveT;
    }
    this.flight.play(this, { id: pk.type, returning: true, destination: pocketDestination(pk) });
    if (pk.type === "cursed" && pk.won) {
      // 武器点在击破时入账。异界回程给经验，不推进主线，也不发特性点。
      this.run!.reward = { seed: Math.floor(this.runRng() * 0x100000000), boss: true,
        hyper: false, luck: this.save.meta("luck"), pocketReturn: plan.phase };
      this.addWeaponXp(levelCost(this.run!));
    }
    // 战区裂隙回程直接开始新波。深渊首领奖励等强化与合体完成后再开战。
    if (plan.startWave && !this.run.reward) this.startWave();
    else {
      this.syncBgm();
      this.showBanner("返回主世界");
      this.clearDispatch();
      if (plan.restoreWave) {
        this.dispatch.begin(this.run.segs[0].hp / this.run.segs[0].maxHp);
        this.arrival = "return";
      }
    }
  }

  dropCrate(x: number, y: number, crateSource:CrateSource="other"): void {
    if (!this.run || this.range) return;
    noteCrate(this.run,crateSource,"spawned");
    this.pickups.push({ x, y, kind: "crate", v: 1, crateSource });
  }

  endWave(boss: boolean): void {
    if (!this.run || this.pocket || this.phase !== "cleanup" || this.enemies.some((e) => !e.dead)) return;
    this.pickupT = undefined;
    this.clearBonus = clearReward(this.run.wave, boss, this.run.eliteZone);
    this.run.gold += this.clearBonus;
    this.run.goldEarned += this.clearBonus;
    if(!this.run.wave && !this.run.daily) this.run.routeGold=this.openingRoute.sideGold;
    recoveryFloor(this.run.segs[0],this.run.perks);
    this.run.wavesCleared++;
    this.repairPad = null;
    this.stationDismissed = false;
    if (this.recordsEnabled()) {
      const a = archiveOf(this.save.data);
      // Keep the gate battle distinct from the victory scene after reward selection.
      if (this.run.wave + 1 === CAMPAIGN) register(a, "boss:3", true);
      else clearMilestone(a, this.run.wave + 1);
    }
    this.save.data.stats.bestWave = Math.max(this.save.data.stats.bestWave, this.run.wave + 1);
    if (this.run.wave >= CAMPAIGN) {
      // 兼容旧断点。直入无尽的 wavesCleared 从零开始，主线转入的已包含二十波。
      this.run.endlessCleared = Math.min(this.run.wavesCleared, this.run.wave + 1 - CAMPAIGN);
      this.save.data.stats.endlessBest = Math.max(this.save.data.stats.endlessBest, this.run.wave + 1);
    }
    if (!this.run.waveHurt) {
      bumpAchievement(this.save.data.achievements, "flawless_wave", 1);
      this.run.flawlessWaves++;
    }
    this.run.waveHurt = false;
    this.save.persist();
    this.enemies = [];
    this.bullets = [];
    this.strikes = [];
    this.spirals = [];
    this.portals = [];
    this.altars = [];
    this.liveEvent = null;
    this.bounty = null;
    this.syncEventBar();
    this.showBanner(boss ? "首领击破 +" + this.clearBonus + " 金币" : "波次完成");
    if (boss) recoverBossChips(this);
    this.run.wave++;
    this.refreshBodyDefense();
    this.run.rerolls = Math.min(DRAFT.rerollCap, this.run.rerolls + 1);
    this.applyRouteClearRewards();
    if (boss) {
      this.phase = "rest";
      this.syncBgm();
      for (const s of this.run.segs) {
        s.hp = Math.min(s.maxHp, s.hp + s.maxHp * THREAT.bossRepair);
        s.paralyzed = false;
      }
    }
    const r = this.run;
    // v9.8.0 已经在开场发过卡的第一波仅跳过这一次。
    if (r.wave === 1 && r.openingDraft === undefined) {
      this.finishWaveReward();
      return;
    }
    r.reward = { seed: r.openingDraft ?? Math.floor(this.runRng() * 0x100000000), boss, hyper: this.pendingHyper, luck: this.save.meta("luck") };
    if (boss) awardTraitPoint(r, r.reward.seed);
    delete r.openingDraft;
    this.showWaveReward();
    this.syncBgm();
  }

  private savePoint(stage: Stage): void {
    if (!this.run || this.run.daily || this.pocket) return;
    if (!this.save.persist() || !this.save.checkpoint({ run: this.run, stage })) {
      this.showBanner("本机空间不足，未能保存本局进度");
    }
  }

  startRun(point?: Checkpoint | null, directEndless = false): void {
    this.app.stage.visible = true;
    this.clearDispatch();
    this.archiveBefore = archiveOf(this.save.data).unlocked.length;
    this.dispatch.start(this.save.data.dispatchRead);
    this.recent = [];
    this.stationWave = -1;
    this.stationText = "";
    this.resumedBrief = !!point;
    this.clearCombatInput();
    this.assembly.abort();
    this.lvOpts = [];
    this.waveOpts = [];
    this.traitOffer = undefined;
    this.traitStation = null;
    this.repairPad = null;
    this.flight.skip();
    this.pendingHyper = false;
    this.shopView = "home";
    this.shopSel = -1;
    this.phase = "fight";
    this.pickupT = undefined;
    this.pocket = null;
    this.pocketField = undefined;
    this.chipTarget = null;
    this.chipTip = null;
    this.stationDismissed = false;
    const daily = this.dailyPending;
    this.dailyPending = null;
    const prevChar = this.save.data.char;
    if (daily) this.save.data.char = daily.snake;
    const char = point?.run.char ?? this.save.data.char;
    const def = SNAKES[char];
    this.runRng = daily ? dailyRng(daily.date) : Math.random;
    this.coinMagnet = new CoinMagnet(daily?.seed);
    this.altarResult = undefined;
    this.altars = [];
    if (daily) {
      const streams = dailyStreams(daily.date);
      this.spawnRng = streams.spawn;
      this.lootRng = streams.loot;
      this.timedCrateRng = streams.timedCrate;
      this.shopRng = streams.shop;
    } else {
      this.spawnRng = Math.random;
      this.lootRng = Math.random;
      this.timedCrateRng = mulberry32(Date.now());
      this.shopRng = Math.random;
    }
    this.lastDaily = !!daily;
    this.cutinSeen = { ult: false, fusion: false };
    this.fusionShow = null;
    this.fusionBannerT = 0;
    document.getElementById("fusionBanner")?.classList.add("hidden");
    this.segmentHits.clear();
    this.signals = new DamageSignals();
    this.openingRoute = new OpeningRoute();
    this.tutorialStarted = false;
    this.tutorialHint = "";
    this.tutorialT = 0;
    this.ramLesson = "idle";
    this.ramClock.clear();
    this.contactClock.clear();
    this.bladeClock.clear();
    this.dailyRefresh = false;
    this.dailyFirstClear = false;
    const protocol = activeProtocol(this.save.data.selectedProtocol, !!daily);
    const useTalents = !this.range || this.range.useTalents;
    const headHp = headHpWithProtocol(openingHeadHp(def.hp, useTalents ? this.save.data.meta : undefined), protocol);
    const segs: Seg[] = [
      {
        id: 1,
        kind: "head",
        ...openingCore(headHp, useTalents ? this.talent("headShield") : 0),
        radius: SEG.head.radius,
        invuln: 1.2,
        paralyzed: false,
        weaponId: null,
        weaponLv: 1,
        cd: 0,
        overclock: 0,
        x: ARENA.width / 2,
        y: ARENA.height / 2,
        ang: 0,
        aim: 0,
        recoil: 0,
      },
    ];
    this.run = {
      char,
      segs,
      heading: 0,
      energy: 100,
      gold: startingGold(this.save.meta("gold"), def.startGold),
      score: 0,
      xp: 0,
      level: 1,
      campaignCurve: !directEndless && !this.range,
      pendingLv: 0,
      pacts: [],
      rerolls: DRAFT.rerolls,
      wave: 0,
      kills: 0,
      ult: 20 * this.save.meta("ult"),
      perks: {},
      revive: this.save.meta("revive") > 0,
      wavesCleared: 0,
      bosses: 0,
      goldEarned: 0,
      coinCarry: 0,
      endless: false,
      endlessCleared: 0,
      heat: daily ? DAILY_RULES.heat : clampHeat(this.save.data.heat),
      uid: 2,
      chips: [],
      chipPulse: {},
      dmgByWeapon: {}, damageLedger: this.range ? undefined : {},
      combo: 0,
      maxCombo: 0,
      comboT: 0,
      partsBroken: 0,
      appleSurgeT: 0,
      nanobotT: CHIP_RULES.nanobotInterval,
      pendingBranches: [],
      chipBag: {},
      chipFinds: [],
      runT: 0,
      dashLocked: false,
      route: null,
      shopWave: -1,
      shopOffers: [],
      supplySize: supplySlots(this.save.meta("supply")),
      shopFreeRefresh: 0,
      shopRerollN: 0,
      chapterRefreshWave: -1,
      blackMarket: false,
      eliteZone: false,
      repairZone: false,
      shopDiscount: false,
      nextWaveBlackMarket: false,
      challengeScore: 0,
      campaignCleared: false,
      claimedCampaign: false,
      purchaseWave: -1,
      triads: triadProgress([]),
      lastHitSrc: "",
      lastHitFrom: "",
      ramHits: 0,
      shopUndo: null,
      overclockMods: 0,
      nanoArmor: 0,
      hyperDmg: 0,
      hyperSlots: 0,
      ramKills: 0,
      waveHurt: false,
      flawlessWaves: 0,
      dmgAcc: 0, partDamage: 0, overkill: 0,
      overflowSkip: 0,
      neonDashT: 0,
      daily: !!daily,
      dailyDate: daily?.date || "",
      dailyAffixes: daily ? affixIdsOf(daily) : [],
      shopBuys: 0,
      gizmoFireT: 0,
      appleDropT: DAILY_RULES.appleDropInterval,
      bountyDone: [false, false, false, false],
      bountyWins: 0,
      bountyGold: 0,
      bountySouls: 0,
      grazeCount: 0,
      grazeUltWave: 0,
      protocol: protocol.id,
      gizmosTriggered: 0,
    };
    this.hullFx.reset();
    const knownWeapons = point?.run.arsenal ?? arsenalFor(this.save.data);
    this.run.arsenal = [...knownWeapons];
    if (point) {
      this.run = point.run;
      this.refreshBodyDefense();
      for (const s of this.run.segs) if (s.support) s.supportLevel = supportLevel(s.supportLevel, this.save.data.supportLevels[s.support]);
      this.run.arsenal = [...knownWeapons];
      Object.assign(this.run.segs[0], this.station);
      this.run.triads = triadProgress(this.equippedWeapons());
      if (!trackedRecipe(this.run)) delete this.run.trackedRecipe;
      this.run.shopUndo = null;
    } else {
      this.addNormal();
      for (const id of startingWeapons(def.startWeapons, knownWeapons)) this.giveWeapon(id, 1);
    }
    this.run.tail = newTail(researchedTails(this.save.data), point ? point.run.tail : { id:this.save.data.equippedTail });
    const maxCards=supplySlots(this.save.meta("supply"));
    const r=this.run;
    r.supplySize=point && Number.isInteger(r.supplySize) ? Math.min(maxCards, Math.max(3,r.supplySize)) : maxCards;
    if (point) {
      r.shopOffers=normalizeSupplyOffers(r.shopOffers).slice(0,r.supplySize);
    }
    if (!point) {
      this.run.openingDraft = Math.floor(this.runRng() * 0x100000000);
      // 点数是本局余额，扩展芯片只影响同一把武器的可用特性数。
      this.run.traitBonus = this.range ? 0 : this.talent("traitReserve");
      this.run.traitPoints = this.run.traitBonus;
      if (this.run.traitBonus) this.run.traitSeed = this.run.openingDraft;
    }
    loadKit(this.save.data, this.run);
    this.trail.reset(segs[0].x, segs[0].y);
    this.coil = createRig();
    this.dashHeld = false;
    this.dashVis = 0;
    this.dashGhosts.length = this.ghosts.length = this.lava.length = 0;
    this.ultFx = null;
    for (let i = 1; i < 40; i++) this.trail.push(segs[0].x - i * 6, segs[0].y);
    this.syncBody();
    if (this.range) {
      this.state = "play";
      this.tactics.reset();
      this.terrainView.build(this.terrain, CHAPTERS[0].accent, this.app.renderer.type === RendererType.WEBGL);
      this.range.mount(this);
      return;
    }
    if (!point) this.run.runId = ++this.save.data.stats.runs;
    this.save.persist();
    if (daily) {
      this.save.data.char = prevChar;
      this.save.persist();
    }
    const chapter = chapterOf(this.run.wave);
    this.buildArena(chapter);
    this.ensureFloor(chapter);
    this.placeDecals(chapter);
    this.showPlayChrome(true);
    if (point && point.stage !== "wave") {
      $("overlay").classList.remove("menu-hangar");
      $("overlay").style.backgroundImage = "";
      this.phase = "rest";
      this.state = "play";
      if (point.stage === "firstClear" && this.run.openingDraft !== undefined) {
        this.run.reward = { seed: this.run.openingDraft, boss: false, hyper: false, luck: this.save.meta("luck") };
        delete this.run.openingDraft;
        this.showWaveReward();
      } else if (point.stage === "waveReward" && this.run.reward) this.showWaveReward();
      // 旧版已领清场卡、停在特性页的存档，点数由读档迁移，下次到站再选。
      else if (point.stage === "trait" && this.run.reward) this.finishWaveReward();
      else if (point.stage === "route" || point.stage === "firstClear") this.openRouteSelect(point.routes);
      else if (point.stage === "hyper") this.openHyperCore();
      else if (point.stage === "victory") this.showVictory(true);
      else this.showShop();
    } else if (!directEndless) this.beginWaveIntro(!point);
    this.syncBgm();
    this.lastChar = char;
    this.skillReadyPrev = skillReadyFlags({ ult: this.run?.ult || 0, energy: 100, energyMax: MOVE.energyMax, dashLocked: false });
    this.skillReadyPulse = { ult: 0, dash: 0 };
    this.comboGoldPrevTier = 0;
    this.comboGoldPulse = 0;
    this.abandonConfirm = resetAbandonConfirm();
    this.firstToasts = createFirstToastFlags();
    this.combatToasts = createToastQueue();
    this.pausedByHide = false;
    this.p2CueShown = false;
    this.p2Shock = null;
    this.syncCombatToastDom();
  }

  buildArena(chapter: number): void {
    this.hazards = [];
    this.zones = [];
    this.pickups = [];
    this.enemies = [];
    this.bossParts = [];
    this.bullets = [];
    if (chapter === 0) {
      for (let i = 0; i < 5; i++) this.hazards.push({ kind: "boost", x: 400 + i * 520, y: 500 + (i % 2) * 700, w: 168, h: 70, dir: 0 });
    } else if (chapter === 1) {
      for (let i = 0; i < 4; i++) this.hazards.push({ kind: "vent", x: rnd(240, ARENA.width - 240), y: rnd(240, ARENA.height - 240), w: 70, h: 70, t: (i * 1.05) / heatMods(this.run?.heat || 0).hazardFreq });
    } else if (chapter === 2) {
      this.hazards.push({ kind: "gate", x: 420, y: 420, w: 40, h: 40, pair: 1, cd: 0 });
      this.hazards.push({ kind: "gate", x: 3100, y: 1900, w: 40, h: 40, pair: 1, cd: 0 });
      this.hazards.push({ kind: "gate", x: 480, y: 1900, w: 40, h: 40, pair: 2, cd: 0 });
      this.hazards.push({ kind: "gate", x: 3000, y: 480, w: 40, h: 40, pair: 2, cd: 0 });
    } else {
      for (let i = 0; i < 6; i++) this.hazards.push({ kind: "tower", x: rnd(260, ARENA.width - 260), y: rnd(260, ARENA.height - 260), w: 36, h: 70, hp: 90 });
    }
    this.gizmos = placeChapterGizmos(chapter, this.run?.daily ? this.runRng : () => 0.62);
    this.buildTerrain(chapter);
    if (!this.dailyMods().appleDrop) {
      for (let i = 0; i < THREAT.apples.start; i++) this.pickups.push({ ...this.openSpot(100), kind: "apple", v: 1 });
    }
    this.resetWeather(chapter);
  }

  /** 第一波只等战斗贴图，之后的波次等全部战场贴图；超时就放行，缺的用手绘占位图顶上。 */
  waveReady(): boolean {
    const art = (this.run?.wave || 0) < 1 ? this.registry.isCombatReady() : this.registry.isWorldReady();
    return (art && this.terrainView.ready) || performance.now() > this.waveGateUntil;
  }

  /** 菜单和开战按钮上的加载进度；开战按钮没就绪前不可点。 */
  syncAssetBar(): void {
    const go = document.querySelector<HTMLButtonElement>(".wave-go");
    const first = !!go && (this.run?.wave || 0) < 1;
    const done = go ? this.waveReady() : this.registry.isWorldReady();
    this.goLocked = !!go && !done;
    if (go) go.disabled = !done;
    const k = this.registry.progress(first ? ["combat"] : ["combat", "later"]);
    document.querySelectorAll<HTMLElement>(".asset-bar").forEach((el) => {
      el.classList.toggle("hidden", done);
      (el.firstElementChild as HTMLElement).style.width = `${(k * 100).toFixed(0)}%`;
      el.lastElementChild!.textContent = k < 1 ? `载入 ${(k * 100).toFixed(0)}%` : "布置战场";
    });
  }

  unlockedWeapons(): WeaponId[] {
    return this.run?.arsenal ?? arsenalFor(this.save.data);
  }

  arsenalNotice(): string {
    if (this.run?.arsenal) return `<div class="sub arsenal-notice"><b>本局武器库 ${this.run.arsenal.length}/${BASE_WEAPON_IDS.length}</b><span>武器点 ${this.save.data.weaponPoints} · 回机库研发</span></div>`;
    return arsenalNoticeHtml(this.save.data);
  }

  /** 波次已结算。抽牌、合体结束后进入补给站或结算，特性点留给场内特性站。 */
  private showWaveReward(): void {
    const r = this.run!, reward = r.reward!;
    this.state = "ui";
    this.phase = reward.boss ? "rest" : "return";
    this.clearDispatch();
    let outcome = "";
    if (!reward.pocketReturn && this.settings.battleText && !r.daily) {
      const lines = this.dispatch.dialogue("after", r.wave,
        reward.boss ? bossAfter(r.wave, r.char) : waveAfter(r.wave, r.char));
      const report = reward.boss ? this.dispatch.bossClear(r.wave, r.char) : [];
      outcome = this.story([...report.slice(0, lines.length ? 1 : 2), ...lines]);
    }
    const gained = this.recordsEnabled() && this.settings.battleText && !reward.pocketReturn
      ? archiveOf(this.save.data).unlocked.length - this.archiveBefore : 0;
    const completed=reward.pocketReturn==="fight" ? r.wave : Math.max(0,r.wave-1);
    this.waveOpts = rollRewards(r.segs,r.perks,reward.luck,3,true,mulberry32(reward.seed),completed,!!r.campaignCurve);
    const odds = cardOdds(reward.luck,true,r.perks.luck,completed);
    const coins = r.wave===1 && !reward.pocketReturn ? r.routeGold??0 : 0;
    const ready = r.gold>=shopWeaponPrice(r.wave,r.heat,r.shopDiscount) && !this.armoryFull() && hasFreeMount(this);
    const recap = coins>0 ? `侧路 +${coins} 金 · ${ready?"够买新炮":"余额 "+r.gold+" 金"}` : "";
    $("overlay").classList.remove("hidden", "play");
    $("overlay").innerHTML = `<div class="panel lv-panel forge-panel wave-reward">
      <h2>第 ${r.wave} 波 · 清场奖励</h2>
      ${gained > 0 ? `<button type="button" class="line-gain" data-act="archive">新增档案 × ${gained}　›</button>` : ""}
      ${outcome}
      ${reward.boss && !this.trial ? `<div class="weapon-credit">武器点余额 ${this.save.data.weaponPoints} · 回机库研发新武器</div>` : ""}
      ${reward.boss && !reward.pocketReturn && r.wave < CAMPAIGN && r.traitPoints ? `<div class="trait-credit">◆ 特性点 +1 · 已存 ${r.traitPoints} 点 · 合体后前往地图紫钻处升级</div>` : ""}
      <div class="sub">${recap ? '<b class="route-recap">'+recap+'</b>' : '免费强化 · 三选一'} · 单卡史诗及以上 ${highChance(odds)}%<span class="desk-key"> · 按 1 至 3 选择</span></div>
      <div class="cards">${this.waveOpts.map((o, i) => this.levelCardHtml(o, i, "waveReward")).join("")}</div>
    </div>`;
    this.syncTouchChrome();
    this.paintShopIcons();
    this.savePoint("waveReward");
  }

  private claimReward(index: number, wave: boolean): void {
    const r = this.run;
    const card = (wave ? this.waveOpts : this.lvOpts)[index];
    if (!r || !card || this.state !== "ui" || this.assembly.active || overlayHidden()
      || !document.querySelector(wave ? ".wave-reward" : ".xp-reward")) return;
    if (!applyReward(r, card)) return;
    if (this.settings.battleText && !wave && card.k === "wup") this.arrival = `upgrade_${r.char}`;
    if (card.k === "wup") {
      const gun = r.segs.find(s=>String(s.id)===card.id);
      if (gun) this.hullFx.assemble(gun,"upgrade");
    }
    if (wave) this.waveOpts = [];
    else this.lvOpts = [];
    const done = () => wave ? this.finishWaveReward() : this.finishLevelPick();
    const ready = card.k === "wup" ? this.checkEvolve() : [];
    if (ready.length) this.assembly.offer(this, ready, done);
    else done();
  }

  private prepareTraitStation(): void {
    const r = this.run;
    this.traitStationVisited = false;
    this.traitStation = r?.traitPoints && !this.range && !this.pocket
      ? placeTraitStation(this.terrain, r.wave, this.hazards, this.gizmos) : null;
  }

  private visitTraitStation(): void {
    const pad = this.traitPad;
    if (!pad || !this.run) return;
    const head = this.run.segs[0];
    const d = dist(head.x, head.y, pad.x, pad.y);
    if (d > TRAIT_RADIUS + 18) this.traitStationVisited = false;
    if (d > TRAIT_RADIUS || this.traitStationVisited || this.bossCutin || this.cutin || this.ultFx ||
        this.run.reward || this.phase === "return" || !this.canAdvanceWave()) return;
    this.traitStationVisited = true;
    if (!eligibleGuns(this.run).length) {
      this.showBanner(this.run.segs.some(s => s.weaponId && WEAPONS[s.weaponId].evo)
        ? "特性点已保留 · 当前武器的特性槽已满" : "特性点已保留 · 先合成终极武器");
      return;
    }
    this.clearCombatInput();
    this.state = "ui";
    this.offerTrait();
  }

  private offerTrait(target?: string): void {
    const r = this.run!;
    const guns = eligibleGuns(r);
    const gun = target ? guns.find(s => s.weaponId === target) : guns[0];
    if (!r.traitPoints || !gun) return this.leaveTraitStation();
    const choices = traitChoices(r, gun.weaponId);
    this.traitOffer = { gun, choices };
    $("overlay").classList.remove("hidden", "play");
    $("overlay").innerHTML = traitHtml(gun.weaponId, choices, r.traitPoints, guns.map(s => s.weaponId), traitCapacity(r), gun.superTrait);
    this.syncTouchChrome();
    this.paintShopIcons();
  }

  private leaveTraitStation(): void {
    if (!this.traitOffer || this.state !== "ui") return;
    this.traitOffer = undefined;
    this.state = "play";
    $("overlay").classList.add("hidden");
    $("overlay").replaceChildren();
    this.syncTouchChrome();
  }

  private chooseTrait(key: string): void {
    const r = this.run, offer = this.traitOffer;
    if (!r?.traitPoints || !this.traitPad || !offer || this.state !== "ui" || overlayHidden() || !document.querySelector(".trait-panel")) return;
    const { gun, choices } = offer;
    const id = gun.weaponId;
    if (!id || !eligibleGuns(r).some(s => s === gun) || !choices.some(t => t.id === key)) return;
    const previous = traitIds(r.traits?.[id] ?? gun.superTrait);
    if (previous.includes(key)) return;
    const learned = packTraits([...previous, key])!;
    (r.traits ??= {})[id] = learned;
    syncTraitLoadout(r, traitCapacity(r));
    r.traitPoints--;
    // 续玩从波初重来，只更新波初已有的终极武器。波内刚合成的武器和该笔消耗一起回退。
    if (!r.daily) {
      const checkpoint = this.save.resume(r.endless);
      const saved = checkpoint?.run;
      if (checkpoint && saved?.wave === r.wave && saved.traitPoints &&
          traitIds(saved.traits?.[id]).length === previous.length && saved.segs.some(s => s.weaponId === id)) {
        (saved.traits ??= {})[id] = learned;
        syncTraitLoadout(saved, traitCapacity(saved));
        saved.traitPoints--;
        if (!this.save.checkpoint(checkpoint)) this.showBanner("本机空间不足，特性未能存档");
      }
    }
    this.audio.evo();
    this.offerTrait(eligibleGuns(r).some(s => s === gun) ? id : undefined);
  }

  private finishWaveReward(): void {
    const r = this.run!;
    const reward = r.reward;
    delete r.reward;
    this.state = "play";
    $("overlay").classList.add("hidden");
    $("overlay").replaceChildren();
    if (reward?.pocketReturn) {
      this.phase = reward.pocketReturn;
      if (this.phase === "rest") this.startWave();
    } else if (reward?.boss) {
      if (r.wave === CAMPAIGN && !r.endless) {
        r.campaignCleared = true;
        this.showVictory();
      } else if (reward.hyper) this.openHyperCore();
      else this.finishChapter();
    } else {
      this.openRouteSelect();
    }
    this.syncTouchChrome();
    this.syncBgm();
  }

  beginWaveIntro(fresh = false): void {
    if (!this.run) return;
    // 新局在真正开战时由 startWave 写首个断点，取消时无需删除或覆盖旧远征。
    this.freshIntro = fresh;
    if (!fresh) this.savePoint("wave");
    this.run.shopUndo = null;
    this.state = "ui";
    const w = this.run.wave;
    const boss = isBossWave(w);
    const touch = this.isTouchUi();
    const controls = touch ? (this.touchTutorial.learned ? "" : "首次出击可跟随触屏练习。")
      : "鼠标指向即射击 · WASD 移动 · Shift 加速 · F 盘踞 · 右键/E 尾技 · Q 大招";
    const coilHelp = touch || w !== 0 ? "" : "轻点 F 收身，长按至箭头出现再松开冲刺。";
    const firstSortie = w === 0 && this.recordsEnabled() && !archiveOf(this.save.data).unlocked.includes("story2");
    const brief = this.settings.battleText ? this.story(this.dispatch.intro(w, this.resumedBrief, !!this.run.daily)) : "";
    this.resumedBrief = false;
    if (brief && !this.run.daily) this.save.persist();
    $("overlay").classList.remove("hidden", "play");
    $("overlay").innerHTML = `<div class="panel wave-intro">
      <div class="wave-kicker">${this.trial ? "全解锁试玩 · " : ""}${this.run.daily ? "今日挑战 · " : ""}${w >= CAMPAIGN ? "无尽模式" : "第 " + (Math.floor(w / WAVES_PER_CH) + 1) + " 章"} · ${CHAPTERS[chapterOf(w)].name}</div>
      <h2 class="wave-title">${boss ? "首领战 " + BOSSES[bossKindFor(w)].name : "波次 " + waveLabel(w)}</h2>
      ${firstSortie && brief ? '<div class="line-prologue"><b>临海环城　2179 年</b>海堤决口，整座城正在下沉。为阻止人类撤离后停堆断电，深渊之眼封锁了全城。三个月后，一列地铁亮起绿灯。</div>' : ""}
      ${brief}
      <div class="sub wave-copy">${w === 0 && controls ? controls + "<br>" : ""}${boss ? "首领区仅一座维修台。绿圈内盘踞启动，花 12 金，金币不足时消耗 30% 大招。" : "守住 " + waveDuration(w) + " 秒后停止刷怪。"}清场后有 ${WAVE_PICKUP_SECONDS} 秒拾取掉落，再领取强化。 ${coilHelp}${w === 0 && !touch ? `<br>尾刃接触伤敌，不占槽、不会损坏。各节停伤 ${this.shieldDelay()} 秒后回盾。` : ""}</div>
      ${this.arsenalNotice()}
      <div class="wave-actions">
        <button type="button" class="alt wave-back" data-act="waveBack" aria-keyshortcuts="Escape">返回机库<span class="kbd-hint" aria-hidden="true"> Esc</span></button>
        <button class="wave-go" data-act="go" data-hot="1">开始战斗<span class="asset-bar hidden" aria-hidden="true"><i></i><em></em></span></button>
      </div>
    </div>`;
    this.waveGateUntil = performance.now() + WAVE_GATE_MS;
    this.syncAssetBar();
    if (this.goLocked) this.watchWaveIntro($("overlay").querySelector<HTMLButtonElement>(".wave-go")!);
  }

  /** 只监看本次开战页。帧回调中断时，不能依靠它自己推进地形或检查加载超时。 */
  private watchWaveIntro(go: HTMLButtonElement): void {
    const lastFrame = this.last;
    window.setTimeout(() => {
      if (!go.isConnected || !go.disabled || this.state !== "ui" || !this.run) return;
      if (!document.hidden && this.last === lastFrame) {
        // Pixi 的 started 在帧异常后仍可能为 true，需要重新申请动画帧。
        this.app.ticker.stop();
        this.app.ticker.start();
        this.syncAssetBar();
      }
      if (go.disabled) this.watchWaveIntro(go);
    }, 1000);
  }

  private leaveWaveIntro(): void {
    if (this.state !== "ui" || !this.run || !document.querySelector(".wave-intro") || this.touchTutorial.active) return;
    // startRun 已为新局预留编号。已存远征从未新增次数，返回时保留原编号。
    if (this.freshIntro && this.run.runId === this.save.data.stats.runs) {
      this.save.data.stats.runs--;
      this.save.persist();
    }
    this.showMenu();
    document.querySelector<HTMLButtonElement>(".menu-panel .snake-card.sel")?.focus({preventScroll:true});
  }

  startWave(): void {
    this.segmentHits.clear();
    if (!this.run) return;
    this.freshIntro = false;
    // 略过转场或快速清场后，不让上一波排队的教学遮掉新机关或首领预警。
    this.combatToasts=createToastQueue();
    this.syncCombatToastDom();
    this.groundTimers = new WeakMap();
    for (const s of this.run.segs) {
      delete s.barrelHeat;
      delete s.barrelGrace;
      delete s.guardT;
    }
    if (this.run.wave >= CAMPAIGN) this.run.endless = true;
    this.refreshBodyDefense();
    if (this.recordsEnabled()) {
      const a = archiveOf(this.save.data);
      this.archiveBefore = a.unlocked.length;
      launch(a, this.run.char, this.run.endless);
      if (isBossWave(this.run.wave)) register(a, "boss:" + bossKindFor(this.run.wave), false);
    }
    this.savePoint("wave");
    this.terrainView.finish();
    const w = this.run.wave;
    this.run.shopUndo = null;
    this.phase = "fight";
    this.pickupT = undefined;
    this.syncRestNextBtn();
    restockTerrain(this.terrain, w, this.run.segs);
    this.chapterEncounter.begin(this);
    this.empT = 0;
    this.waveT = 0;
    this.director = createDirector();
    this.strikes = [];
    this.spirals = [];
    this.waveDur = waveDuration(w);
    this.spawnAcc = 0;
    this.blood = 0;
    this.crateT = cratePace(w).first;
    if (!this.range && this.run.cacheWave !== w && cacheDue(w, this.talent("cache"))) {
      // 出生点前侧的空地，重进本波时从波首快照重建，额外箱不占普通掉落计时。
      const head = this.run.segs[0], angle = this.run.heading + 0.62;
      const at = openGround(this.terrain, head.x + 162*Math.cos(angle), head.y + 162*Math.sin(angle), 36);
      this.dropCrate(at.x, at.y, "reserve");
      this.run.cacheWave = w;
    }
    this.hideInspect(false);
    this.state = "play";
    this.clearSettleScene();
    this.liveEvent = null;
    this.eventTried = false;
    this.eventDelay = eventTriggerDelay();
    this.surgeT = 0;
    this.bountyId = null;
    this.bounty = null;
    this.waveEventFired = false;
    this.grazeCd = 0;
    this.heatVentLatch.clear();
    if (this.run) this.run.grazeUltWave = 0;
    this.applyRouteWaveSetup();
    this.prepareTraitStation();
    $("overlay").classList.add("hidden");
    $("overlay").classList.remove("menu-hangar", "settle-scene", "settle-win", "settle-lose");
    $("overlay").style.backgroundImage = "";
    $("overlay").innerHTML = "";
    if (isBossWave(w)) {
      this.spawnBoss(bossKindFor(w));
      this.audio.stinger("ST01");
      this.playBossCutin(bossKindFor(w));
      this.playBossWarnBar(bossKindFor(w));
      this.spawnVfx("vfx_hi/boss_warning_emblem", this.run.segs[0].x, this.run.segs[0].y - 80, 96, 1.1);
    } else if (this.isTouchUi()) {
      // 触屏顶部已有常驻波次编号，不在开局再占一行提示。
      this.bannerT = 0;
    } else {
      this.showBanner(routeLesson[w] || "波次 " + waveLabel(w));
    }
    this.audio.wave();
    this.syncBgm();
    this.clearDispatch();
    this.dispatch.begin(this.run.segs[0].hp / this.run.segs[0].maxHp);
    this.arrival = w === CAMPAIGN && !this.run.daily ? "endless" : opening(w, this.run.route, this.run.char);
    // 首领预警先出，随后再教本章机关。触屏只占用统一提示位。
    const lesson=routeLesson[w];
    if (lesson && (this.isTouchUi() || isBossWave(w)))this.pushCombatToast("lesson",lesson);
    beginHeadChipWave(this.run);
    fullyCharge(this.run.segs);
    this.beginMicroGuide();
    if (hasChip(this.run.chips, "heavy_shield")) this.pulseChip("heavy_shield");
    if (w === 0 && !this.tutorialStarted) this.setupWave1Tutorial();
    else if (w !== 0) this.ramLesson = "idle";
    this.resetTrail();
  }

  /** 大招只响应本次主动输入。允许提前清弹，未就绪或非战斗阶段不会缓存按键。 */
  private canUseUlt(): boolean {
    return !!this.run && this.run.ult >= 100 && !this.range && !this.touchTutorial.active &&
      !this.bossCutin && !this.cutin && !this.ultFx && !this.inspectHtml && !aimLocked(this) &&
      this.canResolveField() && this.pocket?.returnT === undefined &&
      (this.phase === "fight" || this.phase === "pocket" ||
        (this.phase === "cleanup" && this.pickupT === undefined && this.enemies.some(e => !e.dead)));
  }

  // 超载核心只放大机甲大招。百分比大招沿用独立结算，避免全体火力再次放大。
  private ultHit(id: SnakeId): number {
    return ultPower(id, this.run!.perks.ultpower, this.talent("ultBoost")) * (id === "midas" ? .01 : this.dmgMul());
  }

  tryUlt(): void {
    const R = this.run;
    if (!R || !this.canUseUlt()) return;
    R.ult = ultRefundOf(R.chips);
    if (R.ult > 0) this.pulseChip("ult_refund");
    this.playCutin("大招释放", SNAKES[R.char].ultName, SNAKES[R.char].color);
    this.syncUltButton();
    this.addShake(12);
    this.audio.ult();
    this.report(`ult_${R.char}`);
    if (R.char === "neon") {
      const damage = this.ultHit("neon");
      this.bullets = this.bullets.filter((b) => !b.enemy);
      const h = R.segs[0];
      this.fxs.weaponPass = true;
      this.fxs.ring(h.x, h.y, 0x3dffd0, 30, 760, 0.6, 1, true);
      this.fxs.ring(h.x, h.y, 0xffffff, 20, 560, 0.5, 0.8);
      this.fxs.flash(h.x, h.y, 0x3dffd0, 900, 0.4);
      this.fxs.weaponPass = false;
      for (const e of this.enemies) this.hurtEnemy(e, damage, { fromX: h.x, fromY: h.y, src: "shockwave" });
    } else if (R.char === "ember") this.ultFx = { type: "meteor", t: 6, tick: 0 };
    else if (R.char === "volt") this.ultFx = { type: "storm", t: 6, tick: 0 };
    else if (R.char === "frost") {
      const damage = this.ultHit("frost");
      this.fxs.weaponPass = true;
      for (const e of this.enemies) {
        blizzard(e);
        e.vulnT = 5;
        this.hurtEnemy(e, damage, { src: "frost", chill: 0 });
        this.fxs.emit("crystal", "over", e.x, e.y, { w0: 20, w1: 90, color: 0xb8f4ff, life: 0.5 });
      }
      this.fxs.weaponPass = false;
      this.bullets = this.bullets.filter((b) => !b.enemy);
    } else {
      for (const e of [...this.enemies]) {
        if (e.dead) continue;
        if (e.boss) {
          const remaining = this.damageAfterShield(e, e.maxHp * this.ultHit("midas"));
          if (remaining !== null) this.applyResolvedHit(e, remaining, false);
        } else {
          if (!e.noLoot) this.pickups.push({ x: e.x, y: e.y, kind: "coin", v: 1 });
          this.killEnemy(e);
        }
      }
    }
  }

  updateUltFx(dt: number): void {
    if (!this.ultFx || !this.run) return;
    this.ultFx.t -= dt;
    this.ultFx.tick -= dt;
    if (this.ultFx.tick <= 0) {
      this.fxs.weaponPass = true;
      this.ultFx.tick = this.ultFx.type === "meteor" ? 0.12 : 0.22;
      if (this.ultFx.type === "meteor") {
        const x = this.cam.x + rnd(-this.viewW / 2, this.viewW / 2);
        const y = this.cam.y + rnd(-this.viewH / 2, this.viewH / 2);
        this.fxs.emit("streak", "over", x - 60, y - 150, { rot: 1.19, w0: 260, w1: 60, h0: 34, color: 0xff8a2a, life: 0.16 });
        this.explode(x, y, 70, this.ultHit("ember"), "dragon");
      } else {
        const t = this.enemies.find((e) => !e.dead);
        if (t) {
          this.fxs.bolt(t.x + rnd(-60, 60), t.y - 360, t.x, t.y, 0x8af6ff, 6, 0.24);
          this.fxs.flash(t.x, t.y, 0x8af6ff, 170, 0.18);
          this.hurtEnemy(t, this.ultHit("volt"), { src: "tesla", ang: Math.PI / 2 });
        }
      }
      this.fxs.weaponPass = false;
    }
    if (this.ultFx.t <= 0) this.ultFx = null;
  }

  playCutin(title: string, sub: string, color: string): void {
    this.cutin = { title, sub, color, t: 0.95, snake: this.run?.char || "neon" };
    this.state = "cutin";
    this.showCutinDom();
  }

  showCutinDom(): void {
    const el = document.getElementById("cutinBanner");
    if (!el || !this.cutin) return;
    el.classList.remove("hidden");
    el.style.setProperty("--cutin-accent", this.cutin.color);
    const art = el.querySelector(".cutin-art") as HTMLElement | null;
    if (art) art.style.backgroundImage = `url("${assetUrl(`cutins/${this.cutin.snake}.webp`)}")`;
    const kicker = el.querySelector(".cutin-kicker");
    const title = el.querySelector(".cutin-title");
    if (kicker) kicker.textContent = this.cutin.title;
    if (title) title.textContent = this.cutin.sub;
    this.syncCutinDom();
  }

  syncCutinDom(): void {
    const el = document.getElementById("cutinBanner");
    if (!el || !this.cutin) return;
    const elapsed = 0.95 - this.cutin.t;
    el.classList.toggle("in", elapsed < 0.15);
    el.classList.toggle("hold", elapsed >= 0.15 && elapsed < 0.7);
    el.classList.toggle("out", elapsed >= 0.7);
  }

  hideCutinDom(): void {
    document.getElementById("cutinBanner")?.classList.add("hidden");
  }

  triggerHitstop(sec: number, force = false): void {
    if (!this.settings.hitstop) return;
    this.hitstop = requestHitstop(this.hitstop, sec, force);
  }

  slowmoFor(sec: number, scale: number): void {
    if (!this.settings.hitstop) return;
    this.slowmo = { t: Math.max(this.slowmo.t, sec), scale: this.slowmo.t > 0 ? Math.min(this.slowmo.scale, scale) : scale };
  }

  addShake(v: number): void {
    if (v > 0) this.shake = Math.min(18, Math.max(this.shake, v));
  }

  kickCamera(ang: number, px: number): void {
    const p = shakeAmp(this.settings.shake, px);
    if (p <= 0) return;
    this.camKick.x = clamp(this.camKick.x + Math.cos(ang) * p, -18, 18);
    this.camKick.y = clamp(this.camKick.y + Math.sin(ang) * p, -18, 18);
  }

  decayShake(dt: number): void {
    this.shake *= Math.exp(-dt * 7);
    if (this.shake < 0.15) this.shake = 0;
    const k = Math.exp(-dt * 13);
    this.camKick.x *= k;
    this.camKick.y *= k;
  }

  drawBossWarn(e: Enemy): void {
    const warnT = Math.max(e.windup || 0, e.skillWarn || 0);
    if (warnT <= 0 && (e.charge || 0) <= 0) return;
    const pulse = 0.35 + 0.35 * Math.sin(this.time * 10);
    if ((e.windup || 0) > 0 || (e.charge || 0) > 0 || e.skillKind === "charge") {
      const len = e.attackPlan?.kind === "charge" ? 196 : 196;
      const x2 = e.x + (e.cx || 0) * len;
      const y2 = e.y + (e.cy || 0) * len;
      this.dangerFx.moveTo(e.x, e.y).lineTo(x2, y2).stroke({ width: 18, color: 0xff3355, alpha: 0.22 + pulse * 0.25 });
      this.dangerFx.moveTo(e.x, e.y).lineTo(x2, y2).stroke({ width: 3, color: 0xff5d78, alpha: 0.85 });
    }
    if (e.skillKind === "laser" && (e.skillWarn || 0) > 0 && this.run) {
      const h = this.run.segs[0];
      const base = e.p2 ? this.time * BOSS_P2.voidScan : Math.atan2(h.y - e.y, h.x - e.x);
      const rays = e.p2 ? 4 : 3;
      for (let i = 0; i < rays; i++) {
        const a = base + i * ((Math.PI * 2) / rays);
        this.dangerFx.moveTo(e.x, e.y).lineTo(e.x + Math.cos(a) * 420, e.y + Math.sin(a) * 420).stroke({ width: 10, color: 0xff3355, alpha: 0.28 + pulse * 0.2 });
      }
    }
    if ((e.skillKind === "star" || e.skillKind === "furnace") && (e.skillWarn || 0) > 0) {
      const dirs = e.attackPlan?.dirs || [];
      for (const a of dirs) {
        this.dangerFx.moveTo(e.x, e.y).lineTo(e.x + Math.cos(a) * 160, e.y + Math.sin(a) * 160).stroke({ width: 4, color: 0xff3355, alpha: 0.4 + pulse * 0.3 });
      }
      const lane = e.attackPlan?.lane;
      if (lane !== undefined) this.strokeArc(this.dangerFx, e.x, e.y, 160, lane - LANE.half, lane + LANE.half, { width: 7, color: 0x7dffcf, alpha: 0.9 });
    }
    const maxW = e.skillKind === "laser" ? BOSS_WARN.laser : e.skillKind === "star" ? BOSS_WARN.star : e.skillKind === "furnace" ? BOSS_WARN.furnace : BOSS_WARN.charge;
    const remain = Math.max(0, warnT);
    const k = Math.max(0.08, remain / Math.max(0.2, maxW));
    this.fx.circle(e.x, e.y, e.r + 16).stroke({ width: 3, color: 0xff3355, alpha: 0.35 });
    this.strokeArc(this.dangerFx, e.x, e.y, e.r + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k, { width: 5, color: 0xff5d78, alpha: 0.95 });
  }

  impact(_kind: string, hitstop: number, shake: number): void {
    this.triggerHitstop(hitstop);
    this.addShake(shake);
    this.edgeFlash = 0.16;
    const el = document.getElementById("edgeFlash");
    if (el) {
      el.classList.remove("hidden");
      el.classList.remove("on");
      void el.offsetWidth;
      el.classList.add("on");
    }
  }

  pulseChip(id: ChipId): void {
    if (!this.run) return;
    this.run.chipPulse[id] = 0.7;
    this.audio.chip();
  }

  onDashStart(): void {
    if (!this.run || !hasChip(this.run.chips, "dash_emp")) return;
    const h = this.run.segs[0];
    this.bullets = this.bullets.filter((b) => !b.enemy || dist(b.x, b.y, h.x, h.y) > CHIP_RULES.dashEmpRadius);
    this.burst(h.x, h.y, 0x38bdf8, 16, 160);
    this.pulseChip("dash_emp");
  }

  finishChapter(): void {
    if (!this.run) return;
    this.run.route = null;
    delete this.run.pendingRift;
    this.phase = "rest";
    this.state = "play";
    this.showShop();
    this.syncBgm();
  }

  /** 大招与机关复用某些弹道类型，战报里不能把它们显示成未开放的武器。 */
  private reportDamage(): Record<string, number> {
    const totals: Record<string, number> = {};
    const unlocked = this.unlockedWeapons();
    for (const [src, amount] of Object.entries(this.run!.dmgByWeapon)) {
      const weapon = WEAPONS[src as WeaponId];
      const visible = !weapon || (weapon.evo
        ? this.save.data.evos[src] && EVOS.some(ev => ev.to === src && ingredients(ev).every(id => unlocked.includes(id)))
        : unlocked.includes(weapon.id));
      const name = visible ? src : "技能与机关";
      totals[name] = (totals[name] || 0) + amount;
    }
    return totals;
  }

  dpsReportHtml(): string {
    if (!this.run) return "";
    const damage = this.reportDamage();
    const entries = Object.entries(damage).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((a, [, v]) => a + v, 0) || 1;
    const t = Math.max(1, this.run.runT);
    const topIds = topWeaponShares(damage, 3).map((row) => row.id);
    const extra = settleWeaponRows(
      entries.map(([id, dmg]) => ({ id, dmg })),
      topIds,
    );
    const rows = extra
      .map(({ id, dmg }) => {
        const name = weaponShareName(id, (k) => WEAPONS[k as WeaponId]?.name);
        const pct = Math.round((dmg / total) * 100);
        return `<div class="dps-row"><span>${name}</span><span>${Math.round(dmg)} · ${Math.round(dmg / t)} DPS</span><i style="width:${pct}%"></i></div>`;
      })
      .join("");
    const chips = this.run.chips.map((id) => `<span class="chip-badge" title="${CHIPS[id].name}">${chipIcon(id, 22)}</span>`).join("");
    const body = rows
      ? rows
      : entries.length
        ? "<div class='sub'>武器伤害占比见上方构成，此处保留连杀与撞击统计</div>"
        : "<div class='sub'>本局尚未造成武器伤害</div>";
    return `<div class="dps-report"><h3>本局武器战报</h3><div class="stats"><span>最高连杀 ${this.run.maxCombo}</span><span>冲刺撞击 ${this.run.ramHits}</span></div>${body}${chips ? `<div class="chip-row">${chips}</div>` : ""}</div>`;
  }

  syncChromeIcons(): void {
    $("pauseBtn").innerHTML = svgIcon("pause", 18);
    $("soundBtn").innerHTML = svgIcon(this.save.data.sound ? "sound" : "mute", 18);
  }

  showBanner(text: string): void {
    this.banner = text;
    this.bannerT = 1.8;
  }

  showPlayChrome(on: boolean): void {
    if (!on) this.segmentHits.clear();
    $("hud").classList.toggle("hidden", !on);
    $("pauseBtn").classList.toggle("hidden", !on);
    $("soundBtn").classList.toggle("hidden", !on);
    this.syncTouchChrome();
    if (on) this.dockHudChrome();
    else this.undockHudChrome();
  }

  syncTouchChrome(): void {
    const touch = document.getElementById("touch");
    if (!touch) return;
    const show = this.isTouchUi() && this.acceptsCombatInput() && !$("hud").classList.contains("hidden");
    const wasHidden = touch.classList.contains("hidden");
    touch.classList.toggle("hidden", !show);
    if (show && wasHidden) this.camPadStale = true;
    if (!show && !wasHidden) this.clearCombatInput();
  }

  /** 控件的位置和尺寸由样式决定，直接量；只在控件出现或屏幕尺寸变化后量一次。 */
  syncCameraPad(): void {
    const touch = this.isTouchUi();
    if (!this.camPadStale || (touch && document.getElementById("touch")?.classList.contains("hidden"))) return;
    this.camPadStale = false;
    const aim = $("aimStick").getBoundingClientRect();
    const buttons = [aim, $("coilBtn").getBoundingClientRect()];
    if (this.ultButton) buttons.push(this.ultButton.getBoundingClientRect());
    if (this.tailButton) buttons.push(this.tailButton.getBoundingClientRect());
    const strip = document.querySelector(".segstrip")?.getBoundingClientRect() ?? null;
    this.camPad = touch ? touchCameraPad(this.viewW, this.viewH, $("stick").getBoundingClientRect(), buttons, strip) : NO_PAD;
    if (touch && this.viewH > this.viewW) {
      // 边界处的蛇头也要避开血条和首领信息，不随临时提示反复移动。
      this.camPad.top = $("hud").getBoundingClientRect().top + Math.min(124, Math.round(this.viewH*.19));
    }
    this.arenaView.apron.visible = touch;
  }

  armOverlayClickSuppress(): void {
    this.suppressOverlayClick = true;
    if (this.suppressOverlayClickTimer) window.clearTimeout(this.suppressOverlayClickTimer);
    this.suppressOverlayClickTimer = window.setTimeout(() => {
      this.suppressOverlayClick = false;
      this.suppressOverlayClickTimer = 0;
    }, 450);
  }

  /** 只有主线断点能续局。永久战绩、解锁和独立的无尽存档都不改变这个入口。 */
  private campaignButton(point: Checkpoint | null, locked = false): string {
    const title = this.trial ? (point ? "继续试玩" : "全解锁出击") : point ? "继续主线" : "开始主线";
    const hint = this.trial ? "独立试玩 · 刷新即清空"
      : point ? '<span class="resume-pilot">' + SNAKES[point.run.char].name + " · </span>" + (point.stage === "wave" ? "波次 " + waveLabel(point.run.wave) : STAGES[point.stage])
      : waveLabel(0) + " · " + CHAPTERS[0].name;
    const restart = point && point.stage !== "victory" && !this.trial;
    return `<div class="campaign-actions${restart ? " can-restart" : ""}">
      <button class="start-btn" data-act="start" data-hot="1" ${locked ? "disabled" : ""}>
      <span class="launch-label">${locked ? "机体未解锁<small>请返回选择已解锁机体</small>" : title + "<small>" + hint + "</small>"}</span>
      <span class="asset-bar hidden" aria-hidden="true"><i></i><em></em></span>${bayIcon("arrow")}</button>
      ${restart ? `<button class="restart-btn" data-act="restartCampaign" aria-haspopup="dialog" ${locked ? "disabled" : ""}>${bayIcon("restart")}重新开始</button>` : ""}
    </div>`;
  }

  private restartCampaign(): void {
    const panel = document.querySelector<HTMLElement>(".menu-panel, .heat-modal");
    const button = panel?.querySelector<HTMLButtonElement>(".restart-btn");
    const pilot = this.save.data.char;
    if (!panel || !button || button.disabled || this.state !== "menu" || this.trial || this.range ||
        !this.engineReady || panel.dataset.preview !== pilot || !this.save.data.chars[pilot]) return;
    const restart = this.save.prepareCampaignRestart();
    if (!restart) { this.showMenu(); return; }
    openCampaignRestart(button, restart.point, pilot, () => {
      if (!button.isConnected || button.disabled || this.state !== "menu" ||
          panel.dataset.preview !== pilot || this.save.data.char !== pilot || !this.save.data.chars[pilot] ||
          !restart.discard()) return false;
      // 不触发本局结算，也不经过无尽切换。装配、协议和热度按新主线读取。
      this.dailyPending = null;
      this.evoOpen = false;
      this.startRun();
      return true;
    });
  }

  showMenu(): void {
    const returning = this.state === "menu" && !!bayPage($("overlay"));
    this.freshIntro = false;
    if (this.inspectHtml) this.hideInspect();
    this.clearDispatch();
    this.touchTutorial.close();
    this.cutin = null;
    this.hideCutinDom();
    this.skipBossCutin();
    this.assembly.abort();
    this.lvOpts = [];
    this.waveOpts = [];
    this.traitOffer = undefined;
    this.traitStation = null;
    this.repairPad = null;
    this.flight.skip();
    this.fusionShow = null;
    this.fusionBannerT = 0;
    document.getElementById("fusionBanner")?.classList.add("hidden");
    this.state = "menu";
    this.run = null;
    this.app.stage.visible = false;
    this.clearFieldThreats();
    this.enemies = [];
    this.altars = [];
    this.portals = [];
    this.pickups = [];
    this.evoOpen = false;
    this.showPlayChrome(false);
    this.hideMicroGuide();
    this.clearSettleScene();
    this.syncBgm();
    document.getElementById("crisisPulse")?.classList.add("hidden");
    document.getElementById("lowHpWarn")?.classList.add("hidden");
    document.getElementById("appleGuide")?.classList.add("hidden");
    $("restActions").classList.add("hidden");
    $("overlay").classList.remove("hidden", "play");
    $("overlay").classList.add("menu-hangar");
    $("overlay").style.backgroundImage = "";
    const st = this.save.data.stats;
    const point = this.save.resume(false);
    const endless = this.save.resume(true);
    const known = this.unlockedWeapons();
    const recipes = EVOS.filter(ev => ingredients(ev).every(id => known.includes(id))).length;
    const endlessOpen = !!endless || st.wins > 0 || st.bestWave >= 20;
    $("overlay").innerHTML = `<div class="panel menu-panel" data-resume-char="${point?.run.char || ""}">
      ${launchStage()}
      <div class="hangar-tools">
        <div class="bay-funds" title="蛇魂">${svgIcon("soul",21)}<span></span></div>
        <button data-act="ost" type="button" aria-haspopup="dialog" aria-label="OST 原声带">${bayIcon("ost")}OST</button>
        <button data-act="settings" type="button" aria-label="设置">${bayIcon("settings")}设置</button>
      </div>
      ${launchLogo()}
      <section class="menu-file" aria-label="机体档案">
        <div class="snake-summary" id="snakeSummary" aria-live="polite"></div>
        ${roster()}
      </section>
      <div class="menu-actions">
        ${bayShortcuts(this.save.data.chipUnread.length, this.archiveButton(true))}
        <div class="bay-protocol">${this.protocolBarHtml()}
          <div class="protocol-brief" id="protocolBrief">${protocolBriefOf(this.save.data.selectedProtocol)}</div>
        </div>
        <div class="save-actions">
          ${this.campaignButton(point)}
          ${this.trial ? '<button class="alt" data-act="exitTrial">退出试玩</button>' : ""}
        </div>
        <div class="launch-options">${this.heatCapsuleHtml()}<span class="launch-pilot"></span></div>
        <nav class="bay-nav" aria-label="远征整备">
          <button class="range-entry" data-act="range">${svgIcon("ctrl-radar")}武器测试场</button>
          <button class="research-entry" data-act="labTab" data-arg="weapons">${bayIcon("weapons")}武器研发<span>${this.save.data.weaponPoints} 点</span></button>
          <button data-act="meta">${bayIcon("meta")}进化树</button>
          ${this.archiveButton()}
          <button class="tail-entry" data-act="labTab" data-arg="tails">${bayIcon("tails")}近战研发<small>${point ? "下局 " : ""}${TAILS[this.save.data.equippedTail].name}</small></button>
          <button data-act="labTab" data-arg="chips">${bayIcon("chips")}芯片背包${this.save.data.chipUnread.length ? " · " + this.save.data.chipUnread.length : ""}</button>
          <button data-act="codex" aria-label="进化图鉴 · 基础武器 ${known.length}/${BASE_WEAPON_IDS.length} · 已开放配方 ${recipes}/${EVOS.length}">${bayIcon("codex")}进化图鉴<span class="arsenal-count" aria-hidden="true">${known.length}/${BASE_WEAPON_IDS.length} + ${recipes}/${EVOS.length}</span></button>
          <button class="daily-entry" data-act="daily"><img class="daily-medal-ico" alt="" src="${assetUrl("webp/medals/medal_daily.webp")}" width="18" height="18" />每日挑战</button>
          ${endlessOpen ? `<button class="endless-btn" data-act="endlessHome">${svgIcon("portal")}${endless ? "继续无尽 · " + (endless.run.wave - CAMPAIGN + 1) : "无尽远征"}</button>` : ""}
          ${developerModeEnabled() && !this.trial ? '<button class="trial-entry" data-act="trial">'+svgIcon("fuse",18)+'全解锁远征</button>' : ""}
          <button data-act="achs">${bayIcon("achs")}成就勋章</button>
        </nav>
      </div>
      <div class="menu-foot">
        <div class="sub menu-help desk-help">鼠标指向即射击　<kbd>WASD</kbd> 移动　<kbd>Shift</kbd> 加速　<kbd>F</kbd> 盘踞冲刺　<kbd>右键/E</kbd> 尾技　<kbd>Q</kbd> 大招</div>
        <div class="sub menu-help touch-help">左杆推到外圈加速。自动攻击可切换，右半屏滑动瞄准。<br>按住盘踞，拖动选方向，蓄满松手冲刺。点尾技出招，点按大招释放。</div>
        ${this.gloryBarHtml()}
        ${!this.trial && this.save.hasProgress ? '<button class="reset-save" data-act="newGame">重置全部存档</button>' : ""}
        <div class="stats"><span>远征 <b>${st.runs}</b></span><span>通关 <b>${st.wins}</b></span><span>最远 <b>${st.bestWave}</b></span><span>首领 <b>${st.bosses}</b></span><span>击杀 <b>${st.kills}</b></span></div>
      </div>
    </div>`;
    const hangar = document.querySelector<HTMLElement>(".menu-panel")!;
    if (returning) hangar.dataset.returning = "true";
    showMachine(hangar, this.save.data, this.save.data.char);
    if (returning) playBayMotion(hangar, [{opacity:.25}, {opacity:1}], 215);
    if (this.settings.battleText) {
      window.setTimeout(() => {
        if (!hangar.isConnected || this.state !== "menu" || document.hidden || !this.settings.battleText) return;
        const help = hangar.querySelector<HTMLElement>(this.isTouchUi() ? ".touch-help" : ".desk-help");
        if (!help?.offsetHeight || help.closest(".bay-sheet")) return;
        const original = help.innerHTML;
        const w = archiveOf(this.save.data).wave;
        const line = w >= 20 ? {speaker:"司机",text:"我去接下一班。靠窗的位子给你们留着。"}
          : w >= 15 ? {speaker:"调度台",text:"沿线各站都开了灯。谁能接下一段？"}
          : w >= 5 ? {speaker:"机务",text:"那块检修模块还在闪，我再读一遍。"}
          : this.dispatch.pick("hangar_idle");
        help.textContent = line.speaker + "　" + line.text;
        window.setTimeout(() => { if (help.isConnected) help.innerHTML = original; }, 4400);
      }, 30000);
    }
    this.syncAssetBar();
  }

  showMeta(tab: LabTab = "tree", selected?: string, unlockedNow = false): void {
    if (this.inspectHtml) this.hideInspect();
    const overlay = $("overlay");
    if (overlay.querySelector<HTMLElement>(".lab-panel")?.dataset.tab !== tab) this.chipTarget = null;
    this.state = "menu";
    this.evoOpen = true;
    this.audio.playBgm("S01");
    const panel = renderLab(overlay, this.save.data, tab, this.chipTarget, selected, unlockedNow);
    if (tab === "weapons") this.paintShopIcons();
    if (tab === "tails" && unlockedNow) {
      // 双击研发不能顺带替换出战中的尾武。
      const equip = panel.querySelector<HTMLButtonElement>('[data-act="equipTail"]');
      if (equip) {
        equip.disabled = true;
        window.setTimeout(() => { equip.disabled = false; }, 400);
      }
    }
    if (selected && (tab === "weapons" || tab === "tails")) {
      // 窄屏的详情排在清单上方，选择靠下的型号后把详情带回可视区。
      const preview = panel.querySelector<HTMLElement>(".wl-preview,.tail-design")!;
      const header = panel.querySelector<HTMLElement>(".evo-sticky")!;
      if (preview.getBoundingClientRect().top < header.getBoundingClientRect().bottom) panel.scrollTop = 0;
      // 双击解锁时，第二击不能意外跳转到刚替换上的测试场按钮。
      const test = preview.querySelector<HTMLButtonElement>('[data-act="testWeapon"]');
      if (unlockedNow && test) {
        test.disabled = true;
        window.setTimeout(() => { test.disabled = false; }, 400);
      }
    }
  }

  showCodex(selected?: string): void {
    this.evoOpen = !this.run;
    if (this.state === "menu") this.audio.playBgm("S01");
    if (this.state === "menu" && !this.run) {
      const body = codexContent(this, this.codexTab, FOE_SKIN);
      renderBayPage($("overlay"), this.save.data, "codex", body).dataset.indexTab = this.codexTab;
    } else $("overlay").innerHTML = codexPage(this, this.codexTab, FOE_SKIN);
    this.paintShopIcons();
    selectCodexEntry(selected);
  }

  openLevelUp(): void {
    if (!this.run) return;
    this.clearDispatch();
    this.state = "ui";
    this.lvOpts = this.rollLevelOpts(3 + this.save.meta("choice"));
    this.paintLevelUp();
  }

  rerollPrice(): number {
    const R = this.run!;
    return R.rerolls > 0 ? 0 : DRAFT.rerollPrice + DRAFT.rerollStep * (R.paidRerolls ?? 0);
  }

  paintLevelUp(): void {
    const R = this.run!;
    const opts = this.lvOpts;
    const cost = this.rerollPrice();
    const reroll = cost ? `重抽 · ${cost} 金币` : `免费重抽 × ${R.rerolls}`;
    const luck = this.save.meta("luck");
    const odds = cardOdds(luck,false,R.perks.luck,R.wave);
    const sub = `幸运 +${luckBonus(luck,R.perks.luck,R.wave)}% · 单卡史诗及以上 ${highChance(odds)}%<span class="desk-key"> · 按 1 至 ${opts.length} 选择</span>`;
    $("overlay").classList.remove("hidden", "play");
    this.syncTouchChrome();
    $("overlay").innerHTML = `<div class="panel lv-panel forge-panel xp-reward">
      <h2>升级</h2><div class="sub">${sub}</div>
      <div class="cards">${opts.map((o, i) => this.levelCardHtml(o, i)).join("")}</div>
      <div class="lv-tools">
        <span class="forge-gold">持有 ${R.gold} 金币</span>
        ${opts.length ? `<button type="button" class="btn ghost" data-act="lvReroll" ${R.gold < cost ? "disabled" : ""}>${reroll}</button>` : ""}
        <button type="button" class="btn ghost" data-act="lvSkip">跳过 · +${this.skipGold()} 金币</button>
      </div></div>`;
    this.paintShopIcons();
  }

  levelCardHtml(o: RewardCard, i: number, action = "lv"): string {
    if (o.k !== "wup") {
      if (o.stat !== "ultpower" || !this.run) return bonusHtml(o, i, action);
      const { char, perks } = this.run, rank = perks.ultpower || 0;
      const next = Math.min(OVERCHARGE.max, rank + o.amount);
      const unit = char === "midas" ? "%" : "";
      const label = char === "midas" ? "首领伤害" : char === "ember" || char === "volt" ? "每击伤害" : "基础伤害";
      const boost = this.talent("ultBoost");
      const step = `${label} ${ultPower(char, rank, boost)}${unit} → ${ultPower(char, next, boost)}${unit}`;
      return bonusHtml(o, i, action, { name:SNAKES[char].ultName, step });
    }
    const tier = RARITY[o.tier];
    const weapon = WEAPONS[o.weaponId];
    const symbol = { orbit: "orbit", bombLoad: "ammo", flightSpeed: "dashInv", chillRate: "chill", damage: "thunder", rate: "rapid", range: "eagle", area: "blast", special: "ultpower", variant: "multi", focus: "crit" }[o.stat];
    const next = weaponLevel(o.lv + 1);
    const targets = this.run?.segs.filter(s=>s.weaponId===o.weaponId && !s.trial) ?? [];
    const match = targets.find(s=>String(s.id)===o.id && (targets.length>1 || s.grade===3));
    const label = match ? RARITY[match.grade??0].name+" · 单件" : "单件强化";
    const effect = o.stat === "variant" ? variantName(o.weaponId) : upgradeEffect(o);
    const step = next >= FUSION_LEVEL
      ? "已满级 · 可用于合体" : `合体 Lv${FUSION_LEVEL} · 还差 ${FUSION_LEVEL - next} 级`;
    return `<div class="card lv-card forge-card" data-act="${action}" data-arg="${i}" data-hot="${i + 1}" data-key="${o.key}" style="--tier:${tier.color}">
      <span class="hotkey-cap">${i + 1}</span>
      <span class="lv-cat">${o.stat === "variant" ? variantRank(o.tier+1)+"变种" : tier.name+(o.stat === "special" ? "专属" : "")}</span>
      <canvas class="shop-ico lv-thumb" data-weapon="${o.weaponId}" width="108" height="108"></canvas>
      <div class="forge-name">${label} <span>Lv${o.lv} → ${next}</span></div>
      <div class="nm weapon-effect">${perkIcon(symbol, 22)}<span>${weapon.name} · ${effect}</span></div><div class="ds">${o.desc}</div>
      <div class="forge-step">${match && targets.length>1 ? "第 "+this.run!.segs.indexOf(match)+" 节 · " : ""}${step}</div></div>`;
  }

  finishLevelPick(): void {
    if (this.run) this.run.pendingLv = Math.max(0, this.run.pendingLv - 1);
    this.lvOpts = [];
    if (this.run && this.run.pendingLv > 0) this.openLevelUp();
    else if (this.run?.reward?.pocketReturn) this.finishWaveReward();
    else {
      this.state = "play";
      $("overlay").classList.add("hidden");
    }
  }

  skipGold(): number {
    return DRAFT.skipGold + Math.floor((this.run?.wave || 0) / WAVES_PER_CH);
  }

  rollLevelOpts(n: number): RewardCard[] {
    const r = this.run!;
    return rollRewards(r.segs, r.perks, this.save.meta("luck"), n, false, this.runRng,r.wave,!!r.campaignCurve);
  }

  addPerk(id: string): void {
    if (!this.run) return;
    if (id === "ultpower" && this.run.perks[id] >= OVERCHARGE.max) return;
    if (id === "scholar" && this.run.perks[id] >= SCHOLAR_CAP) return;
    this.run.perks[id] = (this.run.perks[id] || 0) + 1;
    if (id === "tough") {
      this.run.segs[0].maxHp += 10;
      this.run.segs[0].hp += 10;
    }
    if (id === "nine") {
      this.run.segs[0].maxHp += 30;
      this.run.segs[0].hp = this.run.segs[0].maxHp;
    }
    if (id === "slot") this.addNormal();
  }

  showShop(): void {
    if (!this.run || this.state === "ui") return;
    this.clearDispatch();
    this.shopSel = -1;
    this.shopView = "home";
    this.state = "ui";
    this.hideMicroGuide();
    this.renderShop();
  }

  private mountUnit(id: SupportId): boolean {
    const unit = this.obtainMount();
    if (!unit) return false;
    unit.kind = "support";
    unit.support = id;
    unit.supportLevel = this.save.data.supportLevels[id] ?? 1;
    unit.cd = 2;
    return true;
  }

  private awardSupplyDrop(): void {
    const r = this.run!;
    // 空投不强拆玩家的重甲，更不能覆盖武器。满载时把装备折为额外金币。
    if (!hasFreeMount(this)) {
      r.gold += 12;
      r.goldEarned += 12;
      this.showBanner("空投 · 武器箱与金币 · 满载额外 +12 金币");
      return;
    }
    const items = SUPPORT_IDS.filter(id => this.save.data.stats.bestWave >= SUPPORT[id].wave && !r.segs.some(s => s.support === id));
    const id = items[Math.floor(this.runRng()*items.length)];
    if (id) {
      if (!this.mountUnit(id)) return;
      this.showBanner("空投已装配 · " + SUPPORT[id].name + " + 武器箱与金币");
    } else {
      const s = this.obtainMount();
      if (!s) return;
      const hp = heavyMaxHp(r.wave) + (s.bodyDefense?.hp ?? 0);
      Object.assign(s, {kind:"heavy", hp, maxHp:hp, armor:SEG.heavy.armor, radius:SEG.heavy.radius, ...bodyCell(true, s.bodyDefense?.shield)});
      this.showBanner("空投已装配 · 重甲护卫 + 武器箱与金币");
    }
    this.syncBody();
  }

  installUnit(key: string, upgrade: boolean | "expand" = false): void {
    const r = this.run;
    if (!r || !this.inSupply()) return;
    const card=onSale(r,this.save.data,"support",key);
    if (!card) return;
    const offer = unitOffer(r.segs, key, this.save.data.stats.bestWave, this.save.data.supportLevels);
    if (!offer || offer.owned !== !!upgrade || (upgrade === "expand" ? !offer.expandable : offer.full)) return;
    const { id, index, level, price } = offer;
    const limit = this.dailyMods().shopBuyLimit;
    if (limit > 0 && r.shopBuys >= limit) return stationAlert("已达购买上限", `本次挑战最多可购买 ${limit} 件装备。`);
    if (!upgrade && !this.canMountBody()) return stationAlert("蛇节已满", "拾取零件长出新节，或拆卸辅助装备、卖出主武器腾出位置。");
    if (r.gold < price) return stationAlert("金币不足", `${upgrade ? "升级" : "购买"}${SUPPORT[id].name}还差 ${price - r.gold} 金币。`);
    this.snapshotShop();
    if (upgrade === "expand") r.segs[index].medicTwin = true;
    else if (upgrade) r.segs[index].supportLevel = level + 1;
    else if (!this.mountUnit(id)) return;
    card.sold = true;
    r.gold -= price;
    r.shopBuys++;
    this.syncBody();
    this.audio.fuse();
    this.renderShop();
  }

  private removeUnit(key: string, confirm: boolean): void {
    const r = this.run;
    if (!r || this.shopView !== "bench" || this.state !== "ui" || this.phase !== "rest" || overlayHidden() || r.segs[this.shopSel]?.support !== key) return;
    const s = r.segs.find(slot => slot.support === key);
    if (!s?.support) return;
    if (!confirm) {
      stationAlert("拆卸" + SUPPORT[s.support].name, "拆卸后恢复普通节，不返还金币，本局升级清空。可撤销上一步。", { detach: s.support });
      return;
    }
    if (!document.querySelector(`.station-alert[open] [data-act="detachUnit"][data-arg="${s.support}"]`)) return;
    this.snapshotShop();
    this.shopSel = -1;
    s.kind = "normal";
    delete s.support;
    delete s.supportLevel;
    delete s.medicTwin;
    s.paralyzed = false;
    s.hp = Math.max(1, s.hp);
    s.cd = 0.4;
    this.syncBody();
    this.renderShop();
  }

  renderShop(): void {
    this.signals.sync(this);
    const R = this.run!;
    const prevScroll = document.querySelector(".shop-body")?.scrollTop ?? 0;
    const presetsOpen = document.querySelector<HTMLDetailsElement>(".preset-details")?.open;
    if (this.shopView === "home") this.ensureShopOffers();
    const transmission = this.briefStation();
    this.savePoint("shop");
    this.hideInspect(false);
    $("overlay").classList.remove("hidden", "play", "settle-scene", "settle-win", "settle-lose");
    $("overlay").innerHTML = stationHtml(this, this.shopView, transmission);
    if (this.shopView === "bench") {
      paintFormation(this);
      this.bindShopDrag();
      if (presetsOpen) document.querySelector<HTMLDetailsElement>(".preset-details")!.open = true;
    }
    this.paintShopIcons();
    document.querySelector(".shop-body")!.scrollTop = prevScroll;
  }

  synergyKind(i: number): "superconduct" | "detonate" | "overload" | "" {
    const R = this.run!;
    const s = R.segs[i];
    if (!s.weaponId) return "";
    const mods = computeSynergy(i, s.weaponId, R.segs[i - 1]?.weaponId || null, R.segs[i + 1]?.weaponId || null);
    if (mods.superconduct) return "superconduct";
    if (mods.detonate) return "detonate";
    if (mods.overload) return "overload";
    return "";
  }

  drawAsset(
    ctx: CanvasRenderingContext2D,
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    fallback: () => HTMLCanvasElement,
  ): void {
    const img = this.registry.image(key);
    if (img) ctx.drawImage(img, x, y, w, h);
    else ctx.drawImage(fallback(), x, y, w, h);
  }

  paintShopIcons(): void {
    document.querySelectorAll<HTMLCanvasElement>("canvas.shop-ico").forEach((cv) => {
      const ctx = cv.getContext("2d")!;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const weapon = cv.dataset.weapon as WeaponId | "";
      const kind = cv.dataset.kind;
      const unit = cv.dataset.unit as SupportId | undefined;
      if (unit && Object.hasOwn(SUPPORT, unit)) ctx.drawImage(supportArt(unit), 0, 0, cv.width, cv.height);
      else if (kind === "head" && this.run) this.drawAsset(ctx, `heads/${this.run.char}`, 0, 0, cv.width, cv.height, () => drawHead(this.run!.char));
      else if (weapon) paintWeaponArt(ctx, weapon);
      else if (kind === "heavy") this.drawAsset(ctx, "hulls/heavy", 0, 0, cv.width, cv.height, () => drawHull("heavy"));
      else this.drawAsset(ctx, "hulls/normal", 0, 0, cv.width, cv.height, () => drawHull("normal"));
    });
  }

  bindShopDrag(): void {
    const root = document.getElementById("shopSegs");
    if (!root) return;
    root.querySelectorAll<HTMLElement>(".shop-seg[data-idx]").forEach((el) => {
      el.addEventListener("dragstart", e => {
        this.dragFrom = Number(el.dataset.idx);
        e.dataTransfer?.setData("text/plain", String(this.dragFrom));
      });
      el.addEventListener("dragover", e => {
        if (this.dragFrom < 1 || this.dragFrom === Number(el.dataset.idx)) return;
        e.preventDefault();
        el.classList.add("target");
      });
      el.addEventListener("dragleave", () => el.classList.remove("target"));
      el.addEventListener("dragend", () => { this.dragFrom = -1; });
      el.addEventListener("drop", e => {
        e.preventDefault();
        this.swapSegs(this.dragFrom, Number(el.dataset.idx));
        this.dragFrom = -1;
      });
    });
  }

  swapSegs(a: number, b: number): void {
    if (!this.run || a < 1 || b < 1 || a === b || !this.run.segs[a] || !this.run.segs[b]) return;
    this.snapshotShop();
    const segs = this.run.segs;
    const tmp = segs[a];
    segs[a] = segs[b];
    segs[b] = tmp;
    this.syncBody();
    this.shopSel = -1;
    this.renderShop();
  }

  showVictory(resumed = false): void {
    this.state = "ui";
    this.clearDispatch();
    if (!resumed) this.save.data.stats.wins++;
    if (this.recordsEnabled()) {
      const a = archiveOf(this.save.data);
      clearMilestone(a, CAMPAIGN);
      register(a, "story11", true);
    }
    const ending = this.settings.battleText && this.run && !this.run.daily ? this.story(this.dispatch.victory(this.run.char)) : "";
    this.savePoint("victory");
    this.save.persist();
    $("overlay").classList.remove("hidden");
    $("overlay").innerHTML = `<div class="panel line-win"><h1>远征胜利</h1><div class="sub">四位首领已被击败。</div>
      ${ending}
      ${this.recordsEnabled() ? this.archiveButton() : ""}
      <button data-act="settle">结算远征</button><button class="gold" data-act="endless">进入无尽模式</button></div>`;
  }

  runEnd(win: boolean): void {
    if (!this.run || this.run.settled) return;
    const lost = this.state === "dying";
    this.clearDispatch();
    this.run.settled = true;
    if (!this.run.daily) this.save.finishRun(this.run.endless);
    const winNow = win || !!this.run.campaignCleared;
    const clearBonus = campaignClearBonus({
      campaignCleared: !!this.run.campaignCleared,
      endless: this.run.endless,
      endlessWaves: this.run.endlessCleared,
      claimedCampaign: !!this.run.claimedCampaign,
      claimedEndless: false,
    }, winNow);
    if (clearBonus) this.run.claimedCampaign = true;
    const baseSouls = waveSoulBase(this.run.wavesCleared, this.run.endlessCleared) + this.run.bosses * 30 + Math.floor(this.run.kills / 40) + clearBonus + this.run.endlessCleared * 10;
    win = winNow;
    // 先按原有热度和灵魂收割规则取整，确保相同战绩的实得奖励正好翻倍。
    const adjusted = Math.round(baseSouls * (1 + 0.2 * this.save.meta("soul")) * heatMods(this.run.heat).soulMul);
    let souls = adjusted * SOUL_REWARD_MULTIPLIER;
    if (win) this.save.data.heatMax = Math.max(this.save.data.heatMax, Math.min(10, this.run.heat + 1));
    if (win) this.save.data.stats.bestHeatClear = Math.max(this.save.data.stats.bestHeatClear, this.run.heat);
    const grade = gradeRun({
      wavesCleared: this.run.wavesCleared,
      flawlessWaves: this.run.flawlessWaves,
      maxCombo: this.run.maxCombo,
      heat: this.run.heat,
      win,
    });
    const rankScore = { S: 3, A: 2, B: 1, "": 0 } as const;
    this.lastRank = grade;
    this.lastWin = win;
    this.lastChar = this.run.char;
    if (rankScore[grade] > rankScore[this.save.data.bestRank || ""]) this.save.data.bestRank = grade;
    if (win && this.run.heat >= 10) this.save.data.gloryHeat10 = true;
    if ((this.run.endless && this.run.wave >= 25) || this.save.data.stats.endlessBest >= 25) this.save.data.gloryEndless = true;
    const dps = this.run.runT > 0.5 ? this.run.dmgAcc / this.run.runT : 0;
    if (!this.run.legacyDamage) {
      const stats = this.save.data.stats;
      stats.bestEffectiveDps = Math.max(stats.bestEffectiveDps ?? 0, dps);
    }
    this.save.data.stats.endlessBest = Math.max(this.save.data.stats.endlessBest, this.run.endless ? this.run.wave : this.save.data.stats.endlessBest);
    if (this.run.daily) {
      const rec = applyDailyRecord(this.save.data.daily, this.run.dailyDate || utc8DateKey(), this.run.wavesCleared, Math.floor(this.run.challengeScore || 0), this.run.runT);
      this.save.data.daily = rec.save;
      this.dailyRefresh = rec.refreshed;
      this.dailyFirstClear = rec.firstClear;
      if (rec.firstClear) souls += DAILY_RULES.firstClearSouls;
    }
    this.save.data.souls += souls;
    this.save.data.stats.endless = Math.max(this.save.data.stats.endless, this.run.endlessCleared);
    this.tickAchievements(win);
    this.save.persist();
    this.state = "ui";
    this.showPlayChrome(false);
    this.hideMicroGuide();
    this.applySettleScene(win);
    $("overlay").classList.remove("hidden");
    $("overlay").innerHTML = `<div class="panel evo-panel settle-panel"><div class="evo-sticky"><h2>${win ? "远征胜利" : "远征结束"}</h2><button class="alt evo-back" data-act="menu">返回<span class="kbd-hint">（Esc）</span></button></div>
      <div class="settle-grid">
        <div class="settle-col settle-col-left">
          <div class="settle-hero"><img class="settle-banner" alt="${win ? "凯旋" : "失联"}" src="${assetUrl(win ? "bg/victory_banner.webp" : "bg/defeat_banner.webp")}" /></div>
          ${this.rankBannerHtml()}
          ${lost && this.settings.battleText ? this.logLines([this.dispatch.pick(`defeat_${this.run.char}`), this.dispatch.pick("lost")]) : ""}
          ${!this.trial && this.save.data.weaponPoints ? `<button class="settle-research" data-act="labTab" data-arg="weapons">武器研发 · ${this.save.data.weaponPoints} 武器点 ›</button>` : ""}
          ${this.run.daily ? `<div class="daily-settle"><img class="daily-medal" alt="每日挑战" src="${assetUrl("webp/medals/medal_daily.webp")}" /><span class="daily-badge">今日挑战</span>${this.dailyRefresh ? `<span class="daily-best">刷新今日最佳</span>` : ""}${this.dailyFirstClear ? `<span class="daily-best">每日首波奖励 +${DAILY_RULES.firstClearSouls} 蛇魂</span>` : ""}</div>` : ""}
          <div class="souls" style="font-size:32px">+${souls} 蛇魂</div>
          <div class="stats"><span>波次 ${this.run.wavesCleared}</span><span>击杀 ${this.run.kills}</span><span>金币 ${this.run.goldEarned}</span><span>赏金 ${this.run.bountyWins}</span><span>擦弹 ${this.run.grazeCount}</span><span>无尽最高 ${this.save.data.stats.endlessBest}</span><span>最高有效 DPS ${Math.round(this.save.data.stats.bestEffectiveDps ?? 0)}</span><span>通关Heat ${this.save.data.stats.bestHeatClear}</span></div>
        </div>
        <div class="settle-col settle-col-right">
          ${this.settleRecapHtml()}
          ${this.settleAnalyticsHtml()}
          ${this.settleBuildHtml()}
          ${this.dpsReportHtml()}
        </div>
      </div>
      <div class="settle-actions"><button data-act="meta">进化树</button><button class="gold" data-act="retrySame">同蛇再来一局<span class="hotkey-cap inline">Enter</span></button><button class="alt" data-act="repairRule" aria-haspopup="dialog">查看修复规则</button><button class="alt copy-report" data-act="copyReport" id="copyReportBtn">复制战报</button><button class="alt" data-act="menu">返回机库</button></div></div>`;
    this.lastReportText = this.buildBattleReport();
    this.syncBgm();
  }

  settleBuildHtml(): string {
    if (!this.run) return "";
    const summary = settleBuildSummary({
      char: this.run.char,
      weaponIds: this.run.segs.map((s) => s.weaponId),
      chips: this.run.chips,
      maxCombo: this.run.maxCombo,
      partsBroken: this.run.partsBroken,
    });
    const bonds = summary.bonds.length
      ? summary.bonds.map((b) => `<span class="syn-chip on settle-bond">${b.label}</span>`).join("")
      : `<span class="sub">未激活羁绊</span>`;
    const chips = this.run.chips.length
      ? this.run.chips.map((id) => `<span class="chip-badge" title="${CHIPS[id].name}">${chipIcon(id, 22)}</span>`).join("")
      : `<span class="sub">无芯片</span>`;
    return `<div class="settle-build">
      <h3>本局构筑速览</h3>
      <div class="settle-build-row"><span class="settle-snake">${snakeIcon(this.run.char, 16)} ${summary.snakeName}</span>${bonds}</div>
      <div class="settle-build-row"><span>芯片 ${summary.chipCount}</span>${chips}</div>
      <div class="settle-build-row"><span>最高 Combo ${summary.maxCombo}</span><span>破部位 ${summary.partsBroken}</span></div>
      <div class="settle-build-row"><span>赏金合约 ${this.run.bountyWins}</span><span>赏金币 ${this.run.bountyGold}</span><span>赏金蛇魂 ${this.run.bountySouls}</span><span>擦弹 ${this.run.grazeCount}</span></div>
    </div>`;
  }

  retrySameSnake(): void {
    if (!this.guardAction()) return;
    this.releaseAction();
    if (this.lastDaily) {
      this.startDailyRun();
      return;
    }
    const char = this.run?.char || this.lastChar || this.save.data.char;
    this.save.data.char = char;
    this.save.persist();
    if (this.run?.endless) this.startEndlessHome();
    else this.startRun();
  }

  togglePause(): void {
    if (this.state === "play") {
      this.state = "pause";
      this.pausedByHide = false;
      this.clearCombatInput();
      this.abandonConfirm = resetAbandonConfirm();
      this.renderPause();
      this.syncBgm();
    } else if (this.state === "pause") {
      this.state = "play";
      this.pausedByHide = false;
      this.abandonConfirm = resetAbandonConfirm();
      $("overlay").classList.add("hidden");
      this.syncTouchChrome();
      this.syncBgm();
    }
  }

  renderPause(): void {
    this.clearDispatch();
    $("overlay").classList.remove("hidden", "settle-scene", "settle-win", "settle-lose");
    const scroll = document.querySelector(".pause-scroll")?.scrollTop || 0;
    const expanded = [...document.querySelectorAll(".pause-panel details")].map(d=>d.hasAttribute("open"));
    $("overlay").innerHTML = `<div class="panel pause-panel">
      ${pauseHeader(this)}
      <div class="pause-scroll">
        ${pauseBuild(this)}
        <div class="pause-extra">
          ${this.archiveButton()}
          ${this.settings.battleText && this.recent.length ? `<details class="pause-log"><summary>九号线 · 最近通讯（${this.recent.length}）</summary>${dispatchHtml(this.recent)}</details>` : ""}
          <details><summary>操作说明</summary>${this.ctrlHelpHtml()}</details>
        </div>
      </div>
      <div class="pause-actions">
        <button data-act="resume">继续<span class="kbd-hint"> (Esc)</span></button>
        <button class="alt" data-act="settings">设置</button>
        <button class="alt" data-act="codex">图鉴</button>
        <button class="abandon-btn ${this.abandonConfirm.armed ? "armed" : ""}" data-act="abandon">${abandonButtonLabel(this.abandonConfirm.armed)}</button>
      </div>
    </div>`;
    document.querySelectorAll<HTMLDetailsElement>(".pause-panel details").forEach((d,i)=>{if(expanded[i])d.open=true;});
    document.querySelector(".pause-scroll")!.scrollTop=scroll;
  }

  private setDamageView(open:boolean): void {
    if (!this.run || this.state!=="pause") return;
    const overlay=$("overlay");
    const panel=overlay.querySelector<HTMLElement>(".pause-panel");
    const stats=overlay.querySelector(".damage-panel");
    if (!panel || open===!!stats) return;
    this.hideInspect();
    if (open) {
      // 保留背包的滚动位置和展开项。切页时解除放弃确认，防止计时结束抢回焦点。
      if (this.abandonConfirm.armed) {
        this.abandonConfirm=resetAbandonConfirm();
        const abandon=panel.querySelector(".abandon-btn")!;
        abandon.classList.remove("armed");
        abandon.textContent=abandonButtonLabel(false);
      }
      panel.classList.add("hidden");
      overlay.insertAdjacentHTML("beforeend",pauseDamage(this));
    } else {
      stats?.remove();
      panel.classList.remove("hidden");
    }
    overlay.querySelector<HTMLButtonElement>(open ? '[data-act="damageBack"]' : '[data-act="damageStats"]')?.focus({preventScroll:true});
  }

  tickAbandonTimer(dt: number): void {
    if (!this.abandonConfirm.armed) return;
    const next = tickAbandonConfirm(this.abandonConfirm, dt);
    const expired = this.abandonConfirm.armed && !next.armed;
    this.abandonConfirm = next;
    if (expired && this.state === "pause") this.renderPause();
  }

  onAct(act: string, arg: string): void {
    if (this.flight.active || this.assembly.active || this.touchTutorial.active) return;
    if (this.state === "menu" && document.querySelector(".bay-sheet.leaving, .restart-dialog[open]")) return;
    if (!this.engineReady && ENGINE_ACTS.has(act)) {
      this.queuedAct = { act, arg };
      return;
    }
    // 补给按牌面逐张校验并同步售罄，不能用全局冷却吞掉另一张卡的快速点击。
    const gated = act === "waveReward" || act === "pickTrait" || act === "lv" || act === "lvReroll" || act === "lvSkip" || act === "copyReport" || act === "repair";
    // 点选替换件后可立即点槽位，同一芯片的连击才需要过滤。
    if (act === "equipChip") {
      const time = performance.now();
      if (this.lastChipTap?.id === arg && time - this.lastChipTap.time < R14_TOAST.gateMs) return;
      this.lastChipTap = { id: arg, time };
    } else this.lastChipTap = undefined;
    if (gated && !this.guardAction()) return;
    try {
      const menu = this.state === "menu" ? document.querySelector<HTMLElement>(".menu-panel") : null;
      this.audio.interact(act);
      this.dispatchAct(act, arg);
      if (menu && !menu.isConnected) enterBayPage($("overlay"), menu);
    } finally {
      if (gated) this.releaseAction();
    }
  }

  dispatchAct(act: string, arg: string): void {
    if (act === "bayGroup" || act === "bayClose") {
      const panel = document.querySelector<HTMLElement>(".menu-panel");
      if (!panel || this.state !== "menu") return;
      if (act === "bayClose") closeBaySheet(panel);
      else {
        this.queuedAct = null;
        openBaySheet(panel, arg);
      }
      return;
    }
    if (act === "archive") {
      this.showArchive();
      return;
    }
    if (act === "ost") {
      if (this.state === "menu" && document.querySelector(".menu-panel")) showOst(this.audio);
      return;
    }
    if (act==="damageStats" || act==="damageBack") {
      this.setDamageView(act==="damageStats");
      return;
    }
    if (act === "trial" || act === "exitTrial") {
      if (this.trial && act==="exitTrial") location.replace(trialUrl(false));
      else if (!this.trial && act==="trial" && developerModeEnabled() && this.state==="menu" && document.querySelector(".menu-panel")) {
        location.assign(trialUrl(true));
      }
      return;
    }
    if (act === "range") {
      if (this.state === "menu" && document.querySelector(".menu-panel")) location.assign(rangeUrl(true));
      return;
    }
    if (act === "char" || act === "unlockSnake") {
      const id = arg as SnakeId;
      const panel = document.querySelector<HTMLElement>(".menu-panel");
      if (!SNAKE_IDS.includes(id) || !panel || this.state !== "menu") return;
      const data = this.save.data;
      // 渲染器尚在初始化时，不能把上一次点击排队的出击带到另一台机体。
      if (this.queuedAct?.act === "start" || this.queuedAct?.act === "restartCampaign" || this.queuedAct?.act === "endlessHome") this.queuedAct = null;
      if (act === "unlockSnake") {
        if (panel.dataset.preview !== id || data.chars[id] || missingSignature(data, id) || data.souls < SNAKES[id].cost) return;
        data.souls -= SNAKES[id].cost;
        data.chars[id] = true;
      }
      if (data.chars[id] && data.char !== id) {
        data.char = id;
        this.save.persist();
      }
      this.audio.selectSnake(id);
      if (act === "unlockSnake") this.showMenu();
      else showMachine(panel, data, id);
      this.audio.playBgm("S01");
    } else if (act === "restartCampaign") {
      this.restartCampaign();
    } else if ((act === "start" || act === "endlessHome") && this.state === "menu") {
      const panel = document.querySelector<HTMLElement>(act === "start" ? ".menu-panel, .heat-modal" : ".menu-panel");
      const data = this.save.data;
      if (panel?.dataset.preview !== data.char || !data.chars[data.char]) return;
      this.evoOpen = false;
      this.chooseExpedition(act === "endlessHome");
    } else if (act === "playSlot" && this.state === "menu" && document.querySelector(".switch-panel")) {
      this.playSlot(arg === "endless");
    }
    else if (act === "newGame" && !this.trial && this.state === "menu" && document.querySelector(".menu-panel")) {
      $("overlay").innerHTML = `<div class="panel reset-panel" role="alertdialog" aria-labelledby="reset-title">
        <h2 id="reset-title">重置全部存档？</h2>
        <div class="sub">本机的远征进度、角色、进化、武器解锁、背包、工坊和成就都会清空，且无法撤销。音量和操作设置会保留。</div>
        <button class="alt" data-act="menu">取消</button>
        <button data-act="confirmNew">清空存档并开始</button>
        <div role="status"></div></div>`;
      document.querySelector<HTMLButtonElement>(".reset-panel .alt")?.focus();
    } else if (act === "confirmNew" && !this.trial && this.state === "menu" && document.querySelector(".reset-panel #reset-title")) {
      if (!this.save.resetProgress()) {
        document.querySelector(".reset-panel [role=status]")!.textContent = "浏览器无法写入存档，请检查本地存储权限。";
        return;
      }
      this.dailyPending = null;
      this.achToast = null;
      this.touchTutorial.forget();
      this.startRun();
    }
    else if (act === "protocol") this.pickProtocol(arg);
    else if (act === "daily") this.showDailyModal();
    else if (act === "dailyStart") this.startDailyRun();
    else if (act === "inspectOffer") this.showInspect("offer", arg);
    else if (act === "inspectW") this.showInspect("weapon", arg);
    else if (act === "inspectC") this.showInspect("chip", arg);
    else if (act === "chipFuseOpen" || act === "chipMaterial" || act === "chipFuseConfirm") handleChipFusion(this,act,arg);
    else if (act === "inspectPause") this.showInspect("pause", arg);
    else if (act === "inspectSeg") this.showInspect("seg", arg);
    else if (act === "inspectClose") this.hideInspect(true);
    else if (act === "meta" && document.querySelector(".menu-panel,.settle-panel")) this.showMeta();
    else if (act === "labTab" && Object.hasOwn(LAB_TABS, arg) && !this.range &&
      ((this.state === "menu" && document.querySelector(".menu-panel,.lab-panel,.codex-panel")) ||
       (arg === "weapons" && this.run?.settled && document.querySelector(".settle-panel")))) {
      if (document.querySelector<HTMLElement>(".lab-panel")?.dataset.tab !== arg) this.showMeta(arg as LabTab);
    } else if (["viewWeapon","researchWeapon","testWeapon"].includes(act) && this.state === "menu" &&
      !this.range && (!this.run || this.run.settled) && document.querySelector(".lab-panel .weapon-lab")) {
      const id = arg as WeaponId;
      if (act === "viewWeapon") return this.showMeta("weapons", id);
      const current = document.querySelector<HTMLButtonElement>(".wl-preview button");
      if (current?.dataset.act !== act || current.dataset.arg !== id || current.disabled) return;
      if (act === "testWeapon") {
        if (arsenalFor(this.save.data).includes(id)) location.assign(rangeUrl(true,id));
        return;
      }
      const result = this.save.unlockWeapon(id);
      if (result === "unsaved") {
        current.textContent = "保存失败，未扣点 · 重试";
        return;
      }
      if (result === "unlocked") {
        this.audio.confirm();
        this.showMeta("weapons", id, true);
      }
    } else if ((act === "viewTail" || act === "researchTail" || act === "equipTail") && this.state === "menu" &&
      !this.range && (!this.run || this.run.settled) && document.querySelector(".lab-panel .tail-lab")) {
      if (act !== "viewTail") {
        const current = document.querySelector<HTMLButtonElement>(".tail-design button");
        if (current?.dataset.act !== act || current.dataset.arg !== arg || current.disabled) return;
        const result = this.save.changeTail(act, arg);
        if (result === "unsaved") {
          current.textContent = "保存失败 · 重试";
          return;
        }
        if (result !== "saved") return;
        this.audio.confirm();
      }
      this.showMeta("tails", arg, act === "researchTail");
    } else if ((act === "equipChip" || act === "cancelSwap") && this.state === "menu" && document.querySelector(".lab-panel .chip-kit")) {
      if (act === "cancelSwap") this.chipTarget = null;
      else {
        const kit = permanentKit(this.save.data);
        const result = switchChip(kit, arg, this.chipTarget);
        if (result === "invalid") return;
        this.chipTarget = result === "choose" ? arg as ChipId : null;
        if (result === "applied") {
          saveKit(this.save.data, kit);
          this.save.persist();
          this.audio.confirm();
        }
      }
      this.showMeta("chips");
    }
    else if (act === "codex") {
      if (document.querySelector(".bay-page.codex-panel")) return;
      this.codexTab = "weapons";
      this.showCodex();
    }
    else if (act === "achs") this.showAchievements();
    else if (act === "achFilter") {
      this.achFilter = (arg as typeof this.achFilter) || "all";
      this.showAchievements();
    } else if (act === "claimAchs") this.claimAchievements();
    else if (act === "settings") this.showSettings(this.state === "pause" ? "pause" : "menu");
    else if (act === "settingsJump") jumpSettings($("overlay"), arg);
    else if (act === "setDeveloper" && !this.trial) toggleDeveloperMode();
    else if (act === "sampleSfx") this.audio.previewCombat();
    else if (act === "mixReset" || act === "battleText") {
      if (act === "mixReset") resetMix(this.settings);
      else {
        this.settings.battleText = !this.settings.battleText;
        this.clearDispatch();
      }
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setVol") {
      this.settings.volume = Math.max(0, Math.min(1, Number(arg) / 100));
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setBgm") {
      this.settings.bgm = !this.settings.bgm;
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setShake") {
      this.settings.shake = (arg as ShakeLevel) || "standard";
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setHitstop") {
      this.settings.hitstop = !this.settings.hitstop;
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setHitFeedback") {
      this.settings.hitFeedback = arg === "numbers" ? "numbers" : "fx";
      this.segmentHits.clear();
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setDmg") {
      this.settings.dmgNumbers = !this.settings.dmgNumbers;
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setEnemyOutline" || act === "setWeaponOpacity") {
      const key = act === "setEnemyOutline" ? "enemyOutline" : "translucentWeapons";
      this.settings[key] = !this.settings[key];
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setTurn") {
      this.settings.turnFeel = arg === "agile" ? "agile" : "standard";
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setQuality") {
      this.settings.quality = arg as QualitySetting;
      this.applySettings();
      this.showSettings(this.settingsFrom);
    } else if (act === "setTouchAttack" && this.isTouchUi() && !this.range) {
      this.toggleTouchAttack();
      this.showSettings(this.settingsFrom);
    } else if (act === "setMotion") {
      this.settings.reduceMotion = !this.settings.reduceMotion;
      this.applySettings();
      this.resetWeather(chapterOf(this.run?.wave || 0));
      this.showSettings(this.settingsFrom);
    } else if (act === "practiceSticks" && this.isTouchUi() && document.querySelector(".settings-panel")) {
      this.touchTutorial.open(this, true);
    } else if (act === "settingsBack") {
      if (this.settingsFrom === "pause") {
        this.state = "pause";
        this.renderPause();
      } else this.showMenu();
    } else if (act === "buyOverclock") this.buyEndlessMod("overclock");
    else if (act === "buyNano") this.buyEndlessMod("nano");
    else if (act === "hyperDmg") this.takeHyper("dmg");
    else if (act === "hyperSlot") this.takeHyper("slot");
    else if (act === "menu") this.showMenu();
    else if (act === "locateCapacity" && this.state === "menu") {
      const tree = document.querySelector<HTMLElement>('.lab-panel[data-tab="tree"]');
      if (tree && tree.dataset.talentBranch !== "all") tree.querySelector<HTMLButtonElement>('[data-branch="armor"]')?.click();
      const target = tree?.querySelector<HTMLElement>('[data-meta="slots"]');
      if (target) {
        target.tabIndex = -1;
        target.focus({ preventScroll:true });
        target.scrollIntoView({block:"center"});
      }
    }
    else if (act === "buyMeta" && this.state === "menu") {
      const tab = arg === "bag" || arg === "sockets" ? "chips" : "tree";
      if (document.querySelector<HTMLElement>(".lab-panel:not(.bay-page)")?.dataset.tab !== tab) return;
      const m = META.find((x) => x.id === arg);
      if (!m || (arg === "sockets" && !this.save.meta("bag"))) return;
      const lv = this.save.meta(arg);
      if (lv >= m.max) return;
      const c = m.cost(lv);
      if (this.save.data.souls < c) return;
      this.save.data.souls -= c;
      this.save.data.meta[arg] = lv + 1;
      this.save.persist();
      this.audio.confirm();
      this.chipTarget = null;
      this.showMeta(tab);
    } else if (act === "waveReward") {
      this.claimReward(Number(arg), true);
    } else if (act === "switchTrait" && this.traitOffer && this.state === "ui") {
      this.offerTrait(arg);
    } else if (act === "leaveTrait") {
      this.leaveTraitStation();
    } else if (act === "pickTrait") {
      this.chooseTrait(arg);
    } else if (act === "waveBack") {
      this.leaveWaveIntro();
    } else if (act === "go") {
      if (this.waveReady() && document.querySelector(".wave-go") && !overlayHidden()) {
        if (this.isTouchUi() && !this.range && !this.trial && !this.touchTutorial.learned) this.touchTutorial.open(this);
        else this.startWave();
      }
    } else if (act === "lvReroll") {
      if (!this.run || !this.lvOpts.length || !document.querySelector(".xp-reward") || overlayHidden()) return;
      const cost = this.rerollPrice();
      if (this.run.gold < cost) return;
      if (cost) {
        this.run.gold -= cost;
        this.run.paidRerolls = (this.run.paidRerolls ?? 0) + 1;
      } else this.run.rerolls--;
      this.lvOpts = this.rollLevelOpts(this.lvOpts.length);
      this.paintLevelUp();
    } else if (act === "lvSkip") {
      if (!this.run || !document.querySelector(".xp-reward") || overlayHidden()) return;
      this.run.gold += this.skipGold();
      this.run.goldEarned += this.skipGold();
      this.finishLevelPick();
    } else if (act === "lv") {
      this.claimReward(Number(arg), false);
    } else if (act === "closeAlert") {
      closeGameDialog(document.querySelector<HTMLDialogElement>(".station-alert"));
    } else if (act === "openBench" || act === "openFusion" || act === "openService" || act === "closeBench") {
      if (!this.run || this.state !== "ui" || this.phase !== "rest" || overlayHidden() || !document.querySelector(".shop-panel")) return;
      if (act === "openBench" && this.run.wave < 1) return;
      if (this.shopView === "service" && act === "closeBench" && this.run.bagUnlocked) {
        this.run.chipFinds = [];
        this.save.data.chipUnread = [];
        this.save.persist();
      }
      this.chipTarget = null;
      this.shopView = act === "openBench" ? "bench" : act === "openFusion" ? "fusion" : act === "openService" ? "service" : "home";
      this.shopSel = -1;
      this.hideInspect();
      document.querySelector(".shop-body")!.scrollTop = 0;
      this.renderShop();
    } else if (act === "trackRecipe") {
      if (!this.run || this.shopView!=="fusion" || this.phase!=="rest" || this.state!=="ui" || !document.querySelector(".station-fusion")) return;
      const plan=trackedRecipe(this.run, arg as WeaponId);
      if (!plan) return;
      this.run.trackedRecipe=this.run.trackedRecipe===plan.ev.to ? undefined : plan.ev.to;
      this.renderShop();
      const selected=document.getElementById("recipe-"+plan.ev.to) as HTMLInputElement | null;
      if (selected) selected.checked=true;
    } else if (act === "modTail") {
      this.buyTailMod(arg);
    } else if (act === "expandMedic") {
      this.installUnit(arg, "expand");
    } else if (act === "installUnit" || act === "upgradeUnit") {
      this.installUnit(arg, act === "upgradeUnit");
    } else if (act === "removeUnit" || act === "detachUnit") {
      this.removeUnit(arg, act === "detachUnit");
    } else if (act === "selSeg") {
      const i = Number(arg);
      if (!this.run || i < 1 || !this.run.segs[i]) return;
      if (this.shopSel >= 1 && this.shopSel !== i) this.swapSegs(this.shopSel, i);
      else {
        this.shopSel = this.shopSel === i ? -1 : i;
        this.renderShop();
        document.querySelector(".station-slot.sel")?.scrollIntoView({ block: "nearest" });
      }
    } else if (act === "repair" && this.run) {
      const miss = missingHp(this.run.segs);
      const cost = repairCostOf(miss, this.run.heat);
      if (this.run.gold >= cost) {
        this.snapshotShop();
        this.run.gold -= cost;
        repairAll(this.run.segs);
        this.renderShop();
      }
    } else if (act === "preset" && this.run) {
      this.snapshotShop();
      this.run.segs = applyFormationPreset(this.run.segs, arg as PresetId);
      this.syncBody();
      this.shopSel = -1;
      this.renderShop();
    } else if (act === "rerollShop" && this.run) {
      this.rerollShop();
    } else if (act === "heatModal") {
      this.showHeatModal();
    } else if (act === "heatPick") {
      const lv = clampHeat(Number(arg));
      const max = unlockedHeat(this.save.data.stats.wins, this.save.data.heatMax, this.save.data.heatTest);
      if (lv <= max) {
        this.save.data.heat = lv;
        this.save.persist();
        this.showHeatModal();
      }
    } else if (act === "codexTab") {
      const [tab, selected] = arg.split(":");
      this.codexTab = (tab as CodexTab) || "weapons";
      this.showCodex(selected);
    } else if (act === "codexPick") {
      selectCodexEntry(arg, true);
    } else if (act === "toggleMap") {
      this.minimapOpen = !this.minimapOpen;
      this.renderHud();
    } else if (act === "fuse" && this.run) {
      this.run.shopUndo = null;
      this.applyFusion(true);
      this.renderShop();
    } else if (act === "sell" && this.run && this.shopSel > 0) {
      const s = this.run.segs[this.shopSel];
      if (s && (s.kind === "weapon" || s.kind === "ultimate") && !s.trial && this.armoryUsed() > 1) {
        this.snapshotShop();
        const refund = saleRefund(s.weaponLv);
        this.run.gold += refund;
        recallWing(s);
        s.kind = "normal";
        s.weaponId = null;
        delete s.grade;
        delete s.copies;
        s.twin = false;
        delete s.superTrait;
        delete s.fusionPoints;
        delete s.barrelHeat;
        delete s.barrelGrace;
        delete s.guardT;
        s.weaponLv = 1;
        s.branch3 = s.branch5 = undefined;
        s.mods = undefined;
        s.overclock = 0;
        s.armor = SEG.normal.armor;
        this.run.pendingBranches = prunePendingBranches(this.run.segs, this.run.pendingBranches);
        this.checkEvolve();
        s.paralyzed = false;
        s.maxHp = normalMaxHp(this.run.wave) + (s.bodyDefense?.hp ?? 0);
        s.hp = s.maxHp;
        s.radius = SEG.normal.radius;
        this.shopSel = -1;
        this.renderShop();
      }
    } else if ((act==="buyW" || act==="upgradeW" || act==="targetW") && this.run && document.querySelector(".station-home")) {
      this.buyStationWeapon(act,arg);
    } else if (act === "nextWave" && this.state === "ui" && this.phase === "rest" && document.querySelector(".shop-panel")) this.depart();
    else if (act === "undoShop") this.undoShop();
    else if (act === "triads" && this.state === "play") this.togglePause();
    else if (act === "fuseEvo" && arg) this.assembly.offer(this, [arg as WeaponId]);
    else if (act === "repairRule") this.showRepairRule();
    else if (act === "leaveShop") {
      if (!this.run || this.state!=="ui" || this.phase!=="rest" || !document.querySelector(".station-home")) return;
      this.run.shopUndo = null;
      this.run.leftShop = true;
      this.savePoint("shop");
      this.stationDismissed = true;
      this.prepareTraitStation();
      this.state = "play";
      $("overlay").classList.add("hidden");
    } else if (act === "resume") {
      this.abandonConfirm = resetAbandonConfirm();
      if (this.state === "pause") this.togglePause();
      else {
        this.state = "play";
        $("overlay").classList.add("hidden");
      }
    } else if (act === "pauseBack") {
      this.abandonConfirm = resetAbandonConfirm();
      if (this.run && (this.state === "pause" || this.state === "ui" || this.state === "play")) {
        this.state = "pause";
        this.renderPause();
      } else this.togglePause();
    } else if (act === "abandon") {
      const next = clickAbandon(this.abandonConfirm);
      this.abandonConfirm = next.state;
      if (next.abandon) this.runEnd(false);
      else this.renderPause();
    } else if (act === "retrySame") this.retrySameSnake();
    else if (act === "copyReport") void this.copyBattleReport();
    else if (act === "applyChipGrades" && this.run) {
      if (this.phase !== "rest" || this.state !== "ui" || this.shopView !== "service" ||
          !document.querySelector(".station-service") || !pendingChips(this.run).length) return;
      confirmChipGrades(this.run);
      syncTraitLoadout(this.run, traitCapacity(this.run));
      this.audio.confirm();
      this.chipTip = null;
      this.renderShop();
    }
    else if ((act === "equipChip" || act === "cancelSwap") && this.run) {
      if (this.phase !== "rest" || this.state !== "ui" || this.shopView !== "service" || !document.querySelector(".station-service")) return;
      if (act === "cancelSwap") this.chipTarget = null;
      else {
        const result = equipChip(this.run, arg, this.chipTarget);
        if (result === "invalid") return;
        this.chipTarget = result === "choose" ? arg as ChipId : null;
        if (result === "choose") this.audio.interact("selectSlot");
        if (result === "applied") {
          saveKit(this.save.data, this.run);
          this.save.persist();
          this.run.shopUndo = null;
          this.chipTip = null;
          this.audio.confirm();
        }
      }
      this.renderShop();
      if (this.chipTarget) document.querySelector(".chip-sockets")?.scrollIntoView({block:"nearest"});
    } else if (act === "chipTip") {
      this.chipTip = arg as ChipId;
      this.renderHud();
    } else if (act === "settle") this.runEnd(true);
    else if (act === "endless" && this.run) {
      this.state = "ui";
      const prior = !this.run.daily && this.save.resume(true);
      $("overlay").innerHTML = `<div class="panel transfer-panel"><h2>远征热度</h2>
        ${this.settings.battleText ? this.logLines([{speaker:"司机",text:"道岔边那条大蛇，把炮管挪开了。咱们回去接人。"}]) : ""}
        <div class="sub">当前远征热度 Heat ${this.run.heat}</div>
        ${prior ? `<div class="sub">携带本次阵容将替换现有无尽进度（${SNAKES[prior.run.char].name} · 无尽 ${prior.run.wave - CAMPAIGN + 1}）。</div>` : ""}
        <button class="alt" data-act="backVictory">返回结算</button>
        <button data-act="heatGo">${prior ? "替换并进入无尽" : "进入无尽"}</button><div role="status"></div></div>`;
      if (prior) document.querySelector<HTMLButtonElement>("[data-act=backVictory]")?.focus();
    } else if (act === "backVictory" && document.querySelector(".transfer-panel")) {
      this.showVictory(true);
    } else if (act === "heat" && this.run) {
      this.run.heat = clampHeat(Number(arg));
    } else if (act === "heatGo" && this.run && document.querySelector(".transfer-panel")) {
      const r = this.run;
      const previousXp = r.xp;
      r.xp = transferXp(r);
      r.endless = true;
      if (!r.daily) {
        if (!this.save.checkpoint({ run:r, stage:"wave" }) || this.save.resume(true)?.run.runId !== r.runId) {
          r.endless = false;
          r.xp = previousXp;
          document.querySelector(".transfer-panel [role=status]")!.textContent = "无法写入无尽断点，普通远征仍保留。";
          return;
        }
        this.save.finishRun(false);
      }
      this.depart();
    }
  }

  ensureFloor(chapter: number): void {
    const tile = ["tiles/ch1_neon", "tiles/ch2_lava", "tiles/ch3_void", "tiles/ch4_waste"][chapter];
    this.arenaView.build(this.app.renderer, chapter, this.registry.hasFile(tile) ? this.registry.image(tile) : null, this.registry.get(`floors/${chapter}`), this.station, this.terrain.district);
  }

  updateFx(dt: number): void {
    this.decayShake(dt);
    this.fxs.density = Math.min(this.quality.profile.density, this.settings.reduceMotion ? 0.45 : 1);
    this.fxs.tick(dt);
    this.edgeFlash = Math.max(0, this.edgeFlash - dt);
    if (this.edgeFlash <= 0) document.getElementById("edgeFlash")?.classList.add("hidden");
    this.particles.tick(dt);
    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].y -= 28 * dt;
      this.floats[i].t -= dt;
      if (this.floats[i].t <= 0) this.floats.splice(i, 1);
    }
    if (this.fuseRing) {
      this.fuseRing.t -= dt;
      if (this.fuseRing.t <= 0) this.fuseRing = null;
    }
    if (this.run) {
      for (const s of this.run.segs) {
        if (s.paralyzed && Math.random() < dt * 10) {
          this.particles.spawn(s.x + rnd(-8, 8), s.y, rnd(-12, 12), rnd(-40, -16), 0.7, 0x6a6a72, 4);
        }
        if (s.paralyzed && Math.random() < dt * 4) {
          this.particles.spawn(s.x, s.y, rnd(-50, 50), rnd(-50, 50), 0.12, 0xffe27a, 2.4);
        }
        if (!s.paralyzed && s.hp < s.maxHp * 0.55 && Math.random() < dt * 3) {
          this.particles.spawn(s.x, s.y, rnd(-40, 40), rnd(-40, 40), 0.1, 0xffc060, 2);
        }
      }
    }
  }

  burst(x: number, y: number, color: number, n: number, spd: number): void {
    this.fxs.sparks(x, y, color, n, spd * 1.8);
    this.fxs.flash(x, y, color, 40 + n * 4, 0.14);
  }

  spawnFloat(x: number, y: number, text: string, color: string, scale: number, value?: number): void {
    if (!this.settings.dmgNumbers) return;
    mergeFloats(this.floats, x, y, value ?? (Number(text) || 0), color, scale);
  }

  /** 只淡化离架设备和向外释放的攻击，固定炮台、挂架、实体尾武和敌方预警使用原透明度。 */
  private weaponArt(active: boolean): void {
    const dim = active && this.settings.translucentWeapons;
    this.fx = dim ? this.weaponPen : this.scenePen;
    this.sprites.opacity = dim ? WEAPON_OPACITY : 1;
    this.fxs.weaponPass = active;
  }

  renderWorld(): void {
    // 机库仍要预热资源和更新界面，但旧战场的传送门、祭坛和武器特效依赖当前对局。
    if (!this.run) return;
    const chapter = this.terrain.chapter;
    this.ensureFloor(chapter);
    const shakeNow = shakeAmp(this.settings.shake, this.shake);
    const shakeX = (shakeNow ? (Math.random() - 0.5) * shakeNow * 1.5 : 0) + this.camKick.x;
    const shakeY = (shakeNow ? (Math.random() - 0.5) * shakeNow * 1.5 : 0) + this.camKick.y;
    this.world.scale.set(this.zoom);
    this.world.x = this.viewW / 2 - this.cam.x * this.zoom + shakeX;
    this.world.y = this.viewH / 2 - this.cam.y * this.zoom + shakeY;
    const px = 1 / (this.zoom * this.app.renderer.resolution);
    for (const pen of [this.weatherFx, this.scenePen, this.dangerFx, this.headMark]) beginPen(pen, px);
    beginPen(this.fxTop, 1 / this.app.renderer.resolution);
    this.fxs.begin(px, this.settings.translucentWeapons ? WEAPON_OPACITY : 1);
    this.drawWeather();
    this.drawTerrain();
    if(this.run && this.run.wave<2)this.openingRoute.draw(this);
    for (const h of this.hazards) this.drawHazard(h);
    for (const g of this.gizmos) this.drawGizmo(g);
    if (this.phase === "rest" || this.phase === "return") {
      this.fx.circle(this.station.x, this.station.y, 62).stroke({ width: 4, color: 0x7dff9a, alpha: 0.85 });
      if (this.stationHold) this.drawRiftProgress(this.station, this.stationHold);
      this.fx.circle(this.station.x, this.station.y, 48).stroke({ width: 2, color: 0x3dffd0, alpha: 0.45 });
      if (this.registry.source.get("hazards/supply") === "file" || this.registry.source.get("hazards/supply_station") === "file") {
        /* sprite drawn in syncSprites when present */
      }
    }
    for (const z of this.zones) {
      if (z.rift || z.kind.startsWith("mine:") || z.clusterFx || z.kind === "starbreaker" || hasTrait(z.superTrait, "plague_cloud")) continue;
      this.weaponArt(isWeaponZone(z));
      if (z.kind === "dragon" && z.superTrait) { drawLavaBed(this, z); continue; }
      if (z.airDrop || z.kind === "harrier" || z.kind === "carrier") {
        drawAirStrike(this, z);
        continue;
      }
      const col = parseInt(z.color.slice(1), 16);
      if (z.kind === "cluster" || z.kind === "heat_core") {
        this.fxs.draw("ring", "over", z.x, z.y, 0, z.r * 2, z.r * 2, col, 0.74);
        continue;
      }
      this.fx.circle(z.x, z.y, z.r).fill({ color: col, alpha: 0.2 });
      this.fx.circle(z.x, z.y, z.r).stroke({ width: 2, color: col, alpha: 0.55 });
    }
    this.weaponArt(false);
    for (const p of this.portals) {
      this.fx.circle(p.x, p.y, RIFT.radius).stroke({ width: 2, color: 0xc9a0ff, alpha: 0.7 });
      if (p.hold) this.drawRiftProgress(p, p.hold);
      this.fx.circle(p.x, p.y, 26).stroke({ width: 3, color: 0xc9a0ff });
      this.fx.circle(p.x, p.y, 16).stroke({ width: 2, color: 0xffffff, alpha: 0.45 });
    }
    for (const a of this.altars) drawAltar(this, a);
    for (const e of this.enemies) {
      if (!e.dead && (e.brandT ?? 0) > 0 && e.poisonT > 0) {
        this.fxs.draw("drakeBrand","body",e.x+e.r*0.68,e.y-e.r*0.68,0,21,23,0xffb851,Math.min(1, e.brandT! * 4));
      }
      if (e.type === "charger") {
        this.fx.moveTo(e.x, e.y).lineTo(e.x + Math.cos(Math.atan2((this.run?.segs[0].y || e.y) - e.y, (this.run?.segs[0].x || e.x) - e.x)) * 70, e.y + Math.sin(Math.atan2((this.run?.segs[0].y || e.y) - e.y, (this.run?.segs[0].x || e.x) - e.x)) * 70).stroke({ width: 2, color: 0xff3355, alpha: 0.5 });
      }
      if (e.type === "tank") this.strokeArc(this.fx, e.x, e.y, e.r + 10, Math.PI * 0.55, Math.PI * 1.45, { width: 5, color: 0xd8b0ff, alpha: 0.8 });
      if (e.type === "shielder") this.strokeArc(this.fx, e.x, e.y, e.r + 12, e.ang - Math.PI / 3, e.ang + Math.PI / 3, { width: 5, color: 0x7dd3fc, alpha: 0.9 });
      if (e.elite && !e.boss) {
        const mut = e.mutators?.[0];
        const col = parseInt((mut ? R11_MUTATORS[mut].color : e.affix ? ELITE_MODS[e.affix].color : "#ff7a22").slice(1), 16);
        this.fx.circle(e.x, e.y, e.r + 8).stroke({ width: 2.4, color: col, alpha: 0.55 + 0.25 * Math.sin(this.time * 6) });
        if (mut) {
          this.fx.circle(e.x, e.y - e.r - 12, 7).fill({ color: col, alpha: 0.9 });
        }
        if (e.mutators?.includes("overdrive_frenzy") && e.hp / e.maxHp <= 0.35) {
          this.fx.circle(e.x, e.y, e.r + 12).stroke({ width: 2, color: 0xff7a22, alpha: 0.45 + 0.4 * Math.abs(Math.sin(this.time * 14)) });
        }
      }
      if ((e.affix === "elite_shield" || e.affix2 === "elite_shield") && (e.shieldHp || 0) > 0) this.fx.circle(e.x, e.y, e.r + 14).stroke({ width: 3, color: 0x4cc9f0, alpha: 0.7 });
      if (e.affix === "elite_gravity" && (e.gravOn || 0) > 0) this.fx.circle(e.x, e.y, GRAVITY.radius).stroke({ width: 2, color: 0xc084fc, alpha: 0.45 });
      if (e.clone) this.fx.circle(e.x, e.y, e.r + 6).stroke({ width: 2, color: 0xc084fc, alpha: 0.7 });
      if (e.segs) for (const s of e.segs) {
        this.fx.circle(s.x, s.y, e.r * 0.62).fill({ color: 0x14554c, alpha: 0.9 });
        if (this.settings.enemyOutline) this.fx.stroke({ color: 0xff193d, width: 1.9 });
      }
      if (e.boss) {
        const ratio = Math.max(0, e.hp / e.maxHp);
        this.fx.rect(e.x - 46, e.y - e.r - 18, 92, 8).fill({ color: 0x1a1018, alpha: 0.85 });
        this.fx.rect(e.x - 46, e.y - e.r - 18, 92 * ratio, 8).fill({ color: parseInt(e.color.slice(1), 16) });
        const phase = ratio < 0.35 ? 0.9 : ratio < 0.7 ? 0.55 : 0.28;
        this.fx.circle(e.x, e.y, e.r + 8).stroke({ width: 3, color: parseInt(e.color.slice(1), 16), alpha: phase });
        this.drawBossWarn(e);
      }
    }
    this.weaponArt(true);
    drawIceCluster(this);
    drawStarPlague(this);
    drawWingBlade(this);
    this.weaponArt(false);
    drawStormDragon(this);
    drawFoeTells(this);
    this.weaponArt(true);
    drawJets(this);
    for (const b of this.bullets) if (!b.enemy && !b.jet) this.drawBullet(b);
    this.weaponArt(false);
    for (const l of this.healLinks) this.fx.moveTo(l.x1, l.y1).lineTo(l.x2, l.y2).stroke({ width: 2, color: 0x7dff9a, alpha: 0.7 });
    if (this.overexpose > 0) this.fxTop.rect(0, 0, this.viewW, this.viewH).fill({ color: 0xffffff, alpha: 0.28 * (this.overexpose / 0.05) });
    if (this.p2Banner > 0) {
      this.fxTop.rect(0, this.viewH * 0.18, this.viewW, 46).fill({ color: 0x1a0810, alpha: 0.72 });
    }
    this.drawP2Shock();
    this.drawR4World();
    if (this.run?.char === "ember") {
      this.weaponArt(true);
      drawLava(this);
      this.weaponArt(false);
    }
    this.drawR11World();
    if (this.fuseRing) {
      const k = 1 - this.fuseRing.t / 0.55;
      this.fx.circle(this.fuseRing.x, this.fuseRing.y, this.fuseRing.r * (1 - k * 0.35)).stroke({ width: 6, color: 0x3dffd0, alpha: 0.85 });
      this.fx.circle(this.fuseRing.x, this.fuseRing.y, this.fuseRing.r * (0.55 + k * 0.7)).stroke({ width: 4, color: 0xffd24a, alpha: 0.7 });
      this.fx.circle(this.fuseRing.x, this.fuseRing.y, this.fuseRing.r * (0.4 + k * 0.5)).stroke({ width: 3, color: 0xffffff, alpha: 0.55 });
      this.fx.rect(this.fuseRing.x - 8, this.fuseRing.y - this.fuseRing.r, 16, this.fuseRing.r * 2).fill({ color: 0x9ffff0, alpha: 0.18 });
    }
    this.particles.forEachAlive((p) => {
      const s = p.size * 2.4 * (0.4 + (0.6 * p.life) / p.max);
      this.fxs.draw("core", "over", p.x, p.y, 0, s, s, p.color, Math.max(0.15, p.life / p.max));
    });
    this.syncSprites();
    this.headVitals.sync(this, this.fieldMarkers.hudBounds);
    this.fieldMarkers.sync(this, this.headVitals.bounds);
    for (const b of this.bullets) if (b.enemy) this.drawEnemyBullet(b);
    this.drawHeadMark();
    const mouseSight = !aimLocked(this) && drawSight(this) === "mouse";
    $("stage").classList.toggle("mouse-aim", mouseSight);
    this.dashWake.draw(this);
    drawCoil(this);
    this.drawBossReticle();
    this.drawFloats();
    if (this.cutin) this.drawCutinBanner();
    const hw = this.viewW / (2 * this.zoom);
    const hh = this.viewH / (2 * this.zoom);
    this.fxs.flush(this.cam.x - hw, this.cam.y - hh, this.cam.x + hw, this.cam.y + hh);
    for (const pen of [this.weatherFx, this.scenePen, this.dangerFx, this.headMark, this.fxTop]) commitPen(pen);
  }

  drawHazard(h: Hazard): void {
    if (h.kind === "tower" && (h.hp || 0) <= 0) return;
    if (h.kind === "boost") {
      if (!this.registry.hasFile("hazards/boost") && !this.registry.hasFile("hazards/boost_pad")) {
        this.fx.rect(h.x, h.y, h.w, h.h).fill({ color: 0x0c3040, alpha: 0.28 });
        this.fx.rect(h.x, h.y, h.w, h.h).stroke({ width: 2, color: 0x3dffd0, alpha: 0.32 });
        const shift = (this.time * 80) % 28;
        for (let i = 0; i < 6; i++) {
          const x = h.x + 12 + i * 34 + shift;
          if (x > h.x + h.w - 10) continue;
          this.fx.moveTo(x, h.y + h.h / 2).lineTo(x + 12, h.y + 12).lineTo(x + 12, h.y + h.h - 12).closePath().fill({ color: 0x7dffe8, alpha: 0.28 });
        }
      }
    } else if (h.kind === "vent") {
      const warn = !!h.warn;
      const vc = ventCenter(h);
      this.fx.circle(vc.x, vc.y, 26).fill({ color: 0x2a1008, alpha: 0.9 });
      this.fx.circle(vc.x, vc.y, warn ? 54 : 28).stroke({ width: warn ? 4 : 2, color: warn ? 0xff3355 : 0x662211, alpha: warn ? 0.95 : 0.7 });
      if (warn) this.fx.circle(vc.x, vc.y, 54).fill({ color: 0xff3355, alpha: 0.12 });
    } else if (h.kind === "gate") {
      gateCue(this,h);
      const spin = this.time * 1.6;
      this.fx.circle(h.x + 20, h.y + 20, 24).stroke({ width: 3, color: 0x9b6bff });
      this.strokeArc(this.fx, h.x + 20, h.y + 20, 16, spin, spin + 2.2, { width: 3, color: 0xe0d0ff, alpha: 0.8 });
    } else if (h.kind === "tower") {
      this.fx.rect(h.x, h.y, h.w, h.h).fill({ color: 0x123830 });
      this.fx.rect(h.x, h.y, h.w, h.h).stroke({ width: 2, color: 0x2dffd2 });
      this.fx.circle(h.x + h.w / 2, h.y + 16, 8).fill({ color: 0x7dffe8, alpha: 0.85 });
      const x=h.x+h.w/2, y=h.y+h.h/2;
      this.strokeArc(this.fx,x,y,43,-Math.PI/2,-Math.PI/2+Math.PI*2*(h.hp??0)/90,{width:3,color:0x70ffe8,alpha:.7});
    }
  }

  drawBullet(b: Bullet): void {
    if(b.lob) return drawVial(this,b,b.lob);
    if(b.jet) return drawJet(this,b);
    if ((b.src === "sunwheel" && b.r > 3) || (b.src === "flamer" && b.linked)) return drawSaw(this,b);
    if (b.superTrait) {
      if ((b.src === "cluster" || b.src === "zero") && drawClusterShot(this, b)) return;
      if ((b.src === "carrier" || b.src === "thousand") && drawWingBladeShot(this, b)) return;
      if ((b.src === "stormgun" || b.src === "dragon") && drawStormDragonShot(this, b)) return;
    }
    const ang = Math.atan2(b.vy, b.vx);
    const sp = Math.hypot(b.vx, b.vy);
    const fxs = this.fxs;
    if (b.alpha <= 0.55 && b.r <= 4.5) {
      fxs.draw("streak", "over", b.x, b.y, ang, 20, 5, 0x8ad8c8, 0.55, 0.8);
      return;
    }
    const feel = feelOf(b.src);
    const col = b.linked && b.src === "shotgun" ? 0xff6526 : b.linked && b.src === "boomerang" ? 0x6eeaff : parseInt(b.color.slice(1), 16);
    if (b.arc || b.src === "stormgun") {
      const large = b.src === "stormgun";
      fxs.draw("streak", "over", b.x, b.y, ang, large ? 70 : 50, large ? 22 : 16, 0x25bcff, 0.96, 0.9);
      fxs.draw("star", "over", b.x, b.y, this.time * 18, large ? 23 : 15, large ? 23 : 15, 0xbfffff, 1);
    }
    if (b.linked && b.src === "shotgun") fxs.draw("glow", "over", b.x, b.y, ang, 24, 18, col, 0.94);
    if (b.src === "dragon") fxs.draw("star", "over", b.x, b.y, this.time * 9, 40, 40, 0xffc243, 0.96);
    if (b.flame) {
      const k = clamp(1 - b.life * 1.6, 0, 1);
      const size = b.r * (2.6 + k * 3.6);
      fxs.draw("glow", "under", b.x, b.y, 0, size * 2.2, size * 2.2, 0xff5a1a, 0.34);
      fxs.draw("smoke", "over", b.x, b.y, b.x * 0.05 + this.time * 3, size * 1.5, size * 1.5, k > 0.6 ? 0xc43a18 : 0xff8a2a, 0.9);
      fxs.draw("glow", "over", b.x, b.y, 0, size, size, 0xffe08a, 0.9 * (1 - k * 0.7));
      return;
    }
    fxs.draw("glow", "under", b.x, b.y, 0, b.r * 9, b.r * 9, col, 0.34);
    if (b.homing) {
      if (b.src === "cluster") {
        fxs.draw("ring", "over", b.x, b.y, 0, 38, 38, 0xffed55, 0.86);
        for (const side of [-1, 1]) fxs.draw("streak", "over", b.x - Math.sin(ang) * 9 * side, b.y + Math.cos(ang) * 9 * side, ang, 66, 9, 0xffdd39, 1, 1);
      }
      fxs.draw("streak", "over", b.x - Math.cos(ang) * 14, b.y - Math.sin(ang) * 14, ang, 44, 13, 0xff9a3c, 0.9, 0.9);
      if (Math.random() < 0.5) fxs.smoke(b.x - Math.cos(ang) * 18, b.y - Math.sin(ang) * 18, 0x9a9aa6, 1, 15, 0.34, 0.6);
      return;
    }
    if (b.orb) {
      const pulse = 1 + 0.12 * Math.sin(this.time * 14);
      fxs.draw("glow", "over", b.x, b.y, 0, b.r * 5.4 * pulse, b.r * 5.4 * pulse, col, 0.75);
      fxs.draw("ring", "over", b.x, b.y, 0, b.r * 3 * pulse, b.r * 3 * pulse, 0xffffff, 0.5);
      if (Math.random() < 0.25) fxs.bolt(b.x, b.y, b.x + rnd(-b.r, b.r) * 2.4, b.y + rnd(-b.r, b.r) * 2.4, col, 1.4, 0.08);
      return;
    }
    if (b.boomer && b.src === "boomerang") {
      const tint = b.ret ? 0x75ffec : b.linked ? 0x9eeaff : 0xffc057;
      const rotation = this.settings.reduceMotion ? ang : this.time * 10.5;
      const size = b.r * 4.4;
      if (!this.settings.reduceMotion) {
        fxs.draw("streak", "under", b.x, b.y, ang, size*1.25, size*.38, tint, .82, 1);
      }
      fxs.draw("wbBoomerang", "body", b.x, b.y, rotation, size, size, tint, 1);
      return;
    }
    if (b.boomer) {
      if (b.src === "thousand" || b.linked) fxs.draw("crystal", "over", b.x, b.y, this.time * 15, b.r * 3, b.r * 3, col, 0.9);
      fxs.draw("slash", "over", b.x, b.y, this.time * 18, b.r * 6, b.r * 5, col, 0.8);
      return;
    }
    if (b.src === "poison") {
      fxs.draw("bubble", "over", b.x, b.y, 0, 20, 20, col, 1);
      return;
    }
    const long = clamp(sp * 0.07, 24, 96) * (b.src === "sniper" ? 1.8 : 1);
    fxs.draw("streak", "over", b.x, b.y, ang, long, b.r * 3.4, b.linked ? col : feel.color, 0.95, 0.86);
    fxs.draw("streak", "over", b.x, b.y, ang, long * 0.55, b.r * 1.5, 0xffffff, 0.95, 0.86);
    if (b.src === "frost" && Math.random() < 0.3) fxs.emit("crystal", "over", b.x, b.y, { w0: 12, w1: 4, color: 0xd8fbff, life: 0.3, vr: 3 });
  }

  drawFloats(): void {
    const layer = document.getElementById("dmgLayer");
    if (!layer) return;
    this.segmentHits.draw(this, layer);
    for (let i = this.floatEls.length; i < this.floats.length; i++) {
      const el = document.createElement("div");
      layer.appendChild(el);
      this.floatEls.push(el);
    }
    this.floatEls.forEach((el, i) => {
      const f = this.floats[i];
      if (!f) {
        if (el.style.display !== "none") el.style.display = "none";
        return;
      }
      const age = 0.7 - f.t;
      const pop = age < 0.09 ? 1.7 - age * 7 : 1;
      const crit = f.color === CRIT_FLOAT.color || f.scale >= CRIT_FLOAT.scale;
      const x = this.world.x + f.x * this.zoom;
      let y = this.world.y + f.y * this.zoom;
      // 伤害数字使用独立的 DOM 层，靠近双条时从其上方飘起。
      const box = this.headVitals.bounds;
      const margin = (crit ? 17 : 10) * f.scale * pop;
      if (box && x > box.left - margin*2 && x < box.right + margin*2 &&
          y > box.top - margin && y < box.bottom + margin) y = box.top - margin;
      if (el.textContent !== f.text) el.textContent = f.text;
      const cls = crit ? "dmg-num crit" : "dmg-num";
      if (el.className !== cls) el.className = cls;
      el.style.display = "";
      el.style.color = f.color;
      el.style.opacity = String(Math.min(1, f.t * 4));
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(f.scale * pop).toFixed(2)})`;
    });
  }

  drawCutinBanner(): void {
    if (!this.cutin) return;
    const y = this.viewH * 0.38;
    this.fxTop.rect(0, y, this.viewW, 92).fill({ color: 0x05060c, alpha: 0.72 });
    this.fxTop.moveTo(0, y).lineTo(this.viewW, y - 18).stroke({ width: 3, color: 0xffffff, alpha: 0.35 });
    this.fxTop.moveTo(0, y + 92).lineTo(this.viewW, y + 74).stroke({ width: 3, color: parseInt(this.cutin.color.slice(1), 16), alpha: 0.7 });
    for (let i = 0; i < 16; i++) {
      this.fxTop.moveTo(40 + i * 80, y + 8).lineTo(90 + i * 80, y + 84).stroke({ width: 2, color: 0xffffff, alpha: 0.12 });
    }
  }

  syncSprites(): void {
    this.sprites.begin();
    this.weaponArt(true);
    drawMines(this);
    this.weaponArt(false);
    const put = this.sprites.put;
    for (const h of this.hazards) {
      if (h.kind === "tower" && (h.hp || 0) <= 0) continue;
      const hx = h.x + h.w / 2;
      const hy = h.y + h.h / 2;
      if (h.kind === "boost") {
        const dirX = Math.cos(h.dir || 0);
        const dirY = Math.sin(h.dir || 0);
        const pulse = 0.88 + 0.08 * Math.sin(this.time * 4);
        put("hzboost" + h.x.toFixed(0) + h.y.toFixed(0), "hazards/boost", hx, hy, Math.atan2(dirY, dirX), h.w, pulse, true, h.h);
      } else {
        put("hz" + h.kind + h.x.toFixed(0) + h.y.toFixed(0), `hazards/${h.kind}`, hx, hy, h.kind === "gate" ? this.time * 0.8 : 0, 0.7, 0.95);
      }
    }
    for (const g of this.gizmos) {
      const key = g.kind === "capacitor" ? "props/mech_capacitor" : g.kind === "heatvent" ? "props/mech_thermal_vent" : g.kind === "frostpillar" ? "props/mech_cryo_pylon" : "props/mech_gravity_anchor";
      put("gz" + g.id, key, g.x, g.y, g.kind === "gravityanchor" ? this.time * 0.6 : 0, 78, g.phase === "cool" ? 0.72 : 1, true);
    }
    this.drawDecals(put);
    this.drawR4Props(put);
    if (this.traitPad) drawTraitPad(this, this.traitPad);
    if (this.run) {
      const hue = parseInt(SNAKES[this.run.char].color.slice(1), 16);
      const plate = { rim: hue, gain: 0.7 };
      for (let i = this.run.segs.length - 1; i >= 0; i--) {
        const s = this.run.segs[i];
        if ((s.shieldFlash || 0) > 0 || (s.shieldDelay || 0) > 0 || (s.shield || 0) < (s.shieldMax || 0)) {
          const fraction = (s.shield || 0) / (s.shieldMax || 1);
          const radius = s.radius + 4;
          if (fraction > 0) this.strokeArc(this.fx, s.x, s.y, radius, -Math.PI/2, Math.PI * (fraction * 2 - 0.5),
            {width: 2, color: 0x48dfff, alpha: s.shieldFlash ? 1 : 0.58});
          drawShieldBreak(this,s);
          if (s.shieldFlash && s.shield) this.fx.circle(s.x, s.y, radius).fill({color: 0x39cfff, alpha: Math.min(0.42, s.shieldFlash * 2)});
          if (s.flash && s.kind !== "head") this.fx.circle(s.x, s.y, radius).stroke({width:3, color:0xff6257, alpha:0.95});
        }
        if (s.kind === "head") {
          this.fxs.draw("glow", "under", s.x, s.y, 0, 140, 140, hue, 0.38);
          const body = this.skinOf(`heads/${this.run.char}`, plate);
          put("head", body.key, s.x, s.y, s.ang, 58 * body.grow, s.invuln > 0 && Math.floor(this.time * 12) % 2 ? 0.45 : this.footing.hidden ? 0.62 : 1, true);
          if (this.dashVis > 0.04) {
            this.fx.circle(s.x, s.y, 30 + this.dashVis * 6).stroke({ width: 2.4, color: 0x7dffe8, alpha: 0.28 + this.dashVis * 0.45 });
          }
        }
        else {
          const hull = s.kind === "heavy" ? "heavy" : s.kind === "ultimate" ? "ultimate" : s.kind === "weapon" ? "weapon" : "normal";
          const hs = s.kind === "ultimate" ? 54 : s.kind === "heavy" ? 46 : s.kind === "weapon" ? 42 : 36;
          if (s.support) {
            drawSupport(this, s, i);
            if (s.support==="medic" && !s.paralyzed) {
              this.weaponArt(true);
              drawRepairDrones(this, s);
              this.weaponArt(false);
            }
          }
          else {
            const body = this.skinOf(`hulls/${hull}`, plate);
            put("h" + s.id, body.key, s.x, s.y, s.ang, hs * body.grow, s.paralyzed ? 0.42 : 1, true);
          }
          if(s.paralyzed) {
            const d=this.headMark;
            d.circle(s.x,s.y,11).fill({color:0x090e1c,alpha:.92}).stroke({color:0xff9c52,width:1.5});
            for(const x of [-3,3])d.moveTo(s.x+x,s.y-5).lineTo(s.x+x,s.y+5).stroke({width:3,color:0xffbc73,alpha:1});
          } else if (!s.support && s.weaponId) {
            const gun = airPose(this, s);
            if (gun === s) {
              drawMount(this, s, s.weaponId);
            } else {
              drawFlightDeck(this, s, gun);
              // 轰炸机返航装填时已停回蛇身。僚机各自判断是否在空中。
              this.weaponArt(gun.x !== s.x || gun.y !== s.y);
              flightShadow(this, s, gun);
              drawMount(this, gun, s.weaponId);
              for (const mate of wingmates(s)) {
                const fighter = airPose(this, mate);
                this.weaponArt(fighter.x !== mate.x || fighter.y !== mate.y);
                flightShadow(this, mate, fighter);
                drawMount(this, fighter, s.weaponId, s);
              }
              this.weaponArt(false);
            }
          }
          if (s.hp < s.maxHp * 0.55) put("d" + s.id, "overlays/damage", s.x, s.y, s.ang, hs, 0.55 + 0.35 * Math.abs(Math.sin(this.time * 14)), true);
          if (s.paralyzed) put("p" + s.id, "overlays/paralyzed", s.x, s.y, s.ang, hs + 4, 0.92, true);
        }
      }
      this.hullFx.draw(this);
      this.coinMagnet.draw(this);
      for (const p of this.pickups) {
        const width = pickupDisplayWidth(p.kind);
        const key = "pk" + this.sprites.idOf(p);
        if (p.kind === "magnet") {
          put(key, "pickups/magnet", p.x, p.y, 0, width, 1, true);
          this.fxs.draw("glow", "under", p.x, p.y, 0, 84, 84, 0xffcb4c, .76);
          continue;
        }
        if (p.kind === "apple") {
          // 固定朝向保留叶片和十字。发光与指示牌同步呼吸，不改变实际拾取判定。
          put(key, "pickups/apple", p.x, p.y, 0, width, 1, true);
          const pulse = this.settings.reduceMotion ? 0 : Math.sin(this.run.runT * 3.4);
          this.fxs.draw("glow", "under", p.x, p.y, 0, 82, 82, 0x25ff91, .68 + pulse * .1);
          this.fx.circle(p.x, p.y, width / 2 + 2).stroke({ width: 4, color: 0x032322, alpha: .9 })
            .circle(p.x, p.y, width / 2 + 2).stroke({ width: 2, color: 0x69ffad, alpha: .86 + pulse * .12 });
          continue;
        }
        if (p.kind === "crate") {
          put(key, "pickups/crate", p.x, p.y, 0, width, 1, true);
          const pulse = this.settings.reduceMotion ? 0 : Math.sin(this.run.runT * 3.4);
          this.fxs.draw("glow", "under", p.x, p.y, 0, 97, 81, 0xffad1c, 0.68 + pulse * 0.1);
          for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
            const x = p.x + dx * (width / 2 + 3);
            const y = p.y + dy * 21;
            this.fx.moveTo(x - dx * 8, y).lineTo(x, y).lineTo(x, y - dy * 7)
              .stroke({ width: 2, color: 0xffda36, alpha: 0.86 + pulse * 0.12 });
          }
          continue;
        }
        const bob = Math.sin(this.time * 4 + p.x * 0.01) * 2;
        put(key, `pickups/${p.kind}`, p.x, p.y + bob, this.time * 0.2, width, 1, true);
        if(p.kind==="gem") this.hullFx.part(this,p.x,p.y+bob);
        if (p.pull) this.fx.circle(p.x, p.y, 14).stroke({ width: 2, color: 0x7dffcf, alpha: 0.5 });
        this.fx.circle(p.x, p.y, 16 + Math.sin(this.time * 5) * 2).stroke({ width: 1.6, color: 0x7dffe8, alpha: 0.28 });
      }
      for (let i = 1; i < this.run.segs.length; i++) {
        const a = this.run.segs[i - 1];
        const b = this.run.segs[i];
        if (this.registry.hasFile("segments/seg_joint")) put("j" + b.id, "segments/seg_joint", (a.x + b.x) / 2, (a.y + b.y) / 2, b.ang, 16, 0.9, true);
      }
      const tail = this.run.segs[this.run.segs.length - 1];
      this.weaponArt(true);
      drawTailAttacks(this);
      this.weaponArt(false);
      drawTail(this, hue);
      const tailKey = ({ neon: "segments/tail_neon", ember: "segments/tail_lava", volt: "segments/tail_thunder", frost: "segments/tail_frost", midas: "segments/tail_gold" } as Record<string, string>)[this.run.char] || "segments/tail_thruster";
      const flame = this.settings.reduceMotion ? 1 : 1 + this.dashVis * (JUICE.dashTailStretch - 1) + 0.06 * Math.sin(this.time * 8);
      if (this.registry.hasFile(tailKey) || this.registry.hasFile("segments/tail_thruster")) {
        put("tailfx", this.registry.hasFile(tailKey) ? tailKey : "segments/tail_thruster", tail.x - Math.cos(tail.ang) * 18, tail.y - Math.sin(tail.ang) * 18, tail.ang, 24 * flame, 0.92, true);
      }
      drawSystems(this);
      for (const s of this.run.segs) {
        if ((s.flash || 0) <= 0) continue;
        if (s.support) {
          this.putFlash("sf" + s.id, supportKey(s.support), s.x, s.y, 0, supportSize, (s.flash || 0) / 0.1, put);
          continue;
        }
        const hull = s.kind === "head" ? `heads/${this.run.char}` : `hulls/${s.kind}`;
        const size = s.kind === "head" ? 58 : s.kind === "ultimate" ? 54 : s.kind === "heavy" ? 46 : s.kind === "weapon" ? 42 : 36;
        this.putFlash("sf" + s.id, hull, s.x, s.y, s.ang, size, (s.flash || 0) / 0.1, put);
      }
      for (const e of this.enemies) {
        if (e.boss && !e.clone) continue;
        const width = enemyDisplayWidth(e.type, e.r, false);
        if (!e.boss) drawEnemyStatus(this, e, width);
        const tex = this.enemyTexKey(e);
        const pop = e.flash > 0 ? 1 + e.flash * 1.6 : 1;
        const rot = e.ang || Math.atan2(this.run.segs[0].y - e.y, this.run.segs[0].x - e.x);
        const body = this.foeSkin(e, tex);
        put("e" + e.id, body.key, e.x, e.y, rot, width * pop * body.grow, e.clone ? 0.72 : e.mind?.phase === "fade" ? Math.max(0.05, e.mind.t / FOE.ghost.fade) : 0.98, true);
        if (e.flash > 0) this.putFlash("ef" + e.id, tex, e.x, e.y, rot, width * pop, e.flash / 0.1, put);
        if (e.elite) this.fxs.draw("glow", "under", e.x, e.y, 0, width * 2.1, width * 2.1, parseInt(e.color.slice(1), 16), 0.5);
        if ((e.armT || 0) > 0) this.dangerFx.circle(e.x, e.y, e.r + 10).stroke({ width: 2, color: 0xffe27a, alpha: 0.8 });
        if (e.elite && this.registry.hasFile("enemies/elite_commander")) put("eb" + e.id, "enemies/elite_commander", e.x, e.y - e.r - 10, 0, 18, 0.85, true);
        if (e.elite && e.affix) {
          const aura = AURA_BY_AFFIX[e.affix];
          if (this.registry.hasFile(aura)) put("ea" + e.id, aura, e.x, e.y + e.r * 0.35, this.time * 1.6, Math.max(54, e.r * 2.6), 0.82, true);
        }
        if (e.mutators?.length) {
          const key = e.mutators[0] === "magnetic_field" ? "vfx/mut_emp_field" : e.mutators[0] === "mirror_shield" ? "vfx/mut_mirror_shield" : e.mutators[0] === "split_core" ? "vfx/mut_split_core" : "vfx/mut_berserk_overdrive";
          if (this.registry.hasFile(key)) put("em" + e.id, key, e.x, e.y, this.time * 0.7, Math.max(62, e.r * 3.1), 0.88, true);
        }
      }
      for (const boss of this.enemies.filter((e) => e.boss && !e.dead)) {
        drawEnemyStatus(this, boss, 148);
        const key = this.enemyTexKey(boss);
        const body = this.foeSkin(boss, key);
        this.fxs.draw("glow", "under", boss.x, boss.y, 0, 460, 460, parseInt(boss.color.slice(1), 16), 0.34);
        put("boss" + boss.id, body.key, boss.x, boss.y, boss.ang, 148 * body.grow, boss.clone ? 0.72 : 0.98, true);
        if (boss.flash > 0) this.putFlash("bf" + boss.id, key, boss.x, boss.y, boss.ang, 148, boss.flash / 0.07, put);
        if (boss.clone) this.fx.circle(boss.x, boss.y, 16).stroke({ width: 2, color: 0xc084fc, alpha: 0.9 });
        else if (boss.kind === 4) this.fx.circle(boss.x, boss.y, 10).fill({ color: 0xfff4c2, alpha: 0.9 });
      }
      for (const p of this.bossParts) {
        const tex = p.part === "wreck" ? "boss_parts/part_wreck" : p.part === "turret" ? "boss_parts/part_turret" : p.part === "valve" ? "boss_parts/part_shield_gen" : "boss_parts/part_core";
        const body = this.settings.enemyOutline && p.part !== "wreck" && !p.dead
          ? this.skinOf(tex, { rim: 0xff193d, outline: "foe", gain: 0 }) : null;
        put("bp" + p.id, body?.key ?? tex, p.x, p.y, 0, Math.max(28, p.r * 2) * (body?.grow ?? 1), p.part === "wreck" ? 0.8 : 0.95, true);
      }
      for (const fx of this.vfx) {
        const tex = fx.key.includes("/") ? fx.key : `vfx/${fx.key}`;
        put("fx" + this.sprites.idOf(fx), tex, fx.x, fx.y, fx.rot + (fx.key.includes("overclock") || fx.key.includes("emp") ? this.time * 2.4 : 0), fx.size, Math.max(0.15, fx.t / fx.max), true);
      }
      this.weaponArt(true);
      this.bullets.forEach((b, i) => {
        if (b.enemy) return;
        const ang = Math.atan2(b.vy, b.vx);
        if (b.homing && b.src !== "dragon" && this.registry.hasFile("projectiles/proj_missile")) put("pb" + i, "projectiles/proj_missile", b.x, b.y, ang, b.src === "cluster" ? 46 : 28, 1, true);
        else if (b.orb && this.registry.hasFile("projectiles/proj_plasma")) {
          const pulse = 0.75 + 0.25 * Math.sin(this.time * 10);
          put("pb" + i, "projectiles/proj_plasma", b.x, b.y, this.time * 2, b.r * 2.25 * pulse, pulse, true);
        } else if (b.boomer && b.src !== "boomerang" && b.src !== "sunwheel" && this.registry.hasFile("projectiles/proj_blade")) put("pb" + i, "projectiles/proj_blade", b.x, b.y, this.settings.reduceMotion ? ang : this.time * 14, b.r * (b.src === "thousand" ? 2.5 : 2.6), 1, true);
      });
      for (const s of this.run.segs) {
        if (s.paralyzed) continue;
        if (s.weaponId === "blade") {
          drawOrbitBlades(this, s, weaponTuning(s).aoeMul * this.globalArea());
        } else if (s.weaponId === "thousand" && this.registry.hasFile("projectiles/proj_blade")) {
          const pose = s.bladePose || [];
          const size = 38 * weaponTuning(s).aoeMul * this.globalArea();
          pose.forEach((b, i) => put("bl" + s.id + "_" + i, "projectiles/proj_blade", b.x, b.y, b.ang, size, 0.95, true));
        }
      }
      this.weaponArt(false);
    }
    this.sprites.end();
  }

  enemyTexKey(e: Enemy): string {
    if (!e.boss && !e.clone) return `enemies/${FOE_SKIN[e.type]?.tex || e.type}`;
    const p2 = `bosses_p2/${["boss_beetle_p2", "boss_furnace_p2", "boss_void_p2", "boss_mech_python_p2", "boss_abyss_eye_p2"][e.kind]}`;
    return e.p2 && this.registry.hasFile(p2) ? p2 : `bosses/${["beetle", "furnace", "void", "python", "abyss"][e.kind]}`;
  }

  /** 敌人原画偏暗：战斗里一律用提亮并带本色轮廓光的烘焙版本。 */
  foeSkin(e: Enemy, tex: string): { key: string; grow: number } {
    const rim = e.elite && e.affix ? ELITE_MODS[e.affix].color : e.color;
    return this.skinOf(tex, {
      rim: this.settings.enemyOutline ? 0xff193d : parseInt(rim.slice(1), 16),
      outline: this.settings.enemyOutline ? (e.boss || e.clone ? "boss" : "foe") : undefined,
      gain: 0.85, tint: e.boss || e.clone ? undefined : FOE_SKIN[e.type]?.tint,
    });
  }

  skinOf(tex: string, spec: SkinSpec): { key: string; grow: number } {
    const skin = this.skins.get(tex, spec);
    if (!skin) return { key: tex, grow: 1 };
    this.registry.textures.set(skin.key, skin.tex);
    return { key: skin.key, grow: skin.grow };
  }

  putFlash(key: string, tex: string, x: number, y: number, rot: number, size: number, k: number, put: (key: string, tex: string, x: number, y: number, rot: number, size?: number, alpha?: number, pixels?: boolean) => void): void {
    const white = this.whiteOf(tex);
    if (this.registry.textures.has(white)) put(key, white, x, y, rot, size, clamp(k, 0, 1) * 0.92, true);
  }

  whiteOf(tex: string): string {
    const white = "white/" + tex;
    if (!this.registry.textures.has(white)) {
      const made = this.fxs.white(tex, this.registry.image(tex));
      if (made) this.registry.textures.set(white, made);
    }
    return white;
  }

  skillKeyHtml(id: "dash" | "coil", key: string, name: string, icon: string, ready: boolean, fill: number, state: string): string {
    const pulse = id === "coil" ? 0 : this.skillReadyPulse[id];
    return `<span title="${name}" class="skill-key ${id} ${ready ? "ready" : ""} ${pulse > 0 ? "ready-pulse" : ""}"><i style="height:${ready ? 0 : barPct(clamp(fill, 0, 1) * 100)}%"></i>${icon}<kbd class="desk-key">${key}</kbd><b>${name}</b><em>${state}</em></span>`;
  }

  renderHud(): void {
    if (!this.run || this.state === "menu") return;
    const R = this.run;
    const head = R.segs[0];
    const normals = R.segs.filter((s) => s.kind === "normal").length;
    const grown=R.segs.length-1, capacity=this.bodySlots(), need=scoreToGrow(R.segs.length);
    const progress=`<div class="segchip growth-chip"><span>蛇身 ${grown}/${capacity}</span><span>${grown>=capacity?"已满":`零件 ${Math.floor(R.score)}/${need}`}</span><div class="hp"><i style="width:${grown>=capacity?100:barPct(100*R.score/need)}%"></i></div></div>`;
    const chips = progress + R.segs
      .map((s, i) => {
        if (s.kind === "normal") return "";
        const tone = i === 0 ? "head" : s.kind;
        const syn = i > 0 ? this.synergyKind(i) : "";
        const sortie = s.weaponId==="harrier" ? sortieHud(s) : "";
        const lv = s.paralyzed ? `<span class="offline-state">${s.support?"停机":"停火"}<b>修至${restartLevel(s)}%</b></span>` : sortie ? `<span class="lv sortie" data-flight="${sortie}" title="鹞式轰炸机 Lv.${s.weaponLv}">${sortie}</span>` : s.support ? `<span class="lv">${{medic:s.medicTwin ? "双机" : "修复",relay:"火控",field:"迟滞",aegis:"盾充",magnet:"牵引",servo:"尾刃",amplifier:"增幅"}[s.support]}</span>` : s.kind === "ultimate" ? `<span class="lv">超级</span>` : s.weaponId ? `<span class="lv">${s.twin ? "双·" : ""}Lv.${s.weaponLv}</span>` : "";
        const brLabel = s.mods?.variant && s.weaponId ? variantName(s.weaponId).slice(0, 2) : branchHudLabel(s.branch3, s.branch5);
        const br = brLabel && !s.paralyzed ? `<span class="br">${brLabel}</span>` : "";
        const sh = s.shieldMax ? `<div class="hp shield"><i style="width:${barPct(Math.min(100, ((s.shield || 0) / (s.shieldMax || CHIP_RULES.heavyShield)) * 100))}%"></i></div>` : "";
        const lag = Math.max(s.hp, s.hpLag || s.hp);
        const count=s.weaponId && s.kind==="weapon" && s.grade!==3 ? copyCount(R.segs,s.weaponId,s.grade) : 1;
        const badge=s.kind==="weapon"?`<i class="grade-pip" style="--grade:${RARITY[s.grade??0].color}" title="${gradeLabel({...s,copies:count===2?2:1})}">${"◆".repeat(count)}</i>`:"";
        return `${syn ? `<span class="syn-dot ${syn}"></span>` : ""}<div class="segchip ${tone} ${relayRate(R.segs,i) > 1 ? "boosted" : ""} ${s.paralyzed ? "para" : ""} ${(s.slowFireT || 0) > 0 ? "jam" : ""} ${(s.flash || 0) > 0 ? "hit" : ""} ${s.weaponId ? "inspectable" : ""}" data-inspect-seg="${i}" ${s.weaponId ? `data-act="inspectSeg" data-arg="${i}" role="button" tabindex="0" aria-label="武器详情"` : ""}><span class="chip-ico">${s.support ? unitIcon(s.support) : segIcon(s.kind, s.weaponId, 18)}</span>${badge}${lv}${br}${s.paralyzed ? `<span class="para-ico">${svgIcon("paralyzed", 12)}</span>` : ""}<div class="hp"><b style="width:${barPct(Math.max(0, (lag / s.maxHp) * 100))}%"></b><i style="width:${barPct(Math.max(0, (s.hp / s.maxHp) * 100))}%"></i></div>${sh}</div>`;
      })
      .join("") + (normals ? `<div class="segchip normal-count">${svgIcon("seg-normal", 16)}<span>普通节 ×${normals}</span></div>` : "");
    const boss = this.enemies.find((e) => e.boss && !e.dead);
    const tray = R.chips
      .map((id) => `<button type="button" class="chip-slot ${(R.chipPulse[id] || 0) > 0 ? "pulse" : ""}" data-act="chipTip" data-arg="${id}" style="box-shadow:inset 0 -2px ${RARITY[equippedGrade(R,id)].color}" title="${CHIPS[id].name}：${chipEffect(id, equippedGrade(R,id))}">${chipIcon(id, 22)}</button>`)
      .join("");
    this.syncCrisisHud();
    this.syncLowHpWarn();
    const tip = this.chipTip && R.chips.includes(this.chipTip) ? `<div class="chip-tip">${RARITY[equippedGrade(R,this.chipTip)].name} · ${CHIPS[this.chipTip].name}：${chipEffect(this.chipTip, equippedGrade(R,this.chipTip))}</div>` : "";
    const hud = this.hudParts();
    this.syncUltButton();
    this.syncTailButton();
    this.syncAutoAttackButton();
    patchHtml(hud.tl, `<div class="hud-kicker">${snakeIcon(R.char, 38)}</div>
        <div class="hud-meter hud-hp ${head.hp < head.maxHp * VITALS.low ? "low" : ""}">
          <div class="hud-label"><b>${Math.ceil(Math.max(0, head.hp))}</b> / ${head.maxHp} <span class="head-shield">盾${Math.ceil(head.shield || 0)}/${head.shieldMax}</span></div>
          <div class="bar core-shield"><i style="width:${barPct(100 * (head.shield || 0) / (head.shieldMax || 1))}%"></i></div>
          <div class="bar"><b style="width:${barPct((Math.max(head.hp, head.hpLag || 0) / head.maxHp) * 100)}%"></b><i style="width:${barPct((head.hp / head.maxHp) * 100)}%"></i></div>
        </div>
        <div class="hud-meter hud-dash ${this.dashHeld ? "running" : R.dashLocked ? "locked" : ""}">
          <div class="hud-label">${this.dashHeld ? "加速中" : R.dashLocked ? "加速恢复" : "加速能量"} ${Math.floor(R.energy)}</div>
          <div class="bar energy"><i style="width:${barPct(R.energy)}%"></i></div>
        </div>
        <div class="hud-meter hud-ult ${R.ult >= 100 ? "full" : ""}">
          <div class="hud-label">大招 <span class="ult-name">${SNAKES[R.char].ultName}</span> ${Math.floor(R.ult)}%</div>
          <div class="bar ult"><i style="width:${barPct(R.ult)}%"></i></div>
        </div>
        <div class="skill-keys">
          ${this.skillKeyHtml("dash", "Shift", this.dashHeld ? "加速中" : "加速", svgIcon("dash", 24), R.energy >= MOVE.energyMax - 1e-6 && !R.dashLocked, R.energy / MOVE.energyMax, `${Math.floor(R.energy)}%`)}
          ${this.skillKeyHtml("coil", "F", "盘踞", svgIcon("coil", 24), this.coil.s.phase !== "broken" && this.coil.s.hp >= COIL.startMin, this.coil.s.hp, this.coil.s.phase === "broken" ? "破裂" : strikeReady(this.coil.s) ? "松开冲刺" : `护盾 ${Math.round(this.coil.s.hp * 100)}%`)}
        </div>
        ${this.synergyHudHtml()}
        <div class="hud-res">
          <span class="res-gold" title="金币">${svgIcon("gold", 13)} ${R.gold}</span>
          ${R.daily ? `<span class="res-score" title="挑战分">${svgIcon("score-crystal", 13)} ${Math.floor(R.challengeScore || 0)}</span>`
            : `<span class="res-score res-xp" title="经验 ${Math.floor(R.xp)} / ${levelCost(R)}" style="--xp:${barPct(100 * R.xp / levelCost(R))}%">${svgIcon("score-crystal", 13)} Lv.${R.level}</span>`}
        </div>
        <div class="chip-tray">${R.pacts.map((id) => `<span class="pact-slot" title="${PACTS[id].gain}；${PACTS[id].cost}">${PACTS[id].name}</span>`).join("")}${tray}</div>
        ${this.traitPad ? traitSignal(head, this.traitPad, R.traitPoints!, eligibleGuns(R).length > 0) : ""}
        ${triadHud(R.triads)}
        ${tip}`);
    const resting = this.phase === "rest";
    const objective = clearanceHud(this);
    const waveProgress = this.pocket ? this.pocket.timeLeft / RIFT.combat : Math.min(1, this.waveT / Math.max(1, this.waveDur));
    const clock = `<div class="wave-time ${boss ? "named" : ""}">${boss ? bossName(boss) : Math.max(0, Math.ceil(this.waveDur - this.waveT))}</div>`;
    hud.tc.classList.toggle("resting", resting || this.phase === "return");
    const pill = this.phase === "return" ? "清场 +" + this.clearBonus + " 金币"
      : this.pocket ? POCKETS[this.pocket.type].name
      : this.empT>0 ? "电磁清弹 · " + this.empT.toFixed(1) + " 秒"
      : waveLabel(R.wave) + " · " + (R.route ? ROUTES[R.route].name : CHAPTERS[chapterOf(R.wave)].name);
    patchHtml(hud.tc, `<div class="wave-pill">${this.trial ? "试玩 · " : ""}${pill}</div>
        ${objective || clock}
        ${!boss && !objective && !resting ? `<div class="wave-track"><i style="width:${barPct(waveProgress * 100)}%"></i></div>` : ""}
        ${boss ? this.bossHudHtml(boss) : ""}
        ${this.bountyHudHtml()}
        ${altarHud(this, this.altarResult)}
        ${this.bannerT > 0 && (!objective || this.banner !== "波次完成") ? `<div class="banner-line rest-hint">${this.banner}</div>` : ""}
        ${this.highlightT > 0 ? `<div class="combo-toast">${this.highlight}</div>` : ""}
        ${this.cutin ? `<div class="banner-line">${this.cutin.title} ${this.cutin.sub}</div>` : ""}`, () => this.undockNextBtn());
    patchHtml(hud.combo, `${R.combo >= 2 ? `<div class="combo-hud combo-${comboTier(R.combo)} ${this.comboGoldPulse > 0 ? "gold-pulse" : ""}">×${R.combo}<small>COMBO</small>${comboGoldBonusPct(R.combo) > 0 ? `<span class="combo-gold">${comboGoldLabel(R.combo)}</span>` : ""}</div>` : ""}`);
    patchHtml(hud.map, `${this.isTouchUi() && !this.minimapOpen ? `<button type="button" class="map-toggle" data-act="toggleMap" aria-label="小地图">${svgIcon("portal", 18)}</button>` : `<canvas class="minimap" id="minimap" width="180" height="120"></canvas>${this.isTouchUi() ? `<button type="button" class="map-toggle" data-act="toggleMap" aria-label="收起小地图">${svgIcon("portal", 18)}</button>` : ""}`}`);
    patchHtml(hud.bc, `<div class="segstrip formation-minibar">${chips}</div>`);
    this.drawMinimap();
    this.syncRestNextBtn();
    if (this.isTouchUi()) drawStickStatus(this);
    this.dockHudChrome();
    this.syncCameraPad();
    this.hints.place(this);
  }

  /** 芯片只接管射击。盘踞出击和尾技仍使用原有的指针、按键和摇杆输入。 */
  autoAttackEnabled(): boolean {
    if (this.range) return false;
    if (this.run?.chips.includes("auto_attack")) {
      return this.isTouchUi() ? !this.run.manualChipAim : !this.input.keys.has("KeyC");
    }
    return this.settings.touchAutoAttack && this.isTouchUi();
  }

  touchAutoAttack(): boolean {
    return this.isTouchUi() && this.autoAttackEnabled();
  }

  private toggleTouchAttack(): void {
    if (!this.isTouchUi() || this.range) return;
    if (this.run?.chips.includes("auto_attack")) {
      this.run.manualChipAim = !this.run.manualChipAim;
    } else {
      this.settings.touchAutoAttack = !this.settings.touchAutoAttack;
      if (!this.trial) persistSettings(this.settings);
    }
    this.input.touchFireTap = false;
    this.autoFocus = null;
    this.syncAutoAttackButton();
  }

  private syncAutoAttackButton(): void {
    const btn = this.autoAttackButton;
    if (!btn) return;
    const on = this.touchAutoAttack();
    $("aimStick").toggleAttribute("data-auto", on);
    if (btn.getAttribute("aria-pressed") === String(on)) return;
    btn.setAttribute("aria-pressed", String(on));
    btn.textContent = on ? "自动攻击" : "手动瞄准";
    btn.title = on ? "点击切换手动瞄准" : "点击开启自动攻击";
  }

  /** 只响应当前按下的一次指令，冷却或弹窗期间的输入不会带进下一次出招。 */
  useTailSkill(): boolean {
    if (!this.acceptsCombatInput() || this.state !== "play" || this.touchTutorial.active || this.inspectHtml ||
        this.flight.active || this.bossCutin || this.input.coiling || !castTail(this)) return false;
    this.syncTailButton();
    return true;
  }

  private syncTailButton(): void {
    const btn = this.tailButton, rig = this.run?.tail;
    if (!btn || !rig) return;
    const skill = TAILS[rig.id].skill;
    const { ready, left, cooldown, active, charged } = tailSkillState(this);
    const remaining = Math.max(.1, Math.ceil(left * 10) / 10).toFixed(1);
    const status = active ? "出招中" : !ready && left > 0 ? remaining + " 秒" : !ready ? "待机" : charged ? "强化就绪" : "就绪";
    const label = "尾技 · " + skill + " · " + status;
    if (btn.title === label) return;
    btn.disabled = !ready;
    btn.title = label;
    btn.setAttribute("aria-label", label);
    if (btn.dataset.tail !== rig.id) {
      btn.dataset.tail = rig.id;
      btn.innerHTML = `<kbd>右键/E</kbd>${tailIcon(rig.id)}<b></b>`;
    }
    btn.classList.toggle("charged", charged);
    btn.classList.toggle("casting", active);
    btn.style.setProperty("--fill", barPct(100 * (1 - left / cooldown)) + "%");
    btn.querySelector("b")!.textContent = active ? "出招" : !ready && left > 0 ? remaining + "s" : ready && charged ? "强击" : "尾技";
  }

  private syncUltButton(): void {
    const btn = this.ultButton;
    if (!btn || !this.run) return;
    const charge = Math.floor(this.run.ult);
    const ready = this.canUseUlt();
    const name = SNAKES[this.run.char].ultName;
    const label = ready ? "释放大招 · " + name : name + (charge < 100 ? " · 大招蓄能 " + charge + "%" : " · 暂不可用");
    if (btn.title === label) return;
    btn.disabled = !ready;
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.style.setProperty("--charge", barPct(charge) + "%");
    btn.querySelector("b")!.textContent = ready ? "大招" : charge < 100 ? charge + "%" : "待机";
  }

  /** HUD 骨架只建一次，之后各区块单独更新 */
  hudParts(): Record<"tl" | "tc" | "combo" | "map" | "bc", HTMLElement> {
    if (this.hudEls) return this.hudEls;
    const root = $("hud");
    root.innerHTML = `<div class="hud-tl"></div><div class="hud-tc"></div><div class="hud-tr"><div class="hud-tr-main"><div class="hud-slot"></div><div class="hud-slot"></div></div><div class="hud-tr-actions" id="hudTrActions"></div></div><div class="hud-bc"></div>`;
    // 固定在 HUD 骨架上。其他区域重绘时，拇指仍可在原按钮上松开。
    const ult = this.ultButton = document.createElement("button");
    ult.type = "button";
    ult.id = "ultBtn";
    ult.disabled = true;
    ult.setAttribute("aria-keyshortcuts", "Q");
    ult.innerHTML = `<kbd>Q</kbd><span>大招</span>
      <svg aria-hidden="true" viewBox="0 0 40 22" fill="currentColor">
        <path d="M20 0l6 8-6 14-6-14zM0 3l12 4 2 5-9-3zm40 0l-5 6-9 3 2-5zM6 11l9 3 2 5-7-3zm28 0-4 5-7 3 2-5z"/>
        <path d="M20 5l2 3-2 7-2-7z" fill="var(--face)"/>
      </svg><b></b>`;
    bindHudTap(ult, () => this.tryUlt());
    root.appendChild(ult);
    const tail = this.tailButton = document.createElement("button");
    tail.id = "tailBtn";
    tail.type = "button";
    tail.setAttribute("aria-keyshortcuts", "E");
    bindHudTap(tail, () => this.useTailSkill());
    root.appendChild(tail);
    const auto = this.autoAttackButton = document.createElement("button");
    auto.type = "button";
    auto.id = "autoAttackBtn";
    auto.setAttribute("aria-label", "自动攻击");
    const toggle = () => {
      if (!this.acceptsCombatInput() || this.state !== "play") return;
      this.toggleTouchAttack();
      this.audio.interact("select");
    };
    bindHudTap(auto, toggle);
    root.querySelector(".hud-tr")!.appendChild(auto);
    this.fieldMarkers.watchHud(root);
    const [combo, map] = root.querySelectorAll<HTMLElement>(".hud-slot");
    const at = (cls: string) => root.querySelector<HTMLElement>(cls)!;
    return (this.hudEls = { tl: at(".hud-tl"), tc: at(".hud-tc"), combo, map, bc: at(".hud-bc") });
  }

  undockNextBtn(): void {
    const btn = $("restActions");
    if (btn.parentElement !== $("app")) $("app").appendChild(btn);
  }

  undockHudChrome(): void {
    const app = $("app");
    const pause = $("pauseBtn");
    const sound = $("soundBtn");
    if (pause.parentElement !== app) app.appendChild(pause);
    if (sound.parentElement !== app) app.appendChild(sound);
  }

  dockHudChrome(): void {
    const slot = document.getElementById("hudTrActions");
    if (!slot) return;
    for (const id of ["pauseBtn", "soundBtn"]) if ($(id).parentElement !== slot) slot.appendChild($(id));
  }

  bossHudHtml(boss: Enemy): string {
    const ratio = Math.max(0, (boss.hp + (boss.shieldHp || 0)) / (boss.maxHp + (boss.shieldMax || 0)));
    const parts = this.bossParts.filter((p) => p.parentId === boss.id || !p.parentId);
    const rows = parts
      .map((p) => {
        if (p.part === "core") {
          const progress = (p.partHp || 0) / BOSS_P2.beetleCoreHp;
          return `<div class="boss-part"><span>暴露核心 ×${BOSS_P2.beetleCoreVuln}</span><div class="bar part"><i style="width:${barPct(progress*100)}%"></i></div><em>苹果</em></div>`;
        }
        const broken = p.part === "wreck" || p.hp <= 0 || !!p.broken;
        const pr = broken ? 0 : Math.max(0, p.hp / Math.max(1, p.maxHp));
        const wreckName = p.kind === 3 ? "炮塔" : p.kind === 1 ? "散热阀" : p.kind === 0 ? "甲壳" : p.kind === 4 ? "复眼" : "部位";
        const name = p.part === "wreck" ? wreckName : BOSS_PART_NAME[p.part || ""] || "部位";
        return `<div class="boss-part ${broken ? "broken" : ""}"><span>${name}</span><div class="bar part"><i style="width:${barPct(pr * 100)}%"></i></div><em>${partBrokenLabel(broken)}</em></div>`;
      })
      .join("");
    return `<div class="boss-hud"><div class="bar boss-main"><i style="width:${barPct(ratio * 100)}%"></i></div>${rows}</div>`;
  }

  private drawRiftProgress(p: { x: number; y: number }, hold: number): void {
    this.strokeArc(this.fx, p.x, p.y, RIFT.radius, -Math.PI / 2, Math.PI * (2 * hold / RIFT.hold - 0.5),
      { width: 6, color: 0x7dffe8, alpha: 1 });
  }

  syncRestNextBtn(): void {
    const btn = document.getElementById("restActions");
    const tc = document.querySelector(".hud-tc");
    if (!btn || !tc) return;
    if (this.phase === "rest" && this.state === "play" && overlayHidden()) {
      const next = $("nextBtn");
      const action = riftAction(this.run?.pendingRift);
      if (next.textContent !== action) next.textContent = action;
      btn.classList.remove("hidden");
      if (btn.parentElement !== tc) tc.appendChild(btn);
    } else {
      btn.classList.add("hidden");
      this.undockNextBtn();
    }
  }

  drawMinimap(): void {
    const c = document.getElementById("minimap") as HTMLCanvasElement | null;
    if (!c || !this.run) return;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#070b12";
    ctx.fillRect(0, 0, c.width, c.height);
    const kx = c.width / ARENA.width;
    const ky = c.height / ARENA.height;
    ctx.drawImage(this.terrainMap.layer(this.terrain, c.width, c.height, this.time), 0, 0);
    ctx.fillStyle = "#ff4d6d";
    const size = this.phase === "cleanup" ? 4 : 2;
    for (const e of this.enemies) if (!e.dead) ctx.fillRect(e.x * kx - size / 2, e.y * ky - size / 2, size, size);
    if (this.phase === "return" || this.phase === "rest") {
      ctx.strokeStyle = "#7dff9a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.station.x * kx, this.station.y * ky, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    for (const p of this.pickups) {
      if (p.kind !== "crate" && p.kind !== "magnet" && !p.chip) continue;
      const x = Math.round(p.x * kx), y = Math.round(p.y * ky);
      ctx.fillStyle = "#080e17";
      ctx.fillRect(x - 3, y - 3, 7, 7);
      ctx.fillStyle = p.chip ? RARITY[p.chip.grade].color : p.kind === "magnet" ? "#80edff" : "#ffda36";
      ctx.fillRect(x - 2, y - 2, 5, 5);
    }
    if (this.repairPad) {
      const x=Math.round(this.repairPad.x*kx), y=Math.round(this.repairPad.y*ky);
      ctx.fillStyle="#041821";
      ctx.fillRect(x-5,y-5,11,11);
      ctx.fillStyle="#89ff97";
      ctx.fillRect(x-4,y-1,9,3);
      ctx.fillRect(x-1,y-4,3,9);
    }
    for (const a of this.altars) markAltar(ctx, a, kx, ky);
    if (this.traitPad) markTraitPad(ctx, this.traitPad, kx, ky);
    ctx.fillStyle = "#3dffd0";
    for (const s of this.run.segs) ctx.fillRect(s.x * kx, s.y * ky, 2, 2);
    ctx.strokeStyle = "#ffffff";
    const hw = this.viewW / (2 * this.zoom);
    const hh = this.viewH / (2 * this.zoom);
    const x0 = Math.max(0, this.cam.x - hw);
    const y0 = Math.max(0, this.cam.y - hh);
    ctx.strokeRect(x0 * kx, y0 * ky, (Math.min(ARENA.width, this.cam.x + hw) - x0) * kx, (Math.min(ARENA.height, this.cam.y + hh) - y0) * ky);
  }

  spawnVfx(key: string, x: number, y: number, size: number, life: number): void {
    this.vfx.push({ key, x, y, size, t: life, max: life, rot: Math.random() * Math.PI });
    if (this.vfx.length > VFX_CAP) this.vfx.shift();
  }

  spawnEnemyShot(e: Enemy, ang: number, spd: number, dmg: number): void {
    this.spawnBullet(e.x, e.y, ang, { spd, dmg, r: 6, color: "#ff4d9a", alpha: 1, life: 3, enemy: true, split: e.affix === "elite_split" ? 3 : 0 });
  }

  updateMedic(e: Enemy, dt: number, hx: number, hy: number, speed: number): void {
    const anchor = medicAnchor(hx, hy, e.x, e.y, MEDIC.keepMin, MEDIC.keepMax);
    const dx = anchor.x - e.x;
    const dy = anchor.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.x += (dx / d) * speed * dt;
    e.y += (dy / d) * speed * dt;
    e.healT = (e.healT || 0) - dt;
    if ((e.healT || 0) > 0) return;
    e.healT = MEDIC.healInterval;
    let best: Enemy | null = null;
    let ratio = 2;
    for (const t of this.enemies) {
      if (t.dead || t === e) continue;
      if (!(t.elite || t.type === "tank" || t.boss)) continue;
      if (dist(t.x, t.y, e.x, e.y) > MEDIC.healRange) continue;
      const r = t.hp / t.maxHp;
      if (r < ratio) {
        ratio = r;
        best = t;
      }
    }
    if (!best) return;
    if (ratio < 1 && !e.convoy) this.report("shield_enemy", this.enemies.some(t => !t.dead && t.type === "shielder" && dist(t.x,t.y,e.x,e.y) < 240) ? 0 : 1);
    best.hp = Math.min(best.maxHp, best.hp + best.maxHp * MEDIC.healRatio);
    this.healLinks.push({ x1: e.x, y1: e.y, x2: best.x, y2: best.y, t: 0.45 });
    this.spawnVfx("heal_pulse", best.x, best.y, 48, 0.35);
  }

  updateR3(dt: number): void {
    if (!this.run) return;
    this.p2Banner = Math.max(0, this.p2Banner - dt);
    this.overexpose = Math.max(0, this.overexpose - dt);
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      this.vfx[i].t -= dt;
      if (this.vfx[i].t <= 0) this.vfx.splice(i, 1);
    }
    this.healLinks = this.healLinks.filter((l) => (l.t -= dt) > 0);
    const head = this.run.segs[0];
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.affix === "elite_shield") {
        e.shieldIdle = (e.shieldIdle || 0) + dt;
        if ((e.shieldHp || 0) <= 0 && (e.shieldIdle || 0) >= ELITE_SHIELD.regenDelay) {
          e.shieldHp = (e.shieldMax || 0) * ELITE_SHIELD.regenRatio;
        }
      }
      if (e.affix === "elite_gravity") {
        e.gravT = (e.gravT || 0) - dt;
        if ((e.gravOn || 0) > 0) {
          e.gravOn = (e.gravOn || 0) - dt;
          const d = dist(head.x, head.y, e.x, e.y) || 1;
          if (d < GRAVITY.radius && !this.input.dashing) {
            head.x += ((e.x - head.x) / d) * GRAVITY.pull * dt;
            head.y += ((e.y - head.y) / d) * GRAVITY.pull * dt;
          }
        } else if ((e.gravT || 0) <= 0) {
          e.gravT = GRAVITY.interval;
          e.gravOn = GRAVITY.duration;
        }
      }
    }
    this.updateBossParts(dt);
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.enemy && b.split && b.life <= 0.05) {
        for (let k = 0; k < 3; k++) {
          this.spawnBullet(b.x, b.y, Math.atan2(b.vy, b.vx) + (k - 1) * (35 * Math.PI) / 180, { spd: Math.hypot(b.vx, b.vy), dmg: b.dmg * 0.55, r: 5, color: "#ffd24a", alpha: 1, life: 1.4, enemy: true });
        }
        b.split = 0;
      }
    }
  }

  maybeEnterBossP2(e: Enemy): void {
    if (e.boss && !e.p2 && e.hp / e.maxHp <= heatMods(this.run?.heat || 0).bossP2Ratio) this.enterBossP2(e);
  }

  enterBossP2(e: Enemy): void {
    if (e.p2) return;
    e.p2 = true;
    this.triggerHitstop(BOSS_P2.hitstop);
    this.addShake(14);
    this.p2Banner = 2.2;
    this.showBanner("二阶段形态展开");
    if (!e.clone && !this.range && !this.pocket) this.syncBgm();
    this.playBossP2Cue(e);
    if ((this.run?.heat || 0) >= 9) {
      this.bullets = this.bullets.filter((b) => !b.enemy || dist(b.x, b.y, e.x, e.y) > HEAT_FAIR.heat9ClearRadius);
      e.p2Hold = HEAT_FAIR.heat9Warn;
      this.showBanner("二阶段预警");
    }
    this.spawnBossParts(e);
    if (e.kind === 1 && !this.range) {
      for (let i = 0; i < 2; i++) {
        const p = openGround(this.terrain, rnd(315, ARENA.width - 165), rnd(315, ARENA.height - 165), ROCK.ventGap);
        this.hazards.push({ kind: "vent", x: p.x - 75, y: p.y - 75, w: 150, h: 150, t: (i * 2.1) / heatMods(this.run?.heat || 0).hazardFreq, warn: 0 });
      }
    } else if (e.kind === 2) {
      e.gravT = BOSS_P2.voidNodeEvery;
    } else if (e.kind === 3) {
      e.spd = BOSS_P2.pythonSpd;
    } else if (e.kind === 4) {
      e.trueEye = true;
      for (const side of [-1, 1]) {
        const clone = this.spawnBossClone(e, side);
        if (clone) this.enemies.push(clone);
      }
    } else if (e.kind === 0) {
      e.windup = BOSS_P2.beetleWarn;
    }
    if (!e.clone && e.hp > 0) {
      const h = this.run?.segs[0];
      const needsRepair = e.kind === 4 && h && h.hp < h.maxHp * .3;
      const livePart = this.bossParts.some(p => p.parentId === e.id && !p.dead && !p.broken && p.part !== "wreck");
      if (e.kind === 0 || (e.kind === 4 ? this.enemies.some(c => c.clone && c.parentId === e.id && !c.dead) : livePart)) {
        this.report(needsRepair ? "phase4_low_hp" : phaseCalls[e.kind]);
      }
    }
  }

  makePart(parent: Enemy, part: Enemy["part"], x: number, y: number, r: number, hp: number): Enemy {
    const scaled = hp * heatMods(this.run?.heat || 0).bossPartHp;
    return {
      id: this.run!.uid++,
      type: "part",
      x, y, hp: scaled, maxHp: scaled, spd: 0, dmg: 0, r,
      color: "#ffd24a", xp: 0, gold: 0, elite: false, boss: false, kind: parent.kind,
      ang: 0, atk: 0, slowT: 0, freezeT: 0, vulnT: 0, shockT: 0, poisonT: 0, poisonDps: 0, flash: 0, dead: false,
      part, partHp: 0, parentId: parent.id, mount: {dx: x - parent.x, dy: y - parent.y},
    };
  }

  spawnBossParts(e: Enemy): void {
    if (this.bossParts.some((p) => p.parentId === e.id && p.part !== "core")) return;
    if (e.kind === 0) {
      this.bossParts.push(this.makePart(e, "carapace", e.x - 70, e.y, 22, e.maxHp * 0.1));
      this.bossParts.push(this.makePart(e, "carapace", e.x + 70, e.y, 22, e.maxHp * 0.1));
    } else if (e.kind === 1) {
      for (const side of [-1, 1]) this.bossParts.push(this.makePart(e, "valve", e.x + side * 78, e.y, BOSS_P2.furnaceValveR, e.maxHp * BOSS_P2.furnaceValveHpRatio));
    } else if (e.kind === 2) {
      this.bossParts.push(this.makePart(e, "node", e.x, e.y - 70, BOSS_P2.voidNodeR, BOSS_P2.voidNodeHp));
    } else if (e.kind === 3) {
      for (const node of [2, 4, 6, 8]) {
        const seg = e.segs?.[node];
        if (!seg) continue;
        const turret = this.makePart(e, "turret", seg.x, seg.y, BOSS_P2.pythonTurretR, e.maxHp * BOSS_P2.pythonTurretHpRatio);
        turret.mount!.node = node;
        this.bossParts.push(turret);
      }
    } else if (e.kind === 4) {
      this.bossParts.push(this.makePart(e, "eye", e.x - 58, e.y - 18, 20, e.maxHp * 0.08));
      this.bossParts.push(this.makePart(e, "eye", e.x + 58, e.y - 18, 20, e.maxHp * 0.08));
    }
  }

  bumpRunCombo(add = 1): void {
    if (!this.run) return;
    const prev = this.run.combo;
    const next = bumpCombo({ n: this.run.combo, t: this.run.comboT, max: this.run.maxCombo }, add);
    this.run.combo = next.n;
    this.run.comboT = next.t;
    this.run.maxCombo = next.max;
    this.comboPrev = prev;
    this.syncComboGoldTier();
    this.maybeSpeedLines();
  }

  triggerHighlight(kind: HighlightKind): void {
    this.highlight = HIGHLIGHT_COPY[kind];
    this.highlightT = 1.35;
    this.audio.comboPing(kind, this.run?.combo || 1);
  }

  spawnBossClone(src: Enemy, side: number): Enemy | null {
    if (!this.run || (this.range && this.enemies.length >= RANGE_TARGET_CAP)) return null;
    const hp = src.maxHp * BOSS_P2.abyssCloneHpRatio;
    return {
      ...src,
      id: this.run.uid++,
      x: src.x + side * 90,
      y: src.y + 40,
      hp,
      maxHp: hp,
      clone: true,
      shieldHp: 0, shieldMax: 0,
      parentId: src.id,
      trueEye: false,
      boss: false,
      elite: true,
      p2: true,
    };
  }

  hurtBossPart(p: Enemy, dmg: number, src?: string, credit?:string): void {
    if (p.dead || p.part === "wreck" || p.broken) return;
    const boss = this.enemies.find((e) => e.id === p.parentId && !e.dead);
    if (!boss) return;
    if (p.part === "core") {
      if ((boss.stunT || 0) > 0) this.hurtEnemy(boss, dmg, { src, credit, core: p });
      return;
    }
    this.range?.hit(dmg, src);
    if (this.run) recordDamage(this.run, p.hp, dmg, src, true, credit);
    p.hp -= dmg;
    p.flash = 0.08;
    this.audio.hit("pierce", false);
    if (p.hp > 0) return;
    if (!this.range) this.save.data.partsBroken++;
    if (this.run) this.run.partsBroken++;
    p.dead = false;
    p.hp = 0;
    if (p.part === "turret" || p.part === "valve" || p.part === "carapace" || p.part === "eye") {
      p.part = "wreck";
    }
    p.broken = true;
    if (boss) boss.partVuln = true;
    this.triggerHitstop(PART_BREAK.hitstop);
    this.spawnVfx("vfx_hi/fusion_burst", p.x, p.y, 92, 0.36);
    this.spawnVfx("explosion_ring", p.x, p.y, 64, 0.3);
    this.burst(p.x, p.y, 0xffd24a, 18, 200);
    this.burst(p.x, p.y, 0xff6a3a, 12, 150);
    if (p.kind === 1 && boss) boss.fireMul = (boss.fireMul || 1) * (1 - BOSS_P2.furnaceValveSlow);
    if (p.kind === 2 && boss) {
      boss.stunT = BOSS_P2.voidStun;
      boss.gravOn = 0;
      p.dead = true;
    }
    if (this.range) return;
    for (let i = 0; i < 3; i++) this.pickups.push({ x: p.x + rnd(-18, 18), y: p.y + rnd(-12, 12), kind: "coin", v: 1 });
    this.flashPartBreak();
    this.triggerHighlight("part");
    this.bumpRunCombo(2);
    this.showBanner(PART_BREAK.banner);
    if (boss && !boss.dead) {
      if (p.kind === 1) this.report(this.bossParts.some(part => part.parentId === boss.id && !part.dead && part.part === "valve") ? "part1" : "part1_all");
      if (p.kind === 2) this.report("part2");
    }
    this.audio.partBreak();
    if (p.kind === 1) {
      this.pickups.push({ x: p.x, y: p.y, kind: "apple", v: 1 });
      this.pickups.push({ x: p.x + 10, y: p.y, kind: "coin", v: 1 });
    } else if (p.kind === 2 && boss) {
      this.pickups.push({ x: p.x, y: p.y, kind: "apple", v: 1 });
      this.pickups.push({ x: p.x + 12, y: p.y, kind: "apple", v: 1 });
    } else if (p.kind === 3) {
      this.pickups.push({ x: p.x, y: p.y, kind: "apple", v: 1 });
      this.pickups.push({ x: p.x + 10, y: p.y, kind: "apple", v: 1 });
      this.pickups.push({ x: p.x, y: p.y + 10, kind: "coin", v: 1 });
    }
  }

  updateBossParts(dt: number): void {
    const bosses = this.enemies.filter((e) => e.boss && !e.dead);
    if (!bosses.length) {
      this.bossParts.length = 0;
      return;
    }
    this.bossParts = this.bossParts.filter(p => bosses.some(b => b.id === p.parentId));
    for (const boss of bosses) {
      if (!this.range?.stationary && boss.p2) {
        if (boss.kind === 0) this.tickBeetleP2(boss, dt);
        if (boss.kind === 2) this.tickVoidP2(boss, dt);
        if (boss.kind === 3 && !this.range) this.tickPythonTrail(boss, dt);
      }
      for (const p of this.bossParts) {
        if (p.parentId !== boss.id || !p.mount) continue;
        const { dx, dy, node } = p.mount;
        if (node !== undefined) {
          const seg = boss.segs?.[node];
          if (seg) { p.x = seg.x; p.y = seg.y; }
        } else if (p.part === "core") {
          p.x = boss.x - Math.cos(boss.ang) * BOSS_P2.beetleCoreOffset;
          p.y = boss.y - Math.sin(boss.ang) * BOSS_P2.beetleCoreOffset;
        } else {
          p.x = boss.x + dx;
          p.y = boss.y + dy;
        }
      }
    }
  }

  private tickPythonTrail(boss: Enemy, dt: number): void {
    const tail = boss.segs?.at(-1);
    if (!tail || dt <= 0) return;
    const wait = boss.nextFlame ?? 0;
    if (wait <= 1e-8) {
      this.zones.push({ x: tail.x, y: tail.y, r: 22, t: BOSS_P2.pythonBurn, dps: BOSS_P2.pythonDps,
        color: "#ff4735", kind: "fire", side: "enemy" });
    }
    boss.nextFlame = wait + (wait <= 1e-8 ? BOSS_P2.pythonFlameInterval : 0) - dt;
  }

  private exposeBeetle(e: Enemy) {
    // 弱点朝向冲锋来路，避免甲虫贴墙时核心藏进场外。
    if (e.cx || e.cy) e.ang = Math.atan2(e.cy || 0, e.cx || 0);
    e.stunT = BOSS_P2.beetleStun;
    e.charge = 0;
    if (!this.bossParts.some(p=>p.parentId===e.id && p.part==="core"))
      this.bossParts.push(this.makePart(e, "core", e.x, e.y, BOSS_P2.beetleCoreR, BOSS_P2.beetleCoreHp));
    this.report("expose");
  }

  tickBeetleP2(e: Enemy, dt: number): void {
    const index = this.bossParts.findIndex(p => p.parentId === e.id && p.part === "core");
    if ((e.stunT || 0) > 0) {
      if (index < 0) this.bossParts.push(this.makePart(e, "core", e.x, e.y, BOSS_P2.beetleCoreR, BOSS_P2.beetleCoreHp));
      return;
    }
    if (index >= 0) this.bossParts.splice(index, 1);
    if ((e.charge || 0) > 0) {
      e.atk -= dt;
      if (e.atk <= 0) {
        e.atk = BOSS_P2.beetleFanDt;
        for (let i = -1; i <= 1; i++) this.spawnBullet(e.x, e.y, e.ang + i * 0.28, { spd: 220, dmg: e.dmg * 0.55, r: 6, color: "#ff4d9a", alpha: 1, life: 2.2, enemy: true });
      }
      if (e.x <= 40 || e.y <= 40 || e.x >= ARENA.width - 40 || e.y >= ARENA.height - 40) {
        this.exposeBeetle(e);
      }
    }
  }

  tickVoidP2(e: Enemy, dt: number): void {
    e.gravT = (e.gravT || BOSS_P2.voidHoleEvery) - dt;
    if ((e.gravOn || 0) > 0) {
      e.gravOn = (e.gravOn || 0) - dt;
      if (this.run) {
        const h = this.run.segs[0];
        const d = dist(h.x, h.y, e.x, e.y) || 1;
        h.x += ((e.x - h.x) / d) * 90 * dt;
        h.y += ((e.y - h.y) / d) * 90 * dt;
      }
    } else if ((e.gravT || 0) <= 0) {
      e.gravT = BOSS_P2.voidHoleEvery;
      e.gravOn = BOSS_P2.voidHoleDur;
      const node = this.bossParts.find((p) => p.parentId === e.id && p.part === "node");
      if (node) {
        this.report("pull");
        node.dead = false;
        node.broken = false;
        node.hp = node.maxHp;
      }
    }
  }

  heatCapsuleHtml(): string {
    const cur = clampHeat(this.save.data.heat);
    const soul = HEAT_LEVELS[cur]?.soul || 0;
    return `<button type="button" class="alt heat-capsule" data-act="heatModal">${r34Icon("heat_flame", 14)} 难度 · 热度 ${cur} <span>+${soul}% 蛇魂</span></button>`;
  }

  showHeatModal(): void {
    this.state = "menu";
    this.evoOpen = true;
    $("overlay").classList.remove("hidden", "play");
    const preview = $("overlay").querySelector<HTMLElement>(".menu-panel, .bay-page")?.dataset.preview;
    const button = this.campaignButton(this.save.resume(false), preview !== this.save.data.char);
    renderBayPage($("overlay"), this.save.data, "heatModal", button + heatContent(this.save.data));
    this.syncAssetBar();
  }

  medalImg(key: string, cls: string, alt: string): string {
    return `<img class="${cls}" alt="${alt}" src="${assetUrl(key + ".webp")}" />`;
  }

  gloryBarHtml(): string {
    const bits: string[] = [];
    if (this.save.data.bestRank) bits.push(this.medalImg(RANK_MEDAL[this.save.data.bestRank], "glory-thumb", `评级 ${this.save.data.bestRank}`));
    if (this.save.data.gloryHeat10) bits.push(this.medalImg("medals/medal_heat10", "glory-thumb", "Heat 10"));
    if (this.save.data.gloryEndless) bits.push(this.medalImg("medals/medal_endless", "glory-thumb", "无尽远征"));
    if (!bits.length) return "";
    return `<div class="glory-bar" aria-label="荣耀徽章">${bits.join("")}</div>`;
  }

  rankBannerHtml(): string {
    if (!this.run) return "";
    const grade = this.lastRank;
    const extra = [];
    if (this.run.heat >= 10 && (this.run.wavesCleared >= 20 || this.save.data.gloryHeat10)) extra.push(this.medalImg("medals/medal_heat10", "glory-medal pop-in", "Heat 10 荣耀"));
    const endlessWave = this.run.endless ? this.run.wave : this.save.data.stats.endlessBest;
    if (endlessWave >= 25 || this.save.data.gloryEndless) extra.push(this.medalImg("medals/medal_endless", "glory-medal pop-in", "无尽远征荣耀"));
    return `<div class="rank-banner">${this.medalImg(RANK_MEDAL[grade], "rank-medal pop-in", `评级 ${grade}`)}<div><b>评级 ${grade}</b><div class="sub">波次 ${this.run.wavesCleared} · 无伤 ${this.run.flawlessWaves} · 撞击击破 ${this.run.ramKills} · Heat ${this.run.heat}</div></div>${extra.join("")}</div>`;
  }

  tickTurnJuice(prev: number, heading: number, dt: number, sharpBoost: boolean): void {
    if (!this.run) return;
    if (!isSharpTurn(prev, heading, dt, sharpBoost) || this.sparkCd > 0) return;
    const head = this.run.segs[0];
    const turn = heading - prev;
    const side = turn >= 0 ? -1 : 1;
    const out = heading + (side * Math.PI) / 2;
    const n = sparkCount(Math.abs(heading - prev) / Math.max(dt, 1 / 120));
    for (let i = 0; i < n; i++) {
      this.particles.spawn(head.x + Math.cos(out) * 16, head.y + Math.sin(out) * 16, Math.cos(out) * (70 + i * 18), Math.sin(out) * (70 + i * 18), 0.22, i % 2 ? 0xffd24a : 0x67e8f9, 2.6);
    }
    this.tailWhip = side;
    this.sparkCd = 0.12;
  }

  isBurningTarget(e: Enemy): boolean {
    if (e.poisonT > 0) return true;
    if (this.lava.some((z) => dist(e.x, e.y, z.x, z.y) < 22)) return true;
    return this.zones.some((z) => z.side !== "enemy" && (z.kind === "fire" || z.kind === "dragon" || z.kind === "vent") && dist(e.x, e.y, z.x, z.y) < z.r + e.r);
  }

  flashPartBreak(): void {
    this.edgeFlash = 0.18;
    const el = document.getElementById("edgeFlash");
    if (!el) return;
    el.classList.remove("hidden", "on", "part-break");
    void el.offsetWidth;
    el.classList.add("on", "part-break");
  }

  syncCrisisHud(): void {
    const pulse = document.getElementById("crisisPulse");
    const guide = document.getElementById("appleGuide");
    if (!pulse || !guide) return;
    const head = this.run?.segs[0];
    const low = !!(this.run && this.state === "play" && head && head.hp / head.maxHp < JUICE.lowHpRatio);
    pulse.classList.toggle("hidden", !low);
    pulse.classList.toggle("on", low);
    if (!low || !head) {
      guide.classList.add("hidden");
      guide.innerHTML = "";
      return;
    }
    const apple = this.pickups.filter((p) => p.kind === "apple").sort((a, b) => dist(a.x, a.y, head.x, head.y) - dist(b.x, b.y, head.x, head.y))[0];
    if (!apple) {
      guide.classList.add("hidden");
      guide.innerHTML = "";
      return;
    }
    const sx = (apple.x - this.cam.x) * this.zoom + this.viewW / 2;
    const sy = (apple.y - this.cam.y) * this.zoom + this.viewH / 2;
    const cx = this.viewW / 2;
    const cy = this.viewH / 2;
    // 屏内已有落点标记，低血量方向箭头只引导寻找屏外苹果。
    if (sx >= 0 && sx <= this.viewW && sy >= 0 && sy <= this.viewH) {
      guide.classList.add("hidden");
      guide.innerHTML = "";
      return;
    }
    const ang = Math.atan2(sy - cy, sx - cx);
    const rx = Math.min(this.viewW, this.viewH) * 0.42;
    const x = cx + Math.cos(ang) * rx;
    const y = cy + Math.sin(ang) * rx;
    guide.classList.remove("hidden");
    guide.innerHTML = `<div class="apple-arrow" style="left:${x}px;top:${y}px;transform:translate(-50%,-50%) rotate(${ang}rad)"></div>`;
  }

  synergyHudHtml(): string {
    if (!this.run) return "";
    const ids = this.run.segs.map((s) => s.weaponId);
    const chips = WEAPON_SCHOOLS.map((school) => {
      const n = countSchool(ids, school);
      if (this.isTouchUi() && n < 2) return "";
      const bond = schoolBond(n);
      return `<span class="syn-chip ${bond.tier ? "on" : ""}" title="${SCHOOL_NAME[school]} ${n} 件 · 羁绊 ${bond.tier || 0} · 伤害 x${bond.dmgMul.toFixed(2)} · 冷却 x${bond.cdMul.toFixed(2)}">${r34Icon(SCHOOL_ICON[school], 12)} ${n}<i>${bond.tier || "-"}</i></span>`;
    }).join("");
    return chips ? `<div class="synergy-bar">${chips}</div>` : "";
  }

  isTouchUi(): boolean {
    return isTouchUiHint();
  }

  syncBgm(): void {
    if (this.range) return this.audio.playBgm("S03");
    if (this.state === "menu" || !this.run || this.run.settled) return this.audio.playBgm("T00");
    if (this.pocket) return this.audio.playBgm(battleTrack(this.run.wave, this.run.route, this.pocket.type));
    if (this.phase === "rest" || this.phase === "return") return this.audio.playBgm("S02");
    if (document.querySelector(".wave-intro")) return this.audio.playBgm("S01");
    const p2 = isBossWave(this.run.wave) && this.enemies.some(e => e.boss && !e.clone && e.p2);
    this.audio.playBgm(battleTrack(this.run.wave, this.run.route, undefined, p2));
  }

  placeDecals(chapter: number): void {
    const n = 6 + Math.floor(Math.random() * 5);
    this.decals = Array.from({ length: n }, () => ({
      x: rnd(180, ARENA.width - 180),
      y: rnd(180, ARENA.height - 180),
      rot: rnd(0, Math.PI * 2),
      a: rnd(0.22, 0.32),
    }));
    void chapter;
  }

  drawDecals(put: (key: string, tex: string, x: number, y: number, rot: number, size?: number, alpha?: number, pixels?: boolean, sizeH?: number) => void): void {
    const key = DECAL_BY_CHAPTER[chapterOf(this.run?.wave || 0)] || DECAL_BY_CHAPTER[0];
    if (!this.registry.hasFile(key)) return;
    this.decals.forEach((d, i) => put("dc" + i, key, d.x, d.y, d.rot, 92, d.a, true));
  }

  drawR4Props(put: (key: string, tex: string, x: number, y: number, rot: number, size?: number, alpha?: number, pixels?: boolean, sizeH?: number) => void): void {
    if (this.liveEvent?.id === "orbital_drop" && this.registry.hasFile("props/orbital_drop")) {
      put("drop", "props/orbital_drop", this.liveEvent.x, this.liveEvent.y, 0, 72, 0.95, true);
    }
    if (this.marketMark && this.registry.hasFile("props/black_market")) {
      put("market", "props/black_market", this.marketMark.x, this.marketMark.y, 0, 68, 0.92, true);
    }
    if (this.repairPad) {
      const { x,y,bay } = this.repairPad;
      if (!this.registry.textures.has("support/bay")) this.registry.textures.set("support/bay", Texture.from(supportArt("bay")));
      put("bay","support/bay",x,y,0,bay ? 106 : 72,0.9,true);
      const radius = bay ? BAY.radius : 36;
      this.fx.circle(x,y,radius).fill({color:0x38eb9c,alpha:0.06}).stroke({width:2,color:0x60ffa5,alpha:0.66});
      if (bay) {
        const ratio = bay.paid ? bay.left/BAY.capacity : Math.min(1,bay.wait/BAY.hold);
        if (ratio) this.strokeArc(this.fx,x,y,radius-5,-Math.PI/2,Math.PI*(2*ratio-0.5),{width:5,color:0xa6ffda,alpha:1});
      }
    }
  }

  drawR4World(): void {
    if (this.liveEvent?.id === "orbital_drop") {
      this.fx.circle(this.liveEvent.x, this.liveEvent.y, EVENT_RULES.dropRadius).stroke({ width: 3, color: 0x7dffe8, alpha: 0.7 });
    }
    if (this.liveEvent?.id === "emp_storm") {
      const w = this.liveEvent.safeW;
      const h = this.liveEvent.safeH;
      this.fx.rect(ARENA.width / 2 - w / 2, ARENA.height / 2 - h / 2, w, h).stroke({ width: 4, color: 0xff2e63, alpha: 0.85 });
    }
  }

  playBossCutin(kind: number): void {
    this.bossCutin = { t: 1.4, kind };
    const el = document.getElementById("bossCutin");
    if (!el) return;
    el.classList.remove("hidden");
    const art = el.querySelector(".boss-cutin-art") as HTMLElement | null;
    const title = el.querySelector(".boss-cutin-title");
    if (art) art.style.backgroundImage = `url("${assetUrl(`${BOSS_CUTIN_KEYS[kind]}.webp`)}")`;
    if (title) title.textContent = BOSSES[kind].name + " 降临";
    const emblem = el.querySelector(".boss-warning-emblem") as HTMLElement | null;
    if (emblem) emblem.style.backgroundImage = `url("${assetUrl("vfx_hi/boss_warning_emblem.webp")}")`;
  }

  syncBossCutinDom(): void {
    const el = document.getElementById("bossCutin");
    if (!el || !this.bossCutin) return;
    el.style.opacity = String(Math.min(1, this.bossCutin.t / 0.2, (1.4 - this.bossCutin.t) / 0.15 + 0.2));
  }

  skipBossCutin(): void {
    this.bossCutin = null;
    document.getElementById("bossCutin")?.classList.add("hidden");
  }

  playBossWarnBar(kind: number): void {
    this.pushCombatToast("bossWarn", bossWarnText(kind));
    if (shouldPlayBossAlarm(!this.save.data.sound, this.settings.reduceMotion)) this.audio.bossAlarm();
  }

  playBossP2Cue(e: Enemy): void {
    const cue = consumeBossP2Cue(this.p2CueShown);
    this.p2CueShown = cue.next;
    if (!cue.fire) return;
    this.pushCombatToast("bossP2", bossP2Hint());
    if (!this.settings.reduceMotion) this.p2Shock = { x: e.x, y: e.y, t: 0.7, max: 0.7 };
    if (shouldPlayBossAlarm(!this.save.data.sound, this.settings.reduceMotion)) this.audio.bossP2();
  }

  drawP2Shock(): void {
    if (!this.p2Shock) return;
    const k = 1 - this.p2Shock.t / this.p2Shock.max;
    const r = 36 + k * 220;
    this.fx.circle(this.p2Shock.x, this.p2Shock.y, r).stroke({ width: 6, color: 0x22d3ee, alpha: 0.75 * (1 - k) });
    this.fx.circle(this.p2Shock.x, this.p2Shock.y, r * 0.72).stroke({ width: 3, color: 0xff2e63, alpha: 0.7 * (1 - k) });
  }

  noteFirstToast(kind: FirstToastKind): void {
    const taken = takeFirstToast(this.firstToasts, kind);
    this.firstToasts = taken.flags;
    if (!taken.show || (kind === "coil" && this.isTouchUi() && this.touchTutorial.learned)) return;
    const text = this.isTouchUi() && kind === "coil"
      ? "拖动选向，回中取消"
      : taken.text;
    this.pushCombatToast(kind, text);
  }

  pushCombatToast(kind: CombatToastKind, text: string): void {
    this.combatToasts = enqueueCombatToast(this.combatToasts, kind, text);
    this.syncCombatToastDom();
  }

  tickR14(dt: number): void {
    if (!this.hints.waiting("toast")) this.combatToasts = tickCombatToast(this.combatToasts, dt);
    if (this.p2Shock) {
      this.p2Shock.t -= dt;
      if (this.p2Shock.t <= 0) this.p2Shock = null;
    }
    if (this.copyFlashT > 0) this.copyFlashT = Math.max(0, this.copyFlashT - dt * 1000);
    this.syncCombatToastDom();
  }

  syncCombatToastDom(): void {
    const el = document.getElementById("r14Toast");
    if (!el) return;
    const cur = this.combatToasts.current;
    if (!cur || this.state === "menu") {
      if (el.classList.contains("hidden")) return;
      el.classList.add("hidden");
      el.textContent = "";
      this.hints.place(this);
      return;
    }
    el.classList.remove("hidden");
    el.classList.toggle("warn", cur.kind === "bossWarn" || cur.kind === "coilBreak");
    el.classList.toggle("p2", cur.kind === "bossP2");
    if (el.textContent === cur.text) return;
    el.textContent = cur.text;
    this.hints.place(this);
  }

  buildBattleReport(): string {
    if (!this.run) return this.lastReportText;
    const mode = this.run.daily ? "daily" : this.run.endless || this.run.wave >= CAMPAIGN ? "endless" : "normal";
    return formatBattleReport({
      mode,
      seed: this.run.daily ? this.run.dailyDate : undefined,
      snake: this.run.char,
      protocol: this.run.protocol,
      heat: this.run.heat,
      wave: this.run.wavesCleared,
      score: this.run.challengeScore ?? this.run.score,
      rank: this.lastRank,
      dmgByWeapon: this.reportDamage(),
      crateReport: crateReport(this.run),
      damageSummary: damageSummary(this.run) + (this.run.legacyDamage ? " · 含旧版统计" : ""),
      maxCombo: this.run.maxCombo,
      graze: this.run.grazeCount,
      bounty: this.run.bountyWins,
    });
  }

  async copyBattleReport(): Promise<void> {
    const text = this.buildBattleReport() || this.lastReportText;
    this.lastReportText = text;
    const clip = typeof navigator !== "undefined" ? navigator.clipboard : null;
    await copyPlainText(text, clip, document);
    const btn = document.getElementById("copyReportBtn");
    if (btn) btn.textContent = "已复制";
    this.copyFlashT = R14_TOAST.copyFlashMs;
    window.setTimeout(() => {
      const live = document.getElementById("copyReportBtn");
      if (live) live.textContent = "复制战报";
    }, R14_TOAST.copyFlashMs);
  }

  openRouteSelect(previous?: [RouteId, RouteId] | null): void {
    if (!this.run) return;
    this.phase = "rest";
    const head = this.run.segs[0];
    const hpRatio = head.maxHp > 0 ? head.hp / head.maxHp : 1;
    const hasParalyzed = this.run.segs.some((s) => s.paralyzed && (s.kind === "weapon" || s.kind === "ultimate" || s.kind === "support"));
    // 旧版选区存档保留已抽中的候选。新版落定一次后直接保存到商店，读档不重抽。
    this.chooseRoute(rollDistrict(this.run.wave, this.run.heat, hpRatio, hasParalyzed, this.runRng, previous));
  }

  chooseRoute(id: RouteId): void {
    if (!this.run || this.flight.active || this.pocket) return;
    this.run.route = id;
    if (id === "rift_zone") this.run.pendingRift = pickRift(this.runRng);
    else delete this.run.pendingRift;
    this.run.eliteZone = id === "elite_zone";
    this.run.repairZone = id === "repair_zone";
    this.run.shopDiscount = id === "black_market_zone";
    this.run.nextWaveBlackMarket = id === "black_market_zone";
    this.run.blackMarket = id === "black_market_zone";
    if (id === "black_market_zone") this.run.shopFreeRefresh = Math.max(this.run.shopFreeRefresh, 1);
    this.phase = "rest";
    this.state = "play";
    this.showShop();
    this.syncBgm();
  }

  applyRouteWaveSetup(): void {
    if (!this.run) return;
    this.repairPad = null;
    this.marketMark = null;
    if (this.run.repairZone) {
      const h = this.run.segs[0];
      for (let i = 0; i < 4; i++) this.pickups.push({ x: h.x + rnd(-160, 160), y: h.y + rnd(-160, 160), kind: "apple", v: 1 });
      this.repairPad = { x: h.x + 140, y: h.y + 40 };
    }
    if (this.run.nextWaveBlackMarket) {
      this.marketMark = { x: this.run.segs[0].x + 180, y: this.run.segs[0].y - 80 };
      this.dropCrate(this.run.segs[0].x - 120, this.run.segs[0].y + 60, "market");
    }
    if (this.run.eliteZone && eliteChance(this.run.wave, this.run.heat) <= 0) {
      const h = this.run.segs[0];
      this.showBanner("精英小队接近");
      for (let i = 0; i < 3; i++) this.spawnEnemy("grunt", true, { x: h.x + 260, y: h.y - 80 + i * 50 }, true);
    }
  }

  applyRouteClearRewards(): void {
    if (!this.run) return;
    if (this.run.repairZone) {
      for (const s of this.run.segs) {
        s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.5);
        if (s.paralyzed) s.paralyzed = false;
      }
    }
    this.run.route = null;
    delete this.run.pendingRift;
    this.run.eliteZone = false;
    this.run.repairZone = false;
    this.run.shopDiscount = false;
    this.run.nextWaveBlackMarket = false;
    this.run.blackMarket = false;
  }

  stationTarget(card: GunCard) {
    const segs=this.run!.segs;
    const choices=segs.filter(s=>s.kind==="weapon" && s.weaponId===card.id && !s.trial);
    const selected=choices.find(s=>s.id===this.upgradeTargets.get(card))
      ?? choices.find(s=>(s.grade??0)===(card.grade??0) && canUpgradeGun(s,card))
      ?? choices.find(s=>canUpgradeGun(s,card)) ?? sameGun(choices,card) ?? choices[0];
    return {choices, selected};
  }

  /** 两种购买动作共用同一张卡和一次撤销。选择目标只切换显示，不花金币。 */
  private buyStationWeapon(action:"buyW"|"upgradeW"|"targetW", arg:string):void {
    if (!this.inSupply()) return;
    const r=this.run!;
    const [id,index]=arg.split("~");
    const card=index===undefined ? onSale(r,this.save.data,"weapon",id) : r.shopOffers[Number(index)];
    if (!card || card.sold || card.kind!=="weapon" || card.id!==id ||
        !onSale(r,this.save.data,"weapon",id)) return;
    const {choices,selected}=this.stationTarget(card);
    if (action==="targetW") {
      if (choices.length>1) {
        this.upgradeTargets.set(card,choices[(choices.indexOf(selected)+1)%choices.length].id);
        this.renderShop();
      }
      return;
    }
    const price=shopWeaponPrice(r.wave,r.heat,r.shopDiscount);
    const limit=this.dailyMods().shopBuyLimit;
    const upgrade=action==="upgradeW";
    if (upgrade && (!selected || !canUpgradeGun(selected,card))) return;
    const merge=!upgrade && canCombine(r.segs,card);
    if (!upgrade && !merge && this.armoryFull()) {
      return stationAlert("主武器位已满", `已使用 ${this.armoryUsed()}/${this.armorySlots()} 个主武器位。可合体或去蛇身编组卖出武器。`, r.wave>=1);
    }
    if (!upgrade && !merge && !this.canMountBody()) {
      return stationAlert("蛇节已装满", `当前 ${r.segs.length-1}/${this.bodySlots()} 节。拾取零件长出新节，或去编组腾出位置。`, true);
    }
    if (limit>0 && r.shopBuys>=limit) return stationAlert("已达购买上限",`本次挑战最多可购买 ${limit} 件装备。`);
    if (r.gold<price) return stationAlert("金币不足", `购买${WEAPONS[card.id].name}还差 ${price-r.gold} 金币。`);
    this.snapshotShop();
    if (upgrade) {
      if (!grantMod(selected,card,false)) return;
      this.hullFx.assemble(selected,"upgrade");
    } else if (merge) {
      this.addWeaponCopy(sameGun(r.segs,card)!);
    } else {
      if (!this.giveWeapon(card.id,1,card.grade,true)) return;
      const gun=r.segs.find(s=>s.weaponId===card.id && !choices.includes(s) && !s.trial)!;
      this.hullFx.assemble(gun,"upgrade");
    }
    r.gold-=price;
    r.shopBuys++;
    card.sold=true;
    r.purchaseWave=r.wave;
    const ready=this.checkEvolve();
    if (this.settings.battleText && !this.range) {
      const key = r.shopDiscount && !upgrade ? `shop_${r.char}` as const : `upgrade_${r.char}` as const;
      this.stationText = this.logLines([this.dispatch.pick(key)]);
    }
    this.renderShop();
    if (ready.length) this.assembly.offer(this,ready);
  }

  acquireCard(card: GunCard): boolean {
    const r=this.run!;
    const owned=sameGun(r.segs,card);
    if (!owned && !this.giveWeapon(card.id,1,card.grade)) return false;
    const gun=owned ?? sameGun(r.segs,card)!;
    if (!grantMod(gun,card,!owned)) return false;
    if (owned) this.addWeaponCopy(gun);
    else this.hullFx.assemble(gun,"upgrade");
    return true;
  }

  addWeaponCopy(gun: Seg): void {
    const r=this.run!;
    const old=gun.grade??0;
    const freed=collectCopy(r.segs,gun,r.wave);
    for(const part of freed) recallWing(part);
    if (freed.length) r.pendingBranches=prunePendingBranches(r.segs,r.pendingBranches);
    const merged=old!==(gun.grade??0);
    this.hullFx.assemble(gun,merged?"merge":"upgrade",old);
    if (merged) {
      this.audio.fuse();
      this.showBanner(WEAPONS[gun.weaponId!].name + " · 升至" + RARITY[gun.grade!].name);
    }
  }

  private inSupply():boolean {
    return this.shopView==="home" && this.phase==="rest" && this.state==="ui" && !overlayHidden()
      && !!document.querySelector(".station-home .supply-grid") && !document.querySelector(".station-alert[open]") && !this.inspectHtml;
  }

  private buyTailMod(key:string):void {
    const r=this.run;
    if (!r?.tail || !this.inSupply()) return;
    const card=onSale(r,this.save.data,"mod",key);
    if (card?.kind!=="mod") return;
    const limit=this.dailyMods().shopBuyLimit;
    if (limit>0 && r.shopBuys>=limit) return stationAlert("已达购买上限",`本次挑战最多可购买 ${limit} 件装备。`);
    const cost=tailCost(r.tail,card.id);
    if (r.gold<cost) return stationAlert("金币不足",`还差 ${cost-r.gold} 金币。`);
    this.snapshotShop();
    r.tail[card.id]++;
    r.gold-=cost;
    r.shopBuys++;
    card.sold=true;
    this.audio.fuse();
    this.renderShop();
  }

  ensureShopOffers(reroll = false, boost: readonly WeaponId[] = []): void {
    const r=this.run!;
    const arrival=r.shopWave!==r.wave;
    // 真正重新进站时恢复权重。同一波回来保留原货架、已购标记和刷新费用。
    if (arrival || r.leftShop) {
      delete r.shopSkips;
      delete r.leftShop;
    }
    // 每波仅在第一次进站发牌。已买的牌留在原位，编组、撤销、续局都不能免费补牌。
    if (!reroll && !arrival && r.shopModSeed!==undefined) {
      // 移除旧版换装卡和多出的辅助装备，不重抽其他商品。
      r.shopOffers=normalizeSupplyOffers(r.shopOffers);
      return;
    }
    if (arrival) {
      const chapter=grantChapterFreeRefresh(r.wave,r.blackMarket?1:0,r.chapterRefreshWave);
      r.shopFreeRefresh=chapter.free+this.save.meta("reroll");
      r.chapterRefreshWave=chapter.grantedWave;
      r.shopRerollN=0;
    }
    if (reroll && !arrival) r.shopSkips=skipsAfterRefresh(r.shopOffers,r.shopSkips);
    const pool=supplyPool(r,this.save.data);
    const hand=dealSupply(pool,r.supplySize,r.shopOffers,this.shopRng,{
      boost, trackingWeight:this.talent("tracking"), allowExtraGrades:true, skips:r.shopSkips,
    });
    const guns=hand.filter((c):c is GunCard=>c.kind==="weapon");
    const full=this.armoryFull() || !hasFreeMount(this);
    for (const [i,c] of guns.entries()) {
      const other=guns.slice(0,i).find(x=>x.id===c.id);
      // 满位时自然抽到已装型号，首张对齐可升级目标的品质，不再改写其他型号。
      const target=full && !other ? supplyTarget(r.segs,c.id) : undefined;
      const fixed=target ? target.grade??0 : undefined;
      const rolled=rollGun(c.id,r.segs,this.save.meta("luck"),r.perks.luck??0,this.shopRng,other,fixed,r.wave);
      Object.assign(c,rolled);
    }
    r.shopOffers=hand;
    r.shopModSeed=Math.floor(this.shopRng()*0x100000000);
    r.shopWave=r.wave;
  }

  canRerollShop(): boolean {
    const r=this.run;
    const cap=this.dailyMods().shopBuyLimit;
    return !!r && this.shopView==="home" && this.phase==="rest" && this.state==="ui"
      && !(cap>0 && r.shopBuys>=cap) && hasNewSupply(supplyPool(r,this.save.data,skipsAfterRefresh(r.shopOffers,r.shopSkips)),r.shopOffers);
  }

  rerollShop(): void {
    if (!this.run || !this.inSupply() || !this.canRerollShop()) return;
    if (!this.guardAction()) return;
    this.releaseAction();
    const quote = shopRerollQuote({
      heat: this.run.heat,
      paidCount: this.run.shopRerollN,
      free: this.run.shopFreeRefresh,
      protocol: this.protocolMods(),
    });
    const next = applyShopReroll({ gold: this.run.gold, free: this.run.shopFreeRefresh, paidCount: this.run.shopRerollN, quote });
    if (!next.ok) return;
    this.run.gold = next.gold;
    this.run.shopFreeRefresh = next.free;
    this.run.shopRerollN = next.paidCount;
    this.run.shopUndo = null;
    // 每波仅首次实际付费生效。免费刷新、重进、换配方、撤销与读档都不能重置付费次数。
    const boost = !quote.free && next.paidCount === 1 ? trackedMissing(this.run) : [];
    this.ensureShopOffers(true, boost);
    this.renderShop();
    document.querySelector(".shop-body")!.scrollTop=0;
    document.querySelector(".supply-grid")?.classList.add("drawing");
  }

  updateR4Events(dt: number): void {
    if (!this.run || this.run.wave < 2 || isBossWave(this.run.wave) || this.eventTried) return;
    this.eventDelay -= dt;
    if (this.eventDelay > 0) return;
    // 满员时给下一次击杀留出事件抽取窗口，不抢位、不额外塞怪。
    if (this.eventDelay > -3 && !canSpawnFoe(this.run.wave, "grunt", this.enemies)) return;
    this.eventTried = true;
    // 每波只抽一次，前两波不插入任务，第三、四波只开放赏金合约。
    if (this.run.wave + 1 < EVENT_RULES.minWave || this.waveEventFired || this.bounty) return;
    const room = encounter(this.run.wave).max - this.enemies.filter(e => !e.dead && !e.boss).length;
    if (Math.random() < EVENT_RULES.chance) {
      this.startLiveEvent(pickEvent(Math.random, this.run.wave, room));
    } else if (room > 0 && Math.random() < 0.5) {
      this.waveEventFired = true;
      this.randomEvent();
    }
  }

  startLiveEvent(id: EventId): void {
    if (!this.run) return;
    this.waveEventFired = true;
    const h = this.run.segs[0];
    const at = openGround(this.terrain, clamp(h.x + rnd(-220, 220), 160, ARENA.width - 160), clamp(h.y + rnd(-180, 180), 160, ARENA.height - 160), 60);
    this.liveEvent = createEvent(id, at.x, at.y, eventWindow());
    this.showBanner(EVENTS[id].name);
    if (id === "energy_surge") this.surgeT = EVENT_RULES.surgeDur;
    if (id === "bounty_hunter") {
      const type = encounter(this.run.wave).foes.elite_commander ? "elite_commander" : "grunt";
      const e = this.spawnEnemy(type, true, { x: h.x + 260, y: h.y }, true);
      if (e) {
        e.bounty = true;
        e.hp = ENEMY.tank.hp * scaleHp(this.run.wave) * bountyHpMulFor(this.run.wave) * heatMods(this.run.heat).enemyHp;
        e.maxHp = e.hp;
        e.spd *= 1.45;
        this.bountyId = e.id;
      }
    }
    if (id === "medic_convoy") {
      for (let i = 0; i < EVENT_RULES.medicCount; i++) {
        const e = this.spawnEnemy("medicDrone", false, { x: 80, y: 200 + i * 80 }, true);
        if (e) {
          e.convoy = true;
          e.spd = 140;
        }
      }
    }
    if (id === "bounty_hunter" && !this.enemies.some(e => e.id === this.bountyId && e.bounty && !e.dead)) return;
    if (id === "medic_convoy" && !this.enemies.some(e => e.convoy && !e.dead)) return;
    this.report(id);
  }

  updateR4(dt: number): void {
    if (this.surgeT > 0 && this.surgeT <= dt) this.report("energy_surge_end");
    this.surgeT = Math.max(0, this.surgeT - dt);
    if (!this.liveEvent || !this.run) {
      this.syncEventBar();
      return;
    }
    const h = this.run.segs[0];
    if (this.liveEvent.id === "orbital_drop") this.liveEvent = tickOrbitalDrop(this.liveEvent, h.x, h.y, dt);
    else if (this.liveEvent.id === "emp_storm") {
      const next = tickEmpStorm(this.liveEvent, h.x, h.y, dt);
      this.liveEvent = next.ev;
      if (next.outside) this.groundDamage(h, EVENT_RULES.empDps, dt, "电磁风暴");
    } else {
      if (this.liveEvent.id === "bounty_hunter" && !this.liveEvent.done && this.liveEvent.t > 5 && this.liveEvent.t - dt <= 5 &&
          this.enemies.some(e => e.id === this.bountyId && e.bounty && !e.dead)) this.report("bounty_escape");
      this.liveEvent.t -= dt;
      if (this.liveEvent.id === "energy_surge" && this.liveEvent.t <= 0) this.liveEvent.done = true;
      if (this.liveEvent.id === "medic_convoy") {
        const field = this.run.segs.find(s => s.support === "field" && !s.paralyzed);
        for (const e of this.enemies) if (e.convoy && !e.dead) e.x += e.spd * fieldSpeed(field, e) * dt;
        if (this.liveEvent.t <= 0) this.liveEvent.done = true;
      }
      if (this.liveEvent.id === "bounty_hunter" && this.liveEvent.t <= 0 && !this.liveEvent.done) this.liveEvent.failed = true;
    }
    if (this.liveEvent.done) {
      this.save.data.eventsDone++;
      if (this.liveEvent.id === "orbital_drop") {
        this.dropCrate(this.liveEvent.x, this.liveEvent.y, "orbital");
        this.run.gold += EVENT_RULES.dropGold;
        this.run.goldEarned += EVENT_RULES.dropGold;
        this.awardSupplyDrop();
        this.report("dropDone");
      }
      if (this.liveEvent.id === "emp_storm") {
        this.run.gold += EVENT_RULES.empGold;
        this.run.goldEarned += EVENT_RULES.empGold;
        applyEmpSurviveHeal(this.run.segs, EVENT_RULES.empHeal);
        this.showBanner("电磁风暴结束 · 蛇头恢复 15%");
        this.report("empDone");
      }
      this.liveEvent = null;
    } else if (this.liveEvent.failed) this.liveEvent = null;
    this.syncEventBar();
  }

  syncEventBar(): void {
    const el = document.getElementById("eventBar");
    if (!el) return;
    if (!this.liveEvent) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }
    const spec = EVENTS[this.liveEvent.id];
    const pct = Math.max(0, this.liveEvent.t / this.liveEvent.max) * 100;
    el.classList.remove("hidden");
    el.innerHTML = `${r34Icon(spec.icon, 14)} ${spec.name}<i style="width:${pct}%"></i>`;
  }

  applySettings(): void {
    if (!this.range && !this.trial) persistSettings(this.settings);
    this.audio.setMix(this.settings);
    this.audio.setVolume(this.settings.volume);
    this.audio.setBgmOn(this.settings.bgm);
    this.audio.setEnabled(this.save.data.sound && this.settings.volume > 0.001);
    document.documentElement.classList.toggle("reduce-motion", this.settings.reduceMotion);
    this.quality.set(this.settings.quality);
    this.applyQuality();
  }

  applyQuality(): void {
    if (!this.engineReady) return;
    const res = this.quality.resolution(window.devicePixelRatio || 1);
    if (Math.abs(this.app.renderer.resolution - res) > 0.01) {
      this.app.renderer.resolution = res;
      this.app.renderer.resize(this.viewW, this.viewH);
    }
    this.weather.share = this.quality.profile.weather;
    this.terrainView.shine = this.quality.profile.waterShine;
  }

  spawnDashTrail(x: number, y: number, heading: number, dt: number): void {
    this.dashFxT += dt;
    if (this.dashFxT < 0.03) return;
    this.dashFxT %= 0.03;
    const back = heading + Math.PI;
    this.particles.spawn(x + Math.cos(back) * 10, y + Math.sin(back) * 10, Math.cos(back) * 40, Math.sin(back) * 40, 0.22, 0x67e8f9, 3.2);
    this.particles.spawn(x, y, rnd(-18, 18), rnd(-18, 18), 0.16, 0xf59e0b, 2.2);
  }

  tickToast(dt: number): void {
    if (!this.achToast) return;
    this.achToast.t -= dt;
    const el = document.getElementById("achToast");
    if (!el) return;
    if (this.achToast.t <= 0) {
      this.achToast = null;
      el.classList.add("hidden");
      return;
    }
    el.classList.remove("hidden");
    el.innerHTML = this.achToast.html || this.achToast.text;
  }

  showAchToast(name: string, id?: string): void {
    const cat = id && id in ACH_CATEGORY_OF ? ACH_CATEGORY_OF[id as keyof typeof ACH_CATEGORY_OF] : "basic";
    const html = `${this.medalImg(ACH_CATEGORY_MEDAL[cat], "ach-medal", ACH_CATEGORY_NAME[cat])}<span>成就达成 · ${name}</span>`;
    this.achToast = { text: "成就达成 · " + name, html, t: 2.8 };
    const el = document.getElementById("achToast");
    if (el) {
      el.classList.remove("hidden");
      el.innerHTML = html;
    }
  }

  tickAchievements(won = false): void {
    const save = this.save.data;
    const before = ACHIEVEMENTS.filter((a) => save.achievements[a.id]?.unlocked).map((a) => a.id);
    if (won || save.stats.wins > 0) bumpAchievement(save.achievements, "first_win", 1);
    bumpAchievement(save.achievements, "campaign_bosses", save.stats.bosses);
    bumpAchievement(save.achievements, "chip_collector", Object.keys(save.chipsOwned).length);
    bumpAchievement(save.achievements, "event_ace", save.eventsDone);
    bumpAchievement(save.achievements, "armor_break", save.partsBroken);
    if (save.evos.stormgun) bumpAchievement(save.achievements, "fusion_master", 1);
    if (this.run) {
      bumpAchievement(save.achievements, "ram_master", this.run.ramKills);
      bumpAchievement(save.achievements, "tycoon", this.run.gold);
      const ids = this.run.segs.map((s) => s.weaponId);
      if (WEAPON_SCHOOLS.some((school) => countSchool(ids, school) >= 6)) bumpAchievement(save.achievements, "full_fire", 1);
      if (this.run.hyperDmg + this.run.hyperSlots > 0) bumpAchievement(save.achievements, "hyper_core", 1);
      const waveNow = displayedWaveOf(this.run.wave);
      if (this.run.endless || waveNow >= 21) {
        bumpAchievement(save.achievements, "endless_25", Math.max(save.stats.endlessBest, waveNow));
        bumpAchievement(save.achievements, "endless_30", Math.max(save.stats.endlessBest, waveNow));
      }
    }
    bumpAchievement(save.achievements, "endless_25", save.stats.endlessBest);
    bumpAchievement(save.achievements, "endless_30", save.stats.endlessBest);
    if (won && this.run) {
      if (this.run.heat >= 1) bumpAchievement(save.achievements, "heat_1", 1);
      if (this.run.heat >= 5) bumpAchievement(save.achievements, "heat_5", this.run.heat);
      if (this.run.heat >= 10) bumpAchievement(save.achievements, "heat_10", 10);
    }
    if (save.stats.bestHeatClear >= 1) bumpAchievement(save.achievements, "heat_1", 1);
    if (save.stats.bestHeatClear >= 5) bumpAchievement(save.achievements, "heat_5", save.stats.bestHeatClear);
    if (save.stats.bestHeatClear >= 10) bumpAchievement(save.achievements, "heat_10", 10);
    for (const def of ACHIEVEMENTS) {
      if (save.achievements[def.id]?.unlocked && !before.includes(def.id)) {
        this.showAchToast(def.name, def.id);
        if (def.id === "armor_break") {
          this.save.persist();
        }
      }
    }
  }

  showAchievements(): void {
    this.state = "menu";
    this.evoOpen = true;
    $("overlay").classList.remove("hidden", "play");
    renderBayPage($("overlay"), this.save.data, "achs", medalContent(this.save.data, this.achFilter));
  }

  claimAchievements(): void {
    const got = claimAllAchievements(this.save.data.achievements);
    this.save.data.souls += got.souls;
    this.save.data.evoPoints += got.evo;
    this.save.persist();
    this.showAchievements();
  }

  showSettings(from: "menu" | "pause"): void {
    this.settingsFrom = from;
    this.evoOpen = from === "menu";
    $("overlay").classList.remove("hidden");
    const vol = volumeTier(this.settings.volume);
    const auto = this.touchAutoAttack();
    $("overlay").classList.remove("settle-scene", "settle-win", "settle-lose");
    const body = settingsContent(`
      ${this.isTouchUi() && !this.range ? '<div class="set-row"><span>双指操作教学</span><button class="gold" data-act="practiceSticks">重新练习</button></div>' : ""}
      ${this.isTouchUi() && !this.range ? `<div class="set-row"><span>自动攻击${this.run?.chips.includes("auto_attack") ? "（芯片装配期间）" : ""}</span><button class="${auto ? "set-on" : "set-off"}" data-act="setTouchAttack" aria-pressed="${auto}">${auto ? "开启" : "关闭"}</button></div>` : ""}
      <div class="set-row"><span>转向手感</span><button class="${this.settings.turnFeel !== "agile" ? "set-on" : "set-off"}" data-act="setTurn" data-arg="standard">标准平滑</button><button class="${this.settings.turnFeel === "agile" ? "set-on" : "set-off"}" data-act="setTurn" data-arg="agile">敏捷响应</button></div>
      <div class="sub turn-feel-hint">${TURN_FEEL_HINT}</div>
      ${this.ctrlHelpHtml()}
      ${this.trial ? '<div class="set-row trial-row"><span>全解锁试玩<small>设置和进度仅在本页生效</small></span><button class="alt" data-act="exitTrial">退出试玩</button></div>' : developerSetting()}
    `, `
      <div class="set-row"><span>战场文字播报</span><button aria-pressed="${this.settings.battleText}" class="${this.settings.battleText ? "set-on" : "set-off"}" data-act="battleText">${this.settings.battleText ? "开启" : "关闭"}</button></div>
      <div class="set-row set-quality"><span>画质${this.settings.quality === "auto" ? `（当前${QUALITY_NAME[this.quality.level]}）` : ""}</span>${(["auto", "high", "medium", "low"] as const).map((q) => `<button class="${this.settings.quality === q ? "set-on" : "set-off"}" data-act="setQuality" data-arg="${q}">${QUALITY_NAME[q]}</button>`).join("")}</div>
      <div class="set-row"><span>屏幕震动</span><button class="${this.settings.shake === "off" ? "set-on" : "set-off"}" data-act="setShake" data-arg="off">关闭</button><button class="${this.settings.shake === "gentle" ? "set-on" : "set-off"}" data-act="setShake" data-arg="gentle">轻柔</button><button class="${this.settings.shake === "standard" ? "set-on" : "set-off"}" data-act="setShake" data-arg="standard">标准</button></div>
      <div class="set-row"><span>顿帧 Hitstop</span><button class="${this.settings.hitstop ? "set-on" : "set-off"}" data-act="setHitstop">${this.settings.hitstop ? "开启" : "关闭"}</button></div>
      <div class="set-row"><span>受击反馈</span><button class="${this.settings.hitFeedback === "fx" ? "set-on" : "set-off"}" data-act="setHitFeedback" data-arg="fx">仅特效</button><button class="${this.settings.hitFeedback === "numbers" ? "set-on" : "set-off"}" data-act="setHitFeedback" data-arg="numbers">飘字</button></div>
      <div class="set-row"><span>伤害数字</span><button class="${this.settings.dmgNumbers ? "set-on" : "set-off"}" data-act="setDmg">${this.settings.dmgNumbers ? "开启" : "关闭"}</button></div>
      <div class="set-row"><span>敌人红色描边</span><button aria-label="敌人红色描边" aria-pressed="${this.settings.enemyOutline}" class="${this.settings.enemyOutline ? "set-on" : "set-off"}" data-act="setEnemyOutline">${this.settings.enemyOutline ? "开启" : "关闭"}</button></div>
      <div class="set-row"><span>己方攻击半透明</span><button aria-label="己方攻击半透明" aria-pressed="${this.settings.translucentWeapons}" class="${this.settings.translucentWeapons ? "set-on" : "set-off"}" data-act="setWeaponOpacity">${this.settings.translucentWeapons ? "开启" : "关闭"}</button></div>
      <div class="set-row"><span>减弱动态效果</span><button class="${this.settings.reduceMotion ? "set-on" : "set-off"}" data-act="setMotion">${this.settings.reduceMotion ? "开启" : "关闭"}</button></div>
    `, `
      <div class="set-row"><span>总音量 ${Math.round(this.settings.volume * 100)}</span><button class="${vol === 40 ? "set-on" : "set-off"}" data-act="setVol" data-arg="40">低</button><button class="${vol === 85 ? "set-on" : "set-off"}" data-act="setVol" data-arg="85">标准</button><button class="${vol === 100 ? "set-on" : "set-off"}" data-act="setVol" data-arg="100">高</button></div>
      ${mixPanel(this.settings)}
    `);
    renderBayPage($("overlay"), this.save.data, "settings", body);
  }

  endlessShopHtml(): string {
    if (!this.run) return "";
    const oc = endlessShopPrice("overclock", this.run.overclockMods);
    const nano = endlessShopPrice("nano", this.run.nanoArmor);
    return `<div class="endless-shop"><b>无尽补给</b>
      <button data-act="buyOverclock" ${this.run.gold < oc ? "disabled" : ""}>${ENDLESS_SHOP.overclock.name} ${oc} 金币 · 已叠 ${this.run.overclockMods}</button>
      <button data-act="buyNano" ${this.run.nanoArmor >= ENDLESS_SHOP.nano.maxCount || this.run.gold < nano ? "disabled" : ""}>${this.run.nanoArmor >= ENDLESS_SHOP.nano.maxCount ? ENDLESS_SHOP.nano.name + " 已满级" : `${ENDLESS_SHOP.nano.name} ${nano} 金币 · 已叠 ${this.run.nanoArmor}`}</button>
      <div class="sub">${ENDLESS_SHOP.overclock.desc}；${ENDLESS_SHOP.nano.desc}</div></div>`;
  }

  buyEndlessMod(kind: "overclock" | "nano"): void {
    if (!this.run) return;
    const owned = kind === "overclock" ? this.run.overclockMods : this.run.nanoArmor;
    const price = endlessShopPrice(kind, owned);
    if (this.run.gold < price) return;
    if (kind === "nano" && this.run.nanoArmor >= ENDLESS_SHOP.nano.maxCount) return;
    this.run.shopUndo = null;
    this.run.gold -= price;
    if (kind === "overclock") this.run.overclockMods++;
    else {
      this.run.nanoArmor++;
      for (const s of this.run.segs) {
        const next = Math.round(s.maxHp * (1 + ENDLESS_SHOP.nano.hp));
        s.hp += next - s.maxHp;
        s.maxHp = next;
      }
    }
    this.renderShop();
  }

  openHyperCore(): void {
    this.savePoint("hyper");
    this.pendingHyper = false;
    this.state = "ui";
    $("overlay").classList.remove("hidden");
    $("overlay").innerHTML = `<div class="panel"><h2>超维核心</h2><div class="sub">击败强化首领，选择一项可叠加奖励。</div>
      <button data-act="hyperDmg">全伤 +15%</button><button class="gold" data-act="hyperSlot" ${this.run!.segs.length - 1 >= this.bodySlots() ? "disabled" : ""}>${this.run!.segs.length - 1 >= this.bodySlots() ? "蛇身已满" : "追加普通节 +1"}</button></div>`;
  }

  takeHyper(kind: "dmg" | "slot"): void {
    if (!this.run) return;
    if (kind === "dmg") this.run.hyperDmg++;
    else {
      if (!this.addNormal()) return;
      this.run.hyperSlots++;
    }
    bumpAchievement(this.save.data.achievements, "hyper_core", 1);
    this.save.persist();
    this.finishChapter();
  }

  private chooseExpedition(endless: boolean): void {
    const campaign = this.save.resume(false);
    const marathon = this.save.resume(true);
    const prior = endless ? campaign : !campaign ? marathon : null;
    if (!prior) return this.playSlot(endless);
    const r = prior.run;
    const progress = r.endless ? "无尽 " + (r.wave - CAMPAIGN + 1)
      : r.wave >= CAMPAIGN ? "主线通关" : "第 " + (r.wave + 1) + " 波";
    const action = endless ? (marathon ? "继续无尽" : "进入无尽") : "开始主线";
    $("overlay").innerHTML = `<div role="alertdialog" aria-labelledby="switch-title" class="panel reset-panel switch-panel">
      <h2 id="switch-title">切换模式？</h2>
      <div class="sub">${SNAKES[r.char].name} · ${progress} · ${STAGES[prior.stage]}<br>主线和无尽分开保存，切换会保留进度。</div>
      <button data-act="playSlot" data-arg="${endless ? "campaign" : "endless"}">${endless ? "继续主线" : "继续无尽"}</button>
      <button class="alt" data-act="playSlot" data-arg="${endless ? "endless" : "campaign"}">${action}</button>
      <button class="alt" data-act="menu">取消</button></div>`;
    document.querySelector<HTMLButtonElement>(".switch-panel button")?.focus();
  }

  private playSlot(endless: boolean): void {
    const point = this.save.resume(endless);
    if (endless && !point) this.startEndlessHome();
    else this.startRun(point);
  }

  startEndlessHome(): void {
    this.startRun(null, true);
    if (!this.run) return;
    this.run.endless = true;
    this.run.wave = CAMPAIGN;
    this.refreshBodyDefense();
    prepareEndlessKit(this);
    this.depart();
  }

  hotkeyContext(): HotkeyContext {
    if (this.state === "play" && overlayHidden()) return "play";
    if (document.querySelector(".settings-panel")) return "settings";
    if (document.querySelector(".settle-panel")) return "settle";
    if (document.querySelector(".shop-panel")) return "shop";
    if (document.querySelector(".lv-panel")) return "choice";
    if (document.querySelector(".wave-intro")) return "wave";
    if (document.querySelector(".ach-panel, .codex-panel, .heat-modal, .evo-panel, .daily-panel, .reset-panel")) return "modal";
    if (this.state === "pause" || document.querySelector(".pause-panel")) return "pause";
    if (this.state === "play") return "play";
    return "menu";
  }

  handleEscapeOrPause(code: string): void {
    if (this.inspectHtml && code === "Escape") {
      this.hideInspect(true);
      return;
    }
    if (this.inspectHtml) this.hideInspect(false);
    const ctx = this.hotkeyContext();
    if (ctx === "menu" && code === "Escape") {
      const panel = document.querySelector<HTMLElement>(".menu-panel");
      if (panel && panel.dataset.preview !== this.save.data.char) {
        showMachine(panel,this.save.data,this.save.data.char);
        panel.querySelector<HTMLButtonElement>(".snake-card.sel")?.focus({preventScroll:true});
      }
      return;
    }
    if (ctx === "settings") {
      if (this.settingsFrom === "pause") {
        this.state = "pause";
        this.renderPause();
      } else this.showMenu();
      return;
    }
    if (ctx === "pause") {
      if (document.querySelector(".damage-panel")) {
        this.setDamageView(false);
        return;
      }
      this.abandonConfirm = resetAbandonConfirm();
      this.togglePause();
      return;
    }
    if (ctx === "modal") {
      if (this.run && this.state === "pause") this.renderPause();
      else this.showMenu();
      return;
    }
    if (ctx === "settle") {
      this.showMenu();
      return;
    }
    // 选路线、改装武器时已经停表，暂停菜单不能覆盖尚未完成的选择。
    if (ctx === "choice") {
      if (code === "Escape" && this.traitOffer) this.leaveTraitStation();
      return;
    }
    if (ctx === "wave") {
      if (code === "Escape") this.leaveWaveIntro();
      return;
    }
    if (ctx === "shop") {
      if (code === "KeyP" && this.run) {
        this.state = "play";
        this.togglePause();
      }
      return;
    }
    if (this.state === "play" || this.state === "pause") this.togglePause();
    else if (this.evoOpen) {
      this.evoOpen = false;
      this.showMenu();
    }
  }

  beginMicroGuide(): void {
    this.guide = this.isTouchUi() && this.touchTutorial.learned
      ? createGuideState() : startGuide(createGuideState(), this.save.data);
    this.syncMicroGuide();
  }

  tickGuideBar(dt: number): void {
    if (this.guide.phase === "idle" || this.guide.phase === "done") {
      if (this.guide.phase === "done") this.hideMicroGuide();
      return;
    }
    if (!this.hints.waiting("guide")) this.guide = tickGuide(this.guide, dt, this.save.data.ramEver);
    if (this.guide.phase === "done") {
      this.save.data.guideDone = true;
      this.save.persist();
      this.hideMicroGuide();
      return;
    }
    this.syncMicroGuide();
  }

  syncMicroGuide(): void {
    const el = document.getElementById("microGuide");
    if (!el) return;
    const playing = this.state === "play" && overlayHidden();
    if (!playing || this.guide.phase === "idle" || this.guide.phase === "done") {
      el.classList.add("hidden");
      return;
    }
    el.textContent = guideCopy(this.isTouchUi());
    el.style.opacity = String(this.guide.fade);
    if (el.classList.contains("hidden")) {
      el.classList.remove("hidden");
      this.hints.place(this);
    }
  }

  hideMicroGuide(): void {
    const el = document.getElementById("microGuide");
    if (!el || el.classList.contains("hidden")) return;
    el.classList.add("hidden");
    el.style.opacity = "0";
    this.hints.place(this);
  }

  syncComboGoldTier(): void {
    const n = this.run?.combo || 0;
    const tier = comboGoldTier(n);
    if (tier > this.comboGoldPrevTier) {
      this.comboGoldPulse = 0.45;
      this.audio.comboGoldPulse();
    }
    this.comboGoldPrevTier = tier;
  }

  tickSkillReady(dt: number): void {
    if (!this.run) return;
    const next = skillReadyFlags({
      ult: this.run.ult,
      energy: this.run.energy,
      energyMax: MOVE.energyMax,
      dashLocked: this.run.dashLocked,
    });
    const fresh = newlyReadySkills(this.skillReadyPrev, next);
    for (const key of fresh) {
      this.skillReadyPulse[key] = SKILL_READY.pulseSec;
      this.audio.skillReady();
    }
    this.skillReadyPrev = next;
    for (const key of Object.keys(this.skillReadyPulse)) {
      this.skillReadyPulse[key] = Math.max(0, (this.skillReadyPulse[key] || 0) - dt);
    }
  }

  markRamEver(): void {
    if (this.save.data.ramEver) return;
    this.save.data.ramEver = true;
    this.save.data.guideDone = true;
    this.save.persist();
  }

  applySettleScene(win: boolean): void {
    const overlay = $("overlay");
    overlay.classList.add("settle-scene", win ? "settle-win" : "settle-lose");
    overlay.classList.remove(win ? "settle-lose" : "settle-win", "menu-hangar");
    const banner = assetUrl(win ? "bg/victory_banner.webp" : "bg/defeat_banner.webp");
    overlay.style.backgroundImage = `linear-gradient(180deg, rgba(6,8,16,0.50), rgba(6,8,16,0.55)), url("${banner}")`;
    overlay.style.backgroundSize = "cover";
    overlay.style.backgroundPosition = "center";
  }

  clearSettleScene(): void {
    const overlay = $("overlay");
    overlay.classList.remove("settle-scene", "settle-win", "settle-lose");
    if (!overlay.classList.contains("menu-hangar")) overlay.style.backgroundImage = "";
  }

  dailyMods(): DailyMods {
    if (!this.run?.daily) {
      return dailyModsOf([]);
    }
    return dailyModsOf(this.run.dailyAffixes as Parameters<typeof dailyModsOf>[0]);
  }

  fusionNeed(): number {
    const base = fusionThresholdOf(this.run?.chips || []);
    const daily = this.dailyMods().fuseThreshold;
    return daily != null ? Math.min(base, daily) : base;
  }

  applyDashEnergyDaily(energy: number, dashing: boolean, dt: number): number {
    const mul = this.dailyMods().dashCdMul;
    if (dashing && this.hasPact("burnrush")) return energy;
    if (dashing && energy > 0) {
      const drain = this.run?.perks.dashInv ? 1 - GALE_DRAIN_DISCOUNT / 100 : 1;
      return Math.max(0, energy - MOVE.dashCost * mul * drain * dt);
    }
    if (dashing) return energy;
    const rate = dashRegenWithProtocol(MOVE.dashRegen, this.protocolMods()) * (1 + this.talent("dynamo") / 100);
    return Math.min(MOVE.energyMax, energy + (this.hasPact("hotbarrel") ? 0.5 : 1) * rate / Math.max(0.2, mul) * dt);
  }

  showDailyModal(): void {
    this.state = "menu";
    this.evoOpen = true;
    $("overlay").classList.remove("hidden", "play");
    $("overlay").classList.add("menu-hangar");
    renderBayPage($("overlay"), this.save.data, "daily", dailyContent(this.save.data));
  }

  startDailyRun(): void {
    this.dailyPending = dailyBrief();
    this.startRun();
  }

  updateGizmos(dt: number): void {
    if (!this.run) return;
    const R = this.run;
    const head = R.segs[0];
    const dashing = this.dashHeld;
    for (const g of this.gizmos) {
      if (g.kind === "capacitor") {
        const near = R.segs.some((s) => dist(s.x, s.y, g.x, g.y) < 90);
        const chargedByShot = this.bullets.some((b) => !b.enemy && dist(b.x, b.y, g.x, g.y) < 28);
        const fired = tickCapacitor(g, { dt, near, chargedByShot }).fired;
        if (fired) {
          this.fireCapacitor(g);
          this.report("env_capacitor");
          this.noteGizmoTrigger();
          this.noteBounty("gizmo_master", 1);
        }
      } else if (g.kind === "heatvent") {
        const st = tickHeatVent(g, dt);
        if (st.erupt) {
          if (!this.heatVentLatch.has(g.id)) {
            this.heatVentLatch.add(g.id);
            this.noteGizmoTrigger();
            this.noteBounty("gizmo_master", 1);
          }
        } else this.heatVentLatch.delete(g.id);
        if (st.erupt) {
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (dist(e.x, e.y, g.x, g.y) <= GIZMO.heatvent.radius + e.r) {
              this.ignite(e, 1.2, 8);
              e.burnMulT = Math.max(e.burnMulT || 0, 0.4);
            }
          }
          const pd = dist(head.x, head.y, g.x, g.y);
          if (heatVentHurtsPlayer(pd - head.radius)) {
            if (dashing) R.gizmoFireT = GIZMO.heatvent.dashBuff;
            this.groundDamage(head, GIZMO.heatvent.playerDps, dt, "热能喷口");
          }
        }
      } else if (g.kind === "frostpillar") {
        const trigger = dist(head.x, head.y, g.x, g.y) <= GIZMO.frost.triggerR;
        if (tickFrostPillar(g, dt, trigger).fired) {
          this.fireFrost(g);
          this.report("env_ice", 1);
          this.noteGizmoTrigger();
          this.noteBounty("gizmo_master", 1);
        }
      } else {
        const wasIdle = g.phase !== "active";
        const pulling = tickGravityAnchor(g, dt).pulling;
        if (pulling && wasIdle) {
          if (dist(head.x, head.y, g.x, g.y) <= GIZMO.gravity.radius + 120 &&
              this.enemies.some(e => !e.dead && !e.boss && dist(e.x, e.y, g.x, g.y) <= GIZMO.gravity.radius)) {
            this.report("env_gravity_anchor");
          }
          this.noteGizmoTrigger();
          this.noteBounty("gizmo_master", 1);
        }
        if (pulling) {
          for (const e of this.enemies) {
            if (e.dead || e.boss) continue;
            const d = dist(e.x, e.y, g.x, g.y) || 1;
            if (d > GIZMO.gravity.radius) continue;
            e.x += ((g.x - e.x) / d) * GIZMO.gravity.pull * dt;
            e.y += ((g.y - e.y) / d) * GIZMO.gravity.pull * dt;
          }
        }
      }
      if (g.activeT > 0 && g.kind === "capacitor") g.activeT = Math.max(0, g.activeT - dt);
    }
  }

  fireCapacitor(g: Gizmo): void {
    const dmg = capacitorDamage(this.run?.wave || 0);
    const hits: typeof this.enemies = [];
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (dist(e.x, e.y, g.x, g.y) <= GIZMO.capacitor.radius + e.r) hits.push(e);
    }
    hits.sort((a, b) => dist(a.x, a.y, g.x, g.y) - dist(b.x, b.y, g.x, g.y));
    this.fxs.ring(g.x, g.y, 0x8af6ff, 20, GIZMO.capacitor.radius, 0.4, 1, true);
    for (const e of hits) {
      this.fxs.bolt(g.x, g.y, e.x, e.y, 0x8af6ff, 4, 0.24);
      this.hurtEnemy(e, dmg, { src: "gizmo", ignoreShield: true });
      if (!controlImmune(e)) e.stunT = Math.max(e.stunT || 0, GIZMO.capacitor.stun);
    }
    this.burst(g.x, g.y, 0x8af6ff, 16, 160);
    this.showBanner(gizmoHudLabel(g.kind));
  }

  fireFrost(g: Gizmo): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.enemy && dist(b.x, b.y, g.x, g.y) <= GIZMO.frost.radius) this.bullets.splice(i, 1);
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (!controlImmune(e) && dist(e.x, e.y, g.x, g.y) <= GIZMO.frost.radius + e.r) {
        e.slowT = Math.max(e.slowT, GIZMO.frost.slowDur);
        e.slowMul = 1 - GIZMO.frost.slow;
      }
    }
    this.fxs.ring(g.x, g.y, 0xb8f4ff, 20, GIZMO.frost.radius, 0.5, 1, true);
    this.burst(g.x, g.y, 0xb8f4ff, 14, 140);
    this.showBanner(gizmoHudLabel(g.kind));
  }

  drawGizmo(g: Gizmo): void {
    const col = g.kind === "capacitor" ? 0x8af6ff : g.kind === "heatvent" ? 0xff7a22 : g.kind === "frostpillar" ? 0xb8f4ff : 0xc084fc;
    const radius = g.kind === "capacitor" ? GIZMO.capacitor.radius : g.kind === "heatvent" ? GIZMO.heatvent.radius : g.kind === "frostpillar" ? GIZMO.frost.radius : GIZMO.gravity.radius;
    const pulse = 0.35 + 0.2 * Math.sin(this.time * 4 + g.id);
    this.fx.circle(g.x, g.y, 34).stroke({ width: 3, color: col, alpha: 0.9 });
    this.fx.circle(g.x, g.y, g.phase === "warn" || g.phase === "active" ? radius : 46).stroke({ width: g.phase === "warn" ? 4 : 2, color: g.phase === "warn" ? 0xff3355 : col, alpha: pulse });
    const cdMax = g.kind === "capacitor" ? GIZMO.capacitor.cd : g.kind === "frostpillar" ? GIZMO.frost.cd : g.kind === "gravityanchor" ? GIZMO.gravity.cd : GIZMO.heatvent.cycle;
    const cdNow = g.kind === "heatvent" ? g.t : g.cd;
    const ratio = g.kind === "heatvent" ? cdNow / cdMax : 1 - Math.min(1, cdNow / Math.max(0.001, cdMax));
    this.strokeArc(this.fx, g.x, g.y, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.04, ratio), { width: 4, color: 0xffe27a, alpha: 0.9 });
    if (g.kind === "capacitor") this.fx.circle(g.x, g.y, 18).fill({ color: col, alpha: 0.12 + g.charge * 0.35 });
  }

  maybeSpeedLines(): void {
    if (!this.run) return;
    if (!this.settings.hitstop && this.settings.shake === "off") return;
    if (!shouldSpeedLines(this.run.combo, this.comboPrev)) {
      this.comboPrev = this.run.combo;
      return;
    }
    this.comboPrev = this.run.combo;
    this.speedLineT = SPEEDLINE.dur;
    this.syncSpeedLines();
  }

  syncSpeedLines(): void {
    const el = document.getElementById("speedLines");
    if (!el) return;
    el.classList.toggle("hidden", this.speedLineT <= 0);
    el.classList.toggle("on", this.speedLineT > 0);
  }

  showInspect(kind: "weapon" | "chip" | "seg" | "offer" | "pause", arg: string, fromHover = false, anchor?: HTMLElement): void {
    if (fromHover && this.inspectPinned) return;
    let html="";
    if (kind === "chip") html=chipPackDetails(this,arg as ChipId,fromHover);
    else if (kind === "pause") html=pauseDetails(this,arg);
    else if (kind === "offer") html=offerDetails(this,arg);
    else if (kind === "weapon") {
      const [raw,slot]=arg.split("~");
      const id=raw as WeaponId, unlocked=this.unlockedWeapons();
      if (!unlocked.includes(id) && !EVOS.some(ev=>ev.to===id && ingredients(ev).every(w=>unlocked.includes(w)))) return;
      const offers = this.phase==="rest" && this.shopView==="home" && document.querySelector(".station-home") ? this.run?.shopOffers : undefined;
      const card = slot === undefined ? offers?.find(c=>c.kind==="weapon" && c.id===id) : offers?.[Number(slot)];
      const stock = card?.kind==="weapon" && card.id===id ? card : undefined;
      html=stock ? offerDetails(this,String(offers!.indexOf(stock))) : inspectWeaponHtml({id, lv:1});
    } else {
      const s=this.run?.segs[Number(arg)];
      if (!s?.weaponId) return;
      html=inspectWeaponHtml({ id:s.weaponId,lv:s.weaponLv,grade:s.grade,copies:copyCount(this.run!.segs,s.weaponId,s.grade)===2?2:1,
        perks:{...this.run?.perks,allRate:this.fireRateBonus()},superTrait:s.superTrait,fusionPoints:s.fusionPoints,mods:s.mods,branch3:s.branch3,branch5:s.branch5 });
    }
    if (!html) return;
    const layer=$("inspectLayer");
    this.inspectPinned=!fromHover;
    if (this.inspectPinned) this.inspectOrigin=document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    const close=fromHover?"":'<button type="button" class="alt inspect-close" data-act="inspectClose">关闭</button>';
    this.inspectHtml=`<div class="inspect-layer" role="${fromHover?"tooltip":"dialog"}" ${fromHover?"":'aria-modal="true" aria-label="物品详情"'}>${html}${close}</div>`;
    layer.className=fromHover?"inspect-hover":"inspect-pinned";
    layer.innerHTML=this.inspectHtml;
    if (kind === "chip" && !fromHover && this.state === "menu" && document.querySelector(".lab-panel .chip-kit")) {
      layer.classList.add("lab-inspection");
      playBayMotion(layer.querySelector<HTMLElement>(".inspect-layer")!, [
        {opacity:0,transform:"translateY(25px)"}, {opacity:1,transform:"none"},
      ], 210);
    }
    if (fromHover && anchor) positionHint(layer,anchor);
    else if (!fromHover) layer.querySelector<HTMLButtonElement>(".inspect-close")?.focus({preventScroll:true});
  }

  hideInspect(restore = false): void {
    const layer=$("inspectLayer");
    this.inspectHtml="";
    layer.className="hidden";
    layer.replaceChildren();
    if (restore && this.inspectPinned && this.inspectOrigin?.isConnected) this.inspectOrigin.focus({preventScroll:true});
    this.inspectOrigin=undefined;
    this.inspectPinned=false;
  }

  bountyHudHtml(): string {
    if (!this.bounty || this.bounty.failed) return "";
    const pct = Math.max(0, Math.min(100, (this.bounty.progress / this.bounty.goal) * 100));
    const flash = this.bountyFlashT > 0 ? " bounty-flash" : "";
    return `<div class="bounty-hud${flash}" data-bounty="${this.bounty.id}">
      <img class="bounty-medal" alt="" src="${assetUrl("webp/medals/medal_bounty.webp")}" width="18" height="18" />
      <span class="bounty-name">${this.bounty.name}</span>
      <span class="bounty-prog">${this.bounty.progress}/${this.bounty.goal}</span>
      <span class="bounty-time">${Math.ceil(this.bounty.t)}s</span>
      <i style="width:${pct}%"></i>
    </div>`;
  }

  noteBounty(id: BountyState["id"], amount = 1): void {
    if (!this.bounty || this.bounty.done || this.bounty.failed) return;
    this.bounty = bumpBounty(this.bounty, id, amount);
    if (this.bounty.done) this.completeBounty();
  }

  completeBounty(): void {
    if (!this.run || !this.bounty) return;
    const { chapter, gold, souls } = this.bounty;
    const receipt = waveReceipt(this.save.data, this.run);
    if (receipt?.bounty || !applyBounty(this.run, this.bounty)) return;
    if (receipt) receipt.bounty = { chapter, gold, souls };
    this.save.data.souls += souls;
    const saved = this.save.persist();
    this.bountyFlashT = 0.55;
    this.audio.bountyClear();
    this.showBanner(saved ? `赏金达成 +${gold} 金币 +${souls} 蛇魂` : "本机空间不足，悬赏奖励待保存");
  }

  tickR11(dt: number): void {
    if (!this.run) return;
    this.grazeCd = Math.max(0, this.grazeCd - dt);
    this.bountyFlashT = Math.max(0, this.bountyFlashT - dt);
    for (let i = this.magFields.length - 1; i >= 0; i--) {
      this.magFields[i].t -= dt;
      if (this.magFields[i].t <= 0) this.magFields.splice(i, 1);
    }
    if (this.fusionShow) {
      this.fusionShow.t -= dt;
      if (this.fusionShow.t <= 0) this.fusionShow = null;
    }
    this.dashGhosts = this.dashGhosts.filter((g) => (g.t -= dt) > 0);
    const ulting = !!this.ultFx;
    if (!this.settings.reduceMotion && !this.dashHeld && ulting) {
      for (const s of this.run.segs) {
        for (let layer = 0; layer < DASH_GHOST.layers; layer++) {
          this.dashGhosts.push({ x: s.x, y: s.y, t: DASH_GHOST.life * (1 - layer * 0.22), layer });
        }
      }
      if (this.dashGhosts.length > 90) this.dashGhosts.splice(0, this.dashGhosts.length - 90);
    }
    if (this.bounty && !this.bounty.done && !this.bounty.failed) {
      this.bounty = tickBounty(this.bounty, dt);
      if (this.bounty.failed) this.bounty = null;
    }
    if (!this.bounty && this.phase === "fight") {
      const ch = Math.min(3, Math.max(0, Math.floor(this.run.wave / 5) % 4));
      const chapterDone = !!this.run.bountyDone[ch];
      if (
        shouldStartBounty({
          wave: this.run.wave,
          chapterDone,
          eventTriggered: this.waveEventFired || !!this.liveEvent,
          eventTried: this.eventTried,
          alreadyActive: false,
          bossWave: this.run.wave % 5 === 4,
        })
      ) {
        this.bounty = createBounty(this.run.wave, this.run.daily ? this.runRng : Math.random);
      }
    }
  }

  tryWorldGraze(): void {
    if (!this.run || this.phase !== "fight" || this.coil.s.phase !== "idle") return;
    const head = this.run.segs[0];
    const chargerLive = this.enemies.filter((e) => !e.dead && ((e.charge || 0) > 0 || (e.type === "charger" && (e.windup || 0) > 0)));
    const chargers = chargerLive.map((e) => ({
      grazed: e.grazed,
      charging: true,
      x: e.x,
      y: e.y,
      r: e.r,
    }));
    const threats = collectGrazeThreats(head.x, head.y, head.radius, this.bullets, chargers);
    const result = tryGraze(
      {
        headX: head.x,
        headY: head.y,
        headR: head.radius,
        invuln: head.invuln,
        cooldown: this.grazeCd,
        waveUlt: this.run.grazeUltWave,
        dashing: this.dashHeld,
      },
      threats,
      grazeUltCapOf(this.protocolMods()),
    );
    if (!result.triggered) return;
    this.grazeCd = result.cooldown;
    this.run.grazeUltWave = result.waveUlt;
    this.run.grazeCount += 1;
    this.run.ult = Math.min(100, this.run.ult + result.ultGain);
    this.run.energy = Math.min(MOVE.energyMax, this.run.energy + result.dashEnergy);
    if (this.dashHeld) {
      this.triggerHighlight("dodge");
      this.bumpRunCombo(1);
    }
    this.audio.graze();
    this.noteFirstToast("graze");
    this.spawnFloat(head.x, head.y - 18, "GRAZE", "#d8fbff", 1.05, 0);
    this.burst(head.x, head.y, 0xd8fbff, 6, 70);
    this.noteBounty("graze_dancer", 1);
    for (let i = 0; i < chargerLive.length; i++) chargerLive[i].grazed = !!chargers[i].grazed;
    for (const e of this.enemies) {
      if ((e.charge || 0) <= 0 && !((e.type === "charger" && (e.windup || 0) > 0))) e.grazed = false;
    }
  }

  spawnSplitCore(parent: Enemy): void {
    const spec = splitCoreSpawn(parent);
    for (const off of spec.offsets) {
      const child = this.spawnEnemy("mini", false, { x: off.x, y: off.y });
      if (!child) continue;
      child.hp = spec.hp;
      child.maxHp = spec.hp;
      child.spd = spec.spd;
      child.r = spec.r;
      child.gold = 0;
      child.xp = 0;
      child.splitChild = true;
      child.elite = false;
      child.affix = undefined;
      child.affix2 = undefined;
      child.mutators = [];
    }
  }

  playFusionShowcase(name: string, x: number, y: number, snap: FusionSnapshot): void {
    const enabled = fusionShowcaseEnabled(this.settings.shake, this.settings.hitstop);
    this.fusionShow = enabled && !this.settings.reduceMotion ? { t: FUSION_SHOW.duration, name, x, y } : null;
    if (enabled) this.audio.fusionChord();
    this.fusionBannerT = 3;
    const el = document.getElementById("fusionBanner");
    if (el) {
      if (!el.querySelector(".fusion-banner-art")) el.insertAdjacentHTML("afterbegin", `<img class="fusion-banner-art" alt="" src="${assetUrl("webp/cutins/evo_overdrive_banner.webp")}" />`);
      const copy = el.querySelector(".fusion-banner-copy");
      if (copy) copy.innerHTML = fusionSummary(name, snap);
      el.classList.remove("hidden");
    }
  }

  drawR11World(): void {
    for (const f of this.magFields) {
      this.fx.circle(f.x, f.y, f.r).stroke({ width: 3, color: 0x7c5cff, alpha: 0.55 });
      this.fx.circle(f.x, f.y, f.r * 0.72).stroke({ width: 2, color: 0x67e8f9, alpha: 0.4 });
    }
    for (const g of this.dashGhosts) {
      const a = Math.max(0.08, g.t / DASH_GHOST.life) * (0.42 - g.layer * 0.1);
      this.fx.circle(g.x, g.y, 10 - g.layer * 1.6).fill({ color: g.layer === 0 ? 0x22d3ee : g.layer === 1 ? 0x38bdf8 : 0xf59e0b, alpha: a });
    }
    if (this.fusionShow) {
      const k = 1 - this.fusionShow.t / FUSION_SHOW.duration;
      if (this.settings.shake !== "off") {
        this.fxTop.rect(0, 0, this.viewW, this.viewH).fill({ color: 0x02040a, alpha: FUSION_SHOW.vignette * (1 - k) * 0.55 });
      }
      this.fx.circle(this.fusionShow.x, this.fusionShow.y, 28 + k * 90).stroke({ width: 5, color: 0x67e8f9, alpha: 0.85 * (1 - k) });
      this.fx.circle(this.fusionShow.x, this.fusionShow.y, 18 + k * 70).stroke({ width: 3, color: 0xf59e0b, alpha: 0.75 * (1 - k) });
    }
    if (this.bountyFlashT > 0) {
      this.fxTop.rect(0, 0, this.viewW, this.viewH).fill({ color: 0x67e8f9, alpha: 0.12 * (this.bountyFlashT / 0.55) });
    }
  }

  stageR11Bounty(): void {
    if (!this.run) this.startRun();
    this.startWave();
    if (!this.run) return;
    this.run.wave = 1;
    this.eventTried = true;
    this.waveEventFired = false;
    this.liveEvent = null;
    this.bounty = createBounty(1, () => 0.2);
    this.renderHud();
  }

  stageR11Mutator(): void {
    if (!this.run) this.startRun();
    if (!this.run) return;
    this.run.wave = 7;
    this.bossParts = [];
    this.startWave();
    this.enemies = [];
    this.bossParts = [];
    this.bullets = [];
    const h = this.run.segs[0];
    const ids: R11MutatorId[] = ["magnetic_field", "mirror_shield", "split_core", "overdrive_frenzy"];
    ids.forEach((id, i) => {
      const e = this.spawnEnemy("grunt", true, { x: h.x + 150, y: h.y - 90 + i * 58 });
      if (!e) return;
      e.mutators = [id];
      e.affix = undefined;
      e.affix2 = undefined;
      e.r = 16;
      if (id === "overdrive_frenzy") e.hp = e.maxHp * 0.3;
    });
    this.cam.x = h.x + 70;
    this.cam.y = h.y;
    this.zoom = 1;
    this.renderWorld();
    this.renderHud();
  }

  stageR11Graze(): void {
    if (!this.run) this.startRun();
    this.startWave();
    if (!this.run) return;
    const h = this.run.segs[0];
    h.invuln = 0;
    this.grazeCd = 0;
    this.enemies = [];
    this.bullets = [];
    this.spawnBullet(h.x + h.radius + 18, h.y, Math.PI, { spd: 0, dmg: 8, r: 6, color: "#ff4d9a", alpha: 1, life: 3, enemy: true });
    this.tryWorldGraze();
    this.renderHud();
  }

  stageR11Fusion(): void {
    if (!this.run) this.startRun();
    this.startWave();
    if (!this.run) return;
    for (const id of ["blaster", "tesla", "shotgun"] as const) {
      if (!this.run.segs.some((s) => s.weaponId === id)) this.grantTestGun(id, 1);
      this.run.segs.find((s) => s.weaponId === id)!.weaponLv = FUSION_LEVEL;
    }
    this.run.pendingBranches = [];
    $("overlay").classList.add("hidden");
    this.checkEvolve();
    this.confirmEvolve();
    this.renderHud();
  }

  stageGizmos(): void {
    if (!this.run) this.startRun();
    this.startWave();
    if (!this.run) return;
    const h = this.run.segs[0];
    this.gizmos = placeChapterGizmos(chapterOf(this.run.wave), () => 0.62);
    if (this.gizmos[0]) {
      this.gizmos[0].x = h.x + 220;
      this.gizmos[0].y = h.y + 40;
    }
    this.cam.x = h.x;
    this.cam.y = h.y;
    this.renderHud();
  }

  protocolMods(): ProtocolMods {
    if (this.run) return activeProtocol(this.run.protocol, this.run.daily);
    return activeProtocol(this.save.data.selectedProtocol, false);
  }

  pickProtocol(arg: string): void {
    const id = (PROTOCOL_IDS as string[]).includes(arg) ? (arg as ProtocolId) : "standard";
    this.save.data.selectedProtocol = id;
    this.save.persist();
    document.querySelectorAll<HTMLElement>("#protocolBar [data-act=protocol]").forEach(el => {
      el.classList.toggle("sel", el.dataset.arg === id);
      el.setAttribute("aria-pressed", String(el.dataset.arg === id));
    });
    const brief = document.getElementById("protocolBrief");
    if (brief) brief.textContent = protocolBriefOf(id);
  }

  guardAction(now = performance.now()): boolean {
    return tryAcquireGate(this.actionGate, now, R14_TOAST.gateMs);
  }

  releaseAction(): void {
    releaseGate(this.actionGate);
  }

  ctrlHelpHtml(): string {
    return `<div class="ctrl-help desk-help">${CTRL_HELP.desktop}</div><div class="ctrl-help touch-help">${CTRL_HELP.touch}</div>`;
  }

  protocolBarHtml(): string {
    const cur = this.save.data.selectedProtocol || "standard";
    const def = PROTOCOLS[cur] || PROTOCOLS.standard;
    const caps = PROTOCOL_IDS.map((id) => {
      const p = PROTOCOLS[id];
      return `<button type="button" class="protocol-cap ${cur === id ? "sel" : ""}" data-act="protocol" aria-pressed="${cur === id}" data-arg="${id}" title="${p.plus}；${p.minus}"><img class="protocol-ico" alt="" src="${assetUrl(`webp/medals/proto_${id}.webp`)}" width="14" height="14" />${p.name}</button>`;
    }).join("");
    return `<div class="protocol-bar" id="protocolBar"><span class="protocol-kicker">核心协议</span><span class="protocol-kicker-short">协议</span>${caps}<span class="protocol-hint">${PROTOCOL_BRIEF[cur] || def.plus}</span></div>`;
  }

  settleAnalyticsHtml(): string {
    if (!this.run) return "";
    const top = topWeaponShares(this.reportDamage(), 3);
    const rows = top.length
      ? top
          .map((row) => {
            const name = weaponShareName(row.id, (id) => WEAPONS[id as keyof typeof WEAPONS]?.name);
            const pct = Math.round(row.pct * 100);
            return `<div class="dmg-share-row"><span>${name}</span><span>${pct}%</span><i style="width:${pct}%"></i></div>`;
          })
          .join("")
      : `<div class="sub">本局尚未形成武器伤害构成</div>`;
    return `<div class="settle-analytics">
      <div class="dmg-share"><b>有效伤害构成 Top 3</b>${rows}
        <div class="sub">${damageSummary(this.run)}${this.run.legacyDamage ? "<br>含旧版统计，本局不计入最高有效 DPS" : ""}</div>
        ${this.run.crateLog ? `<div class="sub">${crateReport(this.run)}</div>` : ""}
      </div>
      <div class="settle-highlights">
        <span>最高连击 ${this.run.maxCombo}</span>
        <span>擦弹 ${this.run.grazeCount}</span>
        <span>赏金 ${this.run.bountyWins}</span>
        <span>机关 ${this.run.gizmosTriggered}</span>
      </div>
    </div>`;
  }

  resetWeather(chapter: number): void {
    const silent = this.settings.reduceMotion && this.settings.shake === "off";
    this.weather.reset(chapter, this.settings.reduceMotion, silent);
  }

  tickR12(dt: number): void {
    if (this.state !== "play" && this.state !== "cutin") return;
    this.weather.tick(dt, this.cam.x, this.cam.y, this.viewW, this.viewH, this.zoom);
  }

  drawWeather(): void {
    if (this.weather.budget <= 0) return;
    const kind = this.weather.kind;
    if (kind === "ember" && !this.settings.reduceMotion) {
      const x0 = this.cam.x - this.viewW / (2 * this.zoom);
      const y0 = this.cam.y - this.viewH / (2 * this.zoom);
      const w = this.viewW / this.zoom;
      const h = this.viewH / this.zoom;
      this.weatherFx.rect(x0, y0, w, 28).fill({ color: 0xff7a22, alpha: 0.05 });
      this.weatherFx.rect(x0, y0 + h - 28, w, 28).fill({ color: 0xff7a22, alpha: 0.05 });
    }
    this.weather.forEachAlive((p) => {
      const a = weatherDrawAlpha(p.life, p.max, this.settings.reduceMotion);
      if (kind === "rain") {
        if (p.kind) this.weatherFx.circle(p.x, p.y, p.size).stroke({ width: 1.4, color: 0x67e8f9, alpha: a * 0.75 });
        else this.weatherFx.moveTo(p.x, p.y).lineTo(p.x - 10, p.y - 22).stroke({ width: 1.35, color: 0x7dd3fc, alpha: a });
      } else if (kind === "ember") {
        this.weatherFx.circle(p.x, p.y, p.size).fill({ color: 0xff9a3c, alpha: a });
      } else if (kind === "frost") {
        if (p.kind) this.weatherFx.circle(p.x, p.y, p.size).fill({ color: 0xb8f4ff, alpha: a * 0.5 });
        else {
          for (let i = 0; i < 6; i++) {
            const a0 = p.rot + (i * Math.PI) / 3;
            const a1 = p.rot + ((i + 1) * Math.PI) / 3;
            this.weatherFx.moveTo(p.x + Math.cos(a0) * p.size, p.y + Math.sin(a0) * p.size).lineTo(p.x + Math.cos(a1) * p.size, p.y + Math.sin(a1) * p.size);
          }
          this.weatherFx.stroke({ width: 1.2, color: 0xd8fbff, alpha: a });
        }
      } else if (p.kind) {
        this.weatherFx.circle(p.x, p.y, p.size).stroke({ width: 1.3, color: 0xc084fc, alpha: a * 0.75 });
      } else {
        this.weatherFx.circle(p.x, p.y, p.size).fill({ color: iGold(p.rot), alpha: a });
      }
    });
  }

  drawBossReticle(): void {
    const targets = bossReticleTargets(this.bossParts, this.cam.x, this.cam.y, this.viewW, this.viewH, this.zoom);
    const keep = new Set<string>();
    const useArt = this.registry.hasFile(V10_RETICLE);
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      const sx = (t.x - this.cam.x) * this.zoom + this.viewW / 2;
      const sy = (t.y - this.cam.y) * this.zoom + this.viewH / 2;
      const rot = this.settings.reduceMotion ? 0 : this.time * 2.2;
      if (useArt) {
        const key = "reticle" + i;
        keep.add(key);
        let sp = this.reticleSprites.get(key);
        if (!sp) {
          sp = new Sprite(this.registry.get(V10_RETICLE));
          sp.anchor.set(0.5);
          this.reticleLayer.addChild(sp);
          this.reticleSprites.set(key, sp);
        }
        sp.texture = this.registry.get(V10_RETICLE);
        sp.x = sx;
        sp.y = sy;
        sp.rotation = rot;
        sp.width = 42;
        sp.height = 42;
        sp.alpha = 0.96;
      }
      this.fxTop.circle(sx, sy, 16).stroke({ width: 2, color: 0x67e8f9, alpha: 0.9 });
      this.fxTop.circle(sx, sy, 10).stroke({ width: 1.6, color: 0xf59e0b, alpha: 0.85 });
      for (let k = 0; k < 4; k++) {
        const a = rot + (k * Math.PI) / 2;
        this.fxTop.moveTo(sx + Math.cos(a) * 12, sy + Math.sin(a) * 12).lineTo(sx + Math.cos(a) * 20, sy + Math.sin(a) * 20).stroke({ width: 2, color: k % 2 ? 0xf59e0b : 0x67e8f9, alpha: 0.95 });
      }
    }
    for (const [k, sp] of this.reticleSprites) {
      if (!keep.has(k)) {
        sp.destroy();
        this.reticleSprites.delete(k);
      }
    }
  }

  noteGizmoTrigger(): void {
    if (this.run) this.run.gizmosTriggered += 1;
    this.noteFirstToast("gizmo");
  }

  syncLowHpWarn(): void {
    const el = document.getElementById("lowHpWarn");
    if (!el) return;
    const head = this.run?.segs[0];
    const on = !!(this.run && this.state === "play" && head && lowHpWarnActive(head.hp, head.maxHp, this.settings.reduceMotion));
    el.classList.toggle("hidden", !on);
    el.classList.toggle("on", on);
    el.classList.toggle("static", on && this.settings.reduceMotion);
  }

  stageR12Weather(): void {
    if (!this.run) this.startRun();
    this.startWave();
    this.resetWeather(chapterOf(this.run?.wave || 0));
    this.weather.tick(0.2, this.cam.x, this.cam.y, this.viewW, this.viewH, this.zoom);
    this.renderWorld();
    this.renderHud();
  }

  stageR12LowHp(): void {
    if (!this.run) this.startRun();
    this.startWave();
    if (!this.run) return;
    this.run.segs[0].hp = this.run.segs[0].maxHp * 0.2;
    this.syncLowHpWarn();
    this.renderHud();
  }

  strokeArc(g: Pen, x: number, y: number, r: number, a0: number, a1: number, style: { width: number; color: number; alpha: number }): void {
    g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r);
    g.arc(x, y, r, a0, a1);
    g.stroke(style);
  }

  drawEnemyBullet(b: Bullet): void {
    const ang = Math.atan2(b.vy, b.vx);
    const hw = this.viewW / (2 * this.zoom) - 16;
    const hh = this.viewH / (2 * this.zoom) - 16;
    const ox = b.x - this.cam.x;
    const oy = b.y - this.cam.y;
    if (Math.abs(ox) > hw + 26 || Math.abs(oy) > hh + 26) {
      // 屏幕外飞来的子弹在边缘给一个箭头
      const h = this.run?.segs[0];
      if (!h || dist(b.x, b.y, h.x, h.y) > 900 || (h.x - b.x) * b.vx + (h.y - b.y) * b.vy <= 0) return;
      const x = this.cam.x + clamp(ox, -hw, hw);
      const y = this.cam.y + clamp(oy, -hh, hh);
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      this.dangerFx.moveTo(x + c * 13, y + s * 13).lineTo(x - c * 9 - s * 10, y - s * 9 + c * 10).lineTo(x - c * 9 + s * 10, y - s * 9 - c * 10).closePath().fill({ color: 0xff3d8a, alpha: 0.95 });
      return;
    }
    const tail = 16 + Math.min(70, Math.hypot(b.vx, b.vy) * 0.06);
    if (this.quality.profile.softGlow) this.fxs.draw("glow", "under", b.x, b.y, 0, b.r * 11, b.r * 11, 0xff2f7a, 0.6);
    this.dangerFx.moveTo(b.x - Math.cos(ang) * tail, b.y - Math.sin(ang) * tail).lineTo(b.x, b.y).stroke({ width: b.r + 3, color: 0xff4d9a, alpha: 0.6 });
    this.dangerFx.circle(b.x, b.y, b.r + 5.5).fill({ color: 0x0a0208, alpha: 0.85 });
    this.dangerFx.circle(b.x, b.y, b.r + 3).fill({ color: 0xff2548 }).stroke({width:1.15,color:0xff8279,alpha:1});
    this.dangerFx.circle(b.x, b.y, b.r * 0.72).fill({ color: 0xffffff });
  }

  drawHeadMark(): void {
    if (!this.run) return;
    const h = this.run.segs[0];
    const a = this.run.heading;
    const mark = headMarkPoints(h.x, h.y, a);
    this.headMark.circle(h.x, h.y, HEAD_MARK.ring).stroke({ width: 2, color: 0xe8fbff, alpha: 0.55 });
    this.headMark.moveTo(mark.tip.x, mark.tip.y)
      .lineTo(mark.left.x, mark.left.y)
      .lineTo(mark.right.x, mark.right.y)
      .closePath()
      .fill({ color: 0xe8fbff, alpha: 0.92 });
  }

  resetTrail(): void {
    if (!this.run) return;
    this.pulseBurst.clear();
    for (const s of this.run.segs) recallWing(s);
    resetTail(this.run);
    const h = this.run.segs[0];
    this.trail.reset(h.x, h.y);
    this.dashWake.start(0);
    this.lava.length = this.ghosts.length = 0;
    resetCoil(this, false);
    this.syncBody();
  }

  updateCharger(e: Enemy, dt: number, ux: number, uy: number, d: number, sp: number): void {
    e.charger = e.charger || { phase: "chase", t: 0, dir: Math.atan2(uy, ux), traveled: 0 };
    const crash = e.charger.phase === "dash" ? wallAt(this.terrain, e.x + Math.cos(e.charger.dir) * (e.r + 8), e.y + Math.sin(e.charger.dir) * (e.r + 8)) : null;
    if (crash) this.breakWall(crash, e.charger.dir);
    const hitWall = !!crash || e.x <= 24 || e.y <= 24 || e.x >= ARENA.width - 24 || e.y >= ARENA.height - 24;
    // 隔着墙不起冲，先绕到看得见的位置
    const far = e.charger.phase === "chase" && !this.canSee(e, d) ? 1e4 : d;
    e.charger = tickCharger(e.charger, far, Math.atan2(uy, ux), dt, hitWall && e.charger.phase === "dash");
    if (e.charger.phase === "dash") {
      e.x += Math.cos(e.charger.dir) * CHARGER.speed * dt;
      e.y += Math.sin(e.charger.dir) * CHARGER.speed * dt;
      e.charge = 0.2;
      e.cx = Math.cos(e.charger.dir);
      e.cy = Math.sin(e.charger.dir);
    } else if (e.charger.phase === "stun") {
      e.stunT = Math.max(e.stunT || 0, 0.05);
    } else if (e.charger.phase === "aim" || e.charger.phase === "lock") {
      e.windup = e.charger.t;
    } else {
      e.x += ux * sp * dt;
      e.y += uy * sp * dt;
    }
  }

  updateSummoner(e: Enemy, dt: number, ux: number, uy: number, d: number, sp: number): void {
    if (d > 260) {
      e.x += ux * sp * dt;
      e.y += uy * sp * dt;
    }
    const live = this.enemies.filter((x) => x.summonOwner === e.id && !x.dead).length;
    const next = tickSummoner({ windup: e.summonWind || 0, live, marks: [] }, dt, (e.stunT || 0) > 0 || e.freezeT > 0);
    e.summonWind = next.state.windup || (live < 4 ? 1.2 : 0);
    if (next.spawn) {
      for (let i = 0; i < next.spawn; i++) {
        const m = this.spawnEnemy("mini", false, { x: e.x + (i ? 28 : -28), y: e.y + 24 });
        if (m) {
          m.summonOwner = e.id;
          m.noLoot = true;
          m.gold = 0;
          m.xp = 0;
        }
      }
    }
  }

  setupWave1Tutorial(): void {
    if (!this.run) return;
    const h = this.run.segs[0];
    this.tutorialStarted = true;
    this.tutorialT = 0;
    this.pickups = this.pickups.filter((p) => p.kind !== "crate");
    if(!this.run.daily) {
      for(const p of openingGems(this)) this.pickups.push({...p,kind:"gem",v:1});
      this.pickups.push({x:h.x+165,y:h.y+28,kind:"coin",v:1});
      this.tutorialHint="";
      this.turretFlash=.8;
      return;
    }
    for (let i = 0; i < TUTORIAL.crystalArc; i++) {
      const a = -0.9 + i * 0.22;
      this.pickups.push({ x: h.x + 150 + Math.cos(a) * 70, y: h.y + 40 + Math.sin(a) * 70, kind: "gem", v: 1 });
    }
    this.pickups.push({ x: h.x + 228, y: h.y + 58, kind: "coin", v: TUTORIAL.coins });
    this.tutorialHint = "拾取零件，生长蛇节并升级";
    this.turretFlash = 0.8;
  }

  tickTutorial(dt: number): void {
    if (!this.run || this.run.wave !== 0 || this.phase !== "fight") return;
    const trained = this.isTouchUi() && this.touchTutorial.learned;
    this.tutorialT += dt;
    this.turretFlash = Math.max(0, this.turretFlash - dt);
    if (this.tutorialT >= TUTORIAL.ramAt && this.ramLesson === "idle") {
      this.ramLesson = "active";
      const before = this.enemies.length;
      const h = this.run.segs[0];
      const a = this.run.heading;
      for (let i = 0; i < TUTORIAL.ramPack; i++) {
        const side = (i - (TUTORIAL.ramPack - 1) / 2) * 34;
        this.spawnEnemy("grunt", false, {
          x: clamp(h.x + Math.cos(a) * TUTORIAL.ramAhead - Math.sin(a) * side, 60, ARENA.width - 60),
          y: clamp(h.y + Math.sin(a) * TUTORIAL.ramAhead + Math.cos(a) * side, 60, ARENA.height - 60),
        }, true);
      }
      const pack = this.enemies.slice(before);
      if (!trained && pack.length) this.report("ramLesson");
      const boost = this.isTouchUi() ? "左杆推到外圈加速" : "按住 Shift 加速";
      this.tutorialHint = trained ? "" : `${boost}，撞穿敌群，减伤 ${this.talent("dashGuard")}%`;
    }
    if (this.tutorialT >= TUTORIAL.coilAt && this.coil.lesson === "idle") {
      this.coil.lesson = "active";
      if (!trained) this.report("coilLesson");
      this.ramLesson = "done";
      const h = this.run.segs[0];
      for (const off of [-0.5, 0.5]) {
        const a = this.run.heading + off;
        this.spawnEnemy("grunt", false, { x: clamp(h.x + Math.cos(a) * TUTORIAL.coilAhead, 60, ARENA.width - 60), y: clamp(h.y + Math.sin(a) * TUTORIAL.coilAhead, 60, ARENA.height - 60) }, true);
      }
      this.tutorialHint = trained ? "" : this.isTouchUi() ? "轻点右侧盘踞键收身躲弹" : "轻点 F 收身，长按至箭头亮起再松开冲刺";
    } else if (this.coil.lesson === "active" && this.tutorialT >= TUTORIAL.coilAt + TUTORIAL.coilHint) {
      this.coil.lesson = "done";
      this.tutorialHint = "";
    }
    if (this.tutorialT >= 22 && this.tutorialT - dt < 22) {
      const h = this.run.segs[0];
      this.pickups.push({ x: h.x - 80, y: h.y + 40, kind: "apple", v: 1 });
    }
    if (this.tutorialHint && this.isTouchUi()) {
      this.pushCombatToast("lesson", this.tutorialHint);
      this.tutorialHint = "";
    } else if (this.tutorialHint) this.showBanner(this.tutorialHint);
  }

  snapshotShop(): void {
    const R = this.run!;
    R.shopUndo = { tail: R.tail && { ...R.tail }, purchaseWave: R.purchaseWave, segs: R.segs.map((s) => ({ ...s })), gold: R.gold, buys: R.shopBuys, offers: R.shopOffers.map(c=>({...c})) };
  }

  undoShop(): void {
    if (!this.run?.shopUndo) return;
    this.hullFx.undo(this.run.shopUndo.segs);
    this.run.segs = this.run.shopUndo.segs.map((s) => ({ ...s }));
    if (this.run.shopUndo.tail?.id === this.run.tail?.id) this.run.tail = this.run.shopUndo.tail;
    this.run.gold = this.run.shopUndo.gold;
    this.run.purchaseWave = this.run.shopUndo.purchaseWave;
    this.run.shopBuys = this.run.shopUndo.buys;
    this.run.shopOffers = normalizeSupplyOffers(this.run.shopUndo.offers);
    resetTail(this.run);
    this.run.shopUndo = null;
    this.shopSel = -1;
    this.checkEvolve();
    this.syncBody();
    this.renderShop();
  }

  settleRecapHtml(): string {
    if (!this.run) return "";
    const text = settlementRecap({
      lastHit: this.run.lastHitFrom || this.lastHitLog.from,
      ramHits: this.run.ramHits,
      ramKills: this.run.ramKills,
    });
    return `<div class="settle-recap"><b>本局复盘</b><div>${text}</div></div>`;
  }

  showRepairRule(): void {
    const button = document.querySelector<HTMLButtonElement>('.settle-panel [data-act="repairRule"]');
    if (button) openRepairRules(button, this.shieldDelay(), this.settings.reduceMotion);
  }

  exposeDebug(): void {
    const api = {
      game: this,
      get: () => ({
        state: this.state,
        phase: this.phase,
        run: this.run,
        enemies: this.enemies.length,
        bullets: this.bullets.length,
        save: this.save.data,
      }),
      startRun: () => this.startRun(),
      showDaily: () => this.showDailyModal(),
      startDaily: () => this.startDailyRun(),
      stageGizmos: () => this.stageGizmos(),
      stageR11Bounty: () => this.stageR11Bounty(),
      stageR11Mutator: () => this.stageR11Mutator(),
      stageR11Graze: () => this.stageR11Graze(),
      stageR11Fusion: () => this.stageR11Fusion(),
      stageR12Weather: () => this.stageR12Weather(),
      stageR12LowHp: () => this.stageR12LowHp(),
      r12State: () => ({
        protocol: this.run?.protocol || this.save.data.selectedProtocol,
        weatherAlive: this.weather.alive,
        weatherKind: this.weather.kind,
        weatherBudget: this.weather.budget,
        gizmosTriggered: this.run?.gizmosTriggered || 0,
        lowHp: !!document.getElementById("lowHpWarn")?.classList.contains("on"),
        reticle: bossReticleTargets(this.bossParts, this.cam.x, this.cam.y, this.viewW, this.viewH, this.zoom).length,
      }),
      r11State: () => ({
        bounty: this.bounty,
        grazeCd: this.grazeCd,
        fusion: this.fusionShow,
        mutators: this.enemies.filter((e) => e.mutators?.length).map((e) => e.mutators),
      }),
      openInspect: (kind: "weapon" | "chip" | "seg", arg: string) => this.showInspect(kind, arg),
      closeInspect: () => this.hideInspect(),
      startWave: () => this.startWave(),
      skipToShop: () => {
        if (!this.run) this.startRun();
        this.phase = "rest";
        this.state = "play";
        $("overlay").classList.add("hidden");
        this.showShop();
      },
      openRouteSelect: () => {
        if (!this.run) this.startRun();
        this.openRouteSelect();
      },
      stageBossCutin: () => {
        if (!this.run) this.startRun();
        this.startWave();
        this.enemies = [];
        this.spawnBoss(0);
        this.playBossCutin(0);
        this.placeDecals(0);
      },
      showMeta: () => this.showMeta(),
      showCodex: () => this.showCodex(),
      startEvent: (id: EventId) => this.startLiveEvent(id),
      forceRam: () => {
        if (!this.run) return;
        const h = this.run.segs[0];
        this.run.energy = MOVE.energyMax;
        for (let i = 0; i < 4; i++) this.spawnEnemy("grunt", false, { x: h.x + Math.cos(this.run.heading) * 60, y: h.y + (i - 1.5) * 12 });
        for (const e of this.enemies) e.armT = 0;
        for (const e of this.enemies.slice(-4)) {
          e.x = h.x + Math.cos(this.run.heading) * 30;
          e.y = h.y + Math.sin(this.run.heading) * 30;
        }
        this.dashHeld = true;
        this.updateRam();
      },
      giveWeapon: (id: WeaponId, lv = 1) => this.grantTestGun(id, lv),
      grantChip: (id: ChipId) => {
        if (!this.run) this.startRun();
        if (this.run && !this.run.chips.includes(id)) {
          this.run.chips.push(id);
          this.save.data.chipsOwned[id] = true;
        }
      },
      forceSettle: () => this.runEnd(false),
      r14State: () => ({
        toast: this.combatToasts.current?.text || "",
        toastKind: this.combatToasts.current?.kind || "",
        firstToasts: { ...this.firstToasts },
        pausedByHide: this.pausedByHide,
        p2CueShown: this.p2CueShown,
        keys: [...this.input.keys],
        dashing: this.input.dashing,
        report: this.buildBattleReport(),
        viewW: this.viewW,
        viewH: this.viewH,
      }),
      hideForTest: () => this.autoPauseForBackground(),
      showForTest: () => this.keepPausedAfterShow(),
      forceGrazeToast: () => this.noteFirstToast("graze"),
      forceGizmoToast: () => this.noteFirstToast("gizmo"),
      forceBossWarn: (kind = 0) => this.playBossWarnBar(kind),
      assetSources: () => Object.fromEntries(this.registry.source),
      fileAssets: () => this.registry.fileKeys(),
      assetsReady: () => this.registry.isFullyReady(),
      combatAssetsReady: () => this.registry.isCombatReady(),
      hurtHead: (n: number) => this.run && this.hurtSeg(this.run.segs[0], n),
      stageBossP2: () => {
        if (!this.run) this.startRun();
        this.startWave();
        this.enemies = [];
        this.spawnBoss(0);
        const boss = this.enemies.find((e) => e.boss);
        if (boss) {
          boss.hp = boss.maxHp * 0.48;
          this.enterBossP2(boss);
          boss.stunT = 2.2;
        }
      },
      showAchievements: () => this.showAchievements(),
      showSettings: () => this.showSettings(this.state === "pause" ? "pause" : "menu"),
      unlockAchievements: () => {
        for (const a of ACHIEVEMENTS) bumpAchievement(this.save.data.achievements, a.id, a.goal);
        this.save.persist();
        if (document.querySelector(".ach-panel")) this.showAchievements();
      },
      stageVfxHi: () => {
        if (!this.run) this.startRun();
        this.startWave();
      },
      showHeatModal: () => this.showHeatModal(),
      stageShopSynergy: () => {
        if (!this.run) this.startRun();
        this.grantTestGun("frost", 1);
        this.grantTestGun("tesla", 1);
        if (!this.canMountBody()) this.addNormal();
        this.phase = "rest";
        this.state = "play";
        $("overlay").classList.add("hidden");
        this.showShop();
        if (this.run) {
          this.run.shopOffers = this.unlockedWeapons().slice(0, 3).map(id=>({kind:"weapon",id}));
          this.run.gold = Math.max(this.run.gold, 200);
          this.renderShop();
        }
      },
      stagePauseBuild: () => {
        if (!this.run) this.startRun();
        this.startWave();
        this.grantTestGun("shotgun", 1);
        this.grantTestGun("plasma", 1);
        if (this.run && !this.run.chips.includes("ram_breaker")) this.run.chips.push("ram_breaker");
        if (this.run) this.run.heat = Math.max(this.run.heat, 3);
        this.state = "play";
        this.togglePause();
      },
      stageVictoryMedals: () => {
        if (!this.run || this.run.settled) this.startRun();
        if (!this.run) return;
        this.run.wavesCleared = 20;
        this.run.flawlessWaves = 14;
        this.run.ramKills = 22;
        this.run.heat = 10;
        this.run.kills = 260;
        this.run.dmgAcc = 18000;
        this.run.runT = 420;
        this.run.maxCombo = Math.max(this.run.maxCombo, 28);
        this.run.partsBroken = Math.max(this.run.partsBroken, 4);
        this.grantTestGun("tesla", 1);
        this.grantTestGun("frost", 1);
        if (!this.run.chips.includes("ram_breaker")) this.run.chips.push("ram_breaker");
        this.run.dmgByWeapon = { blaster: 6200, tesla: 4100, ram: 2800, subgun: 1900, stormgun: 3600 };
        this.run.grazeCount = Math.max(this.run.grazeCount, 9);
        this.run.bountyWins = Math.max(this.run.bountyWins, 2);
        this.run.gizmosTriggered = Math.max(this.run.gizmosTriggered, 4);
        this.save.data.gloryHeat10 = true;
        this.runEnd(true);
      },
      stageDefeatSettle: () => {
        if (!this.run || this.run.settled) this.startRun();
        if (!this.run) return;
        this.run.wavesCleared = 7;
        this.run.kills = 64;
        this.run.maxCombo = 11;
        this.run.partsBroken = 1;
        this.run.dmgAcc = 2400;
        this.run.runT = 180;
        this.grantTestGun("shotgun", 1);
        this.run.dmgByWeapon = { blaster: 1400, shotgun: 1000 };
        this.runEnd(false);
      },
      openMinimap: () => {
        this.minimapOpen = true;
        this.renderHud();
      },
      stageComboGold: (n = 25) => {
        if (!this.run) this.startRun();
        this.startWave();
        if (!this.run) return;
        this.run.combo = n;
        this.run.comboT = 30;
        this.run.maxCombo = Math.max(this.run.maxCombo, n);
        this.syncComboGoldTier();
        this.renderHud();
      },
      stageCombatJuice: () => {
        if (!this.run) this.startRun();
        this.startWave();
        if (!this.run) return;
        const h = this.run.segs[0];
        const types = ["grunt", "bomber", "tank", "sniperE", "charger", "splitter", "shooter", "shielder", "medicDrone"];
        types.forEach((t, i) => {
          const a = (i / types.length) * Math.PI * 2;
          this.spawnEnemy(t, false, { x: h.x + Math.cos(a) * 180, y: h.y + Math.sin(a) * 140 });
        });
        this.pickups.push({ x: h.x - 70, y: h.y + 50, kind: "apple", v: 1 });
        this.run.segs[0].hp = this.run.segs[0].maxHp * 0.22;
        this.input.dashing = true;
        this.dashVis = 1;
        this.grantTestGun("frost", 1);
        this.grantTestGun("tesla", 1);
        const R = this.run;
        const cx = R.segs[0].x;
        const cy = R.segs[0].y;
        while (R.segs.length < 10 && this.addNormal()) {}
        for (let i = 0; i < R.segs.length; i++) {
          const a = (i / R.segs.length) * Math.PI * 2;
          R.segs[i].x = cx + Math.cos(a) * 110;
          R.segs[i].y = cy + Math.sin(a) * 110;
        }
        this.syncCrisisHud();
        this.renderHud();
      },
      stageRestHud: () => {
        if (!this.run) this.startRun();
        this.startWave();
        this.enemies = [];
        this.phase = "rest";
        this.state = "play";
        if (this.run) {
          this.run.segs[0].x = this.station.x + 420;
          this.run.segs[0].y = this.station.y + 40;
        }
        $("overlay").classList.add("hidden");
        $("overlay").innerHTML = "";
        this.showBanner("前往中央补给站");
        this.renderHud();
      },
      openLevelUp: () => {
        if (!this.run) this.startRun();
        this.startWave();
        this.grantTestGun("shotgun", 1);
        this.openLevelUp();
      },
      stageBossCombo: () => {
        if (!this.run) this.startRun();
        this.pocket = null;
        this.startWave();
        this.enemies = [];
        this.bossParts = [];
        this.spawnBoss(0);
        const boss = this.enemies.find((e) => e.boss);
        if (boss) {
          boss.windup = 0.8;
          boss.skillKind = "charge";
          boss.cx = -1;
          boss.cy = 0;
        }
        if (this.run) {
          this.run.combo = 12;
          this.run.comboT = 3.5;
          this.run.maxCombo = 12;
          this.syncComboGoldTier();
        }
        this.triggerHighlight("part");
        this.renderHud();
      },
      breakBossPart: () => {
        const boss = this.enemies.find((e) => e.boss);
        if (boss && !this.bossParts.length) this.spawnBossParts(boss);
        const part = this.bossParts.find((p) => !p.broken && p.part !== "wreck" && p.part !== "core");
        if (part) this.hurtBossPart(part, 99999);
        this.renderHud();
      },
      stageBranchHud: () => {
        if (!this.run) this.startRun();
        this.startWave();
        const blaster = this.run!.segs.find((s) => s.weaponId === "blaster");
        if (blaster) {
          blaster.weaponLv = 3;
          blaster.mods = { damage: 0, rate: 0, range: 0, variant: 3 };
        }
        this.state = "play";
        $("overlay").classList.add("hidden");
        this.renderHud();
      },
      stageEmptyBranchFixed: () => this.stageR11Fusion(),
      stageReadability: () => {
        if (!this.run) this.startRun();
        this.startWave();
        if (!this.run) return;
        const h = this.run.segs[0];
        const types = ["grunt", "bomber", "tank", "sniperE", "charger", "splitter", "shooter", "shielder", "medicDrone"];
        types.forEach((t, i) => {
          const a = (i / types.length) * Math.PI * 2;
          this.spawnEnemy(t, false, { x: h.x + Math.cos(a) * 180, y: h.y + Math.sin(a) * 140 });
        });
        this.renderWorld();
        this.renderHud();
      },
      stageCombatShot: () => {
        if (!this.run) return;
        const h = this.run.segs[0];
        const types = ["grunt", "bomber", "tank", "sniperE", "charger", "splitter", "shooter", "shielder", "medicDrone"];
        types.forEach((t, i) => {
          const a = (i / types.length) * Math.PI * 2;
          this.spawnEnemy(t, false, { x: h.x + Math.cos(a) * 180, y: h.y + Math.sin(a) * 140 });
        });
        this.dropCrate(h.x + 90, h.y + 40);
        this.pickups.push({ x: h.x - 70, y: h.y + 50, kind: "apple", v: 1 });
        this.pickups.push({ x: h.x + 40, y: h.y - 60, kind: "coin", v: 2 });
        if (this.run.segs[2]) {
          this.run.segs[2].hp = this.run.segs[2].maxHp * 0.4;
        }
        if (this.run.segs[1]) {
          this.run.segs[1].paralyzed = this.run.segs[1].kind === "weapon";
          if (this.run.segs[1].paralyzed) this.run.segs[1].hp = 0;
        }
      },
    };
    (window as unknown as { __NS: typeof api }).__NS = api;
  }
}

function overlayHidden(): boolean {
  return $("overlay").classList.contains("hidden");
}

function iGold(rot: number): number {
  return Math.sin(rot) > 0 ? 0xf5d76e : 0xc084fc;
}

function bossName(e: Enemy): string {
  return BOSSES[e.kind]?.name || "首领";
}
