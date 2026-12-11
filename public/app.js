// 作品カードを押すと、ページを移らずに詳細カード（ダイアログ）を開く。
// JavaScript が動かないときは、カードのリンクから詳細ページへ移る。
(() => {
  const dialog = document.getElementById("work-dialog");
  const dataEl = document.getElementById("works-data");
  if (!dialog || !dataEl || typeof dialog.showModal !== "function") return;

  const works = new Map(JSON.parse(dataEl.textContent || "[]").map((w) => [w.id, w]));
  const slot = (name) => dialog.querySelector(`[data-slot="${name}"]`);
  let lastTrigger = null;

  function open(work, trigger) {
    lastTrigger = trigger;
    slot("question").textContent = work.question;
    slot("student").textContent = work.student;
    slot("description").textContent = work.description || "";
    const thumb = slot("thumb");
    thumb.replaceChildren();
    if (work.thumb) {
      const img = document.createElement("img");
      img.src = work.thumb;
      img.alt = `${work.student}さんのアーカイブサイトのトップページ`;
      thumb.append(img);
    }
    const link = slot("url");
    if (work.url) {
      link.href = work.url;
      link.hidden = false;
    } else {
      link.hidden = true;
    }
    slot("detail").href = `/works/${work.id}`;
    dialog.showModal();
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-work-id]");
    if (!trigger || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    const work = works.get(trigger.dataset.workId);
    if (!work) return;
    event.preventDefault();
    open(work, trigger);
  });

  dialog.addEventListener("click", (event) => {
    // 背景（ダイアログの外側）か ✕ を押したら閉じる
    if (event.target === dialog || event.target.closest("[data-close]")) dialog.close();
  });

  dialog.addEventListener("close", () => {
    lastTrigger?.focus();
  });
})();
