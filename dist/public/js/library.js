const root = document.documentElement;
const library = document.querySelector(".library");
const items = library.querySelector(".library-items");
const toggle = library.querySelector(".library-toggle");
const handle = library.querySelector(".library-resize");
const search = library.querySelector("input");
const sort = library.querySelector("[data-sort]");
const filters = library.querySelectorAll("[data-filter]");
const mobile = window.matchMedia?.("(max-width: 991px)");
const dialog = document.querySelector(".list-dialog");
const playlistForm = dialog.querySelector("form");
const nameInput = dialog.querySelector("input");
const message = dialog.querySelector(".dialog-message");
const storageKey = "hailam.library";
let filter = "";
let alphabetical = false;
let preferredWidth;
let collapsed = false;

function saveLayout() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ collapsed, width: preferredWidth }));
  } catch { /* The layout still works when storage is blocked. */ }
}

function updateLayout() {
  const compact = collapsed && !mobile?.matches;
  root.classList.toggle("rail-small", compact);
  const max = Math.min(440, Math.floor(window.innerWidth * .34));
  if (preferredWidth) root.style.setProperty("--rail-width", Math.min(max, Math.max(260, preferredWidth)) + "px");
  handle.setAttribute("aria-valuemax", max);
  handle.setAttribute("aria-valuenow", Math.round(library.getBoundingClientRect().width));
  toggle.title = compact ? "Mở rộng thư viện" : mobile?.matches ? "Đóng thư viện" : "Thu gọn thư viện";
  toggle.setAttribute("aria-label", toggle.title);
  toggle.setAttribute("aria-expanded", String(!compact));
  filterItems();
}

function drawer(open) {
  const button = document.querySelector(".mobile-library");
  const restore = root.classList.contains("library-open");
  root.classList.toggle("library-open", open);
  button.setAttribute("aria-expanded", String(open));
  for (const selector of [".header", ".listening-area", ".music-player"]) {
    document.querySelector(selector).inert = open;
  }
  if (open) toggle.focus();
  else if (restore) button.focus({ preventScroll: true });
}

function setupLayout() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    collapsed = saved?.collapsed === true;
    if (Number.isFinite(saved?.width)) preferredWidth = saved.width;
  } catch { /* Use the default width. */ }
  updateLayout();
  window.addEventListener("resize", updateLayout);
  mobile?.addEventListener("change", () => { drawer(false); updateLayout(); });
  toggle.onclick = () => {
    if (mobile?.matches) return drawer(false);
    collapsed = !collapsed;
    updateLayout();
    saveLayout();
  };
  document.querySelector(".library-shade").onclick = library.querySelector(".library-close").onclick = () => drawer(false);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !dialog.open) drawer(false);
  });
  function resize(width) {
    preferredWidth = Math.round(Math.min(440, window.innerWidth * .34, Math.max(260, width)));
    updateLayout();
  }
  handle.onpointerdown = event => {
    if (event.button !== 0) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
  };
  handle.onpointermove = event => {
    if (handle.hasPointerCapture(event.pointerId)) resize(event.clientX - library.offsetLeft);
  };
  handle.onlostpointercapture = saveLayout;
  handle.onkeydown = event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    resize(library.offsetWidth + (event.key === "ArrowRight" ? 16 : -16));
    saveLayout();
  };
}

function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
}

function filterItems() {
  const compact = root.classList.contains("rail-small");
  const keyword = normalize(search.value.trim());
  const rows = Array.from(items.children);
  const sorted = alphabetical && !compact ? rows.slice().sort((a, b) =>
    a.dataset.name.localeCompare(b.dataset.name, "vi")) : rows;
  sorted.forEach((row, index) => {
    row.hidden = !compact && ((filter && row.dataset.kind !== filter) || !normalize(row.dataset.name).includes(keyword));
    row.style.order = index;
  });
  library.querySelector(".library-empty").hidden = rows.some(row => !row.hidden);
}

function markCurrent() {
  document.querySelectorAll(".library-items a, .header-actions a").forEach(link => {
    if (link.pathname === location.pathname) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function fallbackImages(container) {
  container.querySelectorAll("img").forEach(image => {
    const fallback = () => {
      if (image.dataset.fallback && image.getAttribute("src") !== image.dataset.fallback) {
        image.src = image.dataset.fallback;
      } else image.remove();
    };
    image.addEventListener("error", fallback);
    if (image.complete && !image.naturalWidth) fallback();
  });
}

let loading;
async function refresh() {
  loading?.abort();
  const request = new AbortController();
  loading = request;
  try {
    const result = await fetch("/library/items", { signal: request.signal, cache: "no-store" });
    if (!result.ok) throw new Error();
    const html = await result.text();
    if (request.signal.aborted) return;
    items.innerHTML = html;
    items.dataset.loaded = "yes";
    fallbackImages(items);
    filterItems();
    markCurrent();
  } catch (error) {
    if (!request.signal.aborted) {
      const empty = library.querySelector(".library-empty");
      empty.textContent = "Chưa tải được thư viện.";
      empty.hidden = false;
    }
  }
}

let shelves;
function setupShelves(home) {
  const colors = ["#583cab", "#244b80", "#563263", "#8a3b57", "#405d55", "#764d2e", "#343e6b", "#346259"];
  home.querySelectorAll(".quick-link").forEach((link, index) => {
    link.onmouseenter = () => home.style.setProperty("--hover-tint", colors[index]);
  });
  for (const grid of home.querySelectorAll(".album-grid")) {
    const controls = document.createElement("div");
    controls.className = "shelf-arrows";
    const [prev, next] = [-1, 1].map(direction => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", direction < 0 ? "Xem các mục trước" : "Xem các mục tiếp theo");
      const icon = document.createElement("i");
      icon.className = "fa-solid fa-chevron-" + (direction < 0 ? "left" : "right");
      button.append(icon);
      button.onclick = () => grid.scrollBy({
        left: direction * grid.clientWidth * .85,
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
      });
      controls.append(button);
      return button;
    });
    grid.previousElementSibling.append(controls);
    const update = () => {
      const remaining = grid.scrollWidth - grid.clientWidth;
      controls.hidden = remaining < 2;
      prev.disabled = grid.scrollLeft < 2;
      next.disabled = grid.scrollLeft >= remaining - 2;
    };
    grid.onscroll = update;
    grid.updateShelf = update;
    shelves?.observe(grid);
    update();
  }
}

export function mountLibraryPage() {
  document.querySelector(".mobile-library").onclick = () => drawer(true);
  drawer(false);
  markCurrent();
  const content = document.querySelector(".home-page, .collection");
  if (content) fallbackImages(content);
  shelves?.disconnect();
  if (content?.classList.contains("home-page")) {
    if ("ResizeObserver" in window) {
      shelves = new ResizeObserver(entries => entries.forEach(entry => entry.target.updateShelf()));
    }
    setupShelves(content);
  }
  const views = document.querySelectorAll("[data-home-view]");
  for (const button of views) {
    button.onclick = () => {
      const view = button.dataset.homeView;
      content.classList.toggle("filtered", view !== "all");
      views.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
      document.querySelectorAll("[data-home-section]").forEach(section => {
        section.hidden = view !== "all" && view !== section.dataset.homeSection;
      });
    };
  }
}

export function enableLibrary(visit, notify) {
  setupLayout();
  if (items.dataset.loaded !== "yes") refresh();
  else fallbackImages(items);
  search.oninput = filterItems;
  sort.onclick = () => {
    alphabetical = !alphabetical;
    sort.setAttribute("aria-pressed", String(alphabetical));
    sort.title = alphabetical ? "Sắp xếp mặc định" : "Sắp xếp theo tên";
    sort.setAttribute("aria-label", sort.title);
    filterItems();
  };
  filters.forEach(button => {
    button.onclick = () => {
      filter = filter === button.dataset.filter ? "" : button.dataset.filter;
      filters.forEach(item => item.setAttribute("aria-pressed", String(item.dataset.filter === filter)));
      filterItems();
    };
  });

  const reload = () => visit(new URL(location.href), { restore: true, top: window.scrollY });
  document.addEventListener("favorite-change", () => {
    refresh();
    if (location.pathname === "/favorite-songs") reload();
  });

  let saving = false;
  async function change(path, method, fields, success, destination) {
    if (saving) return;
    saving = true;
    try {
      const response = await fetch("/library/" + path, {
        method, body: fields && new URLSearchParams(fields)
      });
      if (!response.ok) throw new Error(response.status === 401 ? "Hãy đăng nhập lại." : "Không thể cập nhật thư viện. Hãy thử lại.");
      const result = response.status === 201 ? await response.json() : null;
      if (dialog.open) dialog.close();
      notify(success);
      if (result) {
        search.value = "";
        if (filter === "artist") filters[1].click();
      }
      await refresh();
      if (destination === "new") visit(new URL("/library/playlist/" + result.id, location.origin));
      else if (destination === "home") visit(new URL("/", location.origin));
      else if (destination === "refresh" || location.pathname === "/" || location.pathname.startsWith("/library/playlist/")) reload();
    } catch (error) {
      if (dialog.open) message.textContent = error.message;
      else notify(error.message);
    } finally {
      saving = false;
    }
  }

  dialog.querySelector(".dialog-close").onclick = () => dialog.close();
  function prompt(title, submit, name, confirm) {
    dialog.querySelector("#list-title").textContent = title;
    dialog.querySelector(".dialog-submit").textContent = submit;
    dialog.querySelector(".dialog-choices").replaceChildren();
    message.textContent = "";
    nameInput.hidden = nameInput.disabled = nameInput.labels[0].hidden = name === null;
    nameInput.value = name || "";
    playlistForm.onsubmit = event => {
      event.preventDefault();
      if (name !== null && !nameInput.value.trim()) {
        message.textContent = "Hãy nhập tên playlist.";
        return;
      }
      confirm(nameInput.value.trim());
    };
    dialog.showModal();
    if (name !== null) nameInput.select();
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("[data-list-create],[data-list-add],[data-list-rename],[data-list-delete],[data-list-remove],[data-pin],[data-clear-history]");
    if (!button) return;
    if (!library.dataset.listener) return location.assign("/user/login");
    const {listAdd, listRename, listDelete, listRemove, pin} = button.dataset;
    const currentList = document.querySelector(".collection")?.dataset.list;
    if (pin) {
      const pinned = button.getAttribute("aria-pressed") === "true";
      return change("playlists/" + pin, "PATCH", {action: "pin"}, pinned ? "Đã bỏ ghim" : "Đã ghim playlist");
    }
    if (button.hasAttribute("data-clear-history")) {
      return prompt("Xóa lịch sử nghe?", "Xóa lịch sử", null, () =>
        change("recent", "DELETE", null, "Đã xóa lịch sử", "refresh"));
    }
    if (listRemove) return change("playlists/" + currentList, "PATCH", {action: "remove", song: listRemove}, "Đã xóa khỏi playlist");
    if (listDelete) return prompt("Xóa playlist này?", "Xóa playlist", null, () =>
      change("playlists/" + listDelete, "DELETE", null, "Đã xóa playlist", "home"));
    if (listRename) return prompt("Đổi tên playlist", "Lưu", document.querySelector(".collection h1").textContent, name =>
      change("playlists/" + listRename, "PATCH", {action: "rename", name}, "Đã đổi tên playlist"));
    prompt(listAdd ? "Thêm vào playlist" : "Tạo playlist", listAdd ? "Tạo và thêm" : "Tạo playlist", "", name =>
      change("playlists", "POST", {name, song: listAdd || ""}, "Đã tạo playlist", listAdd ? "" : "new"));
    if (listAdd) {
      for (const list of items.querySelectorAll("[data-list-id]")) {
        const option = document.createElement("button");
        option.textContent = list.dataset.name;
        option.onclick = () => change("playlists/" + list.dataset.listId, "PATCH", {action: "add", song: listAdd}, "Đã lưu vào playlist");
        dialog.querySelector(".dialog-choices").append(option);
      }
    }
  });
}
