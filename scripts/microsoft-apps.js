/*
 * Material You New Tab
 * Copyright (c) 2024-2026 Prem, 2023-2025 XengShi
 * Licensed under the GNU General Public License v3.0 (GPL-3.0)
 * You should have received a copy of the GNU General Public License along with this program.
 * If not, see <https://www.gnu.org/licenses/>.
 */

// ------------------------ Microsoft Apps Menu -----------------------------------
document.addEventListener("DOMContentLoaded", function () {
    const microsoftIconContainer = document.getElementById("microsoftIconContainer");
    const microsoftAppsCont = document.getElementById("microsoftAppsCont");
    const microsoftAppsCheckbox = document.getElementById("microsoftAppsCheckbox");
    const googleIconContainer = document.getElementById("iconContainer");
    const googleAppsCont = document.getElementById("googleAppsCont");

    if (!microsoftIconContainer || !microsoftAppsCont) return;

    function closeMicrosoftAppsMenu() {
        microsoftIconContainer.style.display = "none";
        microsoftAppsCont.classList.remove("menu-open");
    }

    // Expose helper so Google Apps can close this menu if opened
    globalThis.closeMicrosoftAppsMenu = closeMicrosoftAppsMenu;

    // Toggle menu and tooltip visibility
    microsoftAppsCont.addEventListener("click", function (event) {
        const isMenuVisible = microsoftIconContainer.style.display === "grid";

        // Close Google Apps menu if open to avoid overlap
        if (!isMenuVisible && googleIconContainer && googleIconContainer.style.display === "grid") {
            googleIconContainer.style.display = "none";
            googleAppsCont?.classList.remove("menu-open");
        }

        // Toggle menu visibility
        microsoftIconContainer.style.display = isMenuVisible ? "none" : "grid";

        // Add or remove the class to hide the tooltip
        if (!isMenuVisible) {
            microsoftIconContainer.style.animation = "panelScaleIn 200ms cubic-bezier(0.4, 0, 0.2, 1) forwards";
            microsoftAppsCont.classList.add("menu-open");
        } else {
            microsoftAppsCont.classList.remove("menu-open");
        }

        event.stopPropagation();
    });

    // Close menu when clicking outside
    document.addEventListener("click", function (event) {
        const isClickInside =
            microsoftIconContainer.contains(event.target) || microsoftAppsCont.contains(event.target);

        if (!isClickInside && microsoftIconContainer.style.display === "grid") {
            closeMicrosoftAppsMenu();
        }
    });

    // Save and load visibility toggle state independently from Google Apps
    if (microsoftAppsCheckbox) {
        microsoftAppsCheckbox.addEventListener("change", function () {
            saveCheckboxState("microsoftAppsCheckboxState", microsoftAppsCheckbox);
            if (microsoftAppsCheckbox.checked) {
                microsoftAppsCont.style.display = "flex";
                saveDisplayStatus("microsoftAppsDisplayStatus", "flex");
            } else {
                closeMicrosoftAppsMenu();
                microsoftAppsCont.style.display = "none";
                saveDisplayStatus("microsoftAppsDisplayStatus", "none");
            }
        });

        // Default to visible when no preference has been saved yet
        loadCheckboxState("microsoftAppsCheckboxState", microsoftAppsCheckbox, true);
        if (localStorage.getItem("microsoftAppsDisplayStatus") === null) {
            saveDisplayStatus("microsoftAppsDisplayStatus", "flex");
        }
        loadDisplayStatus("microsoftAppsDisplayStatus", microsoftAppsCont);
    }
});
