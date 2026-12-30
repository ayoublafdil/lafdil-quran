(() => {
  "use strict";
  const DATA_ROOT = "https://raw.githubusercontent.com/zonetecde/mushaf-layout/refs/heads/v2/mushaf/QPC2/page-";
  const SVG_ROOT = "https://cdn.quran.ws/svg/pages/v2.0.0/hafs-kfqc-1441/";
  const API_ROOT = "https://api.alquran.cloud/v1";
  const $ = (id) => document.getElementById(id);
  const view = $("mushaf-pages-view");
  if (!view) return;
  let page = Math.max(1, Math.min(604, Number(localStorage.getItem("athar:mushaf-page")) || 1));
  let pageCache = new Map();
  let surahNameCache = new Map();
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

  async function getSurahName(n) {
    if (!n) return "المصحف الشريف";
    if (surahNameCache.has(n)) return surahNameCache.get(n);
    try {
      const response = await fetch(API_ROOT + "/surah/" + n);
      if (!response.ok) return "المصحف الشريف";
      const payload = await response.json();
      const name = payload.data?.name || "المصحف الشريف";
      surahNameCache.set(n, name);
      return name;
    } catch (_) { return "المصحف الشريف"; }
  }

  async function getJuz(n) {
    try {
      const response = await fetch(API_ROOT + "/page/" + n + "/quran-uthmani");
      if (!response.ok) return "—";
      const payload = await response.json();
      return payload.data?.ayahs?.[0]?.juz || "—";
    } catch (_) { return "—"; }
  }

  function renderLines(data, svgText) {
    const root = $("mushaf-page-lines");
    root.replaceChildren();
    const title = data.lines.find((line) => line.type === "surah-header")?.text;
    $("mushaf-pages-surah").textContent = title || "مصحف المدينة";
    if (svgText) {
      const parsed = new DOMParser().parseFromString(svgText, "image/svg+xml");
      const svg = parsed.documentElement;
      if (svg && svg.nodeName.toLowerCase() === "svg" && !parsed.querySelector("parsererror")) {
        svg.querySelectorAll("script,foreignObject").forEach((node) => node.remove());
        svg.querySelectorAll("*").forEach((node) => {
          [...node.attributes].forEach((attr) => {
            if (/^on/i.test(attr.name)) node.removeAttribute(attr.name);
          });
        });
        const imported = document.importNode(svg, true);
        imported.setAttribute("role", "img");
        imported.setAttribute("aria-label", "صفحة " + data.page + " من مصحف المدينة");
        imported.classList.add("mushaf-vector-page");
        root.append(imported);
        return;
      }
    }
    data.lines.forEach((line) => {
      const node = document.createElement("div");
      node.className = "mushaf-page-line type-" + (line.type || "text");
      node.textContent = line.type === "basmala" ? "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" : (line.text || "");
      root.append(node);
    });
  }
  async function showPage(n) {
    const requestedPage = Math.max(1, Math.min(604, Number(n) || 1));
    page = requestedPage;
    $("mushaf-page-lines").innerHTML = "<p>جارٍ تحميل الصفحة " + page + "…</p>";
    $("mushaf-pages-slider").value = String(page);
    $("mushaf-pages-current").textContent = page.toLocaleString("ar");
    $("mushaf-pages-prev").disabled = page === 1;
    $("mushaf-pages-next").disabled = page === 604;
    $("mushaf-pages-bookmark").textContent = savedBookmark() === page ? "★" : "☆";
    localStorage.setItem("athar:mushaf-page", String(page));
    try {
      const data = await getPage(requestedPage);
      const firstTextLine = data.lines.find((line) => line.type === "text" && line.verseRange);
      const surahNumber = Number(firstTextLine?.verseRange?.split(":")[0]) || 1;
      const [juz, artwork, surahName] = await Promise.all([
        getJuz(requestedPage),
        fetch(SVG_ROOT + pageName(requestedPage) + ".svg").then((response) => {
          if (!response.ok) throw new Error("تعذر تحميل رسم الصفحة");
          return response.text();
        }).catch(() => ""),
        getSurahName(surahNumber)
      ]);
      if (requestedPage !== page) return;
      renderLines(data, artwork);
      if (!data.lines.some((line) => line.type === "surah-header")) $("mushaf-pages-surah").textContent = surahName;
      $("mushaf-pages-meta").textContent = "صفحة " + requestedPage.toLocaleString("ar") + " · الجزء " + (typeof juz === "number" ? juz.toLocaleString("ar") : juz);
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

  $("mushaf-page-paper").addEventListener("click", (event) => {
    if (event.target.closest(".ayahPolygon")) return;
    view.classList.toggle("chrome-hidden");
  });
  $("mushaf-page-lines").addEventListener("click", (event) => {
    const polygon = event.target.closest(".ayahPolygon");
    if (!polygon) return;
    $("mushaf-page-lines").querySelectorAll(".ayahPolygon.on").forEach((node) => node.classList.remove("on"));
    polygon.classList.add("on");
    const selected = { surah: Number(polygon.getAttribute("surah")), ayah: Number(polygon.getAttribute("ayah")), page };
    localStorage.setItem("athar:selected-ayah", JSON.stringify(selected));
  });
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