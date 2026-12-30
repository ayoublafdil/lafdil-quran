(() => {
  "use strict";
  const DATA_ROOT = "https://raw.githubusercontent.com/zonetecde/mushaf-layout/refs/heads/v2/mushaf/QPC2/page-";
  const API_ROOT = "https://api.alquran.cloud/v1";
  const $ = (id) => document.getElementById(id);
  const view = $("mushaf-pages-view");
  if (!view) return;
  let page = Math.max(1, Math.min(604, Number(localStorage.getItem("athar:mushaf-page")) || 1));
  let pageCache = new Map();
  let touchStart = null;
  const pageName = (n) => String(n).padStart(3, "0");
  const savedBookmark = () => Number(localStorage.getItem("athar:mushaf-bookmark")) || 0;

  async function getPage(n) {
    if (pageCache.has(n)) return pageCache.get(n);
    const response = await fetch(DATA_ROOT + pageName(n) + ".json");
    if (!response.ok) throw new Error("تعذر جلب الصفحة " + n);
    const data = await response.json();
    if (data.page !== n || !Array.isArray(data.lines)) throw new Error("بيانات الصفحة غير مكتملة");
    pageCache.set(n, data);
    return data;
  }

  async function getJuz(n) {
    try {
      const response = await fetch(API_ROOT + "/page/" + n + "/quran-uthmani");
      if (!response.ok) return "—";
      const payload = await response.json();
      return payload.data?.ayahs?.[0]?.juz || "—";
    } catch (_) { return "—"; }
  }

  function renderLines(data) {
    const root = $("mushaf-page-lines");
    root.replaceChildren();
    data.lines.forEach((line) => {
      const node = document.createElement("div");
      node.className = "mushaf-page-line type-" + (line.type || "text");
      node.textContent = line.type === "basmala" ? "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" : (line.text || "");
      if (line.type === "surah-header") node.setAttribute("aria-label", line.text || "عنوان السورة");
      root.append(node);
    });
    const title = data.lines.find((line) => line.type === "surah-header")?.text;
    $("mushaf-pages-surah").textContent = title || "متابعة السورة";
  }

  async function showPage(n) {
    page = Math.max(1, Math.min(604, Number(n) || 1));
    $("mushaf-page-lines").innerHTML = "<p>جارٍ تحميل الصفحة " + page + "…</p>";
    $("mushaf-pages-slider").value = String(page);
    $("mushaf-pages-current").textContent = page.toLocaleString("ar");
    $("mushaf-pages-prev").disabled = page === 1;
    $("mushaf-pages-next").disabled = page === 604;
    $("mushaf-pages-bookmark").textContent = savedBookmark() === page ? "★" : "☆";
    localStorage.setItem("athar:mushaf-page", String(page));
    try {
      const [data, juz] = await Promise.all([getPage(page), getJuz(page)]);
      if (page !== Number($("mushaf-pages-slider").value)) return;
      renderLines(data);
      $("mushaf-pages-meta").textContent = "صفحة " + page.toLocaleString("ar") + " · الجزء " + Number(juz).toLocaleString("ar");
    } catch (error) {
      $("mushaf-page-lines").innerHTML = '<p class="mushaf-pages-error">تعذر تحميل الصفحة. تحقق من الاتصال ثم أعد المحاولة.</p>';
      $("mushaf-pages-meta").textContent = "صفحة " + page.toLocaleString("ar");
    }
  }

  function open() {
    view.hidden = false;
    document.body.classList.add("mushaf-pages-open");
    showPage(page);
  }
  function close() {
    view.hidden = true;
    document.body.classList.remove("mushaf-pages-open");
  }

  $("mushaf-open").addEventListener("click", open);
  $("mushaf-pages-back").addEventListener("click", close);
  $("mushaf-pages-prev").addEventListener("click", () => showPage(page - 1));
  $("mushaf-pages-next").addEventListener("click", () => showPage(page + 1));
  $("mushaf-pages-slider").addEventListener("change", (event) => showPage(Number(event.target.value)));
  $("mushaf-pages-bookmark").addEventListener("click", () => {
    const next = savedBookmark() === page ? 0 : page;
    localStorage.setItem("athar:mushaf-bookmark", String(next));
    $("mushaf-pages-bookmark").textContent = next ? "★" : "☆";
  });
  $("mushaf-pages-settings-toggle").addEventListener("click", () => {
    $("mushaf-pages-settings").hidden = !$("mushaf-pages-settings").hidden;
  });
  $("mushaf-pages-font-size").addEventListener("input", (event) => {
    $("mushaf-page-lines").style.fontSize = event.target.value + "px";
  });
  $("mushaf-pages-theme").addEventListener("click", () => view.classList.toggle("paper-night"));
  $("mushaf-page-paper").addEventListener("pointerdown", (event) => {
    touchStart = { x: event.clientX, y: event.clientY };
  });
  $("mushaf-page-paper").addEventListener("pointerup", (event) => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) showPage(page + (dx > 0 ? -1 : 1));
  });
  document.addEventListener("keydown", (event) => {
    if (view.hidden) return;
    if (event.key === "Escape") close();
    if (event.key === "ArrowLeft") showPage(page + 1);
    if (event.key === "ArrowRight") showPage(page - 1);
  });
})();