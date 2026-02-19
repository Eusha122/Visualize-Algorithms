(() => {
  const modeEl = document.getElementById("mode");
  const navMoreBtn = document.getElementById("navMore");

  const controls = {
    path: document.getElementById("controls_path"),
    sort: document.getElementById("controls_sort"),
  };

  const stages = {
    path: document.getElementById("stage_path"),
    sort: document.getElementById("stage_sort"),
  };

  const modeCards = Array.from(document.querySelectorAll(".modeCard"));

  function stopAll() {
    try {
      window.VA_Sound && window.VA_Sound.stop();
    } catch {}
    try {
      window.PathApp && window.PathApp.stop();
    } catch {}
    try {
      window.SortApp && window.SortApp.stop();
    } catch {}
  }

  function setMode(mode) {
    stopAll();

    for (const k of Object.keys(controls)) {
      if (!controls[k]) continue;
      controls[k].classList.toggle("hidden", k !== mode);
    }
    for (const k of Object.keys(stages)) {
      if (!stages[k]) continue;
      stages[k].classList.toggle("hidden", k !== mode);
    }

    for (const card of modeCards) {
      const m = card.getAttribute("data-mode");
      card.classList.toggle("hidden", m !== mode);
    }

    // Keep mobile header compact when switching modes.
    document.body.classList.remove("nav-expanded");
    if (navMoreBtn) navMoreBtn.textContent = "More";
  }

  function toggleNavMore() {
    const expanded = document.body.classList.toggle("nav-expanded");
    if (navMoreBtn) navMoreBtn.textContent = expanded ? "Less" : "More";
  }

  modeEl.addEventListener("change", () => setMode(String(modeEl.value)));
  if (navMoreBtn) navMoreBtn.addEventListener("click", () => toggleNavMore());
  setMode(String(modeEl.value || "path"));
})();
