(() => {
  "use strict";

  const API = "https://api.alquran.cloud/v1";
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));
  const storage = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem("rafiq:" + key);
        return value === null ? fallback : JSON.parse(value);
      } catch (_) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem("rafiq:" + key, JSON.stringify(value)); }
      catch (_) { showToast("تعذر حفظ التقدم على هذا الجهاز."); }
    }
  };

  const reciters = {
    "ar.alafasy": "مشاري العفاسي",
    "ar.husary": "محمود خليل الحصري",
    "ar.minshawi": "محمد صديق المنشاوي",
    "ar.abdulbasit": "عبد الباسط عبد الصمد",
    "ar.sudais": "عبد الرحمن السديس",
    "ar.shuraim": "سعود الشريم",
    "ar.ajamy": "أحمد العجمي",
    "ar.muhammadayoub": "محمد أيوب",
    "ar.hudhaify": "علي الحذيفي"
  };

  const state = {
    surahs: [],
    surah: null,
    ayahs: [],
    currentIndex: 0,
    points: storage.get("points", 0),
    correctAnswers: storage.get("correctAnswers", 0),
    streak: 0,
    challenge: null,
    audioUrl: "",
    searchTimer: null,
    poemIndex: 0,
    khatma: storage.get("khatma", null),
    audioRequestId: 0
  };

  const poems = Array.isArray(window.RAFIQ_POETRY) ? window.RAFIQ_POETRY : [];

  function showToast(message) {
    const node = $("#toast");
    if (!node) return;
    node.textContent = message;
    node.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => node.classList.remove("show"), 2600);
  }

  async function getJSON(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("HTTP " + response.status);
    const payload = await response.json();
    if (payload.code && payload.code !== 200) throw new Error(payload.status || "API error");
    return payload.data;
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  const CHALLENGE_LEVELS = [
    { name: "مبتدئ", points: 0 },
    { name: "مجتهد", points: 500 },
    { name: "متقن", points: 1500 },
    { name: "حافظ متميز", points: 4000 }
  ];

  function getChallengeLevel(points) {
    let index = 0;
    CHALLENGE_LEVELS.forEach((level, i) => { if (points >= level.points) index = i; });
    const current = CHALLENGE_LEVELS[index];
    const next = CHALLENGE_LEVELS[index + 1] || null;
    const progress = next
      ? Math.max(0, Math.min(100, ((points - current.points) / (next.points - current.points)) * 100))
      : 100;
    return { current, next, progress };
  }

  let rewardsReturnView = "reader";

  function getConsecutiveKhatmaDays() {
    const plan = state.khatma;
    if (!plan || !plan.lastDoneDate) return 0;
    const today = localDateKey();
    const yesterday = new Date(today + "T00:00:00");
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = localDateKey(yesterday);
    return plan.lastDoneDate === today || plan.lastDoneDate === yesterdayKey
      ? Math.max(0, Number(plan.streak) || 0)
      : 0;
  }

  function renderRewards() {
    const total = $("#rewards-points-total");
    if (!total) return;
    total.textContent = state.points.toLocaleString("ar");
    const level = getChallengeLevel(state.points);
    $("#rewards-level-name").textContent = level.current.name;
    $("#rewards-level-current").textContent = state.points.toLocaleString("ar") + " نقطة";
    $("#rewards-level-next").textContent = level.next
      ? (level.next.points - state.points).toLocaleString("ar") + " نقطة للمستوى التالي"
      : "وصلت إلى أعلى مستوى";
    $("#rewards-level-fill").style.width = level.progress + "%";
    $("#rewards-level-track").setAttribute("aria-valuenow", String(Math.round(level.progress)));
    const daily = getDailyChallenge();
    $("#rewards-daily-count").textContent = daily.count + " / 10";
    $("#rewards-daily-fill").style.width = (daily.count * 10) + "%";
    $("#rewards-daily-track").setAttribute("aria-valuenow", String(daily.count));
    $("#rewards-daily-status").textContent = daily.claimed
      ? "أحسنت! حصلت على مكافأة اليوم."
      : "تبقّى " + (10 - daily.count) + " إجابات صحيحة للمكافأة.";
    const badges = [
      { title: "المثابر", description: "أكمل ورد الختمة 7 أيام متتالية.", unlocked: getConsecutiveKhatmaDays() >= 7, icon: "✦" },
      { title: "صاحب الهمة", description: "أجب إجابة صحيحة عن 100 سؤال.", unlocked: state.correctAnswers >= 100, icon: "◆" },
      { title: "خاتم القرآن", description: "أتمم أول ختمة كاملة للقرآن الكريم.", unlocked: Boolean(state.khatma && (state.khatma.completed || Number(state.khatma.completedAyahs) >= QURAN_TOTAL_AYAHS)), icon: "۞" }
    ];
    $("#rewards-badges").innerHTML = badges.map((badge) =>
      '<article class="rewards-badge-card card' + (badge.unlocked ? ' is-unlocked' : ' is-locked') + '">' +
      '<span class="rewards-badge-icon" aria-hidden="true">' + badge.icon + '</span>' +
      '<span class="rewards-badge-copy"><strong>' + badge.title + '</strong><small>' + badge.description + '</small></span>' +
      (badge.unlocked ? '<span class="rewards-badge-status" aria-label="تم فتح الوسام">✓</span>' : '<span class="rewards-badge-status" aria-label="وسام مقفل">🔒</span>') +
      '</article>'
    ).join("");
  }

  function openRewards() {
    if (document.body.dataset.view === "rewards") return;
    rewardsReturnView = document.body.dataset.view || "reader";
    renderRewards();
    switchView("rewards");
  }

  function closeRewards() {
    switchView(rewardsReturnView || "reader");
  }

  function updateChallengeLevel() {
    const info = getChallengeLevel(state.points);
    const fill = $("#challenge-level-progress-fill");
    if (!fill) return;
    $("#challenge-level-name").textContent = info.current.name;
    $("#challenge-level-current").textContent = state.points.toLocaleString("ar") + " نقطة";
    $("#challenge-level-next").textContent = info.next
      ? (info.next.points - state.points).toLocaleString("ar") + " نقطة للمستوى التالي"
      : "وصلت إلى أعلى مستوى";
    fill.style.width = info.progress + "%";
    const track = fill.parentElement;
    if (track) {
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-valuenow", String(Math.round(info.progress)));
    }
  }

  function setPoints(value) {
    const previous = state.points;
    const previousLevel = getChallengeLevel(previous).current.name;
    state.points = Math.max(0, Number(value) || 0);
    storage.set("points", state.points);
    $("#points-total").textContent = state.points.toLocaleString("ar");
    $("#challenge-points").textContent = state.points.toLocaleString("ar");
    updateChallengeLevel();
    renderRewards();
    if (state.points > previous) {
      [$(".points-pill"), $("#challenge-points")].forEach((node) => {
        if (!node) return;
        node.classList.remove("points-earned");
        void node.offsetWidth;
        node.classList.add("points-earned");
      });
    }
    const newLevel = getChallengeLevel(state.points).current.name;
    const promoted = newLevel !== previousLevel && state.points > previous;
    if (promoted) {
      const card = $("#challenge-level-card");
      if (card) {
        card.classList.remove("level-up");
        void card.offsetWidth;
        card.classList.add("level-up");
      }
    }
    return { promoted, level: newLevel };
  }

  function localDateKey() {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  }

  function getDailyChallenge() {
    const saved = storage.get("challengeDaily", null);
    const today = localDateKey();
    if (!saved || saved.date !== today) return { date: today, count: 0, claimed: false };
    return {
      date: today,
      count: Math.max(0, Math.min(10, Number(saved.count) || 0)),
      claimed: Boolean(saved.claimed)
    };
  }

  function renderDailyChallenge(daily = getDailyChallenge()) {
    const count = $("#challenge-daily-count");
    if (!count) return;
    count.textContent = daily.count + " / 10";
    $("#challenge-daily-progress-fill").style.width = (daily.count * 10) + "%";
    $("#challenge-daily-status").textContent = daily.claimed
      ? "أحسنت! حصلت على مكافأة اليوم."
      : "تبقّى " + (10 - daily.count) + " إجابات صحيحة للمكافأة.";
  }

  function switchView(name) {
    document.body.dataset.view = name;
    const quranPlayer = $("#audio-player");
    const showQuranPlayer = name === "reader";
    quranPlayer.hidden = !showQuranPlayer;
    // Force visibility because the dock has an explicit CSS display rule.
    quranPlayer.style.setProperty("display", showQuranPlayer ? "grid" : "none", "important");
    $$(".view-panel").forEach((panel) => {
      const active = panel.id === "view-" + name;
      panel.classList.toggle("active", active);
      panel.hidden = !active;
    });
    $$(".nav-link").forEach((button) => {
      const active = button.dataset.view === name;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });

    const copy = {
      reader: ["المصحف الشريف", "قراءة هادئة، وتلاوة متقنة، ومراجعة مستمرة."],
      khatma: ["الورد الحالي", "ختمتك القرآنية وخطتك اليومية."],
      hifz: ["مختبر الحفظ", "استدعاء نشط للآيات ومراجعة تساعد على تثبيت الحفظ."],
      challenge: ["التحديات القرآنية", "اختبر استحضارك للآيات واجمع النقاط مع كل إجابة صحيحة."],
      poetry: ["ديوان الشعر العربي", "مختارات شعرية مشروحة، مع توضيح نسبة النصوص."],
      rewards: ["مكافآتي", "تابع نقاطك ومستواك وأوسمتك في رحلتك."]
    }[name];
    $("#view-title").textContent = copy[0];
    $("#view-subtitle").textContent = copy[1];
    if (name === "poetry") renderPoet(poems[0]?.poet || "");
    if (name === "khatma") renderKhatma();
    if (name === "rewards") renderRewards();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updatePosition() {
    const ayah = state.ayahs[state.currentIndex];
    if (!state.surah || !ayah) return;
    const position = {
      surah: state.surah.number,
      ayah: ayah.numberInSurah,
      name: state.surah.name
    };
    storage.set("position", position);
    $("#last-position-label").textContent = (position.name || "").replace(/^سورة\s*/, "") + " · آية " + position.ayah;
  }

  const QURAN_TOTAL_AYAHS = 6236;

  function localDateKey(date = new Date()) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  function dateDistance(from, to) {
    const start = new Date(from + "T00:00:00Z").getTime();
    const end = new Date(to + "T00:00:00Z").getTime();
    return Math.max(0, Math.round((end - start) / 86400000));
  }

  function khatmaPlan() {
    const plan = state.khatma;
    if (!plan || !plan.startDate) return null;
    const today = localDateKey();
    const elapsed = dateDistance(plan.startDate, today);
    const completed = Math.max(0, Math.min(QURAN_TOTAL_AYAHS, Number(plan.completedAyahs) || 0));
    const remaining = QURAN_TOTAL_AYAHS - completed;
    const duration = Math.max(1, Number(plan.duration) || 30);
    let remainingDays = Math.max(1, duration - elapsed);
    if (elapsed >= duration && remaining > 0) {
      const normalDaily = Math.max(1, Math.ceil(QURAN_TOTAL_AYAHS / duration));
      remainingDays = Math.max(1, Math.ceil(remaining / normalDaily));
    }
    const count = remaining > 0 ? Math.ceil(remaining / remainingDays) : 0;
    return {
      today, elapsed, day: elapsed + 1, completed, remaining,
      start: completed + 1, end: Math.min(QURAN_TOTAL_AYAHS, completed + count),
      doneToday: plan.lastDoneDate === today,
      duration
    };
  }

  function globalAyahPosition(globalNumber) {
    let remaining = Math.max(1, Math.min(QURAN_TOTAL_AYAHS, Number(globalNumber) || 1));
    for (const surah of state.surahs) {
      if (remaining <= surah.numberOfAyahs) return { surah: surah.number, ayah: remaining };
      remaining -= surah.numberOfAyahs;
    }
    return { surah: 114, ayah: 6 };
  }

  function describeGlobalAyah(globalNumber) {
    const position = globalAyahPosition(globalNumber);
    const surah = state.surahs.find((item) => item.number === position.surah);
    const name = surah ? surah.name.replace(/^سورة\s*/, "") : "السورة";
    return name + " · آية " + position.ayah;
  }

  let khatmaMetadataPromise = null;
  let khatmaMetadata = null;

  async function loadKhatmaMetadata() {
    if (khatmaMetadata) return khatmaMetadata;
    if (!khatmaMetadataPromise) {
      khatmaMetadataPromise = getJSON(API + "/quran/quran-uthmani").then((edition) => {
        if (!edition || !Array.isArray(edition.surahs)) throw new Error("Quran metadata is unavailable");
        const verses = [];
        edition.surahs.forEach((surah) => {
          surah.ayahs.forEach((ayah) => verses.push({
            number: ayah.number,
            numberInSurah: ayah.numberInSurah,
            juz: ayah.juz,
            page: ayah.page,
            text: ayah.text,
            surahNumber: surah.number,
            surahName: surah.name
          }));
        });
        if (verses.length !== QURAN_TOTAL_AYAHS || verses.some((ayah) => !ayah.juz || !ayah.page)) {
          throw new Error("Incomplete Quran metadata");
        }
        khatmaMetadata = verses;
        return verses;
      }).catch((error) => {
        khatmaMetadataPromise = null;
        throw error;
      });
    }
    return khatmaMetadataPromise;
  }

  function khatmaVerseLabel(ayah) {
    return "سورة " + ayah.surahName.replace(/^سورة\\s*/, "") +
      " · آية " + ayah.numberInSurah + " · صفحة " + ayah.page;
  }

  async function renderKhatma() {
    const plan = khatmaPlan();
    const setup = $("#khatma-setup");
    const actions = $("#khatma-actions");
    const current = $("#khatma-current");
    const fill = $("#khatma-progress-fill");
    const progress = $("#khatma-progress");
    if (!plan) {
      setup.hidden = false;
      actions.hidden = true;
      current.innerHTML = '<p class="khatma-empty">لم تبدأ ختمتك بعد. اختر المدة للبدء.</p>';
      $("#khatma-progress-label").textContent = "لم تبدأ الختمة بعد";
      $("#khatma-progress-percent").textContent = "0%";
      $("#khatma-previous-wirds").textContent = "0";
      $("#khatma-upcoming-wirds").textContent = "0";
      $("#khatma-wird").textContent = "اختر المدة المناسبة لك، وابدأ رحلتك.";
      fill.style.width = "0%";
      progress.setAttribute("aria-valuenow", "0");
      return;
    }
    setup.hidden = true;
    current.innerHTML = '<p class="khatma-loading">جارٍ تحميل بيانات الأجزاء والصفحات من المصحف…</p>';
    try {
      const verses = await loadKhatmaMetadata();
      const first = verses[plan.start - 1];
      const last = verses[plan.end - 1];
      if (!first || !last) throw new Error("Wird range is outside Quran metadata");
      current.replaceChildren();
      const juz = document.createElement("p");
      juz.className = "khatma-juz";
      juz.textContent = "الجزء " + first.juz.toLocaleString("ar");
      const verseTitle = document.createElement("p");
      verseTitle.className = "khatma-first-label";
      verseTitle.textContent = "بداية أول آية في الورد";
      const verseText = document.createElement("p");
      verseText.className = "khatma-first-ayah";
      verseText.textContent = first.text;
      const range = document.createElement("div");
      range.className = "khatma-range";
      const from = document.createElement("p");
      from.textContent = "من " + khatmaVerseLabel(first);
      const to = document.createElement("p");
      to.textContent = "إلى " + khatmaVerseLabel(last);
      range.append(from, to);
      current.append(juz, verseTitle, verseText, range);

      const percent = Math.round((plan.completed / QURAN_TOTAL_AYAHS) * 1000) / 10;
      $("#khatma-progress-label").textContent = "أتممت " + plan.completed.toLocaleString("ar") + " من " + QURAN_TOTAL_AYAHS.toLocaleString("ar") + " آية";
      $("#khatma-progress-percent").textContent = percent + "%";
      fill.style.width = percent + "%";
      progress.setAttribute("aria-valuenow", String(percent));
      const baseWirdSize = Math.ceil(QURAN_TOTAL_AYAHS / plan.duration);
      const previous = Math.min(plan.duration, Math.floor(plan.completed / baseWirdSize));
      $("#khatma-previous-wirds").textContent = previous.toLocaleString("ar");
      $("#khatma-upcoming-wirds").textContent = Math.max(0, plan.duration - previous - (plan.completed >= QURAN_TOTAL_AYAHS ? 0 : 1)).toLocaleString("ar");
      if (plan.completed >= QURAN_TOTAL_AYAHS) {
        $("#khatma-wird").textContent = "أتممت ختم القرآن الكريم. تقبّل الله منك.";
        $("#khatma-start-reading").disabled = true;
        $("#khatma-complete-wird").disabled = true;
      } else if (plan.doneToday) {
        $("#khatma-wird").textContent = "أتممت ورد اليوم. بارك الله في وقتك، والورد التالي سيكون متاحاً غداً.";
        $("#khatma-start-reading").disabled = false;
        $("#khatma-complete-wird").disabled = true;
      } else {
        $("#khatma-wird").textContent = "الورد رقم " + (previous + 1).toLocaleString("ar") + " من " + plan.duration.toLocaleString("ar");
        $("#khatma-start-reading").disabled = false;
        $("#khatma-complete-wird").disabled = false;
      }
      actions.hidden = false;
    } catch (error) {
      current.innerHTML = '<p class="khatma-error">تعذر تحميل بيانات الأجزاء والصفحات. تحقق من الاتصال ثم أعد فتح ختمتي.</p>';
      actions.hidden = true;
      showToast("تعذر تحميل بيانات المصحف اللازمة للختمة.");
    }
  }

  function createKhatma() {
    const selected = $("#khatma-duration").value;
    const duration = selected === "custom" ? Number($("#khatma-custom-days").value) : Number(selected);
    if (!Number.isInteger(duration) || duration < 1 || duration > 3650) {
      showToast("اختر مدة صحيحة من يوم واحد إلى 3650 يوماً.");
      return;
    }
    state.khatma = {
      startDate: localDateKey(),
      duration,
      completedAyahs: 0,
      streak: 0,
      lastDoneDate: null,
      completed: false
    };
    storage.set("khatma", state.khatma);
    renderKhatma();
    showToast("بدأت ختمتك. جعلها الله رحلة مباركة.");
  }

  async function startKhatmaReading() {
    const plan = khatmaPlan();
    if (!plan || plan.completed >= QURAN_TOTAL_AYAHS) return;
    const verses = await loadKhatmaMetadata().catch(() => null);
    const first = verses && verses[plan.start - 1];
    if (!first) {
      showToast("تعذر تحديد بداية الورد من بيانات المصحف.");
      return;
    }
    switchView("reader");
    await loadSurah(first.surahNumber, first.numberInSurah);
    const target = $("#ayah-list").querySelectorAll(".ayah-unit")[first.numberInSurah - 1];
    if (target) {
      target.classList.add("khatma-ayah-highlight");
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (first.page && window.openMushafPage) {
      window.openMushafPage(first.page, { surah: first.surahNumber, ayah: first.numberInSurah });
    }
  }

  function completeKhatmaWird() {
    const plan = khatmaPlan();
    if (!plan || plan.doneToday || plan.completed >= QURAN_TOTAL_AYAHS) return;
    if (!window.confirm("هل أتممت قراءة الورد الحالي؟ سيتم حفظ تقدمك والانتقال إلى الورد التالي.")) return;
    const yesterday = new Date(plan.today + "T00:00:00");
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = localDateKey(yesterday);
    const previousStreak = Number(state.khatma.streak) || 0;
    state.khatma.completedAyahs = plan.end;
    state.khatma.streak = state.khatma.lastDoneDate === yesterdayKey ? previousStreak + 1 : 1;
    state.khatma.lastDoneDate = plan.today;
    state.khatma.completed = plan.end >= QURAN_TOTAL_AYAHS;
    storage.set("khatma", state.khatma);
    renderKhatma();
    renderRewards();
    showToast(state.khatma.completed ? "أتممت ختمتك، تقبّل الله منك." : "تقبّل الله وردك. أحسنت.");
  }

  function highlightCurrent(scroll) {
    $$(".ayah-unit").forEach((node, index) => {
      node.classList.toggle("current", index === state.currentIndex);
    });
    const active = $(".ayah-unit.current");
    if (scroll && active) active.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function renderAyahs() {
    const root = $("#ayah-list");
    root.replaceChildren();
    state.ayahs.forEach((ayah, index) => {
      const text = document.createElement("span");
      text.className = "ayah-unit";
      text.textContent = ayah.text;
      text.addEventListener("click", () => {
        state.currentIndex = index;
        state.audioUrl = "";
        highlightCurrent(false);
        updatePosition();
        $("#audio-title").textContent = state.surah.name + " · الآية " + ayah.numberInSurah;
        playCurrentAyah();
        openTafsir(ayah);
      });
      root.append(text);

      const number = document.createElement("span");
      number.className = "ayah-number";
      number.textContent = " ۞ " + ayah.numberInSurah + " ";
      root.append(number);
    });
    highlightCurrent(false);
  }

  async function loadSurah(number, ayahNumber) {
    $("#ayah-list").innerHTML = '<p class="loading-state">جارٍ تحميل آيات السورة…</p>';
    try {
      const data = await getJSON(API + "/surah/" + Number(number) + "/quran-uthmani");
      state.surah = data;
      state.ayahs = data.ayahs;
      state.currentIndex = Math.max(0, Math.min(data.ayahs.length - 1, (Number(ayahNumber) || 1) - 1));
      $("#surah-select").value = String(data.number);
      $("#mushaf-surah-title").textContent = data.name;
      $("#mushaf-surah-meta").textContent =
        (data.revelationType === "Meccan" ? "مكية" : "مدنية") + " · " + data.numberOfAyahs + " آية";
      $("#basmala").hidden = data.number === 1 || data.number === 9;
      renderAyahs();
      updatePosition();
      $("#audio-title").textContent = data.name + " · الآية " + state.ayahs[state.currentIndex].numberInSurah;
      state.audioUrl = "";
    } catch (error) {
      $("#ayah-list").innerHTML = '<div class="empty-state">تعذر تحميل السورة. تحقق من اتصال الإنترنت ثم حاول مجدداً.</div>';
      showToast("تعذر جلب بيانات القرآن حالياً.");
    }
  }

  async function loadReciters() {
    const select = $("#reciter-select");
    const previous = select.value;
    try {
      const editions = await getJSON(API + "/edition?format=audio&language=ar&type=versebyverse");
      const available = editions.filter((edition) => edition.identifier && edition.name);
      if (!available.length) throw new Error("No Arabic verse-by-verse audio editions");
      select.replaceChildren();
      available.forEach((edition) => {
        reciters[edition.identifier] = edition.name;
        select.add(new Option(edition.name, edition.identifier));
      });
      const preferred = available.find((edition) => edition.identifier === previous) ||
        available.find((edition) => edition.identifier === "ar.alafasy") || available[0];
      select.value = preferred.identifier;
      $("#audio-reciter-name").textContent = preferred.name;
    } catch (error) {
      select.replaceChildren();
      Object.entries(reciters).forEach(([identifier, name]) => {
        select.add(new Option(name, identifier));
      });
      select.value = reciters[previous] ? previous : "ar.alafasy";
      $("#audio-reciter-name").textContent = reciters[select.value] || "القارئ المختار";
    }
  }

  async function initSurahs() {
    try {
      state.surahs = await getJSON(API + "/surah");
      ["#surah-select", "#hifz-surah-select"].forEach((selector) => {
        const select = $(selector);
        const previousValue = select.value;
        const previousNumber = Number(previousValue);
        const canRestore = Number.isInteger(previousNumber) &&
          state.surahs.some((surah) => surah.number === previousNumber);
        const options = document.createDocumentFragment();
        state.surahs.forEach((surah) => {
          options.append(new Option(String(surah.number).padStart(3, "0") + " — " + surah.name, surah.number));
        });
        select.replaceChildren(options);
        select.value = canRestore ? String(previousNumber) : "1";
        select.disabled = false;
      });
      const saved = storage.get("position", null);
      await loadSurah(saved?.surah || 1, saved?.ayah || 1);
    } catch (error) {
      $("#ayah-list").innerHTML = '<div class="empty-state">تعذر الاتصال بمصدر بيانات القرآن. أعد المحاولة لاحقاً.</div>';
      showToast("تحقق من اتصال الإنترنت.");
    }
  }

  let quranSearchCorpusPromise = null;
  let quranSearchResults = [];
  let quranSearchShown = 20;
  function normalizeQuranToken(value) {
    return String(value || "").normalize("NFD")
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF\u200f\u200e]/g, "")
      .replace(/الصلوة/g, "الصلاة").replace(/صلوة/g, "صلاة")
      .replace(/الزكوة/g, "الزكاة").replace(/زكوة/g, "زكاة")
      .replace(/الحيوة/g, "الحياة").replace(/حيوة/g, "حياة")
      .replace(/الربوا/g, "الربا").replace(/ربوا/g, "ربا")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[۞۩۝]/g, "");
  }
  function normalizeQuranSearch(value) {
    return String(value || "").split(/[\s،؛؟!.,:()[\]{}«»۞۩۝]+/u)
      .map(normalizeQuranToken).filter(Boolean).join(" ").trim();
  }
  function normalizedSearchMap(value) {
    const source = String(value || "");
    const tokenPattern = /[^\s،؛؟!.,:()[\]{}«»۞۩۝]+/gu;
    const tokens = [...source.matchAll(tokenPattern)];
    let normalized = "";
    const map = [];
    let previousEnd = 0;
    tokens.forEach(match => {
      const token = normalizeQuranToken(match[0]);
      if (!token) return;
      if (normalized) {
        normalized += " ";
        map.push({ start: previousEnd, end: match.index });
      }
      for (const character of token) {
        normalized += character;
        map.push({ start: match.index, end: match.index + match[0].length });
      }
      previousEnd = match.index + match[0].length;
    });
    return { normalized, map };
  }
  async function getQuranSearchCorpus() {
    if (!quranSearchCorpusPromise) quranSearchCorpusPromise = getJSON(API + "/quran/quran-simple").then(data => (data.surahs || []).flatMap(s => (s.ayahs || []).map(a => ({surahNumber:s.number,surahName:s.name,ayahNumber:a.numberInSurah,text:a.text})))).catch(error => { quranSearchCorpusPromise = null; throw error; });
    return quranSearchCorpusPromise;
  }
  function searchSnippet(text, query) {
    const source = normalizedSearchMap(text);
    const needle = normalizeQuranSearch(query);
    const at = source.normalized.indexOf(needle);
    if (at < 0 || !needle) return escapeHTML(text.slice(0, 110));
    const from = source.map[at].start;
    const to = source.map[at + needle.length - 1].end;
    const left = Math.max(0, from - 40), right = Math.min(text.length, to + 40);
    return (left ? "…" : "") + escapeHTML(text.slice(left, from)) +
      "<mark>" + escapeHTML(text.slice(from, to)) + "</mark>" +
      escapeHTML(text.slice(to, right)) + (right < text.length ? "…" : "");
  }
  function renderQuranSearch(root, query, destination) {
    root.replaceChildren();
    const count = document.createElement("p");
    count.className = "search-count";
    count.textContent = "عدد النتائج: " + quranSearchResults.length;
    root.append(count);
    if (!quranSearchResults.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "لم نعثر على نتائج مطابقة.";
      root.append(empty);
      return;
    }
    quranSearchResults.slice(0, quranSearchShown).forEach(match => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "search-result";
      const title = document.createElement("strong");
      title.textContent = match.surahName + " · الآية " + match.ayahNumber;
      const snippet = document.createElement("span");
      snippet.className = "search-snippet";
      snippet.innerHTML = searchSnippet(match.text, query);
      item.append(title, snippet);
      item.addEventListener("click", async () => {
        root.hidden = true;
        if (destination === "hifz") {
          await startHifz(match.surahNumber, match.ayahNumber);
        } else {
          switchView("reader");
          await loadSurah(match.surahNumber, match.ayahNumber);
          const ayah = $("#ayah-list").querySelectorAll(".ayah-unit")[match.ayahNumber - 1];
          if (ayah) {
            ayah.classList.add("search-hit");
            ayah.scrollIntoView({ behavior: "smooth", block: "center" });
          }
          const selectedAyah = state.ayahs[match.ayahNumber - 1];
          if (selectedAyah?.page && window.openMushafPage) {
            window.openMushafPage(selectedAyah.page, { surah: match.surahNumber, ayah: match.ayahNumber });
          }
        }
      });
      root.append(item);
    });
    if (quranSearchResults.length > quranSearchShown) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "secondary-button search-more";
      more.textContent = "المزيد";
      more.addEventListener("click", () => {
        quranSearchShown += 20;
        renderQuranSearch(root, query, destination);
      });
      root.append(more);
    }
  }
  async function searchQuran(query,root,destination) {
    const needle=normalizeQuranSearch(query);if(needle.length<2){root.hidden=true;return;}
    root.hidden=false;root.textContent="جارٍ البحث في آيات القرآن…";
    try{const corpus=await getQuranSearchCorpus();quranSearchResults=corpus.filter(a=>normalizeQuranSearch(a.text).includes(needle));quranSearchShown=20;renderQuranSearch(root,query,destination);}
    catch(error){root.textContent="تعذر البحث الآن. تحقق من اتصال الإنترنت ثم حاول مجدداً.";}
  }
  function bindQuranSearch(inputSelector,formSelector,rootSelector,destination) {
    const input=$(inputSelector),form=$(formSelector),root=$(rootSelector);let timer=null;
    const run=()=>searchQuran(input.value,root,destination);
    form.addEventListener("submit",event=>{event.preventDefault();clearTimeout(timer);run();});
    input.addEventListener("input",()=>{clearTimeout(timer);if(input.value.trim().length<2){root.hidden=true;root.replaceChildren();return;}timer=setTimeout(run,200);});
  }

  async function openTafsir(ayah) {
    $("#drawer-backdrop").hidden = false;
    $("#tafsir-drawer").classList.add("open");
    $("#tafsir-drawer").setAttribute("aria-hidden", "false");
    $("#tafsir-ayah").textContent = ayah.text;
    $("#tafsir-text").textContent = "جارٍ تحميل التفسير الميسر…";
    try {
      const data = await getJSON(API + "/ayah/" + ayah.number + "/ar.muyassar");
      $("#tafsir-text").textContent = data.text;
    } catch (error) {
      $("#tafsir-text").textContent =
        "تعذر جلب التفسير حالياً. مصدر التفسير المحدد في هذه الصفحة هو التفسير الميسر.";
    }
  }

  window.addEventListener("mushaf:open-tafsir", async (event) => {
    const selected = event.detail || {};
    const surah = Number(selected.surah);
    const ayahNumber = Number(selected.ayah);
    if (!surah || !ayahNumber) return;
    try {
      const ayah = await getJSON(API + "/ayah/" + surah + ":" + ayahNumber + "/quran-uthmani");
      await openTafsir(ayah);
    } catch (error) {
      showToast("تعذر تحميل الآية لفتح تفسيرها.");
    }
  });

  function closeTafsir() {
    $("#drawer-backdrop").hidden = true;
    $("#tafsir-drawer").classList.remove("open");
    $("#tafsir-drawer").setAttribute("aria-hidden", "true");
  }

  async function playCurrentAyah() {
    const ayah = state.ayahs[state.currentIndex];
    if (!ayah || !state.surah) return;
    const edition = $("#reciter-select").value;
    const audio = $("#audio-element");
    const requestId = ++state.audioRequestId;
    audio.pause();
    audio.playbackRate = Number($("#audio-speed").value);
    $("#audio-title").textContent = state.surah.name + " · الآية " + ayah.numberInSurah;
    $("#audio-reciter-name").textContent = reciters[edition] || edition;
    try {
      // Get the exact audio URL published for this reciter and ayah by the Quran API.
      const audioData = await getJSON(API + "/ayah/" + ayah.number + "/" + encodeURIComponent(edition));
      if (requestId !== state.audioRequestId) return;
      const url = audioData.audio || audioData.audioSecondary?.[0];
      if (!url) throw new Error("No audio URL for this edition");
      state.audioUrl = edition + ":" + ayah.number;
      audio.src = url;
      audio.preload = "auto";
      audio.load();
      audio.playbackRate = Number($("#audio-speed").value);
      await audio.play();
      if (requestId !== state.audioRequestId) {
        audio.pause();
        return;
      }
      highlightCurrent(false);
      updatePosition();
    } catch (error) {
      if (requestId !== state.audioRequestId) return;
      showToast("تعذر تشغيل هذه التلاوة الآن. اختر قارئاً آخر أو أعد المحاولة بعد التحقق من الإنترنت.");
    }
  }

  function moveAudio(direction) {
    if (!state.ayahs.length) return;
    let next = state.currentIndex + direction;
    if (next >= state.ayahs.length) {
      if ($("#repeat-surah").checked) next = 0;
      else { showToast("انتهت السورة."); return; }
    }
    if (next < 0) next = 0;
    state.currentIndex = next;
    state.audioUrl = "";
    highlightCurrent(true);
    updatePosition();
    playCurrentAyah();
  }

  function revealWord(node) {
    node.textContent = node.dataset.word;
    node.classList.add("revealed");
    node.setAttribute("aria-label", "الكلمة: " + node.dataset.word);
  }

  function makeHiddenText(text, mode) {
    const words = text.split(/\s+/);
    const indices = [];
    for (let i = 0; i < words.length; i++) indices.push(i);
    const hidden = new Set();
    if (mode === "first") {
      for (let i = 1; i < words.length; i++) hidden.add(i);
    } else {
      const count = Math.max(1, Math.floor(words.length * Number(mode) / 100));
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      indices.slice(0, count).forEach((index) => hidden.add(index));
    }
    return words.map((word, index) => {
      if (!hidden.has(index)) return escapeHTML(word);
      return '<button type="button" class="hidden-word" data-word="' + escapeHTML(word) +
        '" aria-label="إظهار كلمة مخفية">••••</button>';
    }).join(" ");
  }

  async function startHifz(surahNumber, targetAyah) {
    const requestedNumber = (typeof surahNumber === "number" || typeof surahNumber === "string") ? Number(surahNumber) : NaN;
    const selectedNumber = Number($("#hifz-surah-select").value || 1);
    const number = Number.isInteger(requestedNumber) && requestedNumber >= 1 && requestedNumber <= 114
      ? requestedNumber
      : (Number.isInteger(selectedNumber) && selectedNumber >= 1 && selectedNumber <= 114 ? selectedNumber : 1);
    const mode = $("#hide-level").value;
    $("#hifz-surah-select").value = String(number);
    const root = $("#hifz-content");
    root.innerHTML = '<div class="empty-state card">جارٍ تجهيز المراجعة…</div>';
    try {
      const data = await getJSON(API + "/surah/" + number + "/quran-uthmani");
      root.replaceChildren();
      data.ayahs.forEach((ayah) => {
        const card = document.createElement("article");
        card.className = "hifz-ayah card";
        card.innerHTML = "<small>الآية " + ayah.numberInSurah + "</small>" +
          '<div class="hifz-text">' + makeHiddenText(ayah.text, mode) + "</div>" +
          '<div class="self-rate"><button type="button" class="mastered">متقن</button>' +
          '<button type="button" class="review">أحتاج إلى مراجعة</button></div>';
        card.querySelectorAll(".hidden-word").forEach((button) => {
          button.addEventListener("click", () => revealWord(button));
        });
        card.querySelector(".mastered").addEventListener("click", () => rateAyah(number, ayah.numberInSurah, true, card));
        card.querySelector(".review").addEventListener("click", () => rateAyah(number, ayah.numberInSurah, false, card));
        if (targetAyah && Number(ayah.numberInSurah) === Number(targetAyah)) card.classList.add("search-hit");
        root.append(card);
      });
      if (targetAyah) { const target = root.querySelector(".search-hit"); if (target) target.scrollIntoView({ behavior: "smooth", block: "center" }); }
    } catch (error) {
      root.innerHTML = '<div class="empty-state card">تعذر تحميل السورة للمراجعة.</div>';
    }
  }

  function rateAyah(surahNumber, ayahNumber, mastered, card) {
    const ratings = storage.get("ratings", {});
    const key = surahNumber + ":" + ayahNumber;
    if (ratings[key]?.mastered) {
      showToast("سبق تسجيل إتقان هذه الآية.");
      return;
    }
    ratings[key] = {
      mastered,
      updatedAt: new Date().toISOString(),
      nextReviewAt: new Date(Date.now() + (mastered ? 3 * 86400000 : 3600000)).toISOString()
    };
    storage.set("ratings", ratings);
    if (mastered) {
      setPoints(state.points + 5);
      showToast("أحسنت! أضيفت 5 نقاط.");
    } else {
      showToast("تم تسجيل حاجتك إلى مراجعة هذه الآية.");
    }
    card.querySelectorAll("button").forEach((button) => { button.disabled = true; });
  }

  async function startChallenge() {
    if (!state.surahs.length) {
      showToast("انتظر تحميل قائمة السور.");
      return;
    }
    const range = $("#challenge-range").value;
    const candidates = state.surahs.filter((surah) => range !== "juzamma" || surah.number >= 78);
    const surah = candidates[Math.floor(Math.random() * candidates.length)];
    const root = $("#challenge-content");
    root.innerHTML = '<div class="empty-state">جارٍ إعداد السؤال…</div>';
    try {
      const data = await getJSON(API + "/surah/" + surah.number + "/quran-uthmani");
      if (data.ayahs.length < 2) throw new Error("Not enough ayahs");
      const questionIndex = Math.floor(Math.random() * (data.ayahs.length - 1));
      const question = data.ayahs[questionIndex];
      const correct = data.ayahs[questionIndex + 1].text;
      const distractorNumbers = new Set();
      while (distractorNumbers.size < 3) {
        distractorNumbers.add(1 + Math.floor(Math.random() * 6236));
      }
      const distractorData = await Promise.all(
        Array.from(distractorNumbers, (globalNumber) =>
          getJSON(API + "/ayah/" + globalNumber + "/quran-uthmani")
        )
      );
      const options = [correct, ...distractorData.map((ayah) => ayah.text)]
        .filter((text, index, all) => all.indexOf(text) === index)
        .sort(() => Math.random() - 0.5);
      state.challenge = { correct, score: 0, locked: false };
      renderChallenge(data.name, question, options);
    } catch (error) {
      root.innerHTML = '<div class="empty-state">تعذر إنشاء التحدي. حاول مرة أخرى.</div>';
    }
  }

  function renderChallenge(surahName, question, options) {
    state.challenge.startedAt = Date.now();
    const root = $("#challenge-content");
    root.replaceChildren();
    const label = document.createElement("p");
    label.textContent = "سورة " + surahName + " — ما الآية التالية؟";
    const verse = document.createElement("div");
    verse.className = "challenge-question";
    verse.textContent = question.text;
    const choices = document.createElement("div");
    options.forEach((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "answer-option";
      button.textContent = option;
      button.addEventListener("click", () => answerChallenge(button, option));
      choices.append(button);
    });
    root.append(label, verse, choices);
  }

  function answerChallenge(selectedButton, answer) {
    if (!state.challenge || state.challenge.locked) return;
    state.challenge.locked = true;
    const correct = answer === state.challenge.correct;
    $$(".answer-option").forEach((button) => {
      button.disabled = true;
      if (button.textContent === state.challenge.correct) button.classList.add("correct");
    });
    if (correct) {
      state.correctAnswers += 1;
      state.streak += 1;
      storage.set("correctAnswers", state.correctAnswers);
      $("#correct-answers").textContent = state.correctAnswers;
      renderRewards();

      const elapsedSeconds = (Date.now() - state.challenge.startedAt) / 1000;
      const speedBonus = elapsedSeconds <= 10 ? 5 : 0;
      const multiplier = state.streak >= 5 ? 3 : state.streak >= 3 ? 2 : 1;
      const earned = (10 + speedBonus) * multiplier;

      const daily = getDailyChallenge();
      daily.count = Math.min(10, daily.count + 1);
      let dailyBonus = 0;
      if (daily.count >= 10 && !daily.claimed) {
        daily.claimed = true;
        dailyBonus = 50;
      }
      storage.set("challengeDaily", daily);
      renderDailyChallenge(daily);

      const pointResult = setPoints(state.points + earned + dailyBonus);
      const details = "أحسنت! +" + earned + " نقطة" +
        (speedBonus ? " (تشمل مكافأة السرعة)" : "") +
        (multiplier > 1 ? " · مضاعف ×" + multiplier : "") +
        (dailyBonus ? " · ومكافأة يومية +50" : "");
      showToast(details + (pointResult.promoted ? " · ترقية إلى " + pointResult.level : ""));
    } else {
      selectedButton.classList.add("wrong");
      state.streak = 0;
      showToast("ليست الإجابة الصحيحة. راجع الآية ثم حاول مجدداً.");
    }
    $("#challenge-streak").textContent = state.streak;
    const next = document.createElement("button");
    next.type = "button";
    next.className = "primary-button";
    next.textContent = "سؤال جديد";
    next.addEventListener("click", startChallenge);
    $("#challenge-content").append(next);
  }

  function renderPoet(poetName) {
    const poetButtons = $$(".poet-button");
    poetButtons.forEach((button) => {
      const active = button.dataset.poet === poetName;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-pressed", "true");
      else button.setAttribute("aria-pressed", "false");
    });
    const items = poems.filter((poem) => poem.poet === poetName);
    $("#selected-poet-name").textContent = poetName || "لا توجد قصائد";
    const picker = $("#poem-buttons");
    picker.replaceChildren();
    const content = $("#poem-content");
    content.replaceChildren();

    if (!items.length) {
      content.innerHTML = '<div class="empty-state card">لا توجد قصائد مضافة لهذا الشاعر حالياً.</div>';
      return;
    }

    items.forEach((poem, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = poem.title;
      button.classList.toggle("active", index === 0);
      button.addEventListener("click", () => showPoem(poem, index));
      picker.append(button);
    });
    showPoem(items[0], 0);
  }

  function showPoem(poem, index) {
    state.poemIndex = index;
    $$("#poem-buttons button").forEach((button, i) => button.classList.toggle("active", i === index));
    const root = $("#poem-content");
    root.replaceChildren();
    const card = document.createElement("article");
    card.className = "poetry-card card";
    const title = document.createElement("h3");
    title.textContent = poem.title;
    const poet = document.createElement("p");
    poet.className = "poet-name";
    poet.textContent = poem.poet + " — " + poem.attribution;
    card.append(title, poet);
    const explanations = poem.verses.map(verse => (verse.explanation || "").trim()).filter(Boolean);
    const sameGeneralExplanation = explanations.length === poem.verses.length &&
      new Set(explanations).size === 1;
    const explanationBlocks = [];

    if (sameGeneralExplanation) {
      const overview = document.createElement("p");
      overview.className = "verse-explain poem-overview";
      overview.textContent = "فكرة عامة عن القصيدة: " + explanations[0];
      overview.hidden = true;
      explanationBlocks.push(overview);
      card.append(overview);
    }

    const explainToggle = document.createElement("button");
    explainToggle.type = "button";
    explainToggle.className = "secondary-button explanation-toggle";
    explainToggle.textContent = "إظهار الشرح";
    explainToggle.setAttribute("aria-expanded", "false");
    explainToggle.hidden = explanations.length === 0;
    explainToggle.addEventListener("click", () => {
      const open = explanationBlocks.some(block => block.hidden);
      explanationBlocks.forEach(block => { block.hidden = !open; });
      explainToggle.textContent = open ? "إخفاء الشرح" : "إظهار الشرح";
      explainToggle.setAttribute("aria-expanded", String(open));
    });
    card.append(explainToggle);

    poem.verses.forEach((verse, i) => {
      const block = document.createElement("article");
      block.className = "poem-verse-card";

      const number = document.createElement("span");
      number.className = "poem-verse-number";
      number.textContent = "البيت " + (i + 1);

      const lines = document.createElement("div");
      lines.className = "poem-verse-lines";
      const hemistichs = (verse.text || "").split(/\s*۞\s*/).map(part => part.trim()).filter(Boolean);
      hemistichs.forEach((part, partIndex) => {
        const line = document.createElement("p");
        line.className = "poem-hemistich " + (partIndex === 0 ? "poem-hemistich--sadr" : "poem-hemistich--ajz");
        line.textContent = part;
        lines.append(line);
      });

      block.append(number, lines);
      if (!sameGeneralExplanation && verse.explanation) {
        const explanation = document.createElement("p");
        explanation.className = "verse-explain";
        explanation.textContent = "شرح البيت " + (i + 1) + ": " + verse.explanation;
        explanation.hidden = true;
        block.append(explanation);
        explanationBlocks.push(explanation);
      }
      card.append(block);
    });
    const source = document.createElement("p");
    source.className = "source-note";
    source.textContent = "المصدر وملاحظة النسبة: " + poem.source + ".";
    card.append(source);

    const audioCard = document.createElement("section");
    audioCard.className = "poem-audio-card";
    audioCard.setAttribute("aria-label", "التسجيل الصوتي للقصيدة");
    const audioHeading = document.createElement("div");
    audioHeading.className = "poem-audio-heading";
    const audioTitle = document.createElement("h4");
    audioTitle.textContent = "استمع إلى القصيدة";
    const audioMeta = document.createElement("p");
    audioMeta.textContent = poem.audio
      ? (poem.performer || "إلقاء صوتي")
      : "لا يتوفر حالياً ملف صوتي مباشر موثّق لهذه القصيدة.";
    audioHeading.append(audioTitle, audioMeta);
    audioCard.append(audioHeading);

    if (poem.audio) {
      const player = document.createElement("audio");
      player.className = "poem-audio-player";
      player.controls = true;
      player.preload = "none";
      player.src = poem.audio;
      player.setAttribute("aria-label", "تشغيل قصيدة " + poem.title);
      audioCard.append(player);
    } else if (poem.video) {
      audioMeta.textContent = poem.performer || "تسجيل صوتي للقصيدة";
      const player = document.createElement("iframe");
      player.className = "poem-video";
      player.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(poem.video);
      player.title = "تسجيل قصيدة " + poem.title;
      player.loading = "lazy";
      player.referrerPolicy = "strict-origin-when-cross-origin";
      player.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      player.allowFullscreen = true;
      audioCard.append(player);
    } else if (poem.audioPage) {
      audioMeta.textContent = poem.performer || "تسجيل متاح على صفحة المصدر";
      const sourceLink = document.createElement("a");
      sourceLink.className = "poem-audio-library-link";
      sourceLink.href = poem.audioPage;
      sourceLink.target = "_blank";
      sourceLink.rel = "noopener noreferrer";
      sourceLink.textContent = "استمع إلى التسجيل الرسمي للقصيدة";
      audioCard.append(sourceLink);
    } else {
      audioMeta.textContent = "لم نعثر بعد على تسجيل موثوق مطابق لهذه القصيدة.";
      const libraryLink = document.createElement("a");
      libraryLink.className = "poem-audio-library-link";
      libraryLink.href = "https://poetry.dct.gov.ae/audio-poems";
      libraryLink.target = "_blank";
      libraryLink.rel = "noopener noreferrer";
      libraryLink.textContent = "تصفّح مكتبة القصائد المسموعة";
      audioCard.append(libraryLink);
    }
    card.append(audioCard);
    root.append(card);
  }

  function bindDataBackup() {
    const exportButton = $("#export-data");
    const importButton = $("#import-data");
    const fileInput = $("#import-data-file");

    if (exportButton) exportButton.addEventListener("click", () => {
      const entries = {};
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (key && key.startsWith("rafiq:")) entries[key] = localStorage.getItem(key);
      }
      const mushafPage = localStorage.getItem("lafdil-mushaf-last-page");
      if (mushafPage && Number.isInteger(Number(mushafPage)) &&
          Number(mushafPage) >= 1 && Number(mushafPage) <= 604) {
        entries["lafdil-mushaf-last-page"] = mushafPage;
      }
      const backup = {
        format: "athar-local-backup",
        version: 2,
        exportedAt: new Date().toISOString(),
        entries
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "athar-backup-" + localDateKey() + ".json";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("تم تجهيز نسخة احتياطية من تقدمك على هذا الجهاز.");
    });

    if (importButton && fileInput) importButton.addEventListener("click", () => fileInput.click());

    if (fileInput) fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      try {
        if (file.size > 2 * 1024 * 1024) throw new Error("حجم ملف النسخة الاحتياطية أكبر من 2 ميغابايت.");
        const backup = JSON.parse(await file.text());
        if (!backup || backup.format !== "athar-local-backup" ||
            ![1, 2].includes(backup.version) ||
            !backup.entries || typeof backup.entries !== "object" || Array.isArray(backup.entries)) {
          throw new Error("ملف النسخة الاحتياطية غير صالح أو غير مدعوم.");
        }

        const entries = Object.entries(backup.entries);
        if (!entries.length) throw new Error("لا يحتوي الملف على بيانات محفوظة.");
        for (const [key, value] of entries) {
          const isAppKey = key.startsWith("rafiq:");
          const isMushafPage = backup.version >= 2 && key === "lafdil-mushaf-last-page";
          if ((!isAppKey && !isMushafPage) || typeof value !== "string") {
            throw new Error("يحتوي الملف على بيانات غير صالحة.");
          }
          if (isAppKey) JSON.parse(value);
          if (isMushafPage &&
              (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 604)) {
            throw new Error("رقم صفحة المصحف في النسخة الاحتياطية غير صالح.");
          }
        }

        if (!window.confirm("سيتم استعادة " + entries.length +
            " عنصراً من النسخة الاحتياطية، وقد تستبدل بيانات حالية بالمفاتيح نفسها. هل تريد المتابعة؟")) return;

        const previous = new Map();
        try {
          entries.forEach(([key, value]) => {
            previous.set(key, localStorage.getItem(key));
            localStorage.setItem(key, value);
          });
        } catch (error) {
          previous.forEach((value, key) => {
            try {
              if (value === null) localStorage.removeItem(key);
              else localStorage.setItem(key, value);
            } catch (_) { /* Keep the original storage error visible. */ }
          });
          throw error;
        }
        showToast("تمت استعادة النسخة الاحتياطية. جارٍ تحديث التطبيق…");
        window.setTimeout(() => window.location.reload(), 700);
      } catch (error) {
        showToast(error && error.message ? error.message : "تعذرت استعادة النسخة الاحتياطية.");
      } finally {
        fileInput.value = "";
      }
    });
  }

  function initTheme() {
    const dark = storage.get("dark", false);
    document.body.classList.toggle("dark", dark);
    $("#theme-toggle").textContent = dark ? "الوضع النهاري" : "الوضع الليلي";
    $("#theme-toggle").setAttribute("aria-label", dark ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي");
    $("#theme-toggle").addEventListener("click", () => {
      const enabled = !document.body.classList.contains("dark");
      document.body.classList.toggle("dark", enabled);
      storage.set("dark", enabled);
      $("#theme-toggle").textContent = enabled ? "الوضع النهاري" : "الوضع الليلي";
      $("#theme-toggle").setAttribute("aria-label", enabled ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي");
    });
  }


  function initAuth() {
    const authScreen = $("#auth-screen");
    const googleButton = $("#google-signin");
    const guestButton = $("#guest-signin");
    const note = $("#auth-note");
    const nameNode = $("#auth-user-name");
    const avatarNode = $("#auth-avatar");
    const logoutButton = $("#auth-logout");

    const applySession = (session) => {
      const active = Boolean(session && session.name);
      document.body.classList.toggle("auth-locked", !active);
      if (authScreen) authScreen.hidden = active;
      if (nameNode) nameNode.textContent = active ? session.name : "زائر";
      if (avatarNode) avatarNode.textContent = "م";
    };

    const saved = storage.get("authSession", null);
    applySession(saved);

    const createDemoSession = (provider) => {
      const session = {
        name: provider === "guest" ? "زائر" : "مستخدم أثَر",
        provider,
        createdAt: Date.now()
      };
      storage.set("authSession", session);
      applySession(session);
      if (note) note.textContent = provider === "guest"
        ? "أهلاً بك! يمكنك استخدام التطبيق كزائر."
        : "تم إنشاء جلسة تجريبية محلية. لم يتم الاتصال بخوادم Google أو مشاركة بياناتك.";
    };

    if (googleButton) googleButton.addEventListener("click", () => {
      googleButton.disabled = true;
      const label = googleButton.querySelector("span");
      const original = label ? label.textContent : "";
      if (label) label.textContent = "جارٍ إعداد الجلسة التجريبية…";
      window.setTimeout(() => {
        createDemoSession("google-demo");
        googleButton.disabled = false;
        if (label) label.textContent = original;
      }, 550);
    });

    if (guestButton) guestButton.addEventListener("click", () => createDemoSession("guest"));

    if (logoutButton) logoutButton.addEventListener("click", () => {
      storage.set("authSession", null);
      applySession(null);
      if (note) note.textContent = "تم إنهاء الجلسة المحلية. يمكنك الدخول مجدداً أو المتابعة كزائر.";
    });
  }

  function createSplashSnapshot() {
    const canvas = document.createElement("canvas");
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.round(window.innerWidth * dpr));
    const height = Math.max(1, Math.round(window.innerHeight * dpr));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.scale(dpr, dpr);
    const w = window.innerWidth;
    const h = window.innerHeight;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#061f1b");
    bg.addColorStop(.56, "#0c3c32");
    bg.addColorStop(1, "#071f1c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * .5, h * .42, 0, w * .5, h * .42, Math.max(w, h) * .48);
    glow.addColorStop(0, "rgba(42,111,87,.42)");
    glow.addColorStop(1, "rgba(42,111,87,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(220,190,122,.15)";
    ctx.lineWidth = 1;
    for (const [x,y,size] of [[w-35, -115, 250],[35,h+115,260]]) {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(Math.PI/4);
      ctx.strokeRect(-size/2,-size/2,size,size);
      ctx.restore();
    }

    const cx = w / 2;
    const cy = h * .43;
    const box = Math.min(112, w * .29);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    const emblem = ctx.createLinearGradient(-box/2,-box/2,box/2,box/2);
    emblem.addColorStop(0,"rgba(255,255,255,.10)");
    emblem.addColorStop(1,"rgba(255,255,255,.015)");
    ctx.fillStyle = emblem;
    ctx.strokeStyle = "rgba(231,202,143,.78)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-box/2,-box/2,box,box,25);
    else ctx.rect(-box/2,-box/2,box,box);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";
    ctx.fillStyle = "#efdba9";
    ctx.font = "800 34px Cairo, sans-serif";
    ctx.fillText("أثَر", cx, cy);
    ctx.font = "800 34px Cairo, sans-serif";
    ctx.fillText("أثَر", cx, cy + 92);
    ctx.fillStyle = "rgba(255,255,255,.84)";
    ctx.font = "500 14px Cairo, sans-serif";
    ctx.fillText("رفيقك إلى القرآن والشعر والمعرفة", cx, cy + 126);
    ctx.fillStyle = "rgba(255,255,255,.54)";
    ctx.font = "400 12px Cairo, sans-serif";
    ctx.fillText("نورٌ يبقى وأثرٌ لا يزول", cx, cy + 164);
    try { return canvas.toDataURL("image/jpeg", .88); } catch (_) { return null; }
  }

  function createShatterLayer() {
    const image = createSplashSnapshot();
    if (!image) return null;
    const layer = document.createElement("div");
    layer.className = "splash-shatter-layer";
    layer.setAttribute("aria-hidden", "true");

    // Voronoi tessellation: organic, irregular glass-like particles instead of a grid.
    const width = window.innerWidth;
    const height = window.innerHeight;
    const particleCount = width < 480 ? 360 : 520;
    const seeds = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height
    }));

    const clipToBisector = (polygon, a, b) => {
      const nx = 2 * (b.x - a.x);
      const ny = 2 * (b.y - a.y);
      const limit = b.x * b.x + b.y * b.y - a.x * a.x - a.y * a.y;
      const result = [];
      for (let i = 0; i < polygon.length; i++) {
        const current = polygon[i];
        const next = polygon[(i + 1) % polygon.length];
        const currentValue = nx * current.x + ny * current.y - limit;
        const nextValue = nx * next.x + ny * next.y - limit;
        const currentInside = currentValue <= 0;
        const nextInside = nextValue <= 0;
        if (currentInside) result.push(current);
        if (currentInside !== nextInside) {
          const t = currentValue / (currentValue - nextValue);
          result.push({
            x: current.x + (next.x - current.x) * t,
            y: current.y + (next.y - current.y) * t
          });
        }
      }
      return result;
    };

    seeds.forEach((seed, index) => {
      let polygon = [
        { x: 0, y: 0 }, { x: width, y: 0 },
        { x: width, y: height }, { x: 0, y: height }
      ];
      for (let j = 0; j < seeds.length && polygon.length; j++) {
        if (j !== index) polygon = clipToBisector(polygon, seed, seeds[j]);
      }
      if (polygon.length < 3) return;

      const centroid = polygon.reduce((sum, point) => ({
        x: sum.x + point.x / polygon.length,
        y: sum.y + point.y / polygon.length
      }), { x: 0, y: 0 });
      const angle = Math.atan2(centroid.y - height / 2, centroid.x - width / 2);
      const distance = 110 + Math.random() * 260;
      const points = polygon.map(point =>
        (point.x / width * 100).toFixed(3) + "% " +
        (point.y / height * 100).toFixed(3) + "%"
      ).join(",");
      const piece = document.createElement("i");
      piece.className = "splash-shard";
      piece.style.backgroundImage = 'url("' + image + '")';
      piece.style.clipPath = "polygon(" + points + ")";
      piece.style.transformOrigin = centroid.x + "px " + centroid.y + "px";
      piece.style.setProperty("--shard-x", (Math.cos(angle) * distance + (Math.random() - .5) * 125) + "px");
      piece.style.setProperty("--shard-y", (Math.sin(angle) * distance + (Math.random() - .5) * 180 + 75) + "px");
      piece.style.setProperty("--shard-rx", ((Math.random() - .5) * 180) + "deg");
      piece.style.setProperty("--shard-ry", ((Math.random() - .5) * 180) + "deg");
      piece.style.setProperty("--shard-rz", ((Math.random() - .5) * 150) + "deg");
      piece.style.setProperty("--shard-delay", (Math.random() * 150) + "ms");
      piece.style.setProperty("--shard-duration", (950 + Math.random() * 350) + "ms");
      layer.append(piece);
    });
    document.body.append(layer);
    window.setTimeout(() => layer.remove(), 1450);
    return layer;
  }

  function dismissSplash() {
    const splash = $("#splash-screen");
    if (!splash || splash.dataset.leaving === "true") return;
    splash.dataset.leaving = "true";
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduceMotion) createShatterLayer();
    splash.classList.add("is-leaving");
    window.setTimeout(() => splash.remove(), reduceMotion ? 420 : 220);
  }

  function showSplash() {
    const existing = $("#splash-screen");
    if (existing) existing.remove();
    const splash = document.createElement("div");
    splash.className = "splash-screen";
    splash.id = "splash-screen";
    splash.setAttribute("role", "status");
    splash.setAttribute("aria-label", "مرحباً بك في أثَر");
    splash.innerHTML = '<div class="splash-glow" aria-hidden="true"></div><div class="splash-content"><div class="splash-emblem"><span>أثَر</span></div><h1>أثَر</h1><p>رفيقك إلى القرآن والشعر والمعرفة</p><small>نورٌ يبقى وأثرٌ لا يزول</small></div>';
    document.body.append(splash);
    window.setTimeout(dismissSplash, 5000);
  }


  const ambientSources = {
    rain: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Falling_Rain_SFX_1_2016-11-19.oga",
    birds: "https://upload.wikimedia.org/wikipedia/commons/4/42/Bird_singing.ogg"
  };

  function initAmbientAudio() {
    const audio = $("#ambient-audio");
    const select = $("#ambient-select");
    const volume = $("#ambient-volume");
    const output = $("#ambient-volume-value");
    const toggle = $("#ambient-toggle");
    const quranAudio = $("#audio-element");
    const popover = $("#ambient-popover");
    const openButton = $("#ambient-open");
    const closeButton = $("#ambient-close");
    let wasDragged = false;
    const placePopover = () => {
      if (!popover || !openButton) return;
      const rect = openButton.getBoundingClientRect();
      const width = Math.min(310, window.innerWidth - 28);
      const left = Math.max(14, Math.min(window.innerWidth - width - 14, rect.left));
      const estimatedHeight = popover.offsetHeight || 230;
      const top = rect.top > estimatedHeight + 18 ? rect.top - estimatedHeight - 12 : Math.min(window.innerHeight - estimatedHeight - 12, rect.bottom + 12);
      popover.style.left = left + "px";
      popover.style.top = Math.max(12, top) + "px";
      popover.style.bottom = "auto";
    };
    const setPopover = (open) => {
      if (!popover || !openButton) return;
      popover.hidden = !open;
      if (open) requestAnimationFrame(placePopover);
      openButton.setAttribute("aria-expanded", String(open));
      openButton.setAttribute("aria-label", open ? "إغلاق أصوات الطبيعة" : "فتح أصوات الطبيعة");
      openButton.classList.toggle("active", open);
    };
    if (openButton) {
      let pointerStart = null;
      openButton.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        const rect = openButton.getBoundingClientRect();
        pointerStart = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
        openButton.setPointerCapture(event.pointerId);
      });
      openButton.addEventListener("pointermove", (event) => {
        if (!pointerStart) return;
        const dx = event.clientX - pointerStart.x;
        const dy = event.clientY - pointerStart.y;
        if (!pointerStart.moved && Math.hypot(dx, dy) < 5) return;
        pointerStart.moved = true;
        wasDragged = true;
        const left = Math.max(8, Math.min(window.innerWidth - openButton.offsetWidth - 8, pointerStart.left + dx));
        const top = Math.max(8, Math.min(window.innerHeight - openButton.offsetHeight - 8, pointerStart.top + dy));
        openButton.style.left = left + "px";
        openButton.style.top = top + "px";
        openButton.style.right = "auto";
        openButton.style.bottom = "auto";
        if (popover && !popover.hidden) placePopover();
      });
      const finishDrag = () => {
        if (!pointerStart) return;
        if (pointerStart.moved) {
          storage.set("ambientFabPosition", { left: openButton.style.left, top: openButton.style.top });
          window.setTimeout(() => { wasDragged = false; }, 0);
        }
        pointerStart = null;
      };
      openButton.addEventListener("pointerup", finishDrag);
      openButton.addEventListener("pointercancel", finishDrag);
      const savedPosition = storage.get("ambientFabPosition", null);
      if (savedPosition && savedPosition.left && savedPosition.top) {
        openButton.style.left = savedPosition.left;
        openButton.style.top = savedPosition.top;
        openButton.style.right = "auto";
        openButton.style.bottom = "auto";
      }
      openButton.addEventListener("click", (event) => {
        if (wasDragged) { event.preventDefault(); event.stopPropagation(); return; }
        setPopover(popover.hidden);
      });
    }
    if (closeButton) closeButton.addEventListener("click", () => setPopover(false));
    document.addEventListener("click", (event) => {
      if (popover && !popover.hidden && !popover.contains(event.target) && !openButton.contains(event.target)) setPopover(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && popover && !popover.hidden) setPopover(false);
    });
    if (!audio || !select || !volume || !output || !toggle) return;

    const savedVolume = storage.get("ambientVolume", 18);
    const savedSound = storage.get("ambientSound", "rain");
    volume.value = String(Math.max(0, Math.min(100, Number(savedVolume) || 0)));
    output.textContent = volume.value + "%";
    select.value = ambientSources[savedSound] ? savedSound : "rain";
    audio.volume = Number(volume.value) / 100;
    audio.src = ambientSources[select.value];
    audio.loop = true;

    volume.addEventListener("input", () => {
      audio.volume = Number(volume.value) / 100;
      output.textContent = volume.value + "%";
      storage.set("ambientVolume", Number(volume.value));
    });

    select.addEventListener("change", () => {
      const wasPlaying = !audio.paused;
      audio.pause();
      audio.src = ambientSources[select.value];
      audio.loop = true;
      storage.set("ambientSound", select.value);
      if (wasPlaying) {
        audio.play().catch(() => {
          toggle.textContent = "▶ تشغيل";
          toggle.setAttribute("aria-pressed", "false");
          showToast("اضغط تشغيل لبدء الصوت المختار.");
        });
      }
    });

    toggle.addEventListener("click", () => {
      if (audio.paused) {
        audio.play().then(() => {
          toggle.textContent = "Ⅱ إيقاف";
          toggle.setAttribute("aria-pressed", "true");
        }).catch(() => showToast("تعذر تشغيل الصوت. تحقق من اتصال الإنترنت ثم حاول مجدداً."));
      } else {
        audio.pause();
      }
    });

    audio.addEventListener("play", () => {
      toggle.textContent = "Ⅱ إيقاف";
      toggle.setAttribute("aria-pressed", "true");
    });
    audio.addEventListener("pause", () => {
      toggle.textContent = "▶ تشغيل";
      toggle.setAttribute("aria-pressed", "false");
    });
    audio.addEventListener("error", () => {
      showToast("تعذر تحميل صوت الطبيعة. تحقق من اتصال الإنترنت.");
      toggle.textContent = "▶ تشغيل";
      toggle.setAttribute("aria-pressed", "false");
    });
  }

  function bindEvents() {
    $("#open-rewards").addEventListener("click", openRewards);
    $("#rewards-back").addEventListener("click", closeRewards);
    const accountToggle = $("#account-menu-toggle");
    const accountMenu = $("#account-menu");
    if (accountToggle && accountMenu) {
      accountToggle.addEventListener("click", () => {
        const open = accountMenu.hidden;
        accountMenu.hidden = !open;
        accountToggle.setAttribute("aria-expanded", String(open));
      });
      document.addEventListener("click", (event) => {
        if (!event.target.closest(".account-menu-wrap")) {
          accountMenu.hidden = true;
          accountToggle.setAttribute("aria-expanded", "false");
        }
      });
      accountMenu.addEventListener("click", (event) => {
        if (event.target.closest("#ambient-open")) event.stopPropagation();
        else if (event.target.closest("button")) {
          accountMenu.hidden = true;
          accountToggle.setAttribute("aria-expanded", "false");
        }
      });
    }
    const replaySplash = $("#replay-splash");
    if (replaySplash) replaySplash.addEventListener("click", showSplash);
    // Delegate navigation clicks so links keep working after menu/layout changes.
    document.addEventListener("click", (event) => {
      const button = event.target.closest(".nav-link[data-view]");
      if (!button) return;
      event.preventDefault();
      switchView(button.dataset.view);
    });

    $("#khatma-duration").addEventListener("change", (event) => {
      $("#khatma-custom-field").hidden = event.target.value !== "custom";
    });
    $("#khatma-create").addEventListener("click", createKhatma);
    $("#khatma-start-reading").addEventListener("click", startKhatmaReading);
    $("#khatma-complete-wird").addEventListener("click", completeKhatmaWird);

    $("#surah-select").addEventListener("change", (event) => loadSurah(Number(event.target.value), 1));
    bindQuranSearch("#quran-search","#quran-search-form","#search-results","reader");
    bindQuranSearch("#hifz-quran-search","#hifz-search-form","#hifz-search-results","hifz");

    $("#resume-reading").addEventListener("click", () => {
      const saved = storage.get("position", null);
      if (saved) {
        switchView("reader");
        loadSurah(saved.surah, saved.ayah);
      } else showToast("لم يتم حفظ موضع قراءة سابق بعد.");
    });

    $("#play-surah").addEventListener("click", () => {
      if (!state.ayahs.length) return;
      state.currentIndex = 0;
      state.audioUrl = "";
      playCurrentAyah();
    });

    $("#audio-play").addEventListener("click", () => {
      const audio = $("#audio-element");
      if (audio.paused) playCurrentAyah();
      else audio.pause();
    });
    $("#audio-prev").addEventListener("click", () => moveAudio(-1));
    $("#audio-next").addEventListener("click", () => moveAudio(1));
    $("#audio-speed").addEventListener("change", (event) => {
      $("#audio-element").playbackRate = Number(event.target.value);
    });
    $("#audio-settings-toggle").addEventListener("click", () => {
      const settings = $("#audio-settings");
      const expanded = settings.hidden;
      settings.hidden = !expanded;
      $("#audio-player").classList.toggle("settings-open", expanded);
      $("#audio-settings-toggle").setAttribute("aria-expanded", String(expanded));
      $("#audio-settings-toggle").textContent = expanded ? "إخفاء الإعدادات" : "الإعدادات";
    });
    $("#reciter-select").addEventListener("change", () => {
      state.audioUrl = "";
      $("#audio-reciter-name").textContent = reciters[$("#reciter-select").value];
      if (!$("#audio-element").paused) playCurrentAyah();
    });
    $("#audio-element").addEventListener("ended", () => {
      if (state.currentIndex < state.ayahs.length - 1) moveAudio(1);
      else if ($("#repeat-surah").checked) {
        state.currentIndex = 0;
        state.audioUrl = "";
        playCurrentAyah();
      } else {
        $("#audio-play").textContent = "▶";
      }
    });
    $("#audio-element").addEventListener("play", () => { $("#audio-play").textContent = "Ⅱ"; });
    $("#audio-element").addEventListener("pause", () => { $("#audio-play").textContent = "▶"; });
    $("#audio-element").addEventListener("error", () => {
      if ($("#audio-element").currentSrc) {
        showToast("تعذر تحميل ملف التلاوة. جرّب قارئاً آخر أو تحقق من الإنترنت.");
      }
    });

    $("#start-hifz").addEventListener("click", () => {
      const selectedSurah = Number($("#hifz-surah-select").value);
      if (!Number.isInteger(selectedSurah) || selectedSurah < 1 || selectedSurah > 114) {
        showToast("اختر سورة صحيحة أولاً.");
        return;
      }
      startHifz(selectedSurah);
    });
    $("#start-challenge").addEventListener("click", startChallenge);

    $("#poet-list").addEventListener("click", (event) => {
      const button = event.target.closest(".poet-button");
      if (button) renderPoet(button.dataset.poet);
    });

    $("#close-drawer").addEventListener("click", closeTafsir);
    $("#drawer-backdrop").addEventListener("click", closeTafsir);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeTafsir();
    });
    initTheme();
  }

  function buildPoetList() {
    const list = $("#poet-list");
    const names = [...new Set(poems.map((poem) => poem.poet))];
    list.replaceChildren();
    names.forEach((name, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "poet-button" + (index === 0 ? " active" : "");
      button.dataset.poet = name;
      button.textContent = name;
      list.append(button);
    });
  }

  async function init() {
    // Show the brand briefly, then reveal the login or the saved app session.
    window.setTimeout(dismissSplash, 5000);
    initAuth();
    buildPoetList();
    bindEvents();
    bindDataBackup();
    initAmbientAudio();
    setPoints(state.points);
    $("#correct-answers").textContent = state.correctAnswers;
    $("#challenge-streak").textContent = "0";
    renderRewards();
    renderDailyChallenge();
    $("#audio-reciter-name").textContent = reciters[$("#reciter-select").value] || "القارئ المختار";
    const saved = storage.get("position", null);
    if (saved) $("#last-position-label").textContent = (saved.name || "").replace(/^سورة\s*/, "") + " · آية " + saved.ayah;
    renderPoet("المتنبي");
    await loadReciters();
    await initSurahs();
  }

  document.addEventListener("DOMContentLoaded", init);
})();