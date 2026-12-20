export function mountProfile() {
  const profilePhoto = document.querySelector(".profile-avatar img");
  const photoInput = document.querySelector("#avatar");
  const originalPhoto = profilePhoto.getAttribute("src");
  let preview;

  function showInitial() {
    profilePhoto.hidden = true;
    if (preview) {
      URL.revokeObjectURL(preview);
      preview = null;
      photoInput.value = "";
      document.querySelector(".profile-file").textContent = "Không đọc được ảnh. Hãy chọn ảnh khác.";
      if (originalPhoto) {
        profilePhoto.src = originalPhoto;
        profilePhoto.hidden = false;
      }
    }
  }

  profilePhoto.addEventListener("error", showInitial);
  if (profilePhoto.complete && !profilePhoto.naturalWidth) showInitial();

  if (photoInput) {
    photoInput.addEventListener("change", () => {
      const file = photoInput.files[0];
      if (preview) URL.revokeObjectURL(preview);
      preview = file ? URL.createObjectURL(file) : null;
      document.querySelector(".profile-file").textContent = file?.name || "";
      profilePhoto.hidden = !preview && !originalPhoto;
      if (!profilePhoto.hidden) profilePhoto.src = preview || originalPhoto;
    });
  }
}
