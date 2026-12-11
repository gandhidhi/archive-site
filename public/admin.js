// 管理画面の小さな補助：コレクション切り替え、削除の確認、画像の縮小アップロード
(() => {
  for (const select of document.querySelectorAll("[data-autosubmit]")) {
    select.addEventListener("change", () => select.form.submit());
  }

  for (const form of document.querySelectorAll("form[data-confirm]")) {
    form.addEventListener("submit", (event) => {
      if (!window.confirm(form.dataset.confirm)) event.preventDefault();
    });
  }

  const MAX_SIDE = 1200;
  for (const form of document.querySelectorAll("form[data-resize-upload]")) {
    form.addEventListener("submit", async (event) => {
      const input = form.querySelector('input[type="file"]');
      const file = input?.files?.[0];
      if (!file) return;
      event.preventDefault();
      try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
        const body = new FormData();
        body.append("file", new File([blob], "thumbnail.webp", { type: "image/webp" }));
        const res = await fetch(form.action, { method: "POST", body, redirect: "follow" });
        window.location.href = res.url;
      } catch {
        // 縮小できないブラウザでは、そのまま送る
        form.submit();
      }
    });
  }
})();
