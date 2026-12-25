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

    // Forces a perfect circle, whatever the stylesheet says
    function makeCircle(el, size) {
        Object.assign(el.style, {
            width: size + "px", height: size + "px",
            minWidth: size + "px", minHeight: size + "px",
            flex: "0 0 " + size + "px",
            padding: "0", borderRadius: "50%", cursor: "pointer",
            display: "inline-flex", alignItems: "center",
            justifyContent: "center", fontSize: "20px"
        });
    }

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
        <div class="swatches" style="display:flex;flex-wrap:wrap;gap:16px"></div>
        <div class="editor" hidden>
            <div class="preview" style="height:80px;border-radius:20px"></div>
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
        makeCircle(b, 50);
        b.style.background = background;
        b.style.border = "2px solid var(--border)";
        if (selected) {
            b.style.boxShadow = "0 0 0 3px var(--surface), 0 0 0 5px var(--accent)";
        }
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
        swatch("var(--soft, #eef1f8)", "Create theme", false, () => {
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
    themeButton.textContent = "🎨";
    themeButton.setAttribute("aria-label", "Change theme");
    makeCircle(themeButton, 38);
    themeButton.style.marginLeft = "auto";
    themeButton.style.border = "2px solid var(--accent)";
    themeButton.addEventListener("click", () => {
        draw();
        themeModal.classList.add("open");
    });
    const topNew = document.getElementById("top-new-chat");
    topNew.before(themeButton);
    topNew.style.marginLeft = "0";

    paint(data.list[data.active]);
    /* ---------- Tools ---------- */

    const toolsModal = makeModal("Tools", `<div class="tools-list"></div>`);
    const list = toolsModal.querySelector(".tools-list");
    let phoneFolder = null;

    async function showTools() {
        toolsModal.classList.add("open");
        list.style.whiteSpace = "normal";
        list.textContent = "Loading… (the server may take a minute to wake)";
        try {
            const res = await fetch(CONFIG.API_URL + "/tools");
            if (!res.ok) throw new Error("Server error " + res.status);
            const { tools } = await res.json();
            list.innerHTML = tools.map(t => `
                <button type="button" class="tool-card" data-tool="${escapeHTML(t.name)}"
                    style="display:block;width:100%;text-align:left">
                    <strong>${escapeHTML(t.name.replace(/_/g, " "))}</strong>
                    <small>${escapeHTML(t.description)}</small>
                </button>`).join("");
        } catch (err) {
            list.textContent = "Could not load tools: " + err.message;
        }
    }

    async function getFolder() {
        if (!window.showDirectoryPicker) {
            throw new Error("Please use the latest Chrome on Android.");
        }
        if (!phoneFolder) {
            phoneFolder = await window.showDirectoryPicker({ mode: "readwrite" });
        }
        return phoneFolder;
    }

    async function exists(dir, name) {
        for await (const key of dir.keys()) {
            if (key === name) return true;
        }
        return false;
    }

    async function runTool(name) {
        try {
            const root = await getFolder(); // shows Allow / Deny
            list.style.whiteSpace = "pre-wrap";

            if (name === "list_files") {
                const items = [];
                for await (const [n, h] of root.entries()) {
                    items.push((h.kind === "directory" ? "📁 " : "📄 ") + n);
                }
                list.textContent = items.join("\n") || "Folder is empty.";
                return;
            }

            const path = prompt("File or folder name:");
            if (!path) return;
            const parts = path.split("/").filter(Boolean);
            const last = parts.pop();
            if (!last) return;

            let dir = root;
            for (const part of parts) {
                dir = await dir.getDirectoryHandle(part);
            }

            if (name === "file_exists") {
                list.textContent = (await exists(dir, last)) ? "Yes, it exists." : "Not found.";
            } else if (name === "create_directory") {
                await dir.getDirectoryHandle(last, { create: true });
                list.textContent = "Folder ready: " + path;
            } else if (name === "read_file") {
                const file = await (await dir.getFileHandle(last)).getFile();
                list.textContent = await file.text();
            } else if (name === "delete_file") {
                await dir.getFileHandle(last); // files only
                if (!confirm("Delete " + path + "?")) return;
                await dir.removeEntry(last);
                list.textContent = "Deleted: " + path;
            } else if (name === "create_file" || name === "write_file") {
                const there = await exists(dir, last);
                if (there && name === "create_file") {
                    throw new Error("File already exists.");
                }
                const content = prompt("Text to put in the file:");
                if (content === null) return;
                if (there && !confirm("Replace " + path + "?")) return;
                const handle = await dir.getFileHandle(last, { create: true });
                const writer = await handle.createWritable();
                await writer.write(content);
                await writer.close();
                list.textContent = "Saved: " + path;
            }
        } catch (err) {
            list.textContent = err.name === "AbortError"
                ? "Permission not given."
                : "Error: " + err.message;
        }
    }

    list.addEventListener("click", e => {
        const card = e.target.closest("[data-tool]");
        if (card) runTool(card.dataset.tool);
    });

    /* ---------- Sidebar buttons ---------- */

    function sidebarButton(text, onClick) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "sidebar-button";
        b.textContent = text;
        b.addEventListener("click", () => {
            closeSidebar();
            onClick();
        });
        return b;
    }

    document.querySelector(".sidebar-bottom").prepend(
        sidebarButton("🎨 Themes", () => themeButton.click()),
        sidebarButton("🛠 Tools", showTools)
    );
})();