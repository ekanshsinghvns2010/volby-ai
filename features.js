"use strict";

(function () {
    const bottom = document.querySelector(".sidebar-bottom");

    // Theme picker
    const picker = document.createElement("div");
    picker.className = "theme-picker";
    const colors = {
        blue: "#536dfe", midnight: "#111827", snow: "#d5d8de",
        purple: "#8056d9", ocean: "#159bad", sunset: "#e36c3e"
    };
    THEMES.forEach(name => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "theme-dot";
        dot.style.background = colors[name];
        dot.title = name;
        dot.setAttribute("aria-label", name + " theme");
        dot.addEventListener("click", () => setTheme(name));
        picker.appendChild(dot);
    });

    // Tools button and modal
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sidebar-button";
    button.textContent = "🛠 Tools";

    const modal = document.createElement("div");
    modal.className = "modal";
    modal.innerHTML = `
        <div class="modal-card">
            <div class="modal-header">
                <h2>Tools</h2>
                <button class="icon-button" type="button" aria-label="Close">×</button>
            </div>
            <div class="modal-body tools-list"></div>
        </div>`;
    document.body.appendChild(modal);
    const list = modal.querySelector(".tools-list");

    modal.addEventListener("click", e => {
        if (e.target === modal || e.target.closest(".icon-button")) {
            modal.classList.remove("open");
        }
    });

    button.addEventListener("click", async () => {
        closeSidebar();
        modal.classList.add("open");
        list.textContent = "Loading… (the server may take a minute to wake)";
        try {
            const res = await fetch(CONFIG.API_URL + "/tools");
            if (!res.ok) throw new Error("Server error " + res.status);
            const { tools } = await res.json();
            list.textContent = typeof tools === "string"
                ? tools
                : JSON.stringify(tools, null, 2);
        } catch (err) {
            list.textContent = "Could not load tools: " + err.message;
        }
    });

    bottom.prepend(picker, button);
})();