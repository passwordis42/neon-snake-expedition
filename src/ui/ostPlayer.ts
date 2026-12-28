import { assetUrl } from "../assets/assetUrl";
import type { AudioBus, BgmTrack } from "../engine/audio";
import { guardDialogClick } from "../engine/input";
import { audioUrl } from "../engine/music";
import { playBayMotion } from "./bayMotion";
import { closeGameDialog, showGameDialog } from "./gameDialog";
import { OST_GROUPS, OST_TRACKS, type OstTrack } from "./ostCatalog";

const covers = {
  T00: "neon", S01: "volt", S02: "midas", S03: "frost",
  M01: "neon", M02: "ember", M03: "frost", M04: "volt",
  R01: "midas", R02: "frost", R03: "volt", R04: "ember",
  Z01: "ember", Z02: "neon", Z03: "midas",
};
const bosses = ["beetle", "furnace", "void", "mech_python", "abyss_eye"];
function cover(id: BgmTrack) {
  return assetUrl(id in covers ? `cutins/${covers[id as keyof typeof covers]}.webp`
    : `boss_cutins/cutin_boss_${bosses[Number(id[2])-1]}.webp`);
}

const paths = {
  prev: "M4 5h3v14H4zm16 0L9 12l11 7z",
  next: "M17 5h3v14h-3zM4 5l11 7-11 7z",
  play: "M6 3v18l15-9z",
  pause: "M5 4h5v16H5zm9 0h5v16h-5z",
};
function icon(key: keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="${paths[key]}"/></svg>`;
}
function clock(seconds: number) {
  const n = Math.floor(seconds);
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
const number = (track: OstTrack) => String(1 + OST_TRACKS.indexOf(track)).padStart(2, "0");

function playerMarkup() {
  return `<header>
    <h2 id="ost-title"><b>OST</b> 原声带</h2>
    <span>${OST_TRACKS.length} 首</span>
    <button type="button" class="ost-back">← 返回机库</button>
  </header>
  <div class="ost-body">
    <section class="ost-deck" aria-label="播放器">
      <audio preload="none"></audio>
      <div class="ost-cover">
        <img alt="">
        <div class="ost-serial" aria-hidden="true">CYBER SNAKE <b></b></div>
        <div class="ost-info" aria-live="polite">
          <span class="ost-scene"></span><strong></strong>
        </div>
        <span class="ost-notice" role="status"></span>
      </div>
      <div class="ost-timeline"><span>0:00</span>
        <input class="ost-seek" aria-label="播放进度" type="range" value="0" min="0" step="0.1">
        <span></span>
      </div>
      <div class="ost-controls">
        <button type="button" class="ost-prev" aria-label="上一首">${icon("prev")}</button>
        <button type="button" class="ost-toggle" aria-label="播放" autofocus>${icon("play")}</button>
        <button type="button" class="ost-next" aria-label="下一首">${icon("next")}</button>
      </div>
      <div class="ost-mix">
        <button type="button" class="ost-loop" aria-pressed="false" aria-label="单曲循环">
          <svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 13V9q0-4 4-4h13m-4-4 4 4-4 4m5 2v4q0 4-4 4H4m4-4-4 4 4 4"/></svg>
          <span>列表循环</span>
        </button>
        <label>音量<input type="range" class="ost-volume" aria-label="试听音量" min="0" max="100"><output></output></label>
      </div>
    </section>
    <section class="ost-library" aria-label="曲目">
      <div class="ost-tabs" role="group" aria-label="场景筛选">
        ${["全部", ...OST_GROUPS].map((group,i) => `<button type="button" aria-pressed="${i===0}">${group}</button>`).join("")}
      </div>
      <div class="ost-list"></div>
    </section>
  </div>`;
}

export function showOst(bus: AudioBus) {
  if (document.querySelector(".ost-player")) return;
  const panel = document.createElement("dialog");
  panel.className = "panel ost-player";
  panel.setAttribute("aria-labelledby", "ost-title");
  panel.innerHTML = playerMarkup();
  guardDialogClick(panel);
  document.getElementById("app")!.append(panel);
  const audio = panel.querySelector("audio")!;
  const session = bus.openOst(audio);
  const button = (name: string) => panel.querySelector<HTMLButtonElement>(".ost-" + name)!;
  const toggle = button("toggle"), loop = button("loop");
  const seek = panel.querySelector<HTMLInputElement>(".ost-seek")!;
  const volume = panel.querySelector<HTMLInputElement>(".ost-volume")!;
  const times = panel.querySelectorAll(".ost-timeline span");
  const list = panel.querySelector<HTMLElement>(".ost-list")!;
  const notice = panel.querySelector<HTMLElement>(".ost-notice")!;
  let tracks = OST_TRACKS, current = tracks[0];
  let revision = 0, resumeOnShow = false;

  function updateToggle() {
    const playing = !audio.paused && !audio.ended && !audio.error;
    if (panel.classList.contains("playing") === playing) return;
    panel.classList.toggle("playing", playing);
    toggle.innerHTML = icon(playing ? "pause" : "play");
    toggle.setAttribute("aria-label", playing ? "暂停" : "播放");
  }

  function progress() {
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : current.duration;
    seek.max = String(duration);
    seek.valueAsNumber = audio.currentTime;
    seek.style.setProperty("--progress", (100 * audio.currentTime / duration) + "%");
    times[0].textContent = clock(audio.currentTime);
    times[1].textContent = clock(Math.round(duration));
    seek.setAttribute("aria-valuetext", times[0].textContent + " / " + times[1].textContent);
  }

  function play() {
    const request = ++revision;
    notice.textContent = volume.valueAsNumber ? "" : "试听已静音";
    if (audio.error) audio.load();
    bus.unlock();
    void audio.play().catch(() => {
      if (request !== revision || !panel.hasAttribute("open")) return;
      notice.textContent = audio.error ? "未能载入，点播放重试" : "点播放继续";
      updateToggle();
    });
    updateToggle();
  }

  function markCurrent() {
    list.querySelector("[aria-current]")?.removeAttribute("aria-current");
    const active = list.querySelector<HTMLElement>(`[data-id="${current.id}"]`);
    active?.setAttribute("aria-current", "true");
    active?.scrollIntoView({ block:"nearest" });
  }

  function select(track: OstTrack, autoplay = true) {
    ++revision;
    audio.pause();
    current = track;
    audio.src = audioUrl(track.id);
    panel.querySelector("img")!.src = cover(track.id);
    panel.querySelector(".ost-serial b")!.textContent = " / " + number(track);
    panel.querySelector(".ost-scene")!.textContent = track.scene;
    panel.querySelector(".ost-info strong")!.textContent = track.title;
    markCurrent();
    progress();
    if (autoplay) play();
    else notice.textContent = session.volume ? "游戏已静音，点播放试听" : "请调高试听音量";
  }

  function step(delta: 1 | -1) {
    const i = tracks.indexOf(current);
    const next = i < 0 ? (delta > 0 ? 0 : tracks.length - 1) : (i + delta + tracks.length) % tracks.length;
    select(tracks[next]);
  }

  function renderTracks() {
    list.innerHTML = tracks.map(track => `<button type="button" class="ost-track" data-id="${track.id}">
      <span class="ost-index">${number(track)}</span><i aria-hidden="true"><i></i><i></i><i></i></i>
      <span class="ost-name">${track.scene}<small>${track.title}</small></span>
      <span>${clock(Math.round(track.duration))}</span></button>`).join("");
    list.scrollTop = 0;
    markCurrent();
  }

  const tabs = panel.querySelectorAll<HTMLButtonElement>(".ost-tabs button");
  tabs.forEach((tab, i) => tab.onclick = () => {
    tabs.forEach(item => item.setAttribute("aria-pressed", String(item === tab)));
    tracks = i ? OST_TRACKS.filter(t => t.group === OST_GROUPS[i - 1]) : OST_TRACKS;
    renderTracks();
  });
  list.onclick = e => {
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-id]")?.dataset.id;
    const track = tracks.find(t => t.id === id);
    if (track) select(track);
  };
  button("prev").onclick = () => step(-1);
  button("next").onclick = () => step(1);
  toggle.onclick = () => {
    if (audio.paused || audio.error) play();
    else { ++revision; audio.pause(); updateToggle(); }
  };
  loop.onclick = () => {
    audio.loop = !audio.loop;
    loop.setAttribute("aria-pressed", String(audio.loop));
    loop.querySelector("span")!.textContent = audio.loop ? "单曲循环" : "列表循环";
  };
  seek.oninput = () => { audio.currentTime = seek.valueAsNumber; progress(); };
  volume.value = String(Math.round(session.volume * 100));
  const output = panel.querySelector("output")!;
  function showVolume() {
    output.value = volume.value + "%";
    volume.style.setProperty("--progress", output.value);
  }
  showVolume();
  volume.oninput = () => {
    session.setVolume(volume.valueAsNumber / 100);
    showVolume();
    if (!audio.error) notice.textContent = volume.valueAsNumber ? "" : "试听已静音";
  };
  audio.onpause = audio.onplay = updateToggle;
  audio.ontimeupdate = audio.onloadedmetadata = progress;
  audio.onended = () => step(1);
  audio.onerror = () => { notice.textContent = "未能载入，点播放重试"; updateToggle(); };
  const background = () => {
    if (document.hidden) {
      resumeOnShow = !audio.paused;
      ++revision;
      audio.pause();
    } else if (resumeOnShow) {
      resumeOnShow = false;
      play();
    }
  };
  document.addEventListener("visibilitychange", background);
  const dismiss = () => {
    if (panel.classList.contains("leaving")) return;
    const { opacity, transform } = getComputedStyle(panel);
    panel.classList.add("leaving");
    const exit = playBayMotion(panel, [{opacity,transform}, {opacity:0,transform:"translateY(18px)"}], 155, "ease-in");
    const finish = () => closeGameDialog(panel);
    if (exit) exit.finished.then(finish, finish);
    else finish();
  };
  button("back").onclick = dismiss;
  panel.oncancel = e => { e.preventDefault(); dismiss(); };
  panel.onkeydown = e => {
    e.stopPropagation();
    if (e.code === "Escape") { e.preventDefault(); dismiss(); }
  };
  panel.onclose = () => {
    ++revision;
    document.removeEventListener("visibilitychange", background);
    audio.onended = audio.onerror = null;
    session.close();
    audio.removeAttribute("src");
    audio.load();
    panel.remove();
  };
  renderTracks();
  showGameDialog(panel);
  playBayMotion(panel, [{opacity:0,transform:"translateY(28px)"}, {opacity:1,transform:"none"}], 270);
  select(current, session.autoplay);
}
