"use strict";

(function () {
    const COLORS = {
        blue: "#536dfe", midnight: "#111827", snow: "#d5d8de",
        purple: "#8056d9", ocean: "#159bad", sunset: "#e36c3e"
    };
    const STORE = "volby_custom";
    const VARS = ["--accent", "--accent-dark", "--accent-soft", "--grad", "--tint", "--user-text"];

    let data = { list: [], active: -1 };
    try {
        const saved = JSON.parse(localStorage.getItem(STORE));
        if (saved && Array.isArray(saved.list)) data = saved;
    } catch {}

    const save = () => localStorage.setItem(STORE, JSON.stringify(data));
    const gradient = t => `linear-gradient(${t.angle}deg, ${t.a}, ${t.b})`;

    const isLight = hex => {
        const n = parseInt(hex.slice(1), 16);
        return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160;
    };

    function paint(t) {
        const s = document.body.style;
        VARS.forEach(v => s.removeProperty(v));
        if (!t) return;
        s.setProperty("--accent", t.a);
        s.setProperty("--accent-dark", t.b);
        s.setProperty("--accent-soft", t.a + "33");
        s.setProperty("--grad", gradient(t));
        s.setProperty("--tint", `linear-gradient(${t.angle}deg, ${t.a}26, ${t.b}26)`);
        s.setProperty("--user-text", isLight(t.a) && isLight(t.b) ? "#111827" : "#ffffff");
    }

    function makeModal(title, html) {
        const m = document.createElement("div");
        m.className = "modal";
        m.innerHTML = `
            <div class="modal-card">
                <div class="modal-header">
                    <h2>${title}</h2>
                    <button class="icon-button close" type="button" aria-label="Close">×</button>
                </div>
                <div class="modal-body">${html}</div>
            </div>`;
        m.addEventListener("click", e => {
            if (e.target === m || e.target.closest(".close")) m.classList.remove("open");
        });
        document.body.appendChild(m);
        return m;
    }

    /* ---------- Themes ---------- */

    const themeModal = makeModal("Themes", `
        <div class="swatches"></div>
        <div class="editor" hidden>
            <div class="preview"></div>
            <label>Color 1 <input type="color" class="c1" value="#ff5f9e"></label>
            <label>Color 2 <input type="color" class="c2" value="#6a5cff"></label>
            <label>Angle <input type="range" class="angle" min="0" max="360" value="135"></label>
            <button type="button" class="pill save">Save theme</button>
        </div>
        <button type="button" class="pill remove" hidden>Delete selected theme</button>`);

    const $ = sel => themeModal.querySelector(sel);
    const editor = $(".editor");

    const draft = () => ({ a: $(".c1").value, b: $(".c2").value, angle: $(".angle").value });
    const preview = () => { $(".preview").style.background = gradient(draft()); };
    editor.addEventListener("input", preview);

    function swatch(background, label, selected, onClick) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "swatch" + (selected ? " selected" : "");
        b.style.background = background;
        b.setAttribute("aria-label", label);
        b.addEventListener("click", onClick);
        $(".swatches").appendChild(b);
        return b;
    }

    function draw() {
        $(".swatches").innerHTML = "";
        THEMES.forEach(name => {
            const selected = data.active < 0 && document.body.dataset.theme === name;
            swatch(COLORS[name], name + " theme", selected, () => {
                data.active = -1;
                setTheme(name);
                paint(null);
                save();
                draw();
            });
        });
        data.list.forEach((t, i) => {
            swatch(gradient(t), "Custom theme " + (i + 1), data.active === i, () => {
                data.active = i;
                paint(t);
                save();
                draw();
            });
        });
        swatch("var(--surface-soft)", "Create theme", false, () => {
            editor.hidden = !editor.hidden;
            preview();
        }).textContent = "＋";
        $(".remove").hidden = data.active < 0;
    }

    $(".save").addEventListener("click", () => {
        if (data.list.length >= 8) {
            alert("You can save 8 themes. Delete one first.");
            return;
        }
        data.list.push(draft());
        data.active = data.list.length - 1;
        paint(data.list[data.active]);
        save();
        editor.hidden = true;
        draw();
    });

    $(".remove").addEventListener("click", () => {
        data.list.splice(data.active, 1);
        data.active = -1;
        paint(null);
        save();
        draw();
    });

    const themeButton = document.createElement("button");
    themeButton.id = "theme-button";
    themeButton.type = "button";
    themeButton.setAttribute("aria-label", "Change theme");
    themeButton.addEventListener("click", () => {
        draw();
        themeModal.classList.add("open");
    });
    document.getElementById("top-new-chat").before(themeButton);

    paint(data.list[data.active]);

    /* ---------- Tools ---------- */

    const toolsModal = makeModal("Tools", `<div class="tools-list"></div>`);
    const list = toolsModal.querySelector(".tools-list");

    const toolsButton = document.createElement("button");
    toolsButton.type = "button";
    toolsButton.className = "sidebar-button";
    toolsButton.textContent = "🛠 Tools";
    toolsButton.addEventListener("click", async () => {
        closeSidebar();
        toolsModal.classList.add("open");
        list.textContent = "Loading… (the server may take a minute to wake)";
        try {
            const res = await fetch(CONFIG.API_URL + "/tools");
            if (!res.ok) throw new Error("Server error " + res.status);
            const { tools } = await res.json();
            list.innerHTML = tools.map(t => `
                <div class="tool-card">
                    <strong>${escapeHTML(t.name.replace(/_/g, " "))}</strong>
                    <small>${escapeHTML(t.description)}</small>
                </div>`).join("");
        } catch (err) {
            list.textContent = "Could not load tools: " + err.message;
        }
    });
    document.querySelector(".sidebar-bottom").prepend(toolsButton);
    themeButton.textContent = "🎨";

    const sideTheme = document.createElement("button");
    sideTheme.type = "button";
    sideTheme.className = "sidebar-button";
    sideTheme.textContent = "🎨 Themes";
    sideTheme.addEventListener("click", () => {
        closeSidebar();
        themeButton.click();
    });
    document.querySelector(".sidebar-bottom").prepend(sideTheme);
    const css = document.createElement("style");
    css.textContent = `
        .swatches { display: flex; flex-wrap: wrap; gap: 14px; }
        .swatches .swatch {
            width: 48px; height: 48px; min-width: 48px; padding: 0;
            flex: 0 0 48px; border-radius: 50%;
            border: 2px solid var(--border);
            color: var(--text); font-size: 22px; cursor: pointer;
        }
        .swatches .swatch.selected {
            box-shadow: 0 0 0 3px var(--surface), 0 0 0 5px var(--accent);
        }
        #theme-button {
            width: 38px; height: 38px; flex-shrink: 0; margin-left: auto;
            border-radius: 50%; border: 2px solid var(--accent);
            background: var(--surface-soft); cursor: pointer;
        }
        #theme-button + .top-new-chat { margin-left: 10px; border-radius: 50%; }
        .editor:not([hidden]) { display: grid; gap: 12px; margin-top: 18px; }
        .editor label { display: flex; justify-content: space-between; align-items: center; }
        .preview { height: 80px; border-radius: 16px; }
        .pill {
            padding: 11px 18px; border-radius: 30px; cursor: pointer;
            background: var(--accent); color: white; margin-top: 8px;
        }
        .pill[hidden] { display: none; }
    `;
    document.head.appendChild(css);
})();