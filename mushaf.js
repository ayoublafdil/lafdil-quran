(() => {
  "use strict";
  const TOTAL = 604;
  const PAGE_URL = page => "https://cdn.quran.ws/svg/pages/v2.0.0/hafs-kfqc-1441/" + String(page).padStart(3,"0") + ".svg";
  const $ = id => document.getElementById(id);
  const digits = "٠١٢٣٤٥٦٧٨٩";
  let currentPage = 1;
  let loadToken = 0;
  const toArabic = n => String(n).replace(/\d/g, d => digits[Number(d)]);

  function setControls() {
    $("pageNumber").textContent = toArabic(currentPage);
    $("prevPage").disabled = currentPage <= 1;
    $("nextPage").disabled = currentPage >= TOTAL;
    $("mushafPage").alt = "صفحة " + toArabic(currentPage) + " من مصحف المدينة المنورة";
    $("pageStatus").textContent = "الصفحة " + toArabic(currentPage) + " من " + toArabic(TOTAL);
    document.title = "المصحف الشريف · صفحة " + currentPage;
  }

  function loadPage(page, remember = true) {
    const number = Math.max(1, Math.min(TOTAL, Number(page) || 1));
    currentPage = number;
    const token = ++loadToken;
    const img = $("mushafPage");
    $("pageLoading").hidden = false;
    $("pageError").hidden = true;
    img.classList.remove("loaded");
    setControls();
    if (remember) {
      try { localStorage.setItem("lafdil-mushaf-last-page", String(number)); } catch (_) {}
    }
    const url = PAGE_URL(number);
    img.onload = () => {
      if (token !== loadToken) return;
      $("pageLoading").hidden = true;
      img.classList.add("loaded");
      const cleanUrl = new URL(location.href);
      cleanUrl.searchParams.set("page", String(number));
      history.replaceState(null, "", cleanUrl);
      warmPage(number - 1);
      warmPage(number + 1);
    };
    img.onerror = () => {
      if (token !== loadToken) return;
      $("pageLoading").hidden = true;
      $("pageError").hidden = false;
    };
    img.src = url;
  }

  function warmPage(page) {
    if (page < 1 || page > TOTAL) return;
    const img = new Image();
    img.src = PAGE_URL(page);
  }

  function openPicker() {
    $("pageDialog").hidden = false;
    $("pageInput").value = currentPage;
    $("pageInput").focus();
    $("pageInput").select();
  }
  function closePicker() { $("pageDialog").hidden = true; }
  function submitPage() {
    const value = Number($("pageInput").value);
    if (!Number.isInteger(value) || value < 1 || value > TOTAL) {
      $("pageInput").setCustomValidity("أدخل رقماً من ١ إلى ٦٠٤");
      $("pageInput").reportValidity();
      return;
    }
    $("pageInput").setCustomValidity("");
    closePicker();
    loadPage(value);
  }

  $("prevPage").addEventListener("click", () => loadPage(currentPage - 1));
  $("nextPage").addEventListener("click", () => loadPage(currentPage + 1));
  $("openPagePicker").addEventListener("click", openPicker);
  $("closeDialog").addEventListener("click", closePicker);
  $("goToPage").addEventListener("click", submitPage);
  $("pageInput").addEventListener("keydown", e => { if (e.key === "Enter") submitPage(); });
  $("pageInput").addEventListener("input", () => $("pageInput").setCustomValidity(""));
  $("pageDialog").addEventListener("click", e => { if (e.target === $("pageDialog")) closePicker(); });
  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => { closePicker(); loadPage(Number(button.dataset.page)); });
  });
  $("retryPage").addEventListener("click", () => loadPage(currentPage, false));
  $("jumpLast").addEventListener("click", () => {
    let saved = 1;
    try { saved = Number(localStorage.getItem("lafdil-mushaf-last-page")) || 1; } catch (_) {}
    loadPage(saved);
  });
  $("fullscreenBtn").addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) await $("reader").requestFullscreen();
      else await document.exitFullscreen();
    } catch (_) {}
  });
  document.addEventListener("keydown", e => {
    if (!$("pageDialog").hidden) {
      if (e.key === "Escape") closePicker();
      return;
    }
    if (e.key === "ArrowLeft") loadPage(currentPage + 1);
    if (e.key === "ArrowRight") loadPage(currentPage - 1);
  });

  let touchX = 0, touchY = 0;
  $("pageFrame").addEventListener("touchstart", e => {
    touchX = e.changedTouches[0].clientX;
    touchY = e.changedTouches[0].clientY;
  }, {passive:true});
  $("pageFrame").addEventListener("touchend", e => {
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      loadPage(currentPage + (dx < 0 ? 1 : -1));
    }
  }, {passive:true});

  let initial = Number(new URLSearchParams(location.search).get("page"));
  if (!Number.isInteger(initial) || initial < 1 || initial > TOTAL) {
    try { initial = Number(localStorage.getItem("lafdil-mushaf-last-page")) || 1; } catch (_) { initial = 1; }
  }
  loadPage(initial, false);
})();