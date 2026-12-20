//Sider focus//
document.addEventListener("DOMContentLoaded", () => {
  const siderLinks = document.querySelectorAll(".sider .inner-menu ul li a");

  siderLinks.forEach(link => {
    // Kiểm tra URL hiện tại và thêm lớp active vào thẻ a tương ứng
    if (window.location.href.includes(link.getAttribute('href'))) {
      link.classList.add("active");
    }

    link.addEventListener("click", () => {
      siderLinks.forEach(link => link.classList.remove("active"));
      link.classList.add("active");
    });
  });
});
//End Sider focus//

// Upload Image
const uploadImage = document.querySelector("[upload-image]");
if(uploadImage) {
  const uploadImageInput = uploadImage.querySelector("[upload-image-input]");
  const uploadImagePreview = uploadImage.querySelector("[upload-image-preview]");
  uploadImageInput.addEventListener("change", (e) => {
    if (e.target.files.length) {
      const image = URL.createObjectURL(e.target.files[0]);
      uploadImagePreview.src = image;
    }
  });
}
// End Upload Image

// Keep the initial visible when a profile photo is missing or unavailable.
document.querySelectorAll("[data-person-photo]").forEach(photo => {
  photo.addEventListener("error", () => { photo.hidden = true; });
  photo.addEventListener("load", () => { photo.hidden = false; });
  if (photo.complete && !photo.naturalWidth) photo.hidden = true;
});

const avatarInput = document.querySelector(".person-panel input[name=avatar]");
if (avatarInput) {
  const photo = avatarInput.form.querySelector("[data-person-photo]");
  const error = avatarInput.form.querySelector("[data-photo-error]");
  const original = photo.getAttribute("src");
  let preview;
  avatarInput.addEventListener("change", () => {
    if (preview) URL.revokeObjectURL(preview);
    const file = avatarInput.files[0];
    error.textContent = "";
    if (file && (file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      avatarInput.value = "";
      error.textContent = "Ảnh chưa hợp lệ. Vui lòng chọn lại.";
    }
    preview = avatarInput.files[0] && URL.createObjectURL(file);
    if (preview || original) photo.src = preview || original;
    else {
      photo.removeAttribute("src");
      photo.hidden = true;
    }
  });
}

//Upload Audio
const uploadAudio = document.querySelector("[upload-audio]");
if(uploadAudio) {
  const uploadAudioInput = uploadAudio.querySelector("[upload-audio-input]");
  const uploadAudioPlay = uploadAudio.querySelector("[upload-audio-play]");
  const source = uploadAudio.querySelector("source");
  uploadAudioInput.addEventListener("change", (e) => {
    if (e.target.files.length) {
      const audio = URL.createObjectURL(e.target.files[0]);
      source.src = audio;
      uploadAudioPlay.load();
    }
  });
}
//End upload audio

//Alert
const showAlert = document.querySelector("[show-alert]");
if(showAlert){
    const time = parseInt(showAlert.getAttribute("data-time"));
    const closeAlert = showAlert.querySelector("[close-alert]");

    setTimeout(() => {
        showAlert.classList.add("alert-hidden");
    }, time);

    closeAlert.addEventListener("click", () => {
        showAlert.classList.add("alert-hidden");
    });

}
//End Alert
