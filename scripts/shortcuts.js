/*
 * Material You New Tab
 * Copyright (c) 2024-2026 Prem, 2023-2025 XengShi
 * Licensed under the GNU General Public License v3.0 (GPL-3.0)
 */

// Icon helpers
const iconUtils = (() => {
    // Validates custom icon URL
    function isValidCustomIconUrl(url) {
        if (typeof url !== "string") return false;
        const trimmedUrl = url.trim();
        if (trimmedUrl.includes(" ")) return false;
        const lowercaseUrl = trimmedUrl.toLowerCase();
        return (
            lowercaseUrl.startsWith("data:image/") ||
            lowercaseUrl.startsWith("https://") ||
            lowercaseUrl.startsWith("http://")
        );
    }

    // Normalizes URLs to ensure they're valid
    function normalizeUrl(url) {
        url = url.trim();
        const withScheme = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        // encodeURI re-encodes the "%" of existing escapes (%20 -> %2520) and the brackets of an IPv6 host, so undo that
        return encodeURI(withScheme)
            .replace(/%25([0-9a-f]{2})/gi, "%$1")
            .replace(/^(https?:\/\/(?:[^/?#@]*@)?)%5B([0-9a-f:.]*)%5D/i, "$1[$2]");
    }

    function applyCustomSvgAccentColor(svg) {
        const color = localStorage.getItem("selectedTheme") === "dark"
            ? "#bfbfbf"
            : localStorage.getItem("accentLightTintColor") || "#e2eeff";

        return svg.replace(/\bcurrentColor\b/g, color);
    }

    // Sanitizes raw SVG code, returns data URL or null if unsafe
    function sanitizeSvg(raw) {
        const trimmed = raw.trim();
        const normalized = trimmed
            .replace(/^<\?xml[\s\S]*?\?>\s*/i, "")
            .replace(/^<!doctype[\s\S]*?>\s*/i, "")
            .replace(/^<!--[\s\S]*?-->\s*/i, "");
        if (!normalized.toLowerCase().startsWith("<svg")) return null;

        const forbidden = [
            /<script[\s>]/i,                // <script> tags
            /\bon\w+\s*=/i,                 // event handlers: onload=, onclick=, onerror=, …
            /<iframe[\s>]/i,                // iframes
            /<foreignObject[\s>]/i,         // foreignObject (can embed HTML)
            /javascript\s*:/i,              // javascript: URIs
            /data:(?!image\/[a-z]+;base64,)[^"'\s]*/i, // non-image data URIs
        ];

        for (const pattern of forbidden) {
            if (pattern.test(normalized)) return null;
        }

        return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(applyCustomSvgAccentColor(normalized));
    }

    // Normalizes icon input: converts raw SVG code → data URL, passes URLs through
    function processIconInput(raw) {
        const trimmed = raw.trim();
        if (!trimmed) return { value: "", error: null };

        if (/<svg[\s>]/i.test(trimmed)) {
            const dataUrl = sanitizeSvg(trimmed);
            return { value: dataUrl ?? "", error: null };
        }

        return { value: trimmed, error: null };
    }

    // Validates the icon input field on blur
    function validateIconInput(input) {
        const raw = input.value.trim();
        if (!raw) return;

        if (/<svg[\s>]/i.test(raw)) {
            const { value } = processIconInput(raw);
            if (!value) {
                alertPrompt(translations[currentLanguage]?.invalidSvgMessage || translations["en"]?.invalidSvgMessage);
                input.value = "";
            } else {
                input.value = value;
            }
        } else {
            if (!isValidCustomIconUrl(raw)) {
                alertPrompt(translations[currentLanguage]?.invalidIconUrlMessage || translations["en"]?.invalidIconUrlMessage);
                input.value = "";
            }
        }
    }

    // Reads an uploaded icon file, returns a data URL or null (after alerting the user) if unusable
    async function readIconFile(file) {
        if (!file.type.startsWith("image/")) {
            const invalidFileTypeMessage = translations[currentLanguage]?.invalidFileTypeMessage || translations["en"]?.invalidFileTypeMessage;
            alertPrompt(invalidFileTypeMessage);
            return null;
        }

        const maxIconBytes = 100 * 1024;
        if (file.size > maxIconBytes) {
            const iconFileTooLargeMessage = translations[currentLanguage]?.iconFileTooLargeMessage || translations["en"].iconFileTooLargeMessage;
            const fileSizeKB = localizeNumbers((file.size / 1024).toFixed(1), currentLanguage);
            const maxSizeKB = localizeNumbers((maxIconBytes / 1024).toFixed(0), currentLanguage);

            const message = iconFileTooLargeMessage
                .replace("{size}", fileSizeKB)
                .replace("{max}", maxSizeKB);
            alertPrompt(message);
            return null;
        }

        try {
            if (file.type === "image/svg+xml") {
                const sanitized = sanitizeSvg(await file.text());
                if (!sanitized) {
                    alertPrompt(translations[currentLanguage]?.invalidSvgMessage || translations["en"]?.invalidSvgMessage);
                    return null;
                }
                return sanitized;
            }

            return await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(file);
            });
        } catch (error) {
            console.error("Failed to read selected file:", error);
            return null;
        }
    }

    function setIconType(element, type) {
        element.setAttribute("data-icon-type", type);
        return element;
    }

    // Gets the appropriate logo element for a given URL.
    // getPresetLogo(hostname) can return a custom element for known sites, or null.
    function getLogoHtml(name, url, customIcon = "", getPresetLogo = null) {
        let hostname;

        function createLetterFallback() {
            let letter = "?";

            if (name.trim()) {
                letter = name.trim().charAt(0).toUpperCase();
            } else {
                try {
                    hostname = new URL(normalizeUrl(url)).hostname.replace(/^www\./, "");
                    letter = hostname.charAt(0).toUpperCase() || "?";
                } catch {
                    letter = (url.trim()?.charAt(0) || "?").toUpperCase();
                }
            }

            // TODO: MutationObserver to update colors when theme changes
            const selectedTheme = localStorage.getItem("selectedTheme");
            const color = selectedTheme === "dark"
                ? "#bfbfbf"
                : localStorage.getItem("accentLightTintColor") || "#ffffff";
            const svg = `
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50">
                    <text x="50%" y="58%" text-anchor="middle" dominant-baseline="middle"
                        font-size="30" font-family="Inter, Segoe UI, Arial, sans-serif" font-weight="700"
                        fill="${color}">
                        ${letter.replace(/&/g, "&amp;").replace(/</g, "&lt;")}
                    </text>
                </svg>
            `;

            const img = document.createElement("img");
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
            img.alt = "";
            return img;
        }

        if (customIcon && isValidCustomIconUrl(customIcon)) {
            const customIconImg = document.createElement("img");
            customIconImg.src = customIcon.trim();
            customIconImg.alt = "";
            customIconImg.referrerPolicy = "no-referrer";
            setIconType(customIconImg, "custom");
            customIconImg.addEventListener("error", () => {
                customIconImg.src = createLetterFallback().src;
                setIconType(customIconImg, "letter");
            }, { once: true });

            return customIconImg;
        }

        try {
            hostname = new URL(normalizeUrl(url)).hostname.replace(/^www\./, "");
        } catch (error) {
            return createLetterFallback();
        }

        const presetLogo = getPresetLogo?.(hostname);
        if (presetLogo) return presetLogo;

        // Fetch favicon from Google
        const img = document.createElement("img");

        img.src = `https://s2.googleusercontent.com/s2/favicons?domain_url=https://${hostname}&sz=256`;
        img.alt = "";
        img.referrerPolicy = "no-referrer";
        setIconType(img, "default");
        img.addEventListener("error", () => {
            img.src = createLetterFallback().src;
            setIconType(img, "letter");
        }, { once: true });

        return img;
    }

    return { normalizeUrl, validateIconInput, readIconFile, setIconType, getLogoHtml };
})();

document.addEventListener("DOMContentLoaded", function () {
    // Constants
    const MAX_SHORTCUTS = 50;
    const PLACEHOLDER = {
        get name() { return translations[currentLanguage]?.shortcutDefaultName || translations["en"].shortcutDefaultName; },
        url: "https://github.com/prem-k-r/MaterialYouNewTab",
        get inputName() { return translations[currentLanguage]?.shortcutInputName || translations["en"].shortcutInputName; },
        get inputUrl() { return translations[currentLanguage]?.shortcutInputUrl || translations["en"].shortcutInputUrl; },
        get inputIcon() { return translations[currentLanguage]?.shortcutInputIcon || translations["en"].shortcutInputIcon; },
    };

    const { normalizeUrl, validateIconInput, getLogoHtml, setIconType, readIconFile } = iconUtils;

    // DOM Elements
    const dom = {
        shortcuts: document.getElementById("shortcuts-section"),
        shortcutsCheckbox: document.getElementById("shortcutsCheckbox"),
        shortcutsToggleField: document.getElementById("shortcutsToggleField"),
        shortcutsOptions: document.querySelector(".shortcutsOptions"),
        shortcutEditField: document.getElementById("shortcutEditField"),
        adaptiveIconField: document.getElementById("adaptiveIconField"),
        adaptiveIconToggle: document.getElementById("adaptiveIconToggle"),
        shortcutSettingsContainer: document.getElementById("shortcutList"),
        shortcutsContainer: document.getElementById("shortcutsContainer"),
        newShortcutButton: document.getElementById("newShortcutButton"),
        resetShortcutsButton: document.getElementById("resetButton"),
        mostVisitedField: document.getElementById("mostVisitedField"),
        mostVisitedCheckbox: document.getElementById("mostVisitedCheckbox"),
        mostVisitedOptions: document.querySelector(".mostVisitedOptions"),
        mostVisitedCountField: document.getElementById("mostVisitedCountField"),
        mostVisitedCount: document.getElementById("mostVisitedCount"),
        mostVisitedMinus: document.getElementById("mostVisitedMinus"),
        mostVisitedPlus: document.getElementById("mostVisitedPlus"),
    };

    const MOST_VISITED_KEY = "mostVisitedCheckboxState";
    const MOST_VISITED_COUNT_KEY = "mostVisitedCount";
    const MOST_VISITED_DEFAULT = 5;
    const MOST_VISITED_MIN = 1;
    const MOST_VISITED_MAX = 10;
    let mostVisitedLoadToken = 0;

    // Preset Data
    const presets = [
        {
            name: "YouTube",
            url: "youtube.com",
            domains: ["youtube.com", "m.youtube.com", "youtu.be"],
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" class="accentColor shortcutDarkColor"/><g style="transform: scale(0.6); transform-origin: center;"><path class="bgLightTint" id="darkLightTint" fill-rule="evenodd"
                    d="M23.498 6.186a3.02 3.02 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.02 3.02 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.02 3.02 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.02 3.02 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814M9.545 15.568V8.432L15.818 12z"/></g></svg>`
        },
        {
            name: "Gmail",
            url: "mail.google.com",
            domains: ["gmail.com", "mail.google.com"],
            svg: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="12" class="accentColor shortcutDarkColor"/><g style="transform: scale(0.58); transform-origin: center;"><path class="bgLightTint" id="darkLightTint" 
                    d="m8.606 13.6 3.396 2.323 3.274-2.259 7.338 7.24q-.29.095-.614.096H2c-.264 0-.516-.052-.747-.144zM24 7.652V19a2 2 0 0 1-.18.83l-7.193-7.097zM0 7.715l7.25 4.958-7.123 7.03A2.04 2.04 0 0 1 0 19ZM22 3a2 2 0 0 1 2 2v.704l-12.002 8.274L0 5.772V5a2 2 0 0 1 2-2Z"/></g></svg>`
        },
        {
            name: "Telegram",
            url: "web.telegram.org",
            domains: ["telegram.org", "t.me", "web.telegram.org"],
            svg: `<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path class="accentColor shortcutDarkColor"
                    d="M10 0C4.48 0 0 4.48 0 10s4.48 10 10 10 10-4.48 10-10S15.52 0 10 0Zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38Z"/></svg>`
        },
        {
            name: "WhatsApp",
            url: "web.whatsapp.com",
            domains: ["whatsapp.com", "web.whatsapp.com", "api.whatsapp.com"],
            svg: `<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path class="accentColor shortcutDarkColor"
                    d="M10 0c5.523 0 10 4.477 10 10s-4.477 10-10 10a9.953 9.953 0 0 1-5.03-1.355L.004 20l1.352-4.968A9.953 9.953 0 0 1 0 10C0 4.477 4.477 0 10 0ZM6.592 5.3l-.2.008a.961.961 0 0 0-.372.1 1.293 1.293 0 0 0-.294.228c-.12.113-.188.211-.261.306a2.73 2.73 0 0 0-.566 1.678c.002.49.13.967.33 1.413.409.902 1.082 1.857 1.97 2.742.214.213.424.427.65.626a9.448 9.448 0 0 0 3.84 2.046l.568.087c.185.01.37-.004.556-.013a1.99 1.99 0 0 0 .833-.231c.131-.067.259-.14.383-.22 0 0 .043-.028.125-.09.135-.1.218-.171.33-.288.083-.086.155-.187.21-.302.078-.163.156-.474.188-.733.024-.198.017-.306.014-.373-.004-.107-.093-.218-.19-.265l-.582-.261s-.87-.379-1.402-.621a.497.497 0 0 0-.176-.041.482.482 0 0 0-.378.127c-.005-.002-.072.055-.795.931a.35.35 0 0 1-.368.13 1.432 1.432 0 0 1-.191-.066c-.124-.052-.167-.072-.252-.108a6.028 6.028 0 0 1-1.575-1.003c-.126-.11-.243-.23-.363-.346a6.298 6.298 0 0 1-1.02-1.268l-.059-.095a.923.923 0 0 1-.102-.205c-.038-.147.061-.265.061-.265s.243-.266.356-.41c.11-.14.203-.276.263-.373.118-.19.155-.385.093-.536-.28-.684-.57-1.365-.868-2.041-.059-.134-.234-.23-.393-.249a4.439 4.439 0 0 0-.162-.016 3.385 3.385 0 0 0-.403.004l.201-.008.001.001Z"/></svg>`
        },
        {
            name: "Instagram",
            url: "https://www.instagram.com/",
            domains: ["instagram.com"],
            svg: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="12" class="accentColor shortcutDarkColor"/><g style="transform: scale(0.58); transform-origin: center;"><path class="bgLightTint" id="darkLightTint"
                    d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4zm9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3"/></g></svg>`
        },
        {
            name: "X (Twitter)",
            url: "x.com",
            domains: ["twitter.com", "x.com"],
            svg: `<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path class="accentColor shortcutDarkColor"
                    d="M10 0c5.529 0 10 4.471 10 10s-4.471 10-10 10S0 15.529 0 10 4.471 0 10 0ZM8.171 15.271c4.429 0 6.858-3.671 6.858-6.857V8.1a4.783 4.783 0 0 0 1.2-1.257c-.429.186-.9.314-1.386.386.5-.3.886-.772 1.057-1.329a5.215 5.215 0 0 1-1.529.586 2.405 2.405 0 0 0-1.757-.757A2.42 2.42 0 0 0 10.2 8.143c0 .186.014.371.071.543-2-.1-3.785-1.057-4.971-2.515-.2.358-.329.772-.329 1.215 0 .828.429 1.571 1.072 2-.4 0-.772-.115-1.086-.3v.028c0 1.172.829 2.143 1.929 2.372a2.3 2.3 0 0 1-.629.085c-.157 0-.3-.014-.457-.042.3.957 1.2 1.657 2.243 1.671a4.883 4.883 0 0 1-3 1.029c-.2 0-.386 0-.572-.029a6.765 6.765 0 0 0 3.686 1.086"/></svg>`
        },
        {
            name: "Discord",
            url: "discord.com/app",
            domains: ["discord.com", "discord.gg", "discordapp.com"],
            svg: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="12" class="accentColor shortcutDarkColor"/><g style="transform: scale(0.75); transform-origin: center;"><path class="bgLightTint" id="darkLightTint"
                    d="M19.303 5.337A17.3 17.3 0 0 0 14.963 4c-.191.329-.403.775-.552 1.125a16.6 16.6 0 0 0-4.808 0C9.454 4.775 9.23 4.329 9.05 4a17 17 0 0 0-4.342 1.337C1.961 9.391 1.218 13.35 1.59 17.255a17.7 17.7 0 0 0 5.318 2.664 13 13 0 0 0 1.136-1.836c-.627-.234-1.22-.52-1.794-.86.149-.106.297-.223.435-.34 3.46 1.582 7.207 1.582 10.624 0 .149.117.287.234.435.34-.573.34-1.167.626-1.793.86a13 13 0 0 0 1.135 1.836 17.6 17.6 0 0 0 5.318-2.664c.457-4.52-.722-8.448-3.1-11.918M8.52 14.846c-1.04 0-1.889-.945-1.889-2.101s.828-2.102 1.89-2.102c1.05 0 1.91.945 1.888 2.102 0 1.156-.838 2.1-1.889 2.1m6.974 0c-1.04 0-1.89-.945-1.89-2.101s.828-2.102 1.89-2.102c1.05 0 1.91.945 1.889 2.102 0 1.156-.828 2.1-1.89 2.1"/></g></svg>`
        }
    ];

    const DEFAULT_SHORTCUTS_SEEDED_KEY = "defaultShortcutsSeeded";
    const DEFAULT_CHILL_APPS = [
        { name: "YouTube", url: "https://www.youtube.com/", matchDomains: ["youtube.com", "m.youtube.com", "youtu.be"] },
        { name: "Telegram", url: "https://web.telegram.org/", matchDomains: ["telegram.org", "t.me", "web.telegram.org"] },
        { name: "WhatsApp", url: "https://web.whatsapp.com/", matchDomains: ["whatsapp.com", "web.whatsapp.com", "api.whatsapp.com"] },
        { name: "Instagram", url: "https://www.instagram.com/", matchDomains: ["instagram.com"] },
        { name: "X (Twitter)", url: "https://x.com/", matchDomains: ["twitter.com", "x.com"] },
        { name: "Discord", url: "https://discord.com/app", matchDomains: ["discord.com", "discord.gg", "discordapp.com"] }
    ];
    const DEFAULT_WORK_APPS = [
        { name: "Gmail", url: "https://mail.google.com/", matchDomains: ["gmail.com", "mail.google.com"] },
        { name: "X (Twitter)", url: "https://x.com/", matchDomains: ["twitter.com", "x.com"] },
        { name: "Discord", url: "https://discord.com/app", matchDomains: ["discord.com", "discord.gg", "discordapp.com"] }
    ];

    // Cache for shortcuts data
    let shortcutsCache = [];

    // Initialization
    loadSettings();
    setupEventListeners();
    loadShortcuts();

    // Loads all settings from localStorage and applies them
    function loadSettings() {
        loadCheckboxState("shortcutsCheckboxState", dom.shortcutsCheckbox);
        loadCheckboxState("adaptiveIconToggle", dom.adaptiveIconToggle);
        loadCheckboxState(MOST_VISITED_KEY, dom.mostVisitedCheckbox, false);
        loadActiveStatus("shortcutEditField", dom.shortcutEditField);
        loadActiveStatus("adaptiveIconField", dom.adaptiveIconField);
        loadDisplayStatus("shortcutsDisplayStatus", dom.shortcuts);

        updateDockVisibility();
        updateMostVisitedUI(true);

        // Apply adaptive icon style if enabled
        if (dom.adaptiveIconToggle.checked) {
            dom.shortcutsContainer.classList.add("adaptive-icons");
        } else {
            dom.shortcutsContainer.classList.remove("adaptive-icons");
        }
    }

    // Sets up all event listeners
    function setupEventListeners() {
        // Checkbox events
        dom.shortcutsCheckbox.addEventListener("change", handleShortcutsToggle);
        dom.adaptiveIconToggle.addEventListener("change", handleAdaptiveIconToggle);
        dom.mostVisitedCheckbox?.addEventListener("change", handleMostVisitedToggle);
        dom.mostVisitedMinus?.addEventListener("click", () => setMostVisitedCount(getMostVisitedCount() - 1));
        dom.mostVisitedPlus?.addEventListener("click", () => setMostVisitedCount(getMostVisitedCount() + 1));

        // Button events
        dom.newShortcutButton.addEventListener("click", handleNewShortcutClick);
        dom.resetShortcutsButton.addEventListener("click", resetShortcuts);
    }

    // Handles the new shortcut button click with animation and focus
    let focusTimeoutId;
    function handleNewShortcutClick() {
        if (this.classList.contains("inactive")) return;

        const currentAmount = parseInt(localStorage.getItem("shortcutAmount")) || shortcutsCache.length;
        if (currentAmount >= MAX_SHORTCUTS) return;

        addNewShortcut();

        // Scroll to the new shortcut and focus on the URL input
        const allEntries = document.querySelectorAll(".shortcutSettingsEntry");
        const lastEntry = allEntries[allEntries.length - 1];
        const urlInput = lastEntry.querySelector("input.URL");

        urlInput.scrollIntoView({ behavior: "smooth", block: "center" });

        clearTimeout(focusTimeoutId);
        const modalContainer = document.getElementById("prompt-modal-container");
        focusTimeoutId = setTimeout(() => {
            if (modalContainer?.style.display !== "flex")
                urlInput.focus();
        }, 800);
    }

    // Helper to check active workspace mode
    function isWorkMode() {
        return (typeof getWorkspaceMode === "function" ? getWorkspaceMode() : localStorage.getItem("workspaceMode")) === "work";
    }

    function getNormalizedHostname(rawUrl) {
        try {
            return new URL(normalizeUrl(rawUrl)).hostname.replace(/^www\./i, "").toLowerCase();
        } catch {
            return "";
        }
    }

    function isDefaultAppPresent(modeShortcuts, def) {
        const defKey = normalizeSiteKey(def.url);
        return modeShortcuts.some(item => {
            if (normalizeSiteKey(item.url) === defKey) return true;
            const host = getNormalizedHostname(item.url);
            return Boolean(host && def.matchDomains?.includes(host));
        });
    }

    // Seeds default Work Mode and Chill Mode apps once per installation (and after reset),
    // safely adding any missing defaults for existing installations without overwriting user data.
    function seedDefaultShortcutsIfNeeded() {
        if (localStorage.getItem(DEFAULT_SHORTCUTS_SEEDED_KEY) === "1") return;

        const savedAmount = parseInt(localStorage.getItem("shortcutAmount"), 10);
        const hasExisting = Number.isFinite(savedAmount) && savedAmount > 0;
        const existingCount = hasExisting ? savedAmount : 0;

        const existing = [];
        for (let i = 0; i < existingCount; i++) {
            const url = localStorage.getItem(`shortcutURL${i}`) || "";
            const workPinned = localStorage.getItem(`shortcutWorkPinned${i}`) === "true";
            const savedChill = localStorage.getItem(`shortcutChillPinned${i}`);
            const chillPinned = savedChill === null ? true : savedChill === "true";
            existing.push({ url, workPinned, chillPinned });
        }

        const chillShortcuts = existing.filter(item => item.chillPinned);
        const workShortcuts = existing.filter(item => item.workPinned);
        const toAppend = [];

        for (const def of DEFAULT_CHILL_APPS) {
            if (existing.length + toAppend.length >= MAX_SHORTCUTS) break;
            if (!isDefaultAppPresent(chillShortcuts, def)) {
                const entry = { name: def.name, url: def.url, icon: "", workPinned: false, chillPinned: true };
                toAppend.push(entry);
                chillShortcuts.push(entry);
            }
        }

        for (const def of DEFAULT_WORK_APPS) {
            if (existing.length + toAppend.length >= MAX_SHORTCUTS) break;
            if (!isDefaultAppPresent(workShortcuts, def)) {
                const entry = { name: def.name, url: def.url, icon: "", workPinned: true, chillPinned: false };
                toAppend.push(entry);
                workShortcuts.push(entry);
            }
        }

        if (toAppend.length > 0) {
            toAppend.forEach((item, offset) => {
                const index = existingCount + offset;
                localStorage.setItem(`shortcutName${index}`, item.name);
                localStorage.setItem(`shortcutURL${index}`, item.url);
                localStorage.setItem(`shortcutIcon${index}`, item.icon);
                localStorage.setItem(`shortcutWorkPinned${index}`, item.workPinned ? "true" : "false");
                localStorage.setItem(`shortcutChillPinned${index}`, item.chillPinned ? "true" : "false");
            });
            localStorage.setItem("shortcutAmount", String(existingCount + toAppend.length));
        } else if (!hasExisting) {
            localStorage.setItem("shortcutAmount", "0");
        }

        localStorage.setItem(DEFAULT_SHORTCUTS_SEEDED_KEY, "1");
    }

    // Loads shortcuts from localStorage after seeding defaults if needed
    function loadShortcuts() {
        seedDefaultShortcutsIfNeeded();
        const parsedAmount = parseInt(localStorage.getItem("shortcutAmount"), 10);
        const amount = Number.isFinite(parsedAmount) ? parsedAmount : 0;
        const deleteInactive = amount <= 1;

        shortcutsCache = [];
        dom.shortcutsContainer.innerHTML = "";

        for (let i = 0; i < amount; i++) {
            const name = localStorage.getItem(`shortcutName${i}`) || PLACEHOLDER.name;
            const url = localStorage.getItem(`shortcutURL${i}`) || PLACEHOLDER.url;
            const icon = localStorage.getItem(`shortcutIcon${i}`) || "";
            const workPinned = localStorage.getItem(`shortcutWorkPinned${i}`) === "true";
            const savedChill = localStorage.getItem(`shortcutChillPinned${i}`);
            const chillPinned = savedChill === null ? true : savedChill === "true";

            shortcutsCache.push({ name, url, icon, workPinned, chillPinned });

            const entry = createShortcutEntry(name, url, icon, deleteInactive, i, workPinned, chillPinned);
            dom.shortcutSettingsContainer.appendChild(entry);
        }

        // Disable new shortcut button if max reached
        if (amount >= MAX_SHORTCUTS) {
            dom.newShortcutButton.classList.add("inactive");
        }

        syncSettingsEntriesVisibility();
        setupDragAndDrop();
        renderAllShortcuts(shortcutsCache);
    }

    // Show only current mode's shortcuts in Edit Shortcuts and align each pin button to the opposite mode
    function syncSettingsEntriesVisibility() {
        const inWork = isWorkMode();
        const targetPinMode = inWork ? "chill" : "work";
        const entries = [...dom.shortcutSettingsContainer.querySelectorAll(".shortcutSettingsEntry")];
        let visibleCount = 0;

        entries.forEach(entry => {
            const workPinned = entry.dataset.workPinned === "true";
            const chillPinned = entry.dataset.chillPinned !== "false";
            const isVisibleInCurrentMode = inWork ? workPinned : chillPinned;

            entry.classList.toggle("mode-hidden-entry", !isVisibleInCurrentMode);
            if (isVisibleInCurrentMode) visibleCount++;

            const pinBtn = entry.querySelector(".pinWorkButton");
            if (pinBtn) {
                pinBtn.dataset.pinTarget = targetPinMode;
                const isTargetPinned = targetPinMode === "chill" ? chillPinned : workPinned;
                updatePinButtonState(pinBtn, isTargetPinned, targetPinMode);
            }
        });

        // Prevent deleting the very last visible shortcut in Chill Mode (Work Mode can be empty)
        entries.forEach(entry => {
            const delBtn = entry.querySelector(".shortcutDelete button");
            if (!delBtn) return;
            const disableDelete = !inWork && visibleCount <= 1;
            delBtn.classList.toggle("inactive", disableDelete);
        });
    }

    // Helper to update pin button label/tooltip/state for Work or Chill mode
    function updatePinButtonState(button, pinned, targetMode) {
        const key = targetMode === "chill"
            ? (pinned ? "unpinFromChill" : "pinToChill")
            : (pinned ? "unpinFromWork" : "pinToWork");
        const fallback = targetMode === "chill"
            ? (pinned ? "Unpin from Chill" : "Pin to Chill")
            : (pinned ? "Unpin from Work" : "Pin to Work");
        const label = getTranslation(key, fallback);
        button.classList.toggle("pinned", pinned);
        button.setAttribute("aria-pressed", pinned ? "true" : "false");
        button.dataset.tooltip = label;
        button.setAttribute("aria-label", label);
    }

    // Creates a shortcut entry element for the settings panel
    function createShortcutEntry(name, url, iconUrl, deleteInactive, index, workPinned = false, chillPinned = true) {
        const entry = document.createElement("div");
        entry.className = "shortcutSettingsEntry";
        entry.draggable = true;
        entry._index = index;
        entry.dataset.workPinned = workPinned ? "true" : "false";
        entry.dataset.chillPinned = chillPinned ? "true" : "false";

        // In Work Mode, show Pin to Chill; in Chill Mode, show Pin to Work
        const targetPinMode = isWorkMode() ? "chill" : "work";
        const isTargetPinned = targetPinMode === "chill" ? chillPinned : workPinned;

        entry.innerHTML = `
            <div class="grip-container" draggable="true">
                <svg stroke="currentColor" width="18" height="18" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">
                    <circle cy="2" cx="5.5" r=".75"/>
                    <circle cy="8" cx="5.5" r=".75"/>
                    <circle cy="14" cx="5.5" r=".75"/>
                    <circle cy="2" cx="10.5" r=".75"/>
                    <circle cy="8" cx="10.5" r=".75"/>
                    <circle cy="14" cx="10.5" r=".75"/>
                </svg>
            </div>
            <div class="shortcutInputGroup">
                <input class="shortcutName" placeholder="${PLACEHOLDER.inputName}" value="${escapeHtml(name)}">
                <div class="shortcutInputRow">
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39"/></svg>
                    <input class="URL" placeholder="${PLACEHOLDER.inputUrl}" value="${escapeHtml(url)}">
                </div>
                <div class="shortcutInputRow">
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24"><path fill="currentColor" d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2M8.5 13.5l2.5 3.01L14.5 12l4.5 6H5z"/></svg>
                    <input class="iconURL" placeholder="${PLACEHOLDER.inputIcon}" value="${escapeHtml(iconUrl || "")}">
                </div>
            </div>
            <div class="shortcutActions">
                <button type="button" class="pinWorkButton has-tooltip ${isTargetPinned ? 'pinned' : ''}" data-pin-target="${targetPinMode}" aria-pressed="${isTargetPinned ? 'true' : 'false'}">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24">
                        <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2z"/>
                    </svg>
                </button>
                <button type="button" class="uploadCustomIconButton has-tooltip">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
                        <path d="M12 3.5a.89.89 0 0 0-.641.27l-3.57 3.571a.895.895 0 0 0 1.265 1.265l2.051-2.051v8.577a.895.895 0 1 0 1.79 0V6.555l2.051 2.051a.895.895 0 0 0 1.266-1.265l-3.57-3.57A.91.91 0 0 0 12 3.5m-6.263 9.842c-.494 0-.895.4-.895.895v3.579A2.7 2.7 0 0 0 7.526 20.5h8.948a2.7 2.7 0 0 0 2.684-2.684v-3.58a.895.895 0 1 0-1.79 0v3.58c0 .505-.39.895-.894.895H7.526a.88.88 0 0 1-.894-.895v-3.58c0-.493-.401-.894-.895-.894"/>
                    </svg>
                </button>
                <input type="file" class="iconFileInput" accept="image/*" hidden>
                <div class="shortcutDelete">
                    <button class="has-tooltip ${deleteInactive ? 'inactive' : ''}">
                        <svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24">
                            <path d="M7.8 20.4q-.742 0-1.271-.529Q6 19.343 6 18.6v-12h-.3q-.383 0-.641-.257-.259-.258-.259-.638t.259-.643Q5.317 4.8 5.7 4.8h3.9v-.3q0-.383.259-.641.258-.259.641-.259h3q.383 0 .641.259.259.258.259.641v.3h3.9q.383 0 .641.257.259.257.259.638 0 .38-.259.643-.258.262-.641.262H18v11.99q0 .76-.529 1.285-.529.525-1.271.525Zm8.4-13.8H7.8v12h8.4zm-5.705 10.2q.38 0 .643-.259.262-.259.262-.641V9.3q0-.383-.257-.641-.258-.259-.638-.259t-.643.259Q9.6 8.917 9.6 9.3v6.6q0 .383.257.641.258.259.638.259Zm3 0q.38 0 .643-.259.262-.259.262-.641V9.3q0-.383-.257-.641-.258-.259-.638-.259t-.643.259q-.262.258-.262.641v6.6q0 .383.257.641.258.259.638.259ZM7.8 6.6v12z"/>
                        </svg>
                    </button>
                </div>
            </div>
        `;

        const inputs = entry.querySelectorAll("input.shortcutName, input.URL, input.iconURL");
        const pinBtn = entry.querySelector(".pinWorkButton");
        const uploadButton = entry.querySelector(".uploadCustomIconButton");
        const fileInput = entry.querySelector(".iconFileInput");
        const iconInput = entry.querySelector(".iconURL");
        const deleteBtn = entry.querySelector(".shortcutDelete button");

        attachInputListeners(inputs, entry);

        // Tooltip and accessible name
        updatePinButtonState(pinBtn, isTargetPinned, targetPinMode);
        [[uploadButton, "uploadIcon"], [deleteBtn, "deleteShortcut"]].forEach(([button, key]) => {
            const text = getTranslation(key);
            button.dataset.tooltip = text;
            button.setAttribute("aria-label", text);
        });

        pinBtn.addEventListener("click", () => {
            const mode = pinBtn.dataset.pinTarget === "chill" ? "chill" : "work";
            if (mode === "chill") {
                const nextPinned = entry.dataset.chillPinned !== "true";
                entry.dataset.chillPinned = nextPinned ? "true" : "false";
                updatePinButtonState(pinBtn, nextPinned, "chill");
            } else {
                const nextPinned = entry.dataset.workPinned !== "true";
                entry.dataset.workPinned = nextPinned ? "true" : "false";
                updatePinButtonState(pinBtn, nextPinned, "work");
            }
            saveShortcut(entry);
            renderAllShortcuts(shortcutsCache);
        });

        uploadButton.addEventListener("click", () => fileInput.click());
        fileInput.addEventListener("change", async e => {
            const selectedFile = e.target.files?.[0];
            if (!selectedFile) return;

            const iconValue = await readIconFile(selectedFile);
            fileInput.value = "";
            if (iconValue === null) return;

            iconInput.value = iconValue;
            try {
                saveShortcut(entry);
                renderAllShortcuts(shortcutsCache);
            } catch (err) {
                console.error("Failed to save icon:", err);
                iconInput.value = "";
            }
        });

        deleteBtn.addEventListener("click", () => deleteShortcut(entry));

        return entry;
    }

    function createShortcutElement(name, url, icon, index) {
        const normalizedUrl = normalizeUrl(url);

        const shortcut = document.createElement("div");
        shortcut.className = "shortcuts";
        shortcut._index = index;

        const link = document.createElement("a");
        link.href = normalizedUrl;

        if (index < 9) {
            link.dataset.shortcut = index + 1;
        }

        const logoContainer = document.createElement("div");
        logoContainer.className = "shortcutLogoContainer";

        const logo = getLogoHtml(name, normalizedUrl, icon, getPresetLogo);
        if (logo) logoContainer.appendChild(logo);

        const span = document.createElement("span");
        span.className = "shortcut-name";
        span.textContent = name;

        link.appendChild(logoContainer);
        link.appendChild(span);
        shortcut.appendChild(link);

        return shortcut;
    }

    // Renders a shortcut in the main view
    function renderShortcut(name, url, icon, index) {
        if (isWorkMode()) {
            renderAllShortcuts(shortcutsCache);
            return;
        }
        if (!dom.shortcutsCheckbox.checked) return;
        const shortcut = createShortcutElement(name, url, icon, index);
        const existing = dom.shortcutsContainer.children[index];

        if (existing && !existing.classList.contains("most-visited-shortcut")) {
            dom.shortcutsContainer.replaceChild(shortcut, existing);
        } else {
            dom.shortcutsContainer.insertBefore(shortcut, dom.shortcutsContainer.querySelector(".most-visited-shortcut"));
        }
    }

    // Escapes HTML to prevent XSS
    function escapeHtml(unsafe) {
        return unsafe.replace(/[&<>"']/g, match => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        }[match]));
    }

    // Shortcut-specific logos (GitHub and presets), used by getLogoHtml
    function getPresetLogo(hostname) {
        // GitHub shortcut
        if (hostname === "github.com") {
            const img = document.createElement("img");
            img.src = "./svgs/github-shortcut.svg";
            img.alt = "";
            setIconType(img, "default");
            return img;
        }

        // Check presets for matching domain
        const preset = presets.find(p => p.domains.includes(hostname));
        if (preset) {
            const wrapper = document.createElement("div");
            wrapper.innerHTML = preset.svg;
            const svgElement = wrapper.firstElementChild;
            setIconType(svgElement, "default");
            return svgElement;
        }

        return null;
    }

    // Attaches event listeners to shortcut input fields
    function attachInputListeners(inputs, entry) {
        inputs.forEach(input => {
            input.addEventListener("blur", () => {
                if (input.classList.contains("iconURL")) {
                    validateIconInput(input);
                }

                saveShortcut(entry);
                renderShortcut(
                    entry.querySelector(".shortcutName").value,
                    entry.querySelector(".URL").value,
                    entry.querySelector(".iconURL").value,
                    entry._index
                );
                loadMostVisitedShortcuts();
            });
            input.addEventListener("focus", e => e.target.select());
        });

        inputs[0].addEventListener("keydown", e => e.key === "Enter" && inputs[1].focus());
        inputs[1].addEventListener("keydown", e => e.key === "Enter" && inputs[2].focus());
        inputs[2].addEventListener("keydown", e => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            e.stopPropagation();
            e.target.blur();
        });
    }

    // Drag and drop functionality for reordering shortcuts
    function setupDragAndDrop() {
        let draggedElement = null;
        let autoScrollInterval = null;
        let dragOffset = { x: 0, y: 0 };
        let isReordering = false;
        let pendingReorder = false;
        let isDragging = false;

        // Cache element positions for smooth gliding animation
        function cachePositions() {
            const map = new Map();
            const entries = dom.shortcutSettingsContainer.querySelectorAll(".shortcutSettingsEntry");
            for (const el of entries) {
                map.set(el, el.getBoundingClientRect().top);
            }
            return map;
        }

        // Animate smooth gliding effect for sibling elements
        function animateGlide(oldPositions) {
            const entries = [...dom.shortcutSettingsContainer.children];
            const newPositions = new Map();

            // Batch read
            entries.forEach(el => {
                if (el !== draggedElement) {
                    newPositions.set(el, el.getBoundingClientRect().top);
                }
            });

            // Batch write
            entries.forEach(el => {
                if (el === draggedElement) return;
                const oldTop = oldPositions.get(el);
                const newTop = newPositions.get(el);
                if (oldTop !== undefined && newTop !== undefined) {
                    const delta = oldTop - newTop;
                    if (delta !== 0) {
                        el.style.transition = "none";
                        el.style.transform = `translateY(${delta}px)`;
                        requestAnimationFrame(() => {
                            el.style.transition = "transform 300ms cubic-bezier(0.4, 0, 0.2, 1)";
                            el.style.transform = "none";
                        });
                    }
                }
            });
        }

        // Auto-scroll functionality
        function handleAutoScroll(clientY) {
            const container = dom.shortcutSettingsContainer;
            const containerRect = container.getBoundingClientRect();
            const scrollThreshold = 50; // pixels from edge to trigger scroll
            const scrollSpeed = 5; // pixels per frame

            // Clear existing interval
            if (autoScrollInterval) {
                clearInterval(autoScrollInterval);
                autoScrollInterval = null;
            }

            // Check if we need to scroll up
            if (clientY - containerRect.top < scrollThreshold && container.scrollTop > 0) {
                autoScrollInterval = setInterval(() => {
                    container.scrollTop = Math.max(0, container.scrollTop - scrollSpeed);
                }, 16); // ~60fps
            }
            // Check if we need to scroll down
            else if (containerRect.bottom - clientY < scrollThreshold &&
                container.scrollTop < container.scrollHeight - container.clientHeight) {
                autoScrollInterval = setInterval(() => {
                    const maxScroll = container.scrollHeight - container.clientHeight;
                    container.scrollTop = Math.min(maxScroll, container.scrollTop + scrollSpeed);
                }, 16); // ~60fps
            }
        }

        // Stop auto-scroll
        function stopAutoScroll() {
            if (autoScrollInterval) {
                clearInterval(autoScrollInterval);
                autoScrollInterval = null;
            }
        }

        // Helper function for drag and drop with cached rect
        let dragElementsCache = [];
        let cacheTimestamp = 0;

        function getSortedElements() {
            const now = Date.now();
            // Cache for 16ms (one frame) to avoid repeated getBoundingClientRect calls
            if (now - cacheTimestamp < 16) {
                return dragElementsCache;
            }

            dragElementsCache = [...dom.shortcutSettingsContainer.querySelectorAll(".shortcutSettingsEntry:not(.dragging):not(.mode-hidden-entry)")]
                .map(el => ({
                    element: el,
                    rect: el.getBoundingClientRect()
                }));
            cacheTimestamp = now;
            return dragElementsCache;
        }

        function getDragAfterElement(y) {
            const elements = getSortedElements();
            let low = 0, high = elements.length - 1;

            while (low <= high) {
                const mid = (low + high) >>> 1;
                const middleY = elements[mid].rect.top + elements[mid].rect.height / 2;
                y < middleY ? (high = mid - 1) : (low = mid + 1);
            }

            return elements[low]?.element || null;
        }

        // Insert element with smooth animation
        function insertElementWithAnimation(element, targetElement, insertBefore = true) {
            const oldPositions = cachePositions();
            const container = dom.shortcutSettingsContainer;

            // Perform DOM insertion
            if (targetElement) {
                if (insertBefore) {
                    // Insert before target element
                    container.insertBefore(element, targetElement);
                } else {
                    // Insert after target element
                    container.insertBefore(element, targetElement.nextSibling);
                }
            } else {
                // Append to end if no target element
                container.appendChild(element);
            }

            animateGlide(oldPositions);
            pendingReorder = true;
        }

        // Common drag logic for both mouse and touch
        function handleDragMove(clientX, clientY) {
            if (!isReordering || !draggedElement) return;

            // Handle auto-scroll
            handleAutoScroll(clientY);

            const afterElement = getDragAfterElement(clientY);

            // Add null/undefined check
            if (afterElement === null || afterElement === undefined) {
                // Move to end
                insertElementWithAnimation(draggedElement, null, false);
                return;
            }

            // Check if we need to reorder
            if (afterElement && afterElement !== draggedElement) {
                // Only move if it's actually a different position
                if (afterElement.previousSibling !== draggedElement) {
                    insertElementWithAnimation(draggedElement, afterElement, true);
                }
            } else if (!afterElement) {
                // Move to end if no after element
                const lastElement = dom.shortcutSettingsContainer.lastElementChild;
                if (lastElement && lastElement !== draggedElement) {
                    insertElementWithAnimation(draggedElement, null, false);
                }
            }
        }

        // Common cleanup logic
        function cleanup() {
            stopAutoScroll();

            // Remove CSS classes
            if (draggedElement) {
                draggedElement.classList.remove("dragging");
            }

            // Only update if we actually made changes
            if (pendingReorder) {
                updateShortcutIndices();
                saveShortcutOrder();
                pendingReorder = false;
            }

            // Reset state
            dom.shortcutSettingsContainer.classList.remove("dragging-ongoing");
            isReordering = false;
            isDragging = false;
            draggedElement = null;
        }

        // ==== MOUSE EVENTS ====
        dom.shortcutSettingsContainer.addEventListener("dragstart", e => {
            const item = e.target.closest(".shortcutSettingsEntry");
            if (item) {
                isReordering = true;
                draggedElement = item;

                // Calculate drag offset
                const rect = item.getBoundingClientRect();
                dragOffset.x = e.clientX - rect.left;
                dragOffset.y = e.clientY - rect.top;

                dom.shortcutSettingsContainer.classList.add("dragging-ongoing");

                // Add CSS classes for styling
                setTimeout(() => {
                    item.classList.add("dragging");
                }, 0);

                e.dataTransfer.effectAllowed = "move";
            }
        });

        dom.shortcutSettingsContainer.addEventListener("dragover", e => {
            e.preventDefault();
            handleDragMove(e.clientX, e.clientY);
        });

        dom.shortcutSettingsContainer.addEventListener("dragend", e => {
            if (!isReordering || !draggedElement) return;
            cleanup();
        });

        // Global event listeners for cleanup
        document.addEventListener("dragend", () => {
            if (isReordering) {
                cleanup();
            }
        });

        // Handle window blur for cleanup
        window.addEventListener("blur", () => {
            if (isReordering || isDragging) {
                cleanup();
            }
        });
    }

    // Updates indices of all shortcut entries after reordering
    function updateShortcutIndices() {
        document.querySelectorAll(".shortcutSettingsEntry").forEach((entry, index) => {
            entry._index = index;
        });
    }

    // Saves the new shortcut order to localStorage
    function saveShortcutOrder() {
        const entries = dom.shortcutSettingsContainer.querySelectorAll(".shortcutSettingsEntry");
        const newOrder = Array.from(entries).map(entry => ({
            name: entry.querySelector(".shortcutName").value,
            url: entry.querySelector(".URL").value,
            icon: entry.querySelector(".iconURL").value,
            workPinned: entry.dataset.workPinned === "true",
            chillPinned: entry.dataset.chillPinned !== "false"
        }));

        // Only save if order has changed
        if (hasOrderChanged(newOrder)) {
            localStorage.setItem("shortcutAmount", newOrder.length.toString());
            newOrder.forEach((item, index) => {
                localStorage.setItem(`shortcutName${index}`, item.name);
                localStorage.setItem(`shortcutURL${index}`, item.url);
                localStorage.setItem(`shortcutWorkPinned${index}`, item.workPinned ? "true" : "false");
                localStorage.setItem(`shortcutChillPinned${index}`, item.chillPinned ? "true" : "false");

                // Try to save icon, skip/clear if quota exceeded
                try {
                    localStorage.setItem(`shortcutIcon${index}`, item.icon || "");
                } catch (iconError) {
                    if (iconError.name === "QuotaExceededError" || iconError.code === 22) {
                        // Remove icon due to quota
                        localStorage.removeItem(`shortcutIcon${index}`);
                        const entry = entries[index];
                        if (entry) entry.querySelector(".iconURL").value = "";
                        item.icon = "";
                    } else {
                        throw iconError;
                    }
                }
            });

            shortcutsCache = newOrder;
            renderAllShortcuts(newOrder);
        }
    }

    // Checks if the shortcut order has changed
    function hasOrderChanged(newOrder) {
        if (newOrder.length !== shortcutsCache.length) return true;

        return newOrder.some((item, index) => {
            const cached = shortcutsCache[index];
            return item.name !== cached.name ||
                item.url !== cached.url ||
                (item.icon || "") !== (cached.icon || "") ||
                Boolean(item.workPinned) !== Boolean(cached.workPinned) ||
                Boolean(item.chillPinned) !== Boolean(cached.chillPinned);
        });
    }

    // Renders empty state for Work Mode when no shortcuts are pinned
    function createWorkEmptyState() {
        const empty = document.createElement("div");
        empty.className = "work-shortcuts-empty";

        const title = document.createElement("p");
        title.className = "work-empty-title";
        title.textContent = getTranslation("workShortcutsEmptyTitle", "No work shortcuts pinned yet");

        const hint = document.createElement("p");
        hint.className = "work-empty-hint";
        hint.textContent = getTranslation("workShortcutsEmptyHint", "Open Edit Shortcuts and click the pin icon on sites you want in Work Mode.");

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "work-empty-btn";
        btn.textContent = getTranslation("manageWorkShortcuts", "Pin Work Shortcuts");
        btn.addEventListener("click", () => {
            const menuBtn = document.getElementById("menuButton");
            const shortcutEditBtn = document.getElementById("shortcutEditButton");
            const menuBarEl = document.getElementById("menuBar");
            if (menuBarEl && (menuBarEl.style.display === "none" || menuBarEl.style.display === "")) {
                menuBtn?.click();
                setTimeout(() => shortcutEditBtn?.click(), 80);
            } else {
                shortcutEditBtn?.click();
            }
        });

        empty.append(title, hint, btn);
        return empty;
    }

    // Renders all shortcuts in the main view
    function renderAllShortcuts(order) {
        dom.shortcutsContainer.innerHTML = "";

        if (isWorkMode()) {
            dom.shortcuts.style.display = "flex";
            const pinnedItems = order.filter(item => item.workPinned);
            if (pinnedItems.length === 0) {
                dom.shortcutsContainer.classList.add("work-empty");
                dom.shortcutsContainer.appendChild(createWorkEmptyState());
                return;
            }
            dom.shortcutsContainer.classList.remove("work-empty");
            const fragment = document.createDocumentFragment();
            pinnedItems.forEach((item, index) => {
                fragment.appendChild(createShortcutElement(item.name, item.url, item.icon, index));
            });
            dom.shortcutsContainer.appendChild(fragment);
            return;
        }

        dom.shortcutsContainer.classList.remove("work-empty");
        updateDockVisibility();
        if (dom.shortcutsCheckbox.checked) {
            const chillItems = order.filter(item => item.chillPinned !== false);
            const fragment = document.createDocumentFragment();
            chillItems.forEach((item, index) => {
                fragment.appendChild(createShortcutElement(item.name, item.url, item.icon, index));
            });
            dom.shortcutsContainer.appendChild(fragment);
        }
        loadMostVisitedShortcuts();
    }

    function updateDockVisibility() {
        if (isWorkMode()) {
            dom.shortcuts.style.display = "flex";
            return;
        }
        const dockVisible = dom.shortcutsCheckbox.checked || Boolean(dom.mostVisitedCheckbox?.checked);
        dom.shortcuts.style.display = dockVisible ? "flex" : "none";
        saveDisplayStatus("shortcutsDisplayStatus", dockVisible ? "flex" : "none");

        dom.adaptiveIconField.classList.toggle("inactive", !dockVisible);
        saveActiveStatus("adaptiveIconField", dockVisible ? "active" : "inactive");
    }

    // ---- Most Visited Sites ----
    function getMostVisitedCount() {
        const n = parseInt(localStorage.getItem(MOST_VISITED_COUNT_KEY), 10);
        if (!Number.isFinite(n)) return MOST_VISITED_DEFAULT;
        return Math.min(MOST_VISITED_MAX, Math.max(MOST_VISITED_MIN, n));
    }

    function toggleOptionsVisibility(container, show) {
        if (!container) return;
        container.classList.toggle("not-applicable", !show);
        container.inert = !show;
    }

    function updateMostVisitedUI() {
        if (!dom.mostVisitedCount || !dom.mostVisitedCheckbox) return;
        const count = getMostVisitedCount();
        const shortcutsOn = dom.shortcutsCheckbox.checked;
        const mvOn = dom.mostVisitedCheckbox.checked;

        dom.mostVisitedCount.textContent = localizeNumbers(String(count), currentLanguage);
        dom.mostVisitedMinus.disabled = !mvOn || count <= MOST_VISITED_MIN;
        dom.mostVisitedPlus.disabled = !mvOn || count >= MOST_VISITED_MAX;
        toggleOptionsVisibility(dom.shortcutsOptions, shortcutsOn);
        toggleOptionsVisibility(dom.mostVisitedOptions, mvOn);
    }

    function setMostVisitedCount(count) {
        if (!dom.mostVisitedCheckbox.checked) return;
        const clamped = Math.min(MOST_VISITED_MAX, Math.max(MOST_VISITED_MIN, count));
        localStorage.setItem(MOST_VISITED_COUNT_KEY, String(clamped));
        updateMostVisitedUI();
        loadMostVisitedShortcuts();
    }

    async function ensureTopSitesPermission() {
        const granted = await requestOptionalPermission({ permissions: ["topSites"] }, "mostVisitedUnsupported");
        if (!granted) return false;
        const api = isFirefox ? browser?.topSites : chrome?.topSites;
        if (!api?.get) {
            await alertPrompt(getTranslation("mostVisitedUnsupported"));
            return false;
        }
        return true;
    }

    function normalizeSiteKey(rawUrl) {
        try {
            const u = new URL(normalizeUrl(rawUrl));
            const host = u.host.replace(/^www\./i, "").toLowerCase();
            const path = u.pathname.replace(/\/$/, "");
            return `${host}${path}${u.search}`;
        } catch {
            return String(rawUrl || "").trim().toLowerCase();
        }
    }

    async function loadMostVisitedShortcuts() {
        const token = ++mostVisitedLoadToken;
        dom.shortcutsContainer.querySelectorAll(".most-visited-shortcut").forEach(el => el.remove());

        if (isWorkMode() || !dom.mostVisitedCheckbox?.checked) return;

        const api = isFirefox ? browser?.topSites : (isChromiumBased ? chrome?.topSites : null);
        if (!api?.get) return;

        try {
            const sites = isFirefox
                ? await api.get()
                : await new Promise(resolve => api.get(res => {
                    if (chrome.runtime.lastError) resolve([]);
                    else resolve(res || []);
                }));

            if (token !== mostVisitedLoadToken) return;

            const showManual = dom.shortcutsCheckbox.checked;
            const manualCount = showManual ? (parseInt(localStorage.getItem("shortcutAmount")) || shortcutsCache.length) : 0;
            const manualKeys = new Set();
            if (showManual) {
                for (let i = 0; i < manualCount; i++) {
                    const url = localStorage.getItem(`shortcutURL${i}`) || shortcutsCache[i]?.url;
                    if (url) manualKeys.add(normalizeSiteKey(url));
                }
            }

            const filtered = (sites || [])
                .filter(site => /^https?:\/\//i.test(site.url || "") && !manualKeys.has(normalizeSiteKey(site.url)))
                .slice(0, getMostVisitedCount());

            const fragment = document.createDocumentFragment();
            filtered.forEach((site, i) => {
                let fallbackTitle = site.url;
                try {
                    fallbackTitle = new URL(site.url).hostname.replace(/^www\./i, "");
                } catch { /* ignore */ }
                const el = createShortcutElement(site.title || fallbackTitle, site.url, "", manualCount + i);
                el.classList.add("most-visited-shortcut");
                fragment.appendChild(el);
            });
            dom.shortcutsContainer.appendChild(fragment);
        } catch (err) {
            console.warn("Unable to load most visited sites:", err);
        }
    }

    async function handleMostVisitedToggle() {
        if (this.checked) {
            const allowed = await ensureTopSitesPermission();
            if (!allowed) {
                this.checked = false;
                saveCheckboxState(MOST_VISITED_KEY, this);
                updateMostVisitedUI();
                return;
            }
        }
        saveCheckboxState(MOST_VISITED_KEY, this);
        updateDockVisibility();
        updateMostVisitedUI();
        loadMostVisitedShortcuts();
    }

    // Handles the shortcuts toggle checkbox change
    function handleShortcutsToggle() {
        const isChecked = this.checked;
        saveCheckboxState("shortcutsCheckboxState", this);

        updateDockVisibility();

        dom.shortcutEditField.classList.toggle("inactive", !isChecked);
        saveActiveStatus("shortcutEditField", isChecked ? "active" : "inactive");

        updateMostVisitedUI();
        renderAllShortcuts(shortcutsCache);
    }

    // Handles the adaptive icon toggle checkbox change
    function handleAdaptiveIconToggle() {
        saveCheckboxState("adaptiveIconToggle", this);
        if (this.checked) {
            dom.shortcutsContainer.classList.add("adaptive-icons");
        } else {
            dom.shortcutsContainer.classList.remove("adaptive-icons");
        }
    }

    // Adds a new shortcut
    function addNewShortcut(name = PLACEHOLDER.name, url = PLACEHOLDER.url) {
        const currentAmount = parseInt(localStorage.getItem("shortcutAmount")) || shortcutsCache.length;
        if (currentAmount >= MAX_SHORTCUTS) {
            alertPrompt(getTranslation("shortcutLimitReached").replace("{max}", localizeNumbers(String(MAX_SHORTCUTS), currentLanguage)));
            return;
        }

        const newAmount = currentAmount + 1;
        localStorage.setItem("shortcutAmount", newAmount.toString());

        if (currentAmount >= 1) {
            document.querySelectorAll(".shortcutDelete button.inactive").forEach(b => {
                b.classList.remove("inactive");
            });
        }

        if (newAmount === MAX_SHORTCUTS) {
            dom.newShortcutButton.classList.add("inactive");
        }

        // New shortcut added in Work Mode stays only in Work Mode; added in Chill Mode stays only in Chill Mode
        const inWork = isWorkMode();
        const entry = createShortcutEntry(name, url, "", false, currentAmount, inWork, !inWork);
        dom.shortcutSettingsContainer.appendChild(entry);

        saveShortcut(entry);
        syncSettingsEntriesVisibility();
        renderAllShortcuts(shortcutsCache);
    }

    // Deletes a shortcut from the current mode (unpins if it is also used in the other mode)
    function deleteShortcut(entry) {
        const inWork = isWorkMode();
        const isInOtherMode = inWork
            ? entry.dataset.chillPinned !== "false"
            : entry.dataset.workPinned === "true";

        if (isInOtherMode) {
            if (inWork) {
                entry.dataset.workPinned = "false";
            } else {
                entry.dataset.chillPinned = "false";
            }
            saveShortcut(entry);
            syncSettingsEntriesVisibility();
            renderAllShortcuts(shortcutsCache);
            return;
        }

        const currentAmount = parseInt(localStorage.getItem("shortcutAmount")) || shortcutsCache.length;
        if (currentAmount <= 1) return;

        const index = entry._index;
        entry.remove();

        // Update localStorage
        localStorage.setItem("shortcutAmount", (currentAmount - 1).toString());
        for (let i = index; i < currentAmount - 1; i++) {
            const nextEntry = dom.shortcutSettingsContainer.children[i];
            nextEntry._index = i;
            saveShortcut(nextEntry);
        }
        shortcutsCache.length = currentAmount - 1;
        localStorage.removeItem(`shortcutName${currentAmount - 1}`);
        localStorage.removeItem(`shortcutURL${currentAmount - 1}`);
        localStorage.removeItem(`shortcutIcon${currentAmount - 1}`);
        localStorage.removeItem(`shortcutWorkPinned${currentAmount - 1}`);
        localStorage.removeItem(`shortcutChillPinned${currentAmount - 1}`);

        dom.newShortcutButton.classList.remove("inactive");
        syncSettingsEntriesVisibility();
        renderAllShortcuts(shortcutsCache);
    }

    // Resets all shortcuts to default
    async function resetShortcuts() {
        if (!(await confirmPrompt(translations[currentLanguage]?.resetShortcutsPrompt || translations["en"].resetShortcutsPrompt)))
            return;

        // Animation for shortcut elements
        const shortcutEntries = [...dom.shortcutSettingsContainer.querySelectorAll(".shortcutSettingsEntry")];
        shortcutEntries.forEach(el => el.classList.add("reset-shift-animation"));

        // Animation for reset button
        const svg = dom.resetShortcutsButton.querySelector("svg");
        svg.classList.add("rotate-animation");

        // Clear storage
        for (let i = 0; i < (localStorage.getItem("shortcutAmount") || 0); i++) {
            localStorage.removeItem(`shortcutName${i}`);
            localStorage.removeItem(`shortcutURL${i}`);
            localStorage.removeItem(`shortcutIcon${i}`);
            localStorage.removeItem(`shortcutWorkPinned${i}`);
            localStorage.removeItem(`shortcutChillPinned${i}`);
        }
        localStorage.removeItem("shortcutAmount");
        localStorage.removeItem(DEFAULT_SHORTCUTS_SEEDED_KEY);

        // Wait for animations of shortcut elements to complete
        await new Promise(resolve => setTimeout(resolve, 300));

        // Reset UI
        dom.shortcutSettingsContainer.innerHTML = "";
        dom.shortcutsContainer.innerHTML = "";
        dom.newShortcutButton.classList.remove("inactive");
        setTimeout(() => svg.classList.remove("rotate-animation"), 500);

        // Reload
        loadShortcuts();
    }

    // Saves a single shortcut to localStorage
    function saveShortcut(entry) {
        const index = entry._index;
        const name = entry.querySelector(".shortcutName").value;
        const url = entry.querySelector(".URL").value;
        const iconInput = entry.querySelector(".iconURL");
        const icon = iconInput.value || "";
        const workPinned = entry.dataset.workPinned === "true";
        const chillPinned = entry.dataset.chillPinned !== "false";

        localStorage.setItem(`shortcutName${index}`, name);
        localStorage.setItem(`shortcutURL${index}`, url);
        localStorage.setItem(`shortcutWorkPinned${index}`, workPinned ? "true" : "false");
        localStorage.setItem(`shortcutChillPinned${index}`, chillPinned ? "true" : "false");

        // Try to save icon separately to handle quota errors gracefully
        try {
            localStorage.setItem(`shortcutIcon${index}`, icon);
        } catch (iconError) {
            if (iconError.name === "QuotaExceededError" || iconError.code === 22) {
                // Icon is too large, clear it from input and localStorage
                iconInput.value = "";
                localStorage.removeItem(`shortcutIcon${index}`);

                const iconStorageQuotaMessage = translations[currentLanguage]?.iconStorageQuotaMessage || translations["en"].iconStorageQuotaMessage;
                alertPrompt(iconStorageQuotaMessage);
            } else {
                throw iconError;
            }
        }

        shortcutsCache[index] = { name, url, icon: iconInput.value || "", workPinned, chillPinned };
    }

    // Re-render shortcuts and Edit Shortcuts view when switching between Work Mode and Chill Mode
    document.addEventListener("workspaceModeChange", () => {
        syncSettingsEntriesVisibility();
        renderAllShortcuts(shortcutsCache);
    });

    // Update pin button tooltips after language initialization
    window.addEventListener("load", () => {
        syncSettingsEntriesVisibility();
        if (isWorkMode()) {
            renderAllShortcuts(shortcutsCache);
        }
    });

    // Used by "Add to shortcuts" in bookmarks.js
    globalThis.addNewShortcut = addNewShortcut;
});
