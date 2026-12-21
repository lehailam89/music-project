const player = document.querySelector(".music-player");
const audio = player.querySelector("audio");
const control = action => player.querySelector('[data-control="' + action + '"]');
const timeline = player.querySelector(".player-timeline input");
const volume = player.querySelector(".player-volume input");
const queuePanel = player.querySelector(".player-queue");
const errorBox = player.querySelector(".player-error");
const notice = document.querySelector(".player-notice");
let noticeTimeout;
let pageTracks = [];
let playlist = [];
let queue = [];
let current = null;
let closed = false;
let shuffle = false;
let repeat = "off";
let lyricLines = [];
let activeLine;
let order = 0;
let started = false;
let recorded;

export function notify(message) {
  clearTimeout(noticeTimeout);
  notice.textContent = message;
  notice.hidden = false;
  noticeTimeout = setTimeout(() => { notice.hidden = true; }, 3000);
}

function label(button, text) {
  button.title = text;
  button.setAttribute("aria-label", text);
}

function clock(seconds) {
  const time = Math.floor(seconds || 0);
  return Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0");
}

function progress(input) {
  input.style.setProperty("--progress", 100 * input.value / input.max + "%");
}

function updateTime() {
  const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
  timeline.disabled = !duration;
  timeline.max = duration || 1;
  timeline.value = audio.currentTime;
  timeline.setAttribute("aria-valuetext", clock(audio.currentTime) + " / " + clock(duration));
  progress(timeline);
  player.querySelector(".player-time").textContent = clock(audio.currentTime);
  player.querySelector(".player-duration").textContent = clock(duration);
  const length = document.querySelector(".song-length");
  const onCurrent = pageTracks[0]?.id === current?.id;
  if (length) {
    length.hidden = !duration || !onCurrent;
    length.textContent = clock(duration);
  }
  const line = onCurrent ? lyricLines.findLast(item => Number(item.dataset.time) <= audio.currentTime) : null;
  if (line !== activeLine) {
    activeLine?.classList.remove("current-line");
    if (line) line.classList.add("current-line");
    activeLine = line;
  }
}

function updateVolume() {
  const value = audio.muted ? 0 : audio.volume;
  volume.value = value;
  progress(volume);
  const mute = control("mute");
  label(mute, value ? "Tắt tiếng" : "Bật tiếng");
  mute.firstElementChild.className = "fa-solid fa-volume-" + (!value ? "xmark" : value < .5 ? "low" : "high");
}

function playIcon(button, playing, title = "") {
  label(button, (playing ? "Tạm dừng" : "Phát") + (title ? " " + title : ""));
  button.classList.toggle("playing", playing);
  button.querySelector("i").className = playing ? "fa-solid fa-pause" : "fa-solid fa-play";
}

function updatePlayback() {
  const playing = !!current && !audio.paused && !audio.ended;
  playIcon(control("play"), playing);
  document.querySelectorAll("[data-play]").forEach(button => {
    const track = pageTracks.find(item => item.id === button.dataset.play);
    playIcon(button, playing && current.id === track.id, track.title);
  });
}

function updateSaved(button, favorite) {
  button.setAttribute("aria-pressed", String(favorite));
  button.classList.toggle("active", favorite);
  label(button, favorite ? "Xóa khỏi yêu thích" : "Thêm vào yêu thích");
  if (!button.classList.contains("inner-heart")) {
    button.querySelector("i").className = favorite ? "fa-solid fa-circle-check" : "fa-solid fa-circle-plus";
  }
}

function setFavorite(id, favorite) {
  for (const track of [...playlist, ...pageTracks]) {
    if (track.id === id) track.favorite = favorite;
  }
  if (current?.id === id) updateSaved(control("save"), favorite);
  document.querySelectorAll("[button-favorite]").forEach(button => {
    if (button.getAttribute("button-favorite") === id) updateSaved(button, favorite);
  });
}

const pending = new Set();
async function toggleFavorite(id, saved) {
  if (pending.has(id)) return;
  pending.add(id);
  try {
    const response = await fetch("/songs/favorite/" + (saved ? "unfavorite/" : "favorite/") + id, { method: "PATCH" });
    if (response.status === 401) return notify("Hãy đăng nhập để lưu bài hát.");
    if (!response.ok || (await response.json()).code !== 200) throw new Error();
    setFavorite(id, !saved);
    document.dispatchEvent(new CustomEvent("favorite-change", { detail: { id, saved: !saved } }));
    notify(saved ? "Đã xóa khỏi bài hát yêu thích" : "Đã thêm vào bài hát yêu thích");
  } catch {
    notify("Chưa thể cập nhật bài hát yêu thích.");
  } finally {
    pending.delete(id);
  }
}

async function toggleLike(button) {
  const liked = button.getAttribute("aria-pressed") === "true";
  button.disabled = true;
  try {
    const response = await fetch("/songs/like/" + (liked ? "dislike/" : "like/") + button.getAttribute("button-like"), { method: "PATCH" });
    if (!response.ok) throw new Error();
    const data = await response.json();
    button.setAttribute("aria-pressed", String(!liked));
    button.querySelector("span").textContent = data.like + " thích";
  } catch {
    notify("Chưa thể cập nhật lượt thích.");
  } finally {
    button.disabled = false;
  }
}

function openQueue(open) {
  queuePanel.hidden = !open;
  document.documentElement.classList.toggle("queue-open", open);
  control("queue").setAttribute("aria-expanded", String(open));
}

function drawQueue() {
  const featured = queuePanel.querySelector(".queue-current");
  featured.href = current.url;
  const art = featured.querySelector("img");
  art.hidden = !current.cover;
  if (current.cover) art.src = current.cover;
  featured.querySelector("strong").textContent = current.title;
  featured.querySelector("small").textContent = current.artist;
  const rows = queue.map(track => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-current", String(track === current));
    if (track.cover) {
      const image = new Image();
      image.alt = "";
      image.src = track.cover;
      button.append(image);
    }
    const text = document.createElement("span");
    text.textContent = track.title;
    const artist = document.createElement("small");
    artist.textContent = track.artist;
    text.append(artist);
    button.append(text);
    button.onclick = () => track === current ? toggle() : select(track, true);
    li.append(button);
    return li;
  });
  queuePanel.querySelector("ol").replaceChildren(...rows);
}

function arrangeTracks(first) {
  queue = playlist.slice();
  if (shuffle) {
    queue.splice(queue.indexOf(first), 1);
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    queue.unshift(first);
  }
}

function showError(text) {
  errorBox.hidden = false;
  errorBox.textContent = text;
}

async function play() {
  if (!current?.audio) return showError("Bài hát này chưa có tệp âm thanh.");
  const request = order;
  errorBox.hidden = true;
  try {
    await audio.play();
  } catch (error) {
    if (request !== order || error.name === "AbortError") return;
    showError(error.name === "NotAllowedError" ? "Bấm Phát để tiếp tục nghe." : "Không thể phát bài này. Hãy thử lại hoặc chuyển bài.");
    updatePlayback();
  }
}

function select(track, autoplay) {
  order++;
  current = track;
  player.hidden = false;
  document.documentElement.classList.add("player-open");
  errorBox.hidden = true;
  const link = player.querySelector(".player-track");
  link.href = track.url;
  link.querySelector("strong").textContent = track.title;
  link.querySelector("small").textContent = track.artist;
  const cover = link.querySelector("img");
  cover.hidden = !track.cover;
  if (track.cover) cover.src = track.cover;
  const lyrics = player.querySelector(".player-lyrics");
  lyrics.href = track.url + "#lyrics";
  lyrics.hidden = !track.hasLyrics;
  updateSaved(control("save"), track.favorite);
  drawQueue();
  if (track.audio) audio.src = track.audio;
  else audio.removeAttribute("src");
  audio.load();
  updateTime();
  updatePlayback();
  if (autoplay) play();
}

function startFromPage(track, autoplay, group) {
  closed = false;
  playlist = group ? [...group.querySelectorAll("[data-play]")].map(button =>
    pageTracks.find(item => item.id === button.dataset.play)) : [track, ...pageTracks.filter(item => item !== track)];
  arrangeTracks(track);
  select(track, autoplay);
}

function closePlayer() {
  order++;
  closed = true;
  current = null;
  queue = [];
  playlist = [];
  started = false;
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  openQueue(false);
  player.hidden = true;
  document.documentElement.classList.remove("player-open");
  updatePlayback();
  updateTime();
}

function toggle() {
  if (audio.paused || audio.ended) play();
  else audio.pause();
}

function skip(direction, automatic = false) {
  const index = queue.indexOf(current) + direction;
  if (automatic && index === queue.length && repeat === "off") return updatePlayback();
  select(queue[(index + queue.length) % queue.length], true);
}

function cycleRepeat() {
  repeat = { off: "all", all: "one", one: "off" }[repeat];
  const button = control("repeat");
  button.dataset.repeat = repeat;
  button.setAttribute("aria-pressed", String(repeat !== "off"));
  label(button, { off: "Bật lặp lại", all: "Lặp danh sách • Bấm để lặp một bài", one: "Lặp một bài • Bấm để tắt" }[repeat]);
}

const actions = {
  play: toggle,
  "hide-queue": () => {
    openQueue(false);
    control("queue").focus();
  },
  close: closePlayer,
  queue: () => openQueue(queuePanel.hidden),
  next: () => skip(1),
  previous: () => skip(-1),
  repeat: cycleRepeat,
  shuffle: () => {
    shuffle = !shuffle;
    control("shuffle").setAttribute("aria-pressed", String(shuffle));
    arrangeTracks(current);
    drawQueue();
  },
  mute: () => {
    if (!audio.volume) { audio.volume = .7; audio.muted = false; }
    else audio.muted = !audio.muted;
  },
  save: () => toggleFavorite(current.id, current.favorite)
};

document.addEventListener("click", event => {
  const target = event.target;
  if (!queuePanel.hidden && window.innerWidth < 1280 && !target.closest("#play-queue, [data-control=queue]")) openQueue(false);
  const button = target.closest("[data-control], [data-play], [button-favorite], [button-like], [data-share], [data-expand]");
  if (!button) return;
  if (button.dataset.control) return actions[button.dataset.control]();
  if (button.dataset.play) {
    const track = pageTracks.find(item => item.id === button.dataset.play);
    if (track.id === current?.id) toggle();
    else startFromPage(track, true, button.closest("[data-track-group]"));
  } else if (button.hasAttribute("button-favorite")) {
    toggleFavorite(button.getAttribute("button-favorite"), button.classList.contains("active"));
  } else if (button.hasAttribute("button-like")) {
    toggleLike(button);
  } else if (button.hasAttribute("data-share")) {
    const url = new URL(pageTracks[0].url, location.origin).href;
    if (!navigator.clipboard) return window.prompt("Liên kết bài hát", url);
    navigator.clipboard.writeText(url).then(() => notify("Đã sao chép liên kết")).catch(() => window.prompt("Liên kết bài hát", url));
  } else if (button.hasAttribute("data-expand")) {
    const collapsed = button.previousElementSibling.classList.toggle("collapsed-lines");
    button.textContent = collapsed ? "Xem thêm" : "Thu gọn";
    button.setAttribute("aria-expanded", String(!collapsed));
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !queuePanel.hidden) {
    openQueue(false);
    control("queue").focus();
  }
});

timeline.addEventListener("input", () => {
  audio.currentTime = Number(timeline.value);
  updateTime();
});
volume.addEventListener("input", () => {
  audio.muted = false;
  audio.volume = Number(volume.value);
  updateVolume();
});
audio.volume = Number(volume.value);
updateVolume();
audio.addEventListener("volumechange", updateVolume);
audio.addEventListener("timeupdate", updateTime);
audio.addEventListener("durationchange", updateTime);
audio.addEventListener("play", () => {
  started = true;
  updatePlayback();
});
audio.addEventListener("playing", () => {
  if (!current || recorded === order || !document.querySelector(".library")?.dataset.listener) return;
  recorded = order;
  fetch("/library/recent/" + current.id, { method: "PATCH" }).catch(() => {});
});
audio.addEventListener("pause", updatePlayback);
audio.addEventListener("error", () => {
  if (current) showError("Không tải được âm thanh. Bạn có thể chuyển sang bài khác.");
});
audio.addEventListener("ended", () => {
  if (!current) return;
  const id = current.id;
  fetch("/songs/listen/" + id, { method: "PATCH" })
    .then(response => response.json())
    .then(data => {
      const counter = document.querySelector("[data-listens]");
      if (counter?.dataset.listens === id) counter.textContent = data.listen.toLocaleString("vi-VN") + " lượt nghe";
    }).catch(() => {});
  if (repeat === "one") { audio.currentTime = 0; play(); }
  else skip(1, true);
});

export function mountPlayerPage() {
  if (window.innerWidth < 1280) openQueue(false);
  const page = document.querySelector("main [data-tracks]");
  pageTracks = page ? JSON.parse(page.dataset.tracks) : [];
  lyricLines = Array.from(document.querySelectorAll(".lyrics-lines [data-time]"));
  if (page?.classList.contains("song-page") && !closed && !started && current?.id !== pageTracks[0].id) {
    startFromPage(pageTracks[0], false);
  }
  for (const track of pageTracks) setFavorite(track.id, track.favorite);
  updatePlayback();
  updateTime();
}
