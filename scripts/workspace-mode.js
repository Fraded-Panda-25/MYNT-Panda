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

        if (!timerDisplay || !timerToggleBtn || !timerResetBtn) return;

        const DURATIONS = {
            focus: 25 * 60,
            break: 5 * 60
        };

        let timerPhase = "focus";
        let remainingSeconds = DURATIONS.focus;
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

        function updateTimerUI() {
            timerDisplay.textContent = formatTime(remainingSeconds);
            const total = DURATIONS[timerPhase];
            const elapsedPct = ((total - remainingSeconds) / total) * 100;
            if (timerProgressBar) {
                timerProgressBar.style.width = `${Math.min(100, Math.max(0, elapsedPct))}%`;
            }

            const isRunning = intervalId !== null;
            const startLabel = typeof getTranslation === "function" ? getTranslation("focusStart", "Start") : "Start";
            const pauseLabel = typeof getTranslation === "function" ? getTranslation("focusPause", "Pause") : "Pause";
            timerToggleBtn.textContent = isRunning ? pauseLabel : startLabel;
            timerToggleBtn.setAttribute("aria-pressed", isRunning ? "true" : "false");

            timerModeBtns.forEach(btn => {
                const isActive = btn.dataset.phase === timerPhase;
                btn.classList.toggle("active", isActive);
                btn.setAttribute("aria-pressed", isActive ? "true" : "false");
            });
        }

        function stopTimer() {
            if (intervalId !== null) {
                clearInterval(intervalId);
                intervalId = null;
            }
            updateTimerUI();
        }

        function startTimer() {
            if (intervalId !== null) return;
            if (remainingSeconds <= 0) {
                remainingSeconds = DURATIONS[timerPhase];
            }
            intervalId = setInterval(() => {
                remainingSeconds -= 1;
                if (remainingSeconds <= 0) {
                    remainingSeconds = 0;
                    stopTimer();
                    // Automatically switch to the next phase when completed
                    timerPhase = timerPhase === "focus" ? "break" : "focus";
                    remainingSeconds = DURATIONS[timerPhase];
                    updateTimerUI();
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
                startTimer();
            }
        });

        timerResetBtn.addEventListener("click", () => {
            stopTimer();
            remainingSeconds = DURATIONS[timerPhase];
            updateTimerUI();
        });

        timerModeBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                const phase = btn.dataset.phase;
                if (phase !== "focus" && phase !== "break") return;
                stopTimer();
                timerPhase = phase;
                remainingSeconds = DURATIONS[phase];
                updateTimerUI();
            });
        });

        // Re-render localized digits/labels after languages.js finishes window.onload
        window.addEventListener("load", () => {
            updateTimerUI();
        });

        updateTimerUI();
    });
})();
