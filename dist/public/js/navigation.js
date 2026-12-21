// Keep the audio element mounted. Only library pages using the shared layout
// participate. Authentication, downloads and external links stay native.
const internalRoute = /^\/(?:topics\/?|songs\/(?:detail\/)?[^/]+\/?|library\/(?:recent|(?:artist|playlist)\/[^/]+)\/?|favorite-songs\/?|search\/result|user\/(?:info|edit))?$/;

function scrollToTarget(url, top) {
  const target = url.hash && document.getElementById(url.hash.slice(1));
  if (target) {
    target.scrollIntoView();
    target.focus({ preventScroll: true });
  } else {
    window.scrollTo(0, top);
  }
}

function applyPageStyle(page) {
  const oldStyle = document.querySelector("link[data-page-style]");
  const nextStyle = page.querySelector("link[data-page-style]");
  if (oldStyle?.href === nextStyle?.href) return;
  if (nextStyle) document.head.append(nextStyle);
  oldStyle?.remove();
}

export function enableNavigation(mountPage, notify) {
  let pending;
  let currentPath = location.pathname + location.search;
  history.scrollRestoration = "manual";

  async function visit(url, { restore = false, top = 0, body } = {}) {
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    document.querySelector("main").setAttribute("aria-busy", "true");
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        method: body ? "POST" : "GET",
        body
      });
      if (response.status === 401) {
        if (restore) history.replaceState({ top: window.scrollY }, "", currentPath);
        return notify("Hãy đăng nhập để mở thư viện.");
      }
      if (!response.ok) throw new Error("Cannot load page");
      const page = new DOMParser().parseFromString(await response.text(), "text/html");
      if (controller.signal.aborted) return;
      if (response.redirected) url = new URL(response.url);
      if (!page.querySelector(".music-player") || !page.querySelector("main.main-content")) {
        location.assign(url);
        return;
      }
      if (page.querySelector(".library")?.dataset.listener !== document.querySelector(".library")?.dataset.listener) {
        location.assign(url);
        return;
      }
      if (!restore) {
        history.replaceState({ top: window.scrollY }, "");
        history.pushState({ top: 0 }, "", url);
      }
      currentPath = url.pathname + url.search;
      document.title = page.title;
      applyPageStyle(page);
      for (const selector of ["header.header", "main.main-content", "footer.footer"]) {
        document.querySelector(selector).replaceWith(page.querySelector(selector));
      }
      mountPage();
      const main = document.querySelector("main");
      main.tabIndex = -1;
      main.focus({ preventScroll: true });
      scrollToTarget(url, top);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (restore) history.replaceState({ top: window.scrollY }, "", currentPath);
      notify("Không thể tải trang. Vui lòng thử lại.");
      console.error(error);
    } finally {
      if (pending === controller) document.querySelector("main").removeAttribute("aria-busy");
    }
  }

  document.addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || link.target || link.hasAttribute("download")) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || !internalRoute.test(url.pathname)) return;
    if (url.pathname + url.search === currentPath && url.hash) return;
    event.preventDefault();
    visit(url);
  });

  document.addEventListener("submit", event => {
    const form = event.target;
    if (form.matches(".box-search form")) {
      event.preventDefault();
      const url = new URL(form.action);
      url.search = new URLSearchParams(new FormData(form)).toString();
      visit(url);
    } else if (form.id === "profile-edit") {
      event.preventDefault();
      visit(new URL(form.action), { body: new FormData(form) });
    }
  });

  window.addEventListener("popstate", event => {
    pending?.abort();
    if (location.pathname + location.search !== currentPath) {
      visit(new URL(location.href), { restore: true, top: event.state?.top || 0 });
    }
  });
  return visit;
}
