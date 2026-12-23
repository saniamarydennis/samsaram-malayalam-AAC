/**
 * സംസാരം (Samsaram) — Main Plain JavaScript Controller
 * ----------------------------------------------------
 * Zero frameworks, zero build steps, zero external APIs.
 */

(function () {
  "use strict";

  const HOLD_DURATION_MS = 10000; // 10-second hold to unlock Settings / Edit Mode
  const RING_CIRCUMFERENCE = 2 * Math.PI * 24; // r = 24 -> 150.796

  const state = {
    settings: Object.assign({}, window.AAC_DB.DEFAULT_SETTINGS),
    itemOverrides: new Map(),     // id -> item override or custom item
    categoryOverrides: new Map(), // id -> { id, order, hidden }
    mediaMap: new Map(),          // "photo:<id>" | "audio:<id>" -> Blob
    photoUrls: new Map(),         // itemId -> objectURL (cached & revoked on update)

    activeCategoryId: "quick",
    sentence: [],                 // [{ id, label, emoji, hasPhoto }]
    speakingChipIndex: -1,
    speakingItemId: null,

    editMode: false,
    showHidden: false,
    voiceBannerDismissed: false,

    // Hold-to-unlock state
    holdRafId: null,
    holdStartTime: 0,
    holdCompleted: false,

    // Modal temp states
    draftPhotoBlob: null,
    draftPhotoRemoved: false,
    draftAudioBlob: null,
    draftAudioRemoved: false,
    mediaRecorder: null,
    recordingStream: null,
    recordingChunks: [],
    recordTimerId: null,
    recordStartTime: 0,
    pendingConfirmAction: null,
    pendingImportData: null,

    // PWA install prompt
    deferredInstallPrompt: null,
    toastTimerId: null
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function showToast(message, durationMs = 2800) {
    const toast = $("toast");
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(state.toastTimerId);
    state.toastTimerId = setTimeout(() => {
      toast.hidden = true;
    }, durationMs);
  }

  function getPhotoUrl(itemId) {
    if (state.photoUrls.has(itemId)) {
      return state.photoUrls.get(itemId);
    }
    const blob = state.mediaMap.get("photo:" + itemId);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    state.photoUrls.set(itemId, url);
    return url;
  }

  function revokePhotoUrl(itemId) {
    if (state.photoUrls.has(itemId)) {
      URL.revokeObjectURL(state.photoUrls.get(itemId));
      state.photoUrls.delete(itemId);
    }
  }

  function getAudioBlob(itemId) {
    return state.mediaMap.get("audio:" + itemId) || null;
  }

  function hasAudio(itemId) {
    return state.mediaMap.has("audio:" + itemId);
  }

  // Merge built-in categories with saved overrides (order / hidden)
  function getAllCategories() {
    const base = window.AAC_DATA.categories.map((cat, idx) => {
      const ov = state.categoryOverrides.get(cat.id) || {};
      return {
        id: cat.id,
        label: cat.label,
        englishHint: cat.englishHint,
        emoji: cat.emoji,
        tone: cat.tone,
        isVirtual: Boolean(cat.isVirtual),
        order: typeof ov.order === "number" ? ov.order : idx * 10,
        hidden: Boolean(ov.hidden)
      };
    });
    base.sort((a, b) => a.order - b.order);
    return base;
  }

  // Merge built-in core words with overrides
  function getCoreWords() {
    const list = window.AAC_DATA.coreWords.map((word, idx) => {
      const ov = state.itemOverrides.get(word.id);
      return Object.assign({}, word, {
        order: idx * 10,
        hidden: false,
        isCustom: false
      }, ov || {});
    });
    list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return list;
  }

  // Merge built-in words + custom user words
  function getAllNonCoreWords() {
    const map = new Map();
    window.AAC_DATA.words.forEach((word, idx) => {
      map.set(word.id, Object.assign({}, word, {
        order: idx * 10,
        hidden: false,
        isCustom: false
      }));
    });
    for (const [id, ov] of state.itemOverrides.entries()) {
      if (ov.isCore) continue;
      if (ov.isCustom) {
        map.set(id, Object.assign({
          emoji: "⭐",
          tone: "custom",
          hidden: false,
          order: 10000
        }, ov));
      } else if (map.has(id)) {
        map.set(id, Object.assign({}, map.get(id), ov));
      }
    }
    const result = Array.from(map.values());
    result.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return result;
  }

  function findItemById(id) {
    const core = getCoreWords().find((w) => w.id === id);
    if (core) return core;
    return getAllNonCoreWords().find((w) => w.id === id) || null;
  }

  function getFrequentWords(includeHidden) {
    const stats = (state.settings && state.settings.usageStats && typeof state.settings.usageStats === "object")
      ? state.settings.usageStats
      : {};
    const allWords = getCoreWords().concat(getAllNonCoreWords());
    const scored = [];
    for (const word of allWords) {
      if (!includeHidden && word.hidden) continue;
      const entry = stats[word.id];
      if (entry && entry.count > 0) {
        scored.push(Object.assign({}, word, {
          usageCount: entry.count,
          lastUsed: entry.lastUsed || 0
        }));
      }
    }
    scored.sort((a, b) => {
      if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount;
      return b.lastUsed - a.lastUsed;
    });
    return scored.slice(0, 24);
  }

  async function recordWordUsage(wordId) {
    if (!wordId) return;
    const stats = Object.assign({}, (state.settings && state.settings.usageStats) || {});
    const prev = stats[wordId] || { count: 0, lastUsed: 0 };
    stats[wordId] = {
      count: (Number(prev.count) || 0) + 1,
      lastUsed: Date.now()
    };
    state.settings.usageStats = stats;
    try {
      await window.AAC_DB.saveSetting("usageStats", stats);
    } catch (_err) {
      // Non-fatal if storage temporarily fails
    }
  }

  function getWordsForCategory(categoryId, includeHidden) {
    if (categoryId === "frequent") {
      return getFrequentWords(includeHidden);
    }
    const all = getAllNonCoreWords();
    let filtered;
    if (categoryId === "mywords") {
      filtered = all.filter((w) => w.isCustom);
    } else {
      filtered = all.filter((w) => w.categoryId === categoryId);
    }
    if (!includeHidden) {
      filtered = filtered.filter((w) => !w.hidden);
    }
    filtered.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return filtered;
  }

  // ================= SETTINGS APPLICATION =================
  function applySettingsToDOM() {
    const s = state.settings;
    document.body.classList.remove("grid-large", "grid-regular", "grid-compact");
    document.body.classList.add("grid-" + (s.gridSize || "regular"));

    document.body.classList.remove("text-normal", "text-large", "text-xlarge");
    document.body.classList.add("text-" + (s.textSize || "normal"));

    document.body.classList.toggle("theme-dark", Boolean(s.highContrastDark));

    const coreSection = $("coreWordsSection");
    coreSection.hidden = !s.showCoreRow && !state.editMode;

    // Update theme-color meta for browser chrome
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", s.highContrastDark ? "#0B1117" : "#0F766E");
    }
  }

  // ================= VOICE BANNER & STATUS =================
  function updateVoiceUI() {
    const status = window.AAC_SPEECH.getStatus();
    const banner = $("voiceBanner");
    if (status.hasMalayalamVoice || state.voiceBannerDismissed) {
      banner.hidden = true;
    } else {
      banner.hidden = false;
    }

    const box = $("settingsVoiceStatus");
    if (box) {
      if (status.hasMalayalamVoice) {
        box.className = "voice-status-box is-ok";
        box.textContent = "Ready: " + (status.voiceName || "Malayalam voice") + " (" + (status.voiceLang || "ml-IN") + ")";
      } else if (!status.supported) {
        box.className = "voice-status-box is-missing";
        box.textContent = "Web Speech API is not supported in this browser. Use recorded family voices instead.";
      } else {
        box.className = "voice-status-box is-missing";
        box.textContent = "No Malayalam (ml-IN) voice installed on this device. Recorded voices will still play. We never substitute an English voice.";
      }
    }
  }

  // ================= RENDERING =================
  function renderSentenceBar() {
    const strip = $("sentenceStrip");
    strip.textContent = "";

    if (state.sentence.length === 0) {
      const placeholder = document.createElement("span");
      placeholder.className = "sentence-placeholder";
      placeholder.textContent = "വാക്കുകൾ തിരഞ്ഞെടുക്കൂ… ";
      const hint = document.createElement("span");
      hint.className = "hint-inline";
      hint.textContent = "Tap buttons to build a sentence";
      placeholder.appendChild(hint);
      strip.appendChild(placeholder);
      return;
    }

    state.sentence.forEach((entry, idx) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "sentence-chip" + (state.speakingChipIndex === idx ? " is-speaking" : "");
      chip.title = "Tap to remove this word";
      const photoUrl = getPhotoUrl(entry.id);
      if (photoUrl) {
        const img = document.createElement("img");
        img.src = photoUrl;
        img.alt = "";
        chip.appendChild(img);
      } else if (entry.emoji) {
        const em = document.createElement("span");
        em.textContent = entry.emoji;
        em.setAttribute("aria-hidden", "true");
        chip.appendChild(em);
      }
      const lbl = document.createElement("span");
      lbl.textContent = entry.label;
      chip.appendChild(lbl);

      chip.addEventListener("click", () => {
        state.sentence.splice(idx, 1);
        renderSentenceBar();
      });
      strip.appendChild(chip);
    });

    strip.scrollLeft = strip.scrollWidth;
  }

  function renderCoreWords() {
    const grid = $("coreWordsGrid");
    grid.textContent = "";
    const coreWords = getCoreWords().filter((w) => state.editMode && state.showHidden ? true : !w.hidden);

    coreWords.forEach((word, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "core-btn tone-" + (word.tone || "pronoun");
      if (word.hidden) btn.classList.add("is-hidden-item");
      if (state.speakingItemId === word.id) btn.classList.add("is-speaking");

      if (hasAudio(word.id)) {
        const mic = document.createElement("span");
        mic.className = "tile-audio-mark";
        mic.textContent = "🎙️";
        mic.title = "Recorded voice";
        btn.appendChild(mic);
      }
      if (word.hidden) {
        const hMark = document.createElement("span");
        hMark.className = "tile-hidden-mark";
        hMark.textContent = "Hidden";
        btn.appendChild(hMark);
      }

      const photoUrl = getPhotoUrl(word.id);
      if (photoUrl) {
        const img = document.createElement("img");
        img.className = "tile-photo";
        img.src = photoUrl;
        img.alt = word.label;
        btn.appendChild(img);
      } else {
        const em = document.createElement("span");
        em.className = "tile-emoji";
        em.textContent = word.emoji || "⭐";
        em.setAttribute("aria-hidden", "true");
        btn.appendChild(em);
      }

      const lbl = document.createElement("span");
      lbl.className = "tile-label";
      lbl.textContent = word.label;
      btn.appendChild(lbl);

      if (state.settings.showEnglishHint && word.englishHint) {
        const sub = document.createElement("span");
        sub.className = "tile-english-hint";
        sub.textContent = word.englishHint;
        btn.appendChild(sub);
      }

      if (state.editMode) {
        const controls = buildEditControls(word, index, coreWords, true);
        btn.appendChild(controls);
        btn.addEventListener("click", (e) => {
          if (e.target.closest(".tile-edit-controls")) return;
          openWordModal(word);
        });
      } else {
        btn.addEventListener("click", () => handleWordTap(word));
      }

      grid.appendChild(btn);
    });
  }

  function renderCategoryTabs() {
    const container = $("categoryTabs");
    container.textContent = "";
    const cats = getAllCategories().filter((c) => state.editMode && state.showHidden ? true : !c.hidden);

    const freqBtn = $("btnFrequentWords");
    if (freqBtn) {
      const isFreqActive = state.activeCategoryId === "frequent";
      freqBtn.classList.toggle("is-active", isFreqActive);
      freqBtn.setAttribute("aria-pressed", isFreqActive ? "true" : "false");
    }

    // Ensure active category is visible; fallback to first visible (except virtual 'frequent')
    if (state.activeCategoryId !== "frequent" && !cats.some((c) => c.id === state.activeCategoryId) && cats.length > 0) {
      state.activeCategoryId = cats[0].id;
    }

    cats.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-tab" + (cat.id === state.activeCategoryId ? " is-active" : "");
      if (cat.hidden) btn.style.opacity = "0.5";

      const em = document.createElement("span");
      em.className = "cat-emoji";
      em.textContent = cat.emoji;
      em.setAttribute("aria-hidden", "true");
      btn.appendChild(em);

      const lbl = document.createElement("span");
      lbl.textContent = cat.label;
      btn.appendChild(lbl);

      btn.setAttribute("aria-pressed", cat.id === state.activeCategoryId ? "true" : "false");
      btn.addEventListener("click", () => {
        state.activeCategoryId = cat.id;
        renderCategoryTabs();
        renderWordGrid();
      });
      container.appendChild(btn);
    });
  }

  function buildEditControls(word, index, list, isCore) {
    const wrap = document.createElement("div");
    wrap.className = "tile-edit-controls";

    const btnPrev = document.createElement("button");
    btnPrev.type = "button";
    btnPrev.className = "edit-chip-btn";
    btnPrev.textContent = "←";
    btnPrev.title = "Move earlier";
    btnPrev.disabled = index === 0;
    btnPrev.addEventListener("click", async (e) => {
      e.stopPropagation();
      await moveItem(list, index, -1, isCore);
    });

    const btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "edit-chip-btn";
    btnEdit.textContent = "✎";
    btnEdit.title = "Edit / record voice";
    btnEdit.addEventListener("click", (e) => {
      e.stopPropagation();
      openWordModal(word);
    });

    const btnHide = document.createElement("button");
    btnHide.type = "button";
    btnHide.className = "edit-chip-btn";
    btnHide.textContent = word.hidden ? "👁" : "⊘";
    btnHide.title = word.hidden ? "Show button" : "Hide button";
    btnHide.addEventListener("click", async (e) => {
      e.stopPropagation();
      await toggleWordHidden(word);
    });

    const btnNext = document.createElement("button");
    btnNext.type = "button";
    btnNext.className = "edit-chip-btn";
    btnNext.textContent = "→";
    btnNext.title = "Move later";
    btnNext.disabled = index === list.length - 1;
    btnNext.addEventListener("click", async (e) => {
      e.stopPropagation();
      await moveItem(list, index, 1, isCore);
    });

    if (state.activeCategoryId === "frequent") {
      wrap.append(btnEdit, btnHide);
    } else {
      wrap.append(btnPrev, btnEdit, btnHide, btnNext);
    }
    return wrap;
  }

  function renderWordGrid() {
    const grid = $("wordGrid");
    const emptyState = $("emptyState");
    grid.textContent = "";

    const activeCat = state.activeCategoryId === "frequent"
      ? { id: "frequent", label: "പതിവായി ഉപയോഗിക്കുന്നവ", englishHint: "Frequently Used", tone: "phrase" }
      : getAllCategories().find((c) => c.id === state.activeCategoryId);
    const titleEl = $("activeCategoryTitle");
    if (activeCat) {
      titleEl.textContent = activeCat.label + (state.settings.showEnglishHint ? " · " + activeCat.englishHint : "");
    }

    const words = getWordsForCategory(state.activeCategoryId, state.editMode && state.showHidden);
    $("activeCategoryCount").textContent = words.length + (words.length === 1 ? " word" : " words");

    if (words.length === 0) {
      emptyState.hidden = false;
      const btnEmptyAdd = $("btnEmptyAddWord");
      const btnEmptyQuick = $("btnEmptyGoQuick");
      if (state.activeCategoryId === "frequent") {
        $("emptyStateMl").textContent = "പതിവായി ഉപയോഗിക്കുന്ന വാക്കുകൾ ഇവിടെ കാണാം";
        $("emptyStateEn").textContent = "Words you tap most often will appear here automatically for quick access.";
        btnEmptyAdd.hidden = true;
        btnEmptyQuick.hidden = false;
      } else if (state.activeCategoryId === "mywords") {
        $("emptyStateMl").textContent = "നിങ്ങളുടെ വാക്കുകൾ ഇതുവരെ ചേർത്തിട്ടില്ല";
        $("emptyStateEn").textContent = "Tap \"+ My Words\" to add custom Malayalam words with photos and voice.";
        btnEmptyAdd.hidden = false;
        btnEmptyQuick.hidden = true;
      } else {
        $("emptyStateMl").textContent = "ഇവിടെ കാണിക്കാൻ വാക്കുകളില്ല";
        $("emptyStateEn").textContent = "All words here may be hidden, or you can add a new word to this category.";
        btnEmptyAdd.hidden = false;
        btnEmptyQuick.hidden = true;
      }
      return;
    }

    emptyState.hidden = true;
    words.forEach((word, index) => {
      const card = document.createElement("div");
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.className = "word-tile tone-" + (word.tone || (activeCat && activeCat.tone) || "custom");
      if (word.hidden) card.classList.add("is-hidden-item");
      if (state.speakingItemId === word.id) card.classList.add("is-speaking");

      if (hasAudio(word.id)) {
        const mic = document.createElement("span");
        mic.className = "tile-audio-mark";
        mic.textContent = "🎙️";
        mic.title = "Custom recorded voice";
        card.appendChild(mic);
      }

      if (word.hidden) {
        const hMark = document.createElement("span");
        hMark.className = "tile-hidden-mark";
        hMark.textContent = "Hidden";
        card.appendChild(hMark);
      } else if (state.activeCategoryId === "frequent" && word.usageCount) {
        const countMark = document.createElement("span");
        countMark.className = "tile-usage-count";
        countMark.textContent = "×" + word.usageCount;
        countMark.title = "Used " + word.usageCount + (word.usageCount === 1 ? " time" : " times");
        card.appendChild(countMark);
      }

      const photoUrl = getPhotoUrl(word.id);
      if (photoUrl) {
        const img = document.createElement("img");
        img.className = "tile-photo";
        img.src = photoUrl;
        img.alt = word.label;
        card.appendChild(img);
      } else {
        const em = document.createElement("span");
        em.className = "tile-emoji";
        em.textContent = word.emoji || "⭐";
        em.setAttribute("aria-hidden", "true");
        card.appendChild(em);
      }

      const lbl = document.createElement("span");
      lbl.className = "tile-label";
      lbl.textContent = word.label;
      card.appendChild(lbl);

      if (state.settings.showEnglishHint && word.englishHint) {
        const sub = document.createElement("span");
        sub.className = "tile-english-hint";
        sub.textContent = word.englishHint;
        card.appendChild(sub);
      }

      if (state.editMode) {
        card.appendChild(buildEditControls(word, index, words, false));
        card.addEventListener("click", (e) => {
          if (e.target.closest(".tile-edit-controls")) return;
          openWordModal(word);
        });
      } else {
        card.addEventListener("click", () => handleWordTap(word));
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleWordTap(word);
          }
        });
      }

      grid.appendChild(card);
    });
  }

  function renderEditModeBar() {
    $("editModeBar").hidden = !state.editMode;
    $("btnToggleHidden").textContent = state.showHidden ? "Hide Hidden" : "Show Hidden";
  }

  function renderAll() {
    applySettingsToDOM();
    renderEditModeBar();
    renderSentenceBar();
    renderCoreWords();
    renderCategoryTabs();
    renderWordGrid();
    updateVoiceUI();
  }

  // ================= WORD INTERACTIONS & SPEECH =================
  async function handleWordTap(word) {
    state.sentence.push({
      id: word.id,
      label: word.label,
      emoji: word.emoji || "⭐"
    });
    renderSentenceBar();
    recordWordUsage(word.id);

    if (!state.settings.autoSpeakOnTap) {
      if (state.activeCategoryId === "frequent") {
        renderWordGrid();
      }
      return;
    }

    state.speakingItemId = word.id;
    renderCoreWords();
    renderWordGrid();

    const result = await window.AAC_SPEECH.speakItem(
      word,
      getAudioBlob(word.id),
      state.settings.speechRate
    );

    state.speakingItemId = null;
    renderCoreWords();
    renderWordGrid();

    if (result.method === "missing_voice") {
      state.voiceBannerDismissed = false;
      updateVoiceUI();
      showToast("No Malayalam voice found. Record a voice for this button or install ml-IN voice.", 3800);
    } else if (result.method === "error") {
      showToast(result.message || "Could not play speech.", 3000);
    }
  }

  async function handleSpeakSentence() {
    if (state.sentence.length === 0) {
      showToast("Tap a word button first to build a sentence.");
      return;
    }
    const snapshot = state.sentence.slice();
    const res = await window.AAC_SPEECH.speakSequence(
      snapshot,
      (id) => getAudioBlob(id),
      state.settings.speechRate,
      (idx) => {
        state.speakingChipIndex = idx;
        renderSentenceBar();
      },
      () => {
        state.speakingChipIndex = -1;
        renderSentenceBar();
      }
    );
    state.speakingChipIndex = -1;
    renderSentenceBar();

    if (res && res.method === "missing_voice") {
      state.voiceBannerDismissed = false;
      updateVoiceUI();
      showToast("Some words need a Malayalam (ml-IN) voice or a recorded family voice.", 4000);
    }
  }

  async function toggleWordHidden(word) {
    const updated = Object.assign({}, word, { hidden: !word.hidden });
    await window.AAC_DB.saveItemOverride(updated);
    state.itemOverrides.set(updated.id, updated);
    renderCoreWords();
    renderWordGrid();
    showToast(updated.hidden ? "Button hidden." : "Button shown.");
  }

  async function moveItem(list, index, delta, isCore) {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const copy = list.slice();
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);

    for (let i = 0; i < copy.length; i += 1) {
      const item = Object.assign({}, copy[i], { order: i * 10, isCore: Boolean(isCore) });
      await window.AAC_DB.saveItemOverride(item);
      state.itemOverrides.set(item.id, item);
    }
    if (isCore) {
      renderCoreWords();
    } else {
      renderWordGrid();
    }
  }

  // ================= 10-SECOND HOLD SETTINGS UNLOCK =================
  function cancelHoldProgress() {
    if (state.holdRafId) {
      cancelAnimationFrame(state.holdRafId);
      state.holdRafId = null;
    }
    const btn = $("btnSettingsHold");
    btn.classList.remove("is-holding");
    $("holdRingProgress").style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    $("settingsHoldIcon").hidden = false;
    $("settingsHoldCountdown").hidden = true;
  }

  function startHoldProgress(e) {
    if (e.button && e.button !== 0) return;
    cancelHoldProgress();
    state.holdCompleted = false;
    state.holdStartTime = performance.now();

    const btn = $("btnSettingsHold");
    btn.classList.add("is-holding");
    $("settingsHoldIcon").hidden = true;
    const countdown = $("settingsHoldCountdown");
    countdown.hidden = false;
    countdown.textContent = "10";

    const progressRing = $("holdRingProgress");

    function tick(now) {
      const elapsed = now - state.holdStartTime;
      const fraction = Math.min(1, elapsed / HOLD_DURATION_MS);
      progressRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - fraction));
      const remaining = Math.max(1, Math.ceil((HOLD_DURATION_MS - elapsed) / 1000));
      countdown.textContent = String(remaining);

      if (elapsed >= HOLD_DURATION_MS) {
        state.holdCompleted = true;
        cancelHoldProgress();
        if (navigator.vibrate) {
          try { navigator.vibrate(40); } catch (_err) { /* ignore */ }
        }
        openSettingsModal();
        return;
      }
      state.holdRafId = requestAnimationFrame(tick);
    }

    state.holdRafId = requestAnimationFrame(tick);
  }

  function endHoldProgress() {
    const wasHolding = Boolean(state.holdRafId);
    const completed = state.holdCompleted;
    cancelHoldProgress();
    if (wasHolding && !completed) {
      showToast("Hold the Settings button for 10 seconds to unlock Edit Mode.");
    }
    state.holdCompleted = false;
  }

  // ================= MODALS UTILITY =================
  function openModal(id) {
    $(id).hidden = false;
  }

  function closeModal(id) {
    if (id === "wordModal") {
      stopRecordingCleanup();
    }
    $(id).hidden = true;
  }

  function askConfirm(title, message, okLabel, onConfirm) {
    $("confirmTitle").textContent = title;
    $("confirmMessage").textContent = message;
    $("btnConfirmOk").textContent = okLabel || "Delete";
    state.pendingConfirmAction = onConfirm;
    openModal("confirmModal");
  }

  // ================= ADD / EDIT WORD MODAL + RECORDER =================
  function populateWordCategorySelect(selectedCatId) {
    const select = $("wordCategoryInput");
    select.textContent = "";
    const cats = getAllCategories().filter((c) => !c.isVirtual);
    cats.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat.id;
      opt.textContent = cat.emoji + " " + cat.label + " (" + cat.englishHint + ")";
      if (cat.id === selectedCatId) opt.selected = true;
      select.appendChild(opt);
    });
  }

  function renderEmojiPicker(selectedEmoji) {
    const grid = $("emojiPickerGrid");
    grid.textContent = "";
    window.AAC_DATA.emojiChoices.forEach((em) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "emoji-option-btn" + (em === selectedEmoji ? " is-selected" : "");
      btn.textContent = em;
      btn.addEventListener("click", () => {
        $("wordEmojiInput").value = em;
        state.draftPhotoBlob = null;
        state.draftPhotoRemoved = true;
        updateVisualPreview();
        renderEmojiPicker(em);
      });
      grid.appendChild(btn);
    });
  }

  function updateVisualPreview() {
    const preview = $("visualPreview");
    preview.textContent = "";
    const existingId = $("wordIdInput").value;
    const removeBtn = $("btnRemovePhoto");

    if (state.draftPhotoBlob) {
      const img = document.createElement("img");
      const tempUrl = URL.createObjectURL(state.draftPhotoBlob);
      img.onload = () => URL.revokeObjectURL(tempUrl);
      img.src = tempUrl;
      img.alt = "Selected photo preview";
      preview.appendChild(img);
      removeBtn.hidden = false;
      return;
    }

    if (existingId && !state.draftPhotoRemoved && getPhotoUrl(existingId)) {
      const img = document.createElement("img");
      img.src = getPhotoUrl(existingId);
      img.alt = "Current photo";
      preview.appendChild(img);
      removeBtn.hidden = false;
      return;
    }

    preview.textContent = $("wordEmojiInput").value.trim() || "⭐";
    removeBtn.hidden = true;
  }

  function updateRecorderUI() {
    const existingId = $("wordIdInput").value;
    const hasExistingAudio = Boolean(existingId && hasAudio(existingId) && !state.draftAudioRemoved);
    const hasAnyAudio = Boolean(state.draftAudioBlob || hasExistingAudio);
    $("btnPlayRecording").hidden = !hasAnyAudio;
    $("btnDeleteRecording").hidden = !hasAnyAudio;

    if (state.draftAudioBlob) {
      $("recorderStatus").textContent = "New voice recording ready. Save to keep it.";
    } else if (hasExistingAudio) {
      $("recorderStatus").textContent = "Saved family voice recording attached.";
    } else {
      $("recorderStatus").textContent = "No voice recording yet.";
    }
  }

  function openWordModal(existingWord) {
    stopRecordingCleanup();
    state.draftPhotoBlob = null;
    state.draftPhotoRemoved = false;
    state.draftAudioBlob = null;
    state.draftAudioRemoved = false;
    $("wordFormError").hidden = true;
    $("recordTimer").textContent = "";
    $("wordPhotoInput").value = "";

    const isEditing = Boolean(existingWord);
    const isCore = Boolean(isEditing && existingWord.isCore);
    const isCustom = !isEditing || Boolean(existingWord.isCustom);

    $("wordModalTitle").textContent = isEditing
      ? "വാക്ക് എഡിറ്റ് ചെയ്യുക / Edit Word"
      : "പുതിയ വാക്ക് ചേർക്കുക / Add My Word";
    $("wordIdInput").value = isEditing ? existingWord.id : "";
    $("wordIsCoreInput").value = isCore ? "true" : "false";
    $("wordLabelInput").value = isEditing ? existingWord.label : "";
    $("wordEnglishInput").value = isEditing ? (existingWord.englishHint || "") : "";
    $("wordEmojiInput").value = isEditing ? (existingWord.emoji || "⭐") : "⭐";
    $("wordHiddenInput").checked = isEditing ? Boolean(existingWord.hidden) : false;

    const defaultCat = (state.activeCategoryId && state.activeCategoryId !== "mywords")
      ? state.activeCategoryId
      : "food";
    populateWordCategorySelect(isEditing && !isCore ? existingWord.categoryId : defaultCat);
    $("wordCategoryInput").disabled = isCore;

    $("wordVisibilityRow").hidden = !isEditing;
    $("btnWordDeleteTrigger").hidden = !(isEditing && isCustom);
    $("btnWordResetBuiltin").hidden = !(isEditing && !isCustom);

    renderEmojiPicker($("wordEmojiInput").value);
    updateVisualPreview();
    updateRecorderUI();
    openModal("wordModal");
    setTimeout(() => $("wordLabelInput").focus(), 50);
  }

  function stopRecordingCleanup() {
    clearInterval(state.recordTimerId);
    state.recordTimerId = null;
    if (state.mediaRecorder && state.mediaRecorder.state !== "inactive") {
      try { state.mediaRecorder.stop(); } catch (_err) { /* ignore */ }
    }
    state.mediaRecorder = null;
    if (state.recordingStream) {
      state.recordingStream.getTracks().forEach((t) => t.stop());
      state.recordingStream = null;
    }
    const btn = $("btnRecordToggle");
    if (btn) {
      btn.classList.remove("is-recording");
      btn.textContent = "● Record Voice";
    }
  }

  async function toggleVoiceRecording() {
    const btn = $("btnRecordToggle");
    if (state.mediaRecorder && state.mediaRecorder.state === "recording") {
      stopRecordingCleanup();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
      $("recorderStatus").textContent = "Voice recording is not supported on this browser.";
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.recordingStream = stream;
      state.recordingChunks = [];
      const mimeType = window.AAC_SPEECH.pickRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      state.mediaRecorder = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          state.recordingChunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        clearInterval(state.recordTimerId);
        state.recordTimerId = null;
        const type = recorder.mimeType || mimeType || "audio/webm";
        if (state.recordingChunks.length > 0) {
          state.draftAudioBlob = new Blob(state.recordingChunks, { type });
          state.draftAudioRemoved = false;
        }
        if (state.recordingStream) {
          state.recordingStream.getTracks().forEach((t) => t.stop());
          state.recordingStream = null;
        }
        btn.classList.remove("is-recording");
        btn.textContent = "● Record Voice";
        updateRecorderUI();
      };

      recorder.start();
      state.recordStartTime = Date.now();
      btn.classList.add("is-recording");
      btn.textContent = "■ Stop Recording";
      $("recorderStatus").textContent = "Recording… speak the Malayalam word clearly.";
      $("recordTimer").textContent = "0:00";

      state.recordTimerId = setInterval(() => {
        const secs = Math.floor((Date.now() - state.recordStartTime) / 1000);
        const mins = Math.floor(secs / 60);
        const rem = String(secs % 60).padStart(2, "0");
        $("recordTimer").textContent = mins + ":" + rem;
        if (secs >= 30) {
          stopRecordingCleanup();
        }
      }, 250);
    } catch (_err) {
      $("recorderStatus").textContent = "Microphone access denied. Allow microphone permission to record.";
    }
  }

  async function handleWordFormSubmit(e) {
    e.preventDefault();
    stopRecordingCleanup();
    const label = $("wordLabelInput").value.trim();
    const errorBox = $("wordFormError");

    if (!label) {
      errorBox.textContent = "Please type a Malayalam word or phrase.";
      errorBox.hidden = false;
      $("wordLabelInput").focus();
      return;
    }
    errorBox.hidden = true;

    const existingId = $("wordIdInput").value;
    const isCore = $("wordIsCoreInput").value === "true";
    const isEditing = Boolean(existingId);
    const id = existingId || ("custom_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6));
    const existingObj = isEditing ? findItemById(existingId) : null;

    const categoryId = isCore ? "core" : $("wordCategoryInput").value;
    const activeCat = getAllCategories().find((c) => c.id === categoryId);
    const record = {
      id,
      label,
      englishHint: $("wordEnglishInput").value.trim(),
      emoji: $("wordEmojiInput").value.trim() || "⭐",
      categoryId,
      tone: existingObj ? existingObj.tone : ((activeCat && activeCat.tone) || "custom"),
      isCore,
      isCustom: existingObj ? Boolean(existingObj.isCustom) : true,
      hidden: isEditing ? $("wordHiddenInput").checked : false,
      order: existingObj && typeof existingObj.order === "number" ? existingObj.order : Date.now()
    };

    try {
      await window.AAC_DB.saveItemOverride(record);
      state.itemOverrides.set(id, record);

      if (state.draftPhotoBlob) {
        await window.AAC_DB.saveMedia("photo:" + id, "photo", state.draftPhotoBlob, state.draftPhotoBlob.type);
        state.mediaMap.set("photo:" + id, state.draftPhotoBlob);
        revokePhotoUrl(id);
      } else if (state.draftPhotoRemoved) {
        await window.AAC_DB.deleteMedia("photo:" + id);
        state.mediaMap.delete("photo:" + id);
        revokePhotoUrl(id);
      }

      if (state.draftAudioBlob) {
        await window.AAC_DB.saveMedia("audio:" + id, "audio", state.draftAudioBlob, state.draftAudioBlob.type);
        state.mediaMap.set("audio:" + id, state.draftAudioBlob);
      } else if (state.draftAudioRemoved) {
        await window.AAC_DB.deleteMedia("audio:" + id);
        state.mediaMap.delete("audio:" + id);
      }

      closeModal("wordModal");
      if (!isEditing && record.isCustom && state.activeCategoryId !== "mywords") {
        state.activeCategoryId = record.categoryId;
      }
      renderAll();
      showToast(isEditing ? "Word updated." : "Word saved to " + (activeCat ? activeCat.label : "My Words") + " and My Words.");
    } catch (err) {
      errorBox.textContent = err && err.message ? err.message : "Could not save word on this device.";
      errorBox.hidden = false;
    }
  }

  // ================= SETTINGS & CATEGORIES =================
  function openSettingsModal() {
    const s = state.settings;
    $("settingGridSize").value = s.gridSize || "regular";
    $("settingTextSize").value = s.textSize || "normal";
    $("settingSpeechRate").value = String(s.speechRate ?? 0.9);
    $("speechRateValue").textContent = Number(s.speechRate ?? 0.9).toFixed(1) + "x";
    $("settingHighContrastDark").checked = Boolean(s.highContrastDark);
    $("settingShowEnglishHint").checked = Boolean(s.showEnglishHint);
    $("settingAutoSpeak").checked = Boolean(s.autoSpeakOnTap);
    $("settingShowCoreRow").checked = Boolean(s.showCoreRow);
    $("backupStatus").textContent = "";
    const zipRow = $("githubZipRow");
    if (zipRow) {
      zipRow.hidden = true;
      fetch("./samsaram-malayalam-aac.zip", { method: "HEAD" })
        .then((res) => {
          const ct = String(res.headers.get("content-type") || "").toLowerCase();
          if (res.ok && (ct.includes("zip") || ct.includes("octet-stream"))) {
            zipRow.hidden = false;
          }
        })
        .catch(() => { /* Keep hidden if unavailable or offline */ });
    }
    updateVoiceUI();
    openModal("settingsModal");
  }

  function detectDevicePlatform() {
    const ua = String(navigator.userAgent || "").toLowerCase();
    if (/iphone|ipad|ipod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
      return { id: "ios", label: "iPhone / iPad" };
    }
    if (/cros/.test(ua)) {
      return { id: "chromebook", label: "Chromebook" };
    }
    if (/android/.test(ua)) {
      return { id: "android", label: "Android" };
    }
    if (/win/.test(ua)) {
      return { id: "windows", label: "Windows" };
    }
    if (/mac/.test(ua)) {
      return { id: "mac", label: "Mac" };
    }
    return { id: "windows", label: "your device" };
  }

  function selectGuideTab(tabId) {
    document.querySelectorAll("[data-guide-tab]").forEach((btn) => {
      const active = btn.getAttribute("data-guide-tab") === tabId;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll("[data-guide-panel]").forEach((panel) => {
      panel.hidden = panel.getAttribute("data-guide-panel") !== tabId;
    });
  }

  function openVoiceGuideModal() {
    const detected = detectDevicePlatform();
    $("voiceGuideDetectedNote").textContent =
      "We detected " + detected.label + ". Follow these steps to install a Malayalam (ml-IN) voice, or switch tabs for another device.";
    selectGuideTab(detected.id);
    openModal("voiceGuideModal");
  }

  async function updateSetting(key, value) {
    state.settings[key] = value;
    await window.AAC_DB.saveSetting(key, value);
    applySettingsToDOM();
    renderCoreWords();
    renderWordGrid();
  }

  function renderCategoryManager() {
    const list = $("categoriesManagerList");
    list.textContent = "";
    const cats = getAllCategories();

    cats.forEach((cat, idx) => {
      const row = document.createElement("div");
      row.className = "cat-manager-row";

      const info = document.createElement("div");
      info.className = "cat-manager-info";
      info.textContent = cat.emoji + " " + cat.label + " (" + cat.englishHint + ")" + (cat.hidden ? " — Hidden" : "");
      if (cat.hidden) info.style.opacity = "0.55";

      const btns = document.createElement("div");
      btns.className = "cat-manager-btns";

      const up = document.createElement("button");
      up.type = "button";
      up.className = "edit-chip-btn";
      up.textContent = "↑";
      up.disabled = idx === 0;
      up.addEventListener("click", async () => {
        await moveCategory(cats, idx, -1);
      });

      const down = document.createElement("button");
      down.type = "button";
      down.className = "edit-chip-btn";
      down.textContent = "↓";
      down.disabled = idx === cats.length - 1;
      down.addEventListener("click", async () => {
        await moveCategory(cats, idx, 1);
      });

      const vis = document.createElement("button");
      vis.type = "button";
      vis.className = "edit-chip-btn";
      vis.textContent = cat.hidden ? "Show" : "Hide";
      vis.addEventListener("click", async () => {
        const next = { id: cat.id, order: cat.order, hidden: !cat.hidden };
        await window.AAC_DB.saveCategoryOverride(next);
        state.categoryOverrides.set(cat.id, next);
        renderCategoryManager();
        renderCategoryTabs();
        renderWordGrid();
      });

      btns.append(up, down, vis);
      row.append(info, btns);
      list.appendChild(row);
    });
  }

  async function moveCategory(cats, idx, delta) {
    const target = idx + delta;
    if (target < 0 || target >= cats.length) return;
    const copy = cats.slice();
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    for (let i = 0; i < copy.length; i += 1) {
      const ov = { id: copy[i].id, order: i * 10, hidden: Boolean(copy[i].hidden) };
      await window.AAC_DB.saveCategoryOverride(ov);
      state.categoryOverrides.set(ov.id, ov);
    }
    renderCategoryManager();
    renderCategoryTabs();
  }

  // ================= BACKUP EXPORT / IMPORT =================
  async function handleExportBackup() {
    try {
      $("backupStatus").textContent = "Preparing backup file…";
      const backup = await window.AAC_DB.exportBackup();
      const json = JSON.stringify(backup);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const dateStr = new Date().toISOString().slice(0, 10);
      const a = document.createElement("a");
      a.href = url;
      a.download = "samsaram-malayalam-aac-backup-" + dateStr + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      $("backupStatus").textContent = "Backup exported (" + backup.items.length + " saved words/edits, " + backup.media.length + " media files).";
      showToast("Backup file downloaded.");
    } catch (err) {
      $("backupStatus").textContent = "Export failed: " + (err && err.message ? err.message : "Unknown error");
    }
  }

  async function handleImportFileSelected(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const info = window.AAC_DB.validateBackup(parsed);
      state.pendingImportData = parsed;
      $("importSummary").textContent =
        "Backup contains " + info.customWordsCount + " custom words, " +
        info.itemsCount + " total word records, " +
        info.photosCount + " photos, and " +
        info.audioCount + " voice recordings.";
      openModal("importModal");
    } catch (err) {
      $("backupStatus").textContent = "Invalid backup file: " + (err && err.message ? err.message : "Cannot read JSON");
      showToast("Could not read backup file.");
    }
  }

  // ================= PWA INSTALL & OFFLINE =================
  function setupPWA() {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // Silent in environments without SW support
      });
    }

    if (!isStandalone && isIOS) {
      $("installStrip").hidden = false;
      $("btnInstallApp").onclick = () => openModal("iosInstallModal");
    }

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      if (!isStandalone) {
        $("installStrip").hidden = false;
      }
    });

    window.addEventListener("appinstalled", () => {
      state.deferredInstallPrompt = null;
      $("installStrip").hidden = true;
      showToast("സംസാരം installed for offline use.");
    });

    $("btnInstallApp").addEventListener("click", async () => {
      if (state.deferredInstallPrompt) {
        state.deferredInstallPrompt.prompt();
        const choice = await state.deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === "accepted") {
          $("installStrip").hidden = true;
        }
        state.deferredInstallPrompt = null;
      } else if (isIOS) {
        openModal("iosInstallModal");
      }
    });

    const updateOnline = () => {
      $("offlineIndicator").hidden = navigator.onLine;
    };
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    updateOnline();
  }

  // ================= EVENT WIRING =================
  function bindEvents() {
    // Sentence bar controls
    $("btnSpeak").addEventListener("click", handleSpeakSentence);
    $("btnDeleteLast").addEventListener("click", () => {
      window.AAC_SPEECH.stopAll();
      state.sentence.pop();
      renderSentenceBar();
    });
    $("btnClear").addEventListener("click", () => {
      window.AAC_SPEECH.stopAll();
      state.sentence = [];
      state.speakingChipIndex = -1;
      renderSentenceBar();
    });

    // 10-second hold Settings button
    const holdBtn = $("btnSettingsHold");
    holdBtn.addEventListener("pointerdown", startHoldProgress);
    holdBtn.addEventListener("pointerup", endHoldProgress);
    holdBtn.addEventListener("pointerleave", cancelHoldProgress);
    holdBtn.addEventListener("pointercancel", cancelHoldProgress);
    holdBtn.addEventListener("contextmenu", (e) => e.preventDefault());

    // Edit Mode bar buttons
    $("btnManageCategories").addEventListener("click", () => {
      renderCategoryManager();
      openModal("categoriesModal");
    });
    $("btnToggleHidden").addEventListener("click", () => {
      state.showHidden = !state.showHidden;
      renderEditModeBar();
      renderCoreWords();
      renderCategoryTabs();
      renderWordGrid();
    });
    $("btnOpenSettingsFromEdit").addEventListener("click", openSettingsModal);
    $("btnExitEditMode").addEventListener("click", () => {
      state.editMode = false;
      state.showHidden = false;
      renderAll();
      showToast("Edit Mode locked.");
    });

    // Voice banner buttons
    $("btnOpenVoiceGuide").addEventListener("click", openVoiceGuideModal);
    $("btnRecheckVoice").addEventListener("click", () => {
      window.AAC_SPEECH.refreshVoices();
      const s = window.AAC_SPEECH.getStatus();
      updateVoiceUI();
      showToast(s.hasMalayalamVoice ? "Malayalam voice found: " + s.voiceName : "Still no ml-IN voice on this device.");
    });
    $("btnDismissVoiceBanner").addEventListener("click", () => {
      state.voiceBannerDismissed = true;
      updateVoiceUI();
    });

    // Voice setup guide tabs & recheck
    document.querySelectorAll("[data-guide-tab]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => selectGuideTab(tabBtn.getAttribute("data-guide-tab")));
    });
    $("btnGuideRecheckVoice").addEventListener("click", () => {
      window.AAC_SPEECH.refreshVoices();
      const s = window.AAC_SPEECH.getStatus();
      updateVoiceUI();
      if (s.hasMalayalamVoice) {
        closeModal("voiceGuideModal");
        showToast("Malayalam voice ready: " + s.voiceName, 3500);
      } else {
        showToast("Still no ml-IN voice detected. Try restarting your browser after installing.", 3800);
      }
    });

    // Frequently Used button
    $("btnFrequentWords").addEventListener("click", () => {
      state.activeCategoryId = "frequent";
      renderCategoryTabs();
      renderWordGrid();
    });
    $("btnEmptyGoQuick").addEventListener("click", () => {
      state.activeCategoryId = "quick";
      renderCategoryTabs();
      renderWordGrid();
    });

    // "+ My Words" buttons
    $("btnAddMyWord").addEventListener("click", () => openWordModal(null));
    $("btnEmptyAddWord").addEventListener("click", () => openWordModal(null));

    // Modal close buttons & backdrop clicks
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          closeModal(backdrop.id);
        }
      });
    });

    // Word form
    $("wordForm").addEventListener("submit", handleWordFormSubmit);
    $("wordEmojiInput").addEventListener("input", () => {
      state.draftPhotoBlob = null;
      updateVisualPreview();
      renderEmojiPicker($("wordEmojiInput").value.trim());
    });
    $("wordPhotoInput").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const compressed = await window.AAC_DB.compressImage(file);
        state.draftPhotoBlob = compressed;
        state.draftPhotoRemoved = false;
        updateVisualPreview();
      } catch (err) {
        $("wordFormError").textContent = err && err.message ? err.message : "Could not load photo.";
        $("wordFormError").hidden = false;
      }
    });
    $("btnRemovePhoto").addEventListener("click", () => {
      state.draftPhotoBlob = null;
      state.draftPhotoRemoved = true;
      $("wordPhotoInput").value = "";
      updateVisualPreview();
    });

    // Voice recorder buttons
    $("btnRecordToggle").addEventListener("click", toggleVoiceRecording);
    $("btnPlayRecording").addEventListener("click", async () => {
      const existingId = $("wordIdInput").value;
      const blob = state.draftAudioBlob || (existingId && !state.draftAudioRemoved ? getAudioBlob(existingId) : null);
      if (blob) {
        try {
          await window.AAC_SPEECH.playBlob(blob, state.settings.speechRate);
        } catch (_err) {
          showToast("Could not play recording.");
        }
      }
    });
    $("btnDeleteRecording").addEventListener("click", () => {
      state.draftAudioBlob = null;
      state.draftAudioRemoved = true;
      updateRecorderUI();
    });

    // Delete word confirmation trigger
    $("btnWordDeleteTrigger").addEventListener("click", () => {
      const id = $("wordIdInput").value;
      const word = findItemById(id);
      if (!word) return;
      askConfirm(
        "വാക്ക് മായ്ക്കണോ? / Delete Word?",
        "Delete \"" + word.label + "\" and its photo/voice recording from this device?",
        "Delete",
        async () => {
          await window.AAC_DB.deleteWordAndMedia(id);
          state.itemOverrides.delete(id);
          state.mediaMap.delete("photo:" + id);
          state.mediaMap.delete("audio:" + id);
          revokePhotoUrl(id);
          state.sentence = state.sentence.filter((s) => s.id !== id);
          closeModal("wordModal");
          renderAll();
          showToast("Word deleted.");
        }
      );
    });

    // Reset single built-in word override
    $("btnWordResetBuiltin").addEventListener("click", async () => {
      const id = $("wordIdInput").value;
      if (!id) return;
      await window.AAC_DB.deleteWordAndMedia(id);
      state.itemOverrides.delete(id);
      state.mediaMap.delete("photo:" + id);
      state.mediaMap.delete("audio:" + id);
      revokePhotoUrl(id);
      closeModal("wordModal");
      renderAll();
      showToast("Restored default word.");
    });

    // Confirm modal OK
    $("btnConfirmOk").addEventListener("click", async () => {
      const action = state.pendingConfirmAction;
      state.pendingConfirmAction = null;
      closeModal("confirmModal");
      if (typeof action === "function") {
        await action();
      }
    });

    // Settings modal controls
    $("btnEnterEditMode").addEventListener("click", () => {
      state.editMode = true;
      closeModal("settingsModal");
      renderAll();
      showToast("Edit Mode enabled. Tap any button to edit, hide, move, or record voice.");
    });
    $("btnSettingsManageCats").addEventListener("click", () => {
      renderCategoryManager();
      openModal("categoriesModal");
    });

    $("settingGridSize").addEventListener("change", (e) => updateSetting("gridSize", e.target.value));
    $("settingTextSize").addEventListener("change", (e) => updateSetting("textSize", e.target.value));
    $("settingSpeechRate").addEventListener("input", (e) => {
      const val = Number(e.target.value);
      $("speechRateValue").textContent = val.toFixed(1) + "x";
      updateSetting("speechRate", val);
    });
    $("settingHighContrastDark").addEventListener("change", (e) => updateSetting("highContrastDark", e.target.checked));
    $("settingShowEnglishHint").addEventListener("change", (e) => updateSetting("showEnglishHint", e.target.checked));
    $("settingAutoSpeak").addEventListener("change", (e) => updateSetting("autoSpeakOnTap", e.target.checked));
    $("settingShowCoreRow").addEventListener("change", (e) => updateSetting("showCoreRow", e.target.checked));

    $("btnTestMlVoice").addEventListener("click", async () => {
      const res = await window.AAC_SPEECH.speakItem(
        { id: "_test_", label: "നമസ്കാരം, എനിക്ക് സഹായം വേണം" },
        null,
        state.settings.speechRate
      );
      if (res.method === "missing_voice") {
        showToast("No Malayalam (ml-IN) voice installed. Record custom voices in Edit Mode.", 3800);
      } else if (res.method === "tts") {
        showToast("Playing Malayalam test phrase.");
      }
    });
    $("btnSettingsVoiceGuide").addEventListener("click", openVoiceGuideModal);
    $("btnSettingsRefreshVoice").addEventListener("click", () => {
      window.AAC_SPEECH.refreshVoices();
      updateVoiceUI();
    });

    $("btnExportBackup").addEventListener("click", handleExportBackup);
    $("importBackupInput").addEventListener("change", handleImportFileSelected);
    $("btnConfirmImport").addEventListener("click", async () => {
      if (!state.pendingImportData) return;
      const mode = $("importModeSelect").value;
      try {
        await window.AAC_DB.importBackup(state.pendingImportData, mode);
        state.pendingImportData = null;
        closeModal("importModal");
        await hydrateFromDB();
        renderAll();
        showToast("Backup imported successfully.");
      } catch (err) {
        showToast("Import failed: " + (err && err.message ? err.message : "Error"));
      }
    });

    $("btnClearFrequent").addEventListener("click", () => {
      askConfirm(
        "Clear Frequently Used?",
        "This resets only the tap counts used for the Frequently Used list. Your words, photos, and recordings stay safe.",
        "Clear Counts",
        async () => {
          state.settings.usageStats = {};
          await window.AAC_DB.saveSetting("usageStats", {});
          renderWordGrid();
          showToast("Frequently used history cleared.");
        }
      );
    });

    $("btnResetBoard").addEventListener("click", () => {
      askConfirm(
        "Reset Everything?",
        "This will erase all custom words, edits, photos, voice recordings, and settings on this device. Export a backup first if you want to keep them.",
        "Reset All",
        async () => {
          await window.AAC_DB.resetAllOverrides();
          state.photoUrls.forEach((url) => URL.revokeObjectURL(url));
          state.photoUrls.clear();
          state.itemOverrides.clear();
          state.categoryOverrides.clear();
          state.mediaMap.clear();
          state.settings = Object.assign({}, window.AAC_DB.DEFAULT_SETTINGS);
          state.sentence = [];
          state.editMode = false;
          state.showHidden = false;
          closeModal("settingsModal");
          renderAll();
          showToast("Board reset to defaults.");
        }
      );
    });

    // Keyboard Escape closes top open modal
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const openModals = ["iosInstallModal", "voiceGuideModal", "importModal", "confirmModal", "categoriesModal", "settingsModal", "wordModal"];
        for (const id of openModals) {
          if (!$(id).hidden) {
            closeModal(id);
            break;
          }
        }
      }
    });

    window.AAC_SPEECH.onStatusChange(updateVoiceUI);
  }

  // ================= BOOTSTRAP =================
  async function hydrateFromDB() {
    const loaded = await window.AAC_DB.loadAllState();
    state.settings = loaded.settings;
    state.itemOverrides = new Map();
    loaded.items.forEach((item) => state.itemOverrides.set(item.id, item));
    state.categoryOverrides = new Map();
    loaded.categories.forEach((cat) => state.categoryOverrides.set(cat.id, cat));
    state.photoUrls.forEach((url) => URL.revokeObjectURL(url));
    state.photoUrls.clear();
    state.mediaMap = new Map();
    loaded.media.forEach((m) => {
      if (m && m.id && m.blob) {
        state.mediaMap.set(m.id, m.blob);
      }
    });
  }

  async function init() {
    bindEvents();
    setupPWA();
    try {
      await hydrateFromDB();
    } catch (err) {
      showToast("Local storage unavailable: " + (err && err.message ? err.message : "Changes may not persist."), 4500);
    }
    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
