import { mountTopics } from "./topics.js";
import { mountProfile } from "./profile.js";
import { mountPlayerPage, notify } from "./player.js";
import { enableNavigation } from "./navigation.js";
import { enableLibrary, mountLibraryPage } from "./library.js";

const backToTop = document.querySelector(".back-to-top");
if (backToTop) {
  // Keep fixed positioning independent of the resizable content container.
  document.body.append(backToTop);
  const page = document.scrollingElement || document.documentElement;
  const updateProgress = () => {
    const distance = page.scrollHeight - page.clientHeight;
    backToTop.hidden = distance <= 0;
    if (distance <= 0) return;

    const fraction = Math.min(1, Math.max(0, page.scrollTop / distance));
    backToTop.style.setProperty("--progress", `${fraction * 100}%`);
  };

  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  window.addEventListener("pageshow", updateProgress);
  if ("ResizeObserver" in window) {
    new ResizeObserver(updateProgress).observe(document.body);
  }
  updateProgress();

  backToTop.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
    document.querySelector(".header .inner-logo")?.focus({ preventScroll: true });
  });
}

function mountPage() {
  const menuAvatar = document.querySelector(".menu-avatar img");
  if (menuAvatar) {
    menuAvatar.addEventListener("error", () => menuAvatar.remove());
    if (menuAvatar.complete && !menuAvatar.naturalWidth) menuAvatar.remove();
  }

  const alert = document.querySelector("[show-alert]");
  if (alert) {
    const hide = () => alert.classList.add("alert-hidden");
    setTimeout(hide, Number(alert.dataset.time));
    alert.querySelector("[close-alert]")?.addEventListener("click", hide);
  }

  if (document.querySelector(".profile")) mountProfile();
  if (document.querySelector(".browse")) mountTopics();
  mountLibraryPage();
  mountPlayerPage();
}

// Search results can be replaced while music is playing. Delegate to the document
// so that both the new search field and its suggestions keep working.
let searchRequest;
document.addEventListener("input", async event => {
  const input = event.target;
  if (input.id !== "song-search") return;
  searchRequest?.abort();
  const results = input.closest(".box-search").querySelector(".inner-suggest");
  const keyword = input.value.trim();
  results.classList.remove("show");
  if (!keyword) return;
  const request = new AbortController();
  searchRequest = request;
  try {
    const response = await fetch("/search/suggest?keyword=" + encodeURIComponent(keyword), { signal: request.signal });
    const { songs } = await response.json();
    if (request.signal.aborted || !songs?.length || document.activeElement !== input) return;
    const links = songs.map(song => {
      const link = document.createElement("a");
      link.className = "inner-item";
      link.href = "/songs/detail/" + encodeURIComponent(song.slug);
      link.innerHTML = '<div class="inner-image"><img alt=""></div><div class="inner-info"><div class="inner-title"></div><div class="inner-singer"></div></div>';
      link.querySelector("img").src = song.avatar || "";
      link.querySelector(".inner-title").textContent = song.title;
      link.querySelector(".inner-singer").textContent = song.infoSinger?.fullName || "";
      return link;
    });
    results.querySelector(".inner-list").replaceChildren(...links);
    results.classList.add("show");
  } catch (error) {
    if (error.name !== "AbortError") results.classList.remove("show");
  }
});
document.addEventListener("click", event => {
  if (!event.target.closest(".box-search")) document.querySelector(".inner-suggest")?.classList.remove("show");
});

const visit = enableNavigation(mountPage, notify);
enableLibrary(visit, notify);
mountPage();
