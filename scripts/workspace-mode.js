/*
 * Material You New Tab
 * Copyright (c) 2024-2026 Prem, 2023-2025 XengShi
 * Licensed under the GNU General Public License v3.0 (GPL-3.0)
 * You should have received a copy of the GNU General Public License along with this program.
 * If not, see <https://www.gnu.org/licenses/>.
 */

// -------------------- Workspace Mode (Work / Chill) & Focus Timer --------------------
(function () {
    const MODE_KEY = "workspaceMode";
    const DEFAULT_MODE = "chill";

    // Keys that are stored independently for Work Mode vs Chill Mode
    // (Shared user data like todoList, shortcuts, AI tools, and language are intentionally excluded)
    const MODE_SETTING_KEYS = [
        "preferredTheme",
        "selectedTheme",
        "customThemeColor",
        "LoadingScreenColor",
        "accentLightTintColor",
        "bgOpacity",
        "hideClockVisible",
        "clocktype",
        "digitalCheckboxState",
        "hourcheckboxState",
        "hourformat",
        "greetingEnabled",
        "timeformatField",
        "greetingField",
        "userTextCheckboxState",
        "userText",
        "shortcutsCheckboxState",
        "shortcutsDisplayStatus",
        "shortcutEditField",
        "adaptiveIconToggle",
        "adaptiveIconField",
        "mostVisitedCheckboxState",
        "mostVisitedCount",
        "aiToolsCheckboxState",
        "aiToolsDisplayStatus",
        "googleAppsCheckboxState",
        "googleAppsDisplayStatus",
        "microsoftAppsCheckboxState",
        "microsoftAppsDisplayStatus",
        "bookmarksCheckboxState",
        "bookmarksDisplayStatus",
        "todoListCheckboxState",
        "todoListDisplayStatus",
        "hideWeatherCheckboxState",
        "hideWeatherCard",
        "minMaxTempCheckboxState",
        "fahrenheitCheckboxState",
        "micIconVisible",
        "aiModeIconVisible",
        "showShortcutSwitch",
        "dailyQuoteEnabled"
    ];

    function getSnapshotKey(mode) {
        return mode === "work" ? "workModeSettingsSnapshot" : "chillModeSettingsSnapshot";
    }

    function captureModeSettings() {
        const snapshot = {};
        MODE_SETTING_KEYS.forEach(key => {
            const val = localStorage.getItem(key);
            if (val !== null) {
                snapshot[key] = val;
            }
        });
        return snapshot;
    }

    function saveModeSnapshot(mode) {
        localStorage.setItem(getSnapshotKey(mode), JSON.stringify(captureModeSettings()));
    }

    function restoreModeSnapshot(mode) {
        const raw = localStorage.getItem(getSnapshotKey(mode));
        if (!raw) {
            if (mode === "work") {
                // Sensible initial defaults for Work Mode on first activation
                localStorage.setItem("clocktype", "digital");
                localStorage.setItem("digitalCheckboxState", "checked");
                localStorage.setItem("timeformatField", "active");
                localStorage.setItem("greetingField", "active");
            }
            return;
        }
        try {
            const snapshot = JSON.parse(raw);
            MODE_SETTING_KEYS.forEach(key => {
                if (Object.prototype.hasOwnProperty.call(snapshot, key) && typeof snapshot[key] === "string") {
                    localStorage.setItem(key, snapshot[key]);
                } else {
                    localStorage.removeItem(key);
                }
            });
        } catch {
            // Ignore malformed snapshot
        }
    }

    function getWorkspaceMode() {
        return localStorage.getItem(MODE_KEY) === "work" ? "work" : DEFAULT_MODE;
    }

    function applyWorkspaceMode(mode, { emit = true, switchSettings = false } = {}) {
        const previousMode = getWorkspaceMode();
        const normalized = mode === "work" ? "work" : "chill";

        if (switchSettings && previousMode !== normalized) {
            saveModeSnapshot(previousMode);
            restoreModeSnapshot(normalized);
            localStorage.setItem(MODE_KEY, normalized);
            location.reload();
            return;
        }

        localStorage.setItem(MODE_KEY, normalized);
        document.documentElement.setAttribute("data-mode", normalized);
        if (document.body) {
            document.body.setAttribute("data-mode", normalized);
        }

        const segment = document.getElementById("modeSegment");
        if (segment) {
            segment.setAttribute("data-active", normalized);
            segment.querySelectorAll(".modeSegBtn").forEach(btn => {
                const isActive = btn.dataset.mode === normalized;
                btn.setAttribute("aria-selected", isActive ? "true" : "false");
                btn.tabIndex = isActive ? 0 : -1;
            });
        }

        if (emit) {
            document.dispatchEvent(new CustomEvent("workspaceModeChange", {
                detail: { mode: normalized }
            }));
        }
    }

    // Keep active mode's snapshot up to date before leaving/reloading
    window.addEventListener("beforeunload", () => {
        saveModeSnapshot(getWorkspaceMode());
    });

    // Expose helpers for other scripts
    globalThis.getWorkspaceMode = getWorkspaceMode;
    globalThis.applyWorkspaceMode = applyWorkspaceMode;

    document.addEventListener("DOMContentLoaded", function () {
        const segment = document.getElementById("modeSegment");
        const initialMode = getWorkspaceMode();
        applyWorkspaceMode(initialMode, { emit: true, switchSettings: false });

        if (segment) {
            const buttons = Array.from(segment.querySelectorAll(".modeSegBtn"));

            buttons.forEach((btn, idx) => {
                btn.addEventListener("click", () => {
                    const targetMode = btn.dataset.mode;
                    if (targetMode !== getWorkspaceMode()) {
                        applyWorkspaceMode(targetMode, { emit: true, switchSettings: true });
                    }
                });

                btn.addEventListener("keydown", (event) => {
                    let nextIdx = -1;
                    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                        nextIdx = (idx + 1) % buttons.length;
                    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                        nextIdx = (idx - 1 + buttons.length) % buttons.length;
                    } else if (event.key === "Home") {
                        nextIdx = 0;
                    } else if (event.key === "End") {
                        nextIdx = buttons.length - 1;
                    }

                    if (nextIdx !== -1) {
                        event.preventDefault();
                        const targetBtn = buttons[nextIdx];
                        targetBtn.focus();
                        if (targetBtn.dataset.mode !== getWorkspaceMode()) {
                            applyWorkspaceMode(targetBtn.dataset.mode, { emit: true, switchSettings: true });
                        }
                    }
                });
            });
        }

        // -------------------- Lightweight Focus / Pomodoro Timer --------------------
        const timerDisplay = document.getElementById("focusTimerDisplay");
        const timerToggleBtn = document.getElementById("focusTimerToggle");
        const timerResetBtn = document.getElementById("focusTimerReset");
        const timerProgressBar = document.getElementById("focusTimerProgressBar");
        const timerModeBtns = document.querySelectorAll(".focusTimerModeBtn");
        const focusSessionBtn = document.getElementById("focusSessionBtn");
        const breakSessionBtn = document.getElementById("breakSessionBtn");
        const focusDurationField = document.getElementById("focusDurationField");
        const breakDurationField = document.getElementById("breakDurationField");
        const focusDurationInput = document.getElementById("focusDurationInput");
        const breakDurationInput = document.getElementById("breakDurationInput");
        const presetsToggleBtn = document.getElementById("focusPresetsToggleBtn");
        const presetsPanel = document.getElementById("focusPresetsPanel");
        const presetsListEl = document.getElementById("focusPresetsList");
        const presetInputEl = document.getElementById("focusPresetInput");
        const presetAddBtn = document.getElementById("focusPresetAddBtn");
        const timerMessageEl = document.getElementById("focusTimerMessage");

        if (!timerDisplay || !timerToggleBtn || !timerResetBtn) return;

        const FOCUS_MINUTES_KEY = "pomodoroFocusMinutes";
        const BREAK_MINUTES_KEY = "pomodoroBreakMinutes";
        const FOCUS_PRESETS_KEY = "pomodoroFocusPresets";
        const BREAK_PRESETS_KEY = "pomodoroBreakPresets";
        const DEFAULT_FOCUS_MINUTES = 25;
        const DEFAULT_BREAK_MINUTES = 5;
        const DEFAULT_FOCUS_PRESETS = [25, 30, 60];
        const DEFAULT_BREAK_PRESETS = [5, 10, 15];

        function clampMinutes(value, min, max, fallback) {
            const parsed = parseInt(value, 10);
            if (!Number.isFinite(parsed)) return fallback;
            return Math.min(max, Math.max(min, parsed));
        }

        const durationsMinutes = {
            focus: clampMinutes(localStorage.getItem(FOCUS_MINUTES_KEY), 1, 180, DEFAULT_FOCUS_MINUTES),
            break: clampMinutes(localStorage.getItem(BREAK_MINUTES_KEY), 1, 60, DEFAULT_BREAK_MINUTES)
        };

        function loadPresets(storageKey, min, max, defaults) {
            try {
                const raw = localStorage.getItem(storageKey);
                if (!raw) return [...defaults];
                const parsed = JSON.parse(raw);
                if (!Array.isArray(parsed)) return [...defaults];
                const valid = [...new Set(
                    parsed
                        .map(n => clampMinutes(n, min, max, NaN))
                        .filter(n => Number.isFinite(n))
                )];
                return valid.length > 0 ? valid : [...defaults];
            } catch {
                return [...defaults];
            }
        }

        const phasePresets = {
            focus: loadPresets(FOCUS_PRESETS_KEY, 1, 180, DEFAULT_FOCUS_PRESETS),
            break: loadPresets(BREAK_PRESETS_KEY, 1, 60, DEFAULT_BREAK_PRESETS)
        };

        function savePresets(phase) {
            const key = phase === "focus" ? FOCUS_PRESETS_KEY : BREAK_PRESETS_KEY;
            localStorage.setItem(key, JSON.stringify(phasePresets[phase]));
        }

        if (focusDurationInput) focusDurationInput.value = String(durationsMinutes.focus);
        if (breakDurationInput) breakDurationInput.value = String(durationsMinutes.break);

        function getPhaseDurationSeconds(phase) {
            return durationsMinutes[phase] * 60;
        }

        let timerPhase = "focus";
        let remainingSeconds = getPhaseDurationSeconds("focus");
        let pausedFocusRemainingSeconds = null;
        let intervalId = null;

        function getLang() {
            return typeof currentLanguage !== "undefined" ? currentLanguage : (localStorage.getItem("selectedLanguage") || "en");
        }

        function formatTime(totalSeconds) {
            const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
            const secs = String(totalSeconds % 60).padStart(2, "0");
            const formatted = `${mins}:${secs}`;
            return typeof localizeNumbers === "function" ? localizeNumbers(formatted, getLang()) : formatted;
        }

        function showTimerMessage(text) {
            if (timerMessageEl) {
                timerMessageEl.textContent = text;
                timerMessageEl.hidden = false;
            }
            if (typeof Notification !== "undefined" && Notification.permission === "granted") {
                try {
                    const title = typeof getTranslation === "function" ? getTranslation("focusTimerTitle", "Pomodoro Timer") : "Pomodoro Timer";
                    new Notification(title, { body: text });
                } catch {
                    // Ignore notification errors in restricted contexts
                }
            }
        }

        function clearTimerMessage() {
            if (timerMessageEl) {
                timerMessageEl.textContent = "";
                timerMessageEl.hidden = true;
            }
        }

        function requestNotificationPermissionIfNeeded() {
            if (typeof Notification !== "undefined" && Notification.permission === "default") {
                try {
                    Notification.requestPermission().catch(() => {});
                } catch {
                    // Ignore if browser rejects synchronous request
                }
            }
        }

        function updateModeLabels() {
            const lang = getLang();
            const focusWord = typeof getTranslation === "function" ? getTranslation("focusLabel", "Focus") : "Focus";
            const breakWord = typeof getTranslation === "function" ? getTranslation("breakLabel", "Break") : "Break";
            const focusMinText = typeof localizeNumbers === "function" ? localizeNumbers(String(durationsMinutes.focus), lang) : String(durationsMinutes.focus);
            const breakMinText = typeof localizeNumbers === "function" ? localizeNumbers(String(durationsMinutes.break), lang) : String(durationsMinutes.break);

            if (focusSessionBtn) focusSessionBtn.textContent = `${focusWord} ${focusMinText}m`;
            if (breakSessionBtn) breakSessionBtn.textContent = `${breakWord} ${breakMinText}m`;
        }

        function updateTimerUI() {
            timerDisplay.textContent = formatTime(remainingSeconds);
            const total = getPhaseDurationSeconds(timerPhase);
            const elapsedPct = total > 0 ? ((total - remainingSeconds) / total) * 100 : 0;
            if (timerProgressBar) {
                timerProgressBar.style.width = `${Math.min(100, Math.max(0, elapsedPct))}%`;
            }

            const isRunning = intervalId !== null;
            const startLabel = typeof getTranslation === "function" ? getTranslation("focusStart", "Start") : "Start";
            const pauseLabel = typeof getTranslation === "function" ? getTranslation("focusPause", "Pause") : "Pause";
            timerToggleBtn.textContent = isRunning ? pauseLabel : startLabel;
            timerToggleBtn.setAttribute("aria-pressed", isRunning ? "true" : "false");

            updateModeLabels();
            syncDurationFieldVisibility();
            renderPresets();

            if (presetsToggleBtn) {
                presetsToggleBtn.textContent = typeof getTranslation === "function"
                    ? getTranslation("focusPresetsBtn", "Presets")
                    : "Presets";
            }
            if (presetAddBtn) {
                presetAddBtn.textContent = typeof getTranslation === "function"
                    ? getTranslation("focusPresetApply", "Apply")
                    : "Apply";
            }

            timerModeBtns.forEach(btn => {
                const isActive = btn.dataset.phase === timerPhase;
                btn.classList.toggle("active", isActive);
                btn.setAttribute("aria-pressed", isActive ? "true" : "false");
            });
        }

        function syncDurationFieldVisibility() {
            if (focusDurationField) focusDurationField.hidden = timerPhase !== "focus";
            if (breakDurationField) breakDurationField.hidden = timerPhase !== "break";
        }

        function applyPresetDuration(phase, minutes) {
            const isFocus = phase === "focus";
            const clamped = clampMinutes(minutes, 1, isFocus ? 180 : 60, isFocus ? DEFAULT_FOCUS_MINUTES : DEFAULT_BREAK_MINUTES);
            durationsMinutes[phase] = clamped;
            localStorage.setItem(isFocus ? FOCUS_MINUTES_KEY : BREAK_MINUTES_KEY, String(clamped));

            if (isFocus && focusDurationInput) focusDurationInput.value = String(clamped);
            if (!isFocus && breakDurationInput) breakDurationInput.value = String(clamped);

            if (isFocus) {
                pausedFocusRemainingSeconds = null;
            }
            if (timerPhase === phase) {
                stopTimer();
                clearTimerMessage();
                remainingSeconds = getPhaseDurationSeconds(phase);
            }
            updateTimerUI();
        }

        function renderPresets() {
            if (!presetsListEl) return;
            const phase = timerPhase;
            const list = phasePresets[phase];
            const lang = getLang();
            const activeMinutes = durationsMinutes[phase];
            if (presetInputEl) {
                presetInputEl.max = phase === "focus" ? "180" : "60";
            }

            presetsListEl.innerHTML = "";
            list.forEach((minutes) => {
                const chip = document.createElement("button");
                chip.type = "button";
                chip.className = "focusPresetChip" + (minutes === activeMinutes ? " active" : "");
                chip.setAttribute("aria-pressed", minutes === activeMinutes ? "true" : "false");

                const labelSpan = document.createElement("span");
                const minText = typeof localizeNumbers === "function" ? localizeNumbers(String(minutes), lang) : String(minutes);
                labelSpan.textContent = `${minText}m`;
                chip.appendChild(labelSpan);

                chip.addEventListener("click", () => {
                    applyPresetDuration(phase, minutes);
                });

                if (list.length > 1) {
                    const removeBtn = document.createElement("button");
                    removeBtn.type = "button";
                    removeBtn.className = "focusPresetRemoveBtn";
                    removeBtn.textContent = "×";
                    removeBtn.setAttribute("aria-label", `Remove ${minutes}m preset`);
                    removeBtn.addEventListener("click", (e) => {
                        e.stopPropagation();
                        phasePresets[phase] = phasePresets[phase].filter(m => m !== minutes);
                        savePresets(phase);
                        renderPresets();
                    });
                    chip.appendChild(removeBtn);
                }

                presetsListEl.appendChild(chip);
            });
        }

        presetsToggleBtn?.addEventListener("click", () => {
            if (!presetsPanel) return;
            const isHidden = presetsPanel.hidden;
            presetsPanel.hidden = !isHidden;
            presetsToggleBtn.setAttribute("aria-expanded", isHidden ? "true" : "false");
            if (isHidden) {
                renderPresets();
            }
        });

        function addAndApplyCustomPreset() {
            if (!presetInputEl) return;
            const phase = timerPhase;
            const max = phase === "focus" ? 180 : 60;
            const raw = parseInt(presetInputEl.value, 10);
            if (!Number.isFinite(raw)) return;
            const clamped = clampMinutes(raw, 1, max, phase === "focus" ? DEFAULT_FOCUS_MINUTES : DEFAULT_BREAK_MINUTES);
            if (!phasePresets[phase].includes(clamped)) {
                phasePresets[phase].push(clamped);
                phasePresets[phase].sort((a, b) => a - b);
                savePresets(phase);
            }
            presetInputEl.value = "";
            applyPresetDuration(phase, clamped);
        }

        presetAddBtn?.addEventListener("click", addAndApplyCustomPreset);
        presetInputEl?.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                addAndApplyCustomPreset();
            }
        });

        function stopTimer() {
            if (intervalId !== null) {
                clearInterval(intervalId);
                intervalId = null;
            }
            updateTimerUI();
        }

        function handlePhaseComplete() {
            if (timerPhase === "focus") {
                pausedFocusRemainingSeconds = null;
                const msg = typeof getTranslation === "function"
                    ? getTranslation("focusSessionCompleted", "Your session has completed.")
                    : "Your session has completed.";
                showTimerMessage(msg);
                timerPhase = "break";
                remainingSeconds = getPhaseDurationSeconds("break");
                updateTimerUI();
            } else {
                const msg = typeof getTranslation === "function"
                    ? getTranslation("breakSessionCompleted", "Your break session has completed.")
                    : "Your break session has completed.";
                showTimerMessage(msg);
                timerPhase = "focus";
                if (pausedFocusRemainingSeconds !== null) {
                    remainingSeconds = pausedFocusRemainingSeconds;
                    pausedFocusRemainingSeconds = null;
                    updateTimerUI();
                    startTimer();
                } else {
                    remainingSeconds = getPhaseDurationSeconds("focus");
                    updateTimerUI();
                }
            }
        }

        function startTimer() {
            if (intervalId !== null) return;
            if (remainingSeconds <= 0) {
                remainingSeconds = getPhaseDurationSeconds(timerPhase);
            }
            intervalId = setInterval(() => {
                remainingSeconds -= 1;
                if (remainingSeconds <= 0) {
                    remainingSeconds = 0;
                    stopTimer();
                    handlePhaseComplete();
                    return;
                }
                updateTimerUI();
            }, 1000);
            updateTimerUI();
        }

        timerToggleBtn.addEventListener("click", () => {
            if (intervalId !== null) {
                stopTimer();
            } else {
                clearTimerMessage();
                requestNotificationPermissionIfNeeded();
                startTimer();
            }
        });

        timerResetBtn.addEventListener("click", () => {
            stopTimer();
            clearTimerMessage();
            pausedFocusRemainingSeconds = null;
            remainingSeconds = getPhaseDurationSeconds(timerPhase);
            updateTimerUI();
        });

        timerModeBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                const phase = btn.dataset.phase;
                if ((phase !== "focus" && phase !== "break") || phase === timerPhase) return;
                stopTimer();
                clearTimerMessage();

                if (timerPhase === "focus" && phase === "break") {
                    const fullFocus = getPhaseDurationSeconds("focus");
                    pausedFocusRemainingSeconds = (remainingSeconds > 0 && remainingSeconds < fullFocus)
                        ? remainingSeconds
                        : null;
                    timerPhase = "break";
                    remainingSeconds = getPhaseDurationSeconds("break");
                } else {
                    timerPhase = "focus";
                    remainingSeconds = pausedFocusRemainingSeconds !== null
                        ? pausedFocusRemainingSeconds
                        : getPhaseDurationSeconds("focus");
                    pausedFocusRemainingSeconds = null;
                }
                updateTimerUI();
            });
        });

        function handleDurationChange(phase, inputEl, min, max, storageKey, fallback) {
            if (!inputEl) return;
            const minutes = clampMinutes(inputEl.value, min, max, fallback);
            inputEl.value = String(minutes);
            durationsMinutes[phase] = minutes;
            localStorage.setItem(storageKey, String(minutes));

            if (phase === "focus") {
                pausedFocusRemainingSeconds = null;
            }
            if (timerPhase === phase && intervalId === null) {
                remainingSeconds = getPhaseDurationSeconds(phase);
            }
            updateTimerUI();
        }

        focusDurationInput?.addEventListener("change", () => {
            handleDurationChange("focus", focusDurationInput, 1, 180, FOCUS_MINUTES_KEY, DEFAULT_FOCUS_MINUTES);
        });

        breakDurationInput?.addEventListener("change", () => {
            handleDurationChange("break", breakDurationInput, 1, 60, BREAK_MINUTES_KEY, DEFAULT_BREAK_MINUTES);
        });

        // Re-render localized digits/labels after languages.js finishes window.onload
        window.addEventListener("load", () => {
            updateTimerUI();
        });

        updateTimerUI();
    });
})();
