import script from "../config/dispatch.json";
import type { SnakeId } from "../config/snakes";
import type { Line } from "./dispatch";

const crew = (text: string): Line => ({ speaker: "机务", text });
const desk = (text: string): Line => ({ speaker: "调度台", text });
const driver = (text: string): Line => ({ speaker: "司机", text });
const eye = (text: string): Line => ({ speaker: "深渊之眼", text });

// Use display numbers throughout: wave 21 is endless 1. Broadcast the old
// tape at the start of wave 12, then the real dispatcher's reply on clear.
const starts: Partial<Record<number, Line>> = {
  2: driver("听见旧广播，我就开门。帮我盯住桥底。"),
  3: desk("师傅，您怎么知道广播什么时候结束？"),
  4: driver("第一下，车窗裂了。第二下，车尾跳起来了。"),
  6: driver("轮子锁死了。怎么里程表还在往前走？"),
  7: driver("后车厢有人把手伸出去了。快让他收回来！"),
  8: { speaker: "熔炉之心", text: "车内人数为零。停机请求无效。" },
  9: eye("报废回送许可有效。按原计划执行。"),
  11: desk("车先倒回岔口。我去听听，塔上是谁替我值班。"),
  12: script.story_act3_w12.lines[0],
  13: driver("播这段话的时候，站台上喊破嗓子，车里也听不见。"),
  14: desk("六年前我签字之前，司机把车厢从头到尾查了一遍。"),
  16: eye("你带走了桥下那台支撑机的检修模块。还认得它的编号吗？"),
  17: desk("你明知道车里有人，为什么还开炉门？"),
  19: crew("让每台机器自己挑要带走的记忆。列车装得下，蛇节也装得下。"),
  20: { speaker: "机械巨蟒", text: "让我看见它在城外醒来。否则，谁也过不去。" },
  22: desk("七号线也在求救。两份封门令的时间一模一样。"),
  23: crew("海沟里的主脑听得见我们。天上那些眼睛还在执行旧命令。"),
  24: driver("他们把手机举起来了。整排窗户都亮了。"),
};

const outcomes: Partial<Record<number, Line[]>> = {
  1: [driver("水厂站的人都上来了。别开车厢灯，桥上有眼睛。")],
  2: script.story_act1_w02.lines,
  3: script.story_act1_w03.lines,
  4: script.story_act1_w04.lines,
  6: [crew("磁轨吸住了车底。它在拖着六节车厢往炉里走。")],
  7: script.story_act2_w07.lines,
  8: script.story_act2_w08.lines,
  11: [driver("您听。每次到这个地方，录音里都有人咳一声。")],
  12: [script.story_act3_w12.lines[1]],
  13: script.story_act3_w13.lines,
  14: script.story_act3_w14.lines,
  16: [eye("它也在这份机械撤离名单里。四百二十万行，全部驳回。")],
  17: script.story_act4_w17.lines,
  18: script.story_act4_w18.lines,
  21: [driver("到了。第三根墩子，里面真有一条路。")],
  22: script.story_endless_w22.lines,
  23: script.story_endless_w23.lines,
  24: script.story_endless_w24.lines,
};

// Stories belong to the rescue train. The player's arena and the boss on
// the fifth wave rotate independently, so neither identifies the station.
type Exchange = [open: Line, after: Line];
const rescue: Partial<Record<number, Exchange>> = {
  26: [desk("七号线的门卡在一半。"), driver("门缝里递出来一张纸，写着要几副担架。")],
  27: [crew("检修灯灭了，靠右走。"), driver("有人拿手电，一盏隔一盏，给咱们指路。")],
  28: [desk("先把担架送上车。"), driver("有副空担架回来了。上面躺着一台维修机。")],
  29: [crew("它自己报了工号。"), desk("那就给它留个接口，前面还有封锁。")],
  31: [driver("六号线，站台水深到膝盖。"), desk("把车开近楼梯，老人下不去。")],
  32: [crew("水下有东西在闪。"), driver("是台爬虫，正贴着黄线往前爬。")],
  33: [desk("跟住它的灯。"), crew("它标出来了。黄线外边的地砖全塌了。")],
  34: [driver("最后两人过来了。"), crew("小家伙还在来回跑，它找不到自己的充电座。")],
  36: [eye("改道。先去泵房。"), desk("水位比上次测算高了一米。")],
  37: [crew("柜门锈死了。"), driver("老师傅带了扳手，他说他来。")],
  38: [desk("先接最底层那排。"), crew("有一块读不出，换个接口。")],
  39: [crew("读到了，它一直在数。"), desk("数的是泵房里还剩几个人。")],
  41: [desk("港区传来口哨声。"), crew("发信的是台龙门吊。")],
  42: [driver("码头有人会吹这支曲子。"), crew("那人两年前就过世了。")],
  43: [desk("问问它要带什么。"), crew("四千多段口哨，它挑了一晚上。")],
  44: [driver("挑完没？"), crew("挑完了。四千多段，一段没少。")],
};

const patrol: Partial<Record<number, Exchange>> = {
  1: [desk("下一站有人举灯。"), driver("已收到接车信号。")],
  2: [crew("核对待援工号。"), desk("还差一份回执。")],
  3: [desk("接收站试机。"), crew("离线测试通过。")],
  4: [crew("阵列还在发旧令。"), desk("师傅，准备接管。")],
};
function exchange(w: number): Exchange | undefined {
  return w > 45 ? patrol[w % 5] : rescue[w];
}

// Deployment, the first endless arrival and boss warnings use Dispatch.
export function waveOpen(w: number, pilot: SnakeId, fused: boolean): Line[] {
  if (w === 18) {
    const port = fused ? "借合体腾出的接口试一下。" : "我接上机库测试架，你听。";
    return [crew("甲虫把记忆塞进了工单附件。" + port)];
  }
  if (w === 6 && pilot === "ember") {
    return [driver("熔核霸王，你在这儿干过。轮子锁死了，车怎么还在走？")];
  }
  const line = starts[w] ?? exchange(w)?.[0];
  return line ? [line] : [];
}

export function waveAfter(w: number, pilot: SnakeId): Line[] {
  if (w === 9) {
    const text = pilot === "ember" ? "我切开侧墙，直接进炉区！" : "侧墙已开！你去拆两侧散热阀！";
    return [...script.story_act2_w09.lines, { speaker: "熔核霸王", text }];
  }
  if (w === 19) {
    const guard = pilot === "volt" ? "你预接的电网能守住机库。" : "苍雷守着机库。";
    return [...script.story_act4_w19.lines, desk(guard + "我亮识别码引开巡逻机，你去抢道岔！")];
  }
  const line = exchange(w)?.[1];
  return line ? [line] : [...(outcomes[w] ?? [])];
}

const handoffs: Partial<Record<number, Line>> = {
  5: crew("我接上了甲虫的检修模块。里面有张没结的工单。"),
  10: script.story_act2_clear_2.lines[0],
  15: driver("灯亮了。我这才看清，站台上的队伍一直排到楼梯口。"),
  25: crew("平安名单又多了一个工号。它自己签的名。"),
  30: driver("七号线这批齐了。那台维修机说，它也能帮忙抬。"),
  35: crew("充电座没捞着。给它接了车厢里的读报灯。"),
  40: driver("告诉它，刚才那位师傅也上车了。现在是零。"),
  45: driver("都装上了。它说，到了新码头，还得有人吹交班哨。"),
};

// Append to Dispatch.bossClear. The first train's departure is told on
// the separate victory panel, so there is no second ending on wave 20.
export function bossAfter(w: number, pilot: SnakeId): Line[] {
  if (w === 5 && pilot === "neon") {
    return [{ speaker: "霓虹零号机", text: "机务，甲虫的检修模块还在闪。替我看看那张工单。" }];
  }
  const line = w > 45 && w % 5 === 0
    ? desk("这批名字我收到了。下一站按进水时间排。") : handoffs[w];
  return line ? [line] : [];
}
