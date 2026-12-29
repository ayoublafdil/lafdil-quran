/* تحميل المصحف كاملاً وعرض السور والآيات بالرسم العثماني */
(() => {
  "use strict";
  const API = "https://api.alquran.cloud/v1/quran/quran-uthmani";
  const $ = id => document.getElementById(id);
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  let surahs = [];
  let activeSurah = null;
  let fontSize = 30;

  const toArabicNumber = value => String(value).replace(/\d/g, d => arabicDigits[Number(d)]);

  // إظهار اسم السورة وعدد آياتها ونوعها ونصها كاملاً
  function renderSurah(surah) {
    activeSurah = surah;
    $("surahName").textContent = surah.name;
    $("surahMeta").textContent = toArabicNumber(surah.numberOfAyahs) + " آية · " +
      (surah.revelationType === "Meccan" ? "مكية" : "مدنية");
    $("basmala").hidden = surah.number === 1 || surah.number === 9;

    const host = $("quranText");
    host.replaceChildren();
    const fragment = document.createDocumentFragment();

    surah.ayahs.forEach((ayah, index) => {
      const verse = document.createElement("span");
      verse.className = "ayah";
      verse.append(document.createTextNode(ayah.text + " "));
      const marker = document.createElement("span");
      marker.className = "ayah-number";
      marker.textContent = "۝" + toArabicNumber(index + 1);
      verse.append(marker, document.createTextNode(" "));
      fragment.append(verse);
    });

    host.append(fragment);
    $("mushaf").scrollTo({ top: 0, behavior: "instant" });
    closeSurahModal();
  }

  // بناء قائمة السور الـ114 من بيانات المصحف المحمّلة
  function renderSurahList(query = "") {
    const host = $("surahList");
    const term = query.trim().toLocaleLowerCase("ar");
    host.replaceChildren();

    surahs.filter(surah =>
      !term || surah.name.toLocaleLowerCase("ar").includes(term) ||
      String(surah.number).includes(term) || toArabicNumber(surah.number).includes(term)
    ).forEach(surah => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "surah-option";
      button.setAttribute("role", "option");
      const number = document.createElement("span");
      number.className = "surah-index";
      number.textContent = toArabicNumber(surah.number);
      const name = document.createElement("span");
      name.textContent = surah.name;
      button.append(number, name);
      button.addEventListener("click", () => renderSurah(surah));
      host.append(button);
    });

    if (!host.childElementCount) {
      const empty = document.createElement("p");
      empty.textContent = "لا توجد سورة بهذا الاسم.";
      host.append(empty);
    }
  }

  function openSurahModal() {
    $("surahModal").hidden = false;
    $("toolsPanel").hidden = true;
    $("surahSearch").value = "";
    renderSurahList();
    $("surahSearch").focus();
  }
  function closeSurahModal() { $("surahModal").hidden = true; }

  $("surahOpen").addEventListener("click", openSurahModal);
  $("modalClose").addEventListener("click", closeSurahModal);
  $("surahModal").addEventListener("click", event => {
    if (event.target === $("surahModal")) closeSurahModal();
  });
  $("surahSearch").addEventListener("input", event => renderSurahList(event.target.value));
  $("toolsToggle").addEventListener("click", () => {
    const panel = $("toolsPanel");
    panel.hidden = !panel.hidden;
    $("toolsToggle").setAttribute("aria-expanded", String(!panel.hidden));
  });
  $("closeTools").addEventListener("click", () => $("toolsPanel").hidden = true);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeSurahModal();
      $("toolsPanel").hidden = true;
      $("toolsToggle").setAttribute("aria-expanded", "false");
    }
  });

  // تكبير وتصغير خط المصحف
  function setFontSize(value) {
    fontSize = Math.max(22, Math.min(46, value));
    document.documentElement.style.setProperty("--font-size", fontSize + "px");
    $("fontSizeValue").value = fontSize;
  }
  $("fontDown").addEventListener("click", () => setFontSize(fontSize - 2));
  $("fontUp").addEventListener("click", () => setFontSize(fontSize + 2));

  // الوضع الليلي
  $("themeToggle").addEventListener("click", () => {
    const night = document.body.classList.toggle("night");
    $("themeToggle").textContent = night ? "☀ الوضع النهاري" : "☾ الوضع الليلي";
    document.querySelector('meta[name="theme-color"]').content = night ? "#121212" : "#FAF6EB";
  });

  // تحميل النص العثماني كاملاً من مصدر بيانات القرآن
  async function loadQuran() {
    try {
      const response = await fetch(API);
      if (!response.ok) throw new Error("HTTP " + response.status);
      const payload = await response.json();
      if (payload.code !== 200 || !payload.data || !Array.isArray(payload.data.surahs) ||
          payload.data.surahs.length !== 114) throw new Error("بيانات المصحف غير مكتملة");

      surahs = payload.data.surahs;
      renderSurahList();
      const requested = Number(new URLSearchParams(location.search).get("surah")) || 1;
      renderSurah(surahs[Math.min(114, Math.max(1, requested)) - 1]);
    } catch (error) {
      console.error("Quran loading error:", error);
      $("quranText").hidden = true;
      $("errorMessage").hidden = false;
      $("surahName").textContent = "تعذر تحميل المصحف";
      $("surahMeta").textContent = "تحقق من اتصال الإنترنت ثم أعد المحاولة";
    }
  }

  loadQuran();
})();