const form = document.querySelector(".auth form");
const email = form.elements.email;
const password = form.elements.password;
const fields = form.querySelector("fieldset");
const nextButton = form.querySelector(".next");
const reveal = form.querySelector(".reveal");

// Without JavaScript the full form stays available.
function showDetails() {
    if (!email.reportValidity()) return;
    nextButton.remove();
    fields.hidden = fields.disabled = false;
    fields.querySelector("input").focus();
}

if (!email.value && !password.value) {
    fields.hidden = fields.disabled = true;
    nextButton.type = "submit";
    nextButton.hidden = false;
}
form.addEventListener("submit", event => {
    if (fields.disabled) {
        event.preventDefault();
        showDetails();
    }
});

reveal.hidden = false;
reveal.addEventListener("click", () => {
    const visible = password.type === "password";
    password.type = visible ? "text" : "password";
    reveal.setAttribute("aria-label", visible ? "Ẩn mật khẩu" : "Hiện mật khẩu");
});
