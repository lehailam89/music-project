export function mountTopics() {
  const filters = document.querySelector(".browse-filters");
  if (filters) {
    const buttons = filters.querySelectorAll("button");
    const sections = document.querySelectorAll(".browse-section");
    filters.hidden = false;
    buttons.forEach(button => {
      button.addEventListener("click", () => {
        const view = button.dataset.view;
        buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
        sections.forEach(section => {
          section.hidden = view !== "all" && section.dataset.section !== view;
        });
      });
    });
  }

  document.querySelectorAll(".browse-card img").forEach(image => {
    if (image.complete && !image.naturalWidth) image.remove();
    else image.addEventListener("error", () => image.remove(), { once: true });
  });
}
