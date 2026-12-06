"use strict";

(() => {
  const { kinds, fonts, fontLabels, element: el, starter, moduleDefaults, setModuleLanguage, createRenderer, clamp } = window.WallStudio;
  const $ = (id) => document.getElementById(id);
  const iconPaths = {
    window: "M3 5h18v14H3zM3 9h18m-14-2h1m2 0h1m2 0h1",
    desktop: "M3 4h18v13H3zm9 13v4m-5 0h10",
    folder: "M3 7h6l2 2h10v10H3z",
    save: "M4 4h13l3 3v13H4zM8 4v6h8V4m1 16v-6H7v6",
    download: "M12 3v12m-4-4 4 4 4-4m-12 6v3h16v-3",
    grid: "M4 4h16v16H4zm0 5h16M4 15h16M9 4v16m6-16v16",
    eye: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9.7 9a2.4 2.4 0 1 1 3.45 2.15c-.7.35-1.15.8-1.15 1.85m0 3 .01 0",
    plus: "M12 5v14M5 12h14",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v5l3 2",
    weather: "M7 16h10a3.5 3.5 0 0 0 .4-7 5.4 5.4 0 0 0-10.2.67A3.2 3.2 0 0 0 7 16Zm1 3-.8 2m4.8-2-.8 2m4.8-2-.8 2",
    calendar: "M4 5h16v16H4zm0 5h16M8 3v4m8-4v4m-8 7h1m3 0h1m3 0h1m-9 3h1m3 0h1",
    timer: "M20 13a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-8-4v4l2 1m-4-13h4m-2 0v3m5 1 2-2",
    music: "M10 17V6l10-2v11M10 17a3.5 2.5 0 1 1-7 0 3.5 2.5 0 0 1 7 0Zm10-2a3.5 2.5 0 1 1-7 0 3.5 2.5 0 0 1 7 0Z",
    image: "M3 4h18v16H3zm0 13 5-5 4 3 3-3 6 5m-6-9h.01",
    layers: "M4 4h16v16H4zm0 5h16m-16 5h16M9 9v11",
    cpu: "M6 6h12v12H6zm4 4h4v4h-4zM9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m12 0h3m-18 6h3m12 0h3",
    note: "M5 3h14v18H5zm3 5h8m-8 4h8m-8 4h5",
    close: "m6 6 12 12M18 6 6 18",
    copy: "M8 8h12v12H8zM16 8V4H4v12h4",
    front: "M3 3h11v11H3zm11 7h6v10H10v-6",
    back: "M10 10h11v11H10zm0 4H4V4h10v6",
    trash: "M4 6h16M9 6V3h6v3m3 0-1 14H7L6 6m4 4v6m4-6v6",
    reset: "M4 12a8 8 0 1 1 2 5m-2-5V7m0 5h5",
    palette: "M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 1.1-3.23 1.42 1.42 0 0 1 .86-2.56H18A3 3 0 0 0 21 12a9 9 0 0 0-9-9ZM7 11h.01M10 7h.01m5 .5h.01m2.5 3.5h.01",
  };
  const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[name] || ""}"/></svg>`;
  const icon = (name, className = "") => {
    const node = el("span", { "data-icon": name, class: className });
    node.innerHTML = svg(name);
    return node;
  };
  for (const node of document.querySelectorAll("[data-icon]")) node.innerHTML = svg(node.dataset.icon);
  const stage = $("stage");
  const renderer = createRenderer(stage, { editor: true });
  let project = starter(), selected = project.modules[0].id, panel = "module", preview = false, snap = true;
  let db, writeTimer, saveSeries = Promise.resolve(), toastTimer, pairingKey = "", gesture = null;
  const past = [], future = [], rawFiles = new Map(), blobUrls = new Map();
  const mimeTypes = {
    "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif",
    "font/woff2": "woff2", "font/woff": "woff", "font/ttf": "ttf", "font/otf": "otf",
  };
  const fontMime = { woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" };
  const idPattern = /^a[0-9a-f]{32}$/;
  const workspaceFiles = () => Object.fromEntries([...Object.entries(project.assets)].map(([id, meta]) =>
    [id, { ...meta, url: meta.builtin ? "/starter.jpg" : blobUrls.get(id) }]));
  const selectedModule = () => project.modules.find(module => module.id === selected);
  const clone = (value) => structuredClone(value);
  const px = (value, axis) => Math.round(value * project[axis]);
  const colorRx = /^#[0-9a-f]{6}$/i;
  const profileColors = ["background", "header", "text", "accent", "border"];
  function cleanProfiles(input) {
    if (!Array.isArray(input)) return [];
    return input.slice(0, 60).filter(profile => profile && typeof profile.name === "string" &&
      profileColors.every(key => typeof profile.colors?.[key] === "string" && colorRx.test(profile.colors[key])))
      .map(profile => ({ name: profile.name.trim().slice(0, 60) || "Мой профиль",
        colors: Object.fromEntries(profileColors.map(key => [key, profile.colors[key]])),
        opacity: Number.isFinite(profile.opacity) ? clamp(profile.opacity, 5, 100) : 100 }));
  }
  let colorProfiles = [];
  try { colorProfiles = cleanProfiles(JSON.parse(localStorage.getItem("wallpaper-studio-color-profiles") || "[]")); } catch {}

  function persistProfiles() {
    try { localStorage.setItem("wallpaper-studio-color-profiles", JSON.stringify(colorProfiles)); }
    catch { toast("Не удалось сохранить библиотеку профилей. Скачай макет, чтобы сохранить профили в файле."); }
  }

  function profileControls(model) {
    const box = el("div", { class: "profile-controls" });
    const select = el("select", { "aria-label": "Цветовой профиль" });
    select.append(el("option", { value: "" }, "Выбери профиль"));
    colorProfiles.forEach((profile, index) => select.append(el("option", { value: index }, profile.name)));
    const name = el("input", { type: "text", maxlength: 60, placeholder: "Например, красный терминал", "aria-label": "Название цветового профиля" });
    const previewColors = el("div", { class: "profile-swatches", "aria-hidden": "true" });
    const actions = el("div", { class: "asset-actions" });
    const apply = button("Применить профиль", () => {
      const profile = colorProfiles[Number(select.value)];
      if (select.value === "" || !profile) return;
      change(() => Object.assign(model.style, profile.colors, { opacity: profile.opacity }), true);
      toast(`Применён профиль «${profile.name}»`);
    });
    const removeProfile = button("Удалить профиль", () => {
      if (select.value === "") return;
      colorProfiles.splice(Number(select.value), 1);
      persistProfiles();
      renderInspector();
    }, "trash", "tool-button square", false);
    apply.disabled = removeProfile.disabled = true;
    select.addEventListener("change", () => {
      const profile = select.value === "" ? null : colorProfiles[Number(select.value)];
      apply.disabled = removeProfile.disabled = !profile;
      name.value = profile?.name || "";
      previewColors.replaceChildren(...(profile ? profileColors.map(key => {
        const chip = el("i"); chip.style.backgroundColor = profile.colors[key]; return chip;
      }) : []));
    });
    actions.append(apply, removeProfile);
    const saveProfile = button("Сохранить профиль", () => {
      const title = name.value.trim();
      if (!title) { name.focus(); toast("Введи название цветового профиля"); return; }
      const profile = { name: title, colors: Object.fromEntries(profileColors.map(key => [key, model.style[key]])), opacity: model.style.opacity };
      const index = colorProfiles.findIndex(item => item.name.toLocaleLowerCase() === title.toLocaleLowerCase());
      if (index >= 0) colorProfiles[index] = profile;
      else if (colorProfiles.length < 60) colorProfiles.push(profile);
      else { toast("Можно сохранить до 60 профилей"); return; }
      persistProfiles();
      renderInspector();
      toast(`Профиль «${title}» сохранён`);
    }, "save");
    box.append(field("Цветовой профиль", select), previewColors, actions, field("Название профиля", name), saveProfile);
    return box;
  }
  const num = (input, fallback, min, max) => Number.isFinite(input) ? clamp(input, min, max) : fallback;
  const str = (input, fallback, max) => typeof input === "string" ? input.slice(0, max) : fallback;
  const enumValue = (input, choices, fallback) => choices.includes(input) ? input : fallback;
  const bool = (input, fallback) => typeof input === "boolean" ? input : fallback;

  function cleanModel(input) {
    if (!input || input.version !== 1 || !Array.isArray(input.modules)) throw new Error("Это не макет Wallpaper Studio");
    const model = starter();
    if (typeof input.installId === "string" && /^[0-9a-f]{32}$/.test(input.installId)) model.installId = input.installId;
    model.title = str(input.title, model.title, 70);
    model.description = str(input.description, "", 900);
    model.rating = enumValue(input.rating, ["Everyone", "Questionable", "Mature"], "Everyone");
    model.width = Math.round(num(input.width, 1920, 360, 7680));
    model.height = Math.round(num(input.height, 1080, 360, 4320));
    model.assets = { starter: model.assets.starter };
    for (const [id, meta] of Object.entries(input.assets || {}).slice(0, 128)) {
      if (idPattern.test(id) && meta && mimeTypes[meta.mime] && rawFiles.has(id))
        model.assets[id] = { mime: meta.mime, ext: mimeTypes[meta.mime], name: str(meta.name, "Файл", 140) };
    }
    const wall = input.wall || {};
    for (const [key, min, max] of [["brightness", 25, 175], ["contrast", 35, 175], ["saturation", 0, 220], ["hue", -180, 180], ["shade", 0, 85]])
      model.wall[key] = num(wall[key], model.wall[key], min, max);
    model.wall.color = colorRx.test(wall.color) ? wall.color : model.wall.color;
    model.wall.fit = enumValue(wall.fit, ["cover", "contain", "100% 100%"], "cover");
    model.wall.image = model.assets[wall.image]?.mime.startsWith("image/") ? wall.image : "";
    const ids = new Set();
    model.modules = input.modules.slice(0, 70).filter(m => m && Object.hasOwn(kinds, m.kind)).map(item => {
      const m = moduleDefaults(item.kind, model);
      m.language = enumValue(item.language, ["ru", "en"], "ru");
      if (typeof item.id === "string" && /^m[0-9a-f]{32}$/.test(item.id) && !ids.has(item.id)) m.id = item.id;
      ids.add(m.id);
      m.title = str(item.title, m.title, 75);
      m.w = num(item.w, m.w, Math.min(.5, 96 / model.width), 1);
      m.h = num(item.h, m.h, Math.min(.5, 78 / model.height), 1);
      m.x = num(item.x, m.x, 0, 1 - m.w);
      m.y = num(item.y, m.y, 0, 1 - m.h);
      m.x = clamp(m.x, 0, 1 - m.w);
      m.y = clamp(m.y, 0, 1 - m.h);
      const style = item.style || {};
      for (const key of ["background", "header", "text", "accent", "border"])
        if (typeof style[key] === "string" && colorRx.test(style[key])) m.style[key] = style[key];
      m.style.opacity = num(style.opacity, m.style.opacity, 5, 100);
      m.style.size = num(style.size, m.style.size, 12, 72);
      if (typeof style.font === "string" && (Object.hasOwn(fonts, style.font) || model.assets[style.font]?.mime.startsWith("font/")))
        m.style.font = style.font;
      const settings = item.settings || {};
      const s = m.settings;
      switch (item.kind) {
        case "clock":
          s.seconds = bool(settings.seconds, s.seconds);
          s.format = enumValue(settings.format, ["12", "24"], "24");
          s.zone = str(settings.zone, "", 65);
          try { new Intl.DateTimeFormat("ru", { timeZone: s.zone || undefined }); }
          catch { s.zone = ""; }
          break;
        case "weather":
          s.city = str(settings.city, s.city, 80);
          s.lat = num(settings.lat, s.lat, -90, 90);
          s.lon = num(settings.lon, s.lon, -180, 180);
          s.units = enumValue(settings.units, ["celsius", "fahrenheit"], "celsius");
          s.forecast = bool(settings.forecast, s.forecast);
          break;
        case "calendar": s.adjacent = bool(settings.adjacent, s.adjacent); break;
        case "music":
          s.sensitivity = num(settings.sensitivity, s.sensitivity, 10, 250);
          s.visualizer = enumValue(settings.visualizer, ["bars", "wave"], "bars");
          break;
        case "image":
          if (model.assets[settings.asset]?.mime.startsWith("image/")) s.asset = settings.asset;
          s.fit = enumValue(settings.fit, ["cover", "contain", "fill"], "cover");
          s.focus = num(settings.focus, 50, 0, 100);
          break;
        case "processes":
          s.sort = enumValue(settings.sort, ["name", "cpu", "memory", "io"], "memory");
          s.scope = enumValue(settings.scope, ["all", "window"], "all");
          s.rows = Math.round(num(settings.rows, 35, 5, 250));
          break;
        case "system": s.hardware = bool(settings.hardware, s.hardware); break;
        case "note": s.text = str(settings.text, s.text, 2000); break;
        case "countdown":
          s.date = str(settings.date, "", 40);
          s.event = str(settings.event, s.event, 120);
          break;
      }
      return m;
    });
    return model;
  }

  function toast(message) {
    clearTimeout(toastTimer);
    $("toast").textContent = message;
    $("toast").hidden = false;
    toastTimer = setTimeout(() => { $("toast").hidden = true; }, 3600);
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("wallpaper-studio", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("project");
        request.result.createObjectStore("assets");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function query(storeName, mode, action) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const request = action(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error || request.error);
      transaction.onerror = () => reject(transaction.error || request.error);
    });
  }

  function save() {
    const latest = clone(project);
    saveSeries = saveSeries.catch(() => {}).then(async () => {
      if (!db) return;
      await query("project", "readwrite", store => store.put(latest, "current"));
      $("save-status").textContent = "Сохранено локально";
    }).catch(() => { $("save-status").textContent = "Автосохранение недоступно"; });
  }

  function queueSave() {
    if (!db) return;
    $("save-status").textContent = "Сохранение…";
    clearTimeout(writeTimer);
    writeTimer = setTimeout(save, 180);
  }

  function checkpoint(state = project) {
    past.push(clone(state));
    if (past.length > 35) past.shift();
    future.length = 0;
  }

  function change(action, rebuild = false) {
    checkpoint();
    action();
    paint(rebuild);
    queueSave();
  }

  function undo(redo = false) {
    const from = redo ? future : past;
    const to = redo ? past : future;
    if (!from.length) return;
    to.push(clone(project));
    project = from.pop();
    if (!selectedModule()) selected = project.modules[0]?.id || "";
    paint(true);
    queueSave();
  }

  function fit() {
    const well = $("stage-well");
    const insets = getComputedStyle(well);
    const w = well.clientWidth - parseFloat(insets.paddingLeft) - parseFloat(insets.paddingRight);
    const h = well.clientHeight - parseFloat(insets.paddingTop) - parseFloat(insets.paddingBottom);
    if (w < 10 || h < 10) return;
    const ratio = Math.min(w / project.width, h / project.height);
    $("stage-frame").style.width = `${Math.floor(project.width * ratio)}px`;
    $("stage-frame").style.height = `${Math.floor(project.height * ratio)}px`;
  }

  function paint(rebuild = false) {
    if ($("project-name") !== document.activeElement) $("project-name").value = project.title;
    $("canvas-dim").textContent = `${project.width} × ${project.height}`;
    const count = project.modules.length;
    const plural = new Intl.PluralRules("ru").select(count);
    $("stage-count").textContent = `${count} ${plural === "one" ? "модуль" : plural === "few" ? "модуля" : "модулей"}`;
    $("grid").setAttribute("aria-pressed", String(snap));
    $("preview").setAttribute("aria-pressed", String(preview));
    stage.classList.toggle("previewing", preview);
    fit();
    renderer.render(project, workspaceFiles(), selected, preview ? "preview" : "edit");
    if (rebuild) renderInspector();
  }

  function select(id, next = "module") {
    selected = id;
    panel = next;
    paint(true);
  }

  function addModule(kind, point) {
    if (!Object.hasOwn(kinds, kind) || project.modules.length >= 70) return;
    const model = moduleDefaults(kind, project);
    if (point) {
      model.x = clamp(point.x - model.w / 2, 0, 1 - model.w);
      model.y = clamp(point.y - .03, 0, 1 - model.h);
    } else {
      model.x = clamp(.34 + (project.modules.length % 4) * .026, 0, 1 - model.w);
      model.y = clamp(.34 + (project.modules.length % 3) * .048, 0, 1 - model.h);
    }
    change(() => { project.modules.push(model); selected = model.id; panel = "module"; preview = false; }, true);
  }

  function duplicate(model) {
    if (project.modules.length >= 70) return;
    const copied = { ...clone(model), id: moduleDefaults(model.kind, project).id };
    copied.x = clamp(copied.x + .028, 0, 1 - copied.w);
    copied.y = clamp(copied.y + .028, 0, 1 - copied.h);
    change(() => { project.modules.push(copied); selected = copied.id; }, true);
  }

  function remove(model) {
    change(() => {
      project.modules = project.modules.filter(item => item.id !== model.id);
      selected = project.modules.at(-1)?.id || "";
    }, true);
  }

  function layer(model, front) {
    const i = project.modules.indexOf(model);
    if (i < 0 || (front && i === project.modules.length - 1) || (!front && i === 0)) return;
    change(() => {
      project.modules.splice(i, 1);
      if (front) project.modules.push(model);
      else project.modules.unshift(model);
    }, true);
  }

  function button(label, event, symbol, className = "button secondary", displayLabel = true) {
    const b = el("button", { type: "button", class: className, title: label, "aria-label": label });
    if (symbol) b.append(icon(symbol));
    if (displayLabel) b.append(document.createTextNode(label));
    b.addEventListener("click", event);
    return b;
  }

  function section(title, ...children) {
    const box = el("section", { class: "inspector-section" });
    if (title) box.append(el("h3", {}, title));
    box.append(...children);
    return box;
  }

  function field(label, input) {
    input.setAttribute("aria-label", label);
    const node = el("label", { class: "field" }, label);
    node.append(input);
    return node;
  }

  function textField(label, value, update, extras = {}) {
    const input = extras.rows ? el("textarea", { maxlength: extras.max || 160, rows: extras.rows }) :
      el("input", { type: extras.type || "text", maxlength: extras.max || 160 });
    input.value = value;
    if (extras.live) liveControl(input, () => update(input.value));
    else input.addEventListener("change", () => change(() => update(input.value)));
    return field(label, input);
  }

  function selectField(label, value, update, options, rebuild = false) {
    const input = el("select");
    for (const [id, name] of options) input.append(el("option", { value: id }, name));
    input.value = value;
    input.addEventListener("change", () => change(() => update(input.value), rebuild));
    return field(label, input);
  }

  function numberField(label, value, min, max, update, rebuild = false) {
    const input = el("input", { type: "number", min, max, step: 1 });
    input.value = value;
    input.addEventListener("change", () => {
      const cleaned = Math.round(num(input.valueAsNumber, value, min, max));
      input.value = cleaned;
      change(() => update(cleaned), rebuild);
    });
    return field(label, input);
  }

  function checkbox(label, value, update) {
    const node = el("label", { class: "check" });
    const input = el("input", { type: "checkbox" });
    input.checked = value;
    input.addEventListener("change", () => change(() => update(input.checked)));
    node.append(input, document.createTextNode(label));
    return node;
  }

  function liveControl(input, update) {
    let before;
    input.addEventListener("input", () => {
      before ||= clone(project);
      update();
      paint();
      queueSave();
    });
    input.addEventListener("change", () => {
      if (before) checkpoint(before);
      else {
        checkpoint();
        update();
        paint();
        queueSave();
      }
      before = null;
    });
  }

  function slider(label, value, min, max, suffix, update) {
    const node = el("label", { class: "slider-line" }, label);
    const output = el("output", {}, value + suffix);
    const input = el("input", { type: "range", min, max, value, "aria-label": label });
    liveControl(input, () => {
      update(input.valueAsNumber);
      output.textContent = input.value + suffix;
    });
    node.append(output, input);
    return node;
  }

  function color(label, value, update) {
    const node = el("button", { type: "button", class: "color-field", "aria-haspopup": "dialog" });
    const chip = el("span", { class: "color-chip", "aria-hidden": "true" });
    let current = value;
    chip.style.backgroundColor = current;
    node.append(chip, document.createTextNode(label));
    node.addEventListener("click", () => openColor(label, current, next => {
      if (current === next) return;
      change(() => update(next));
      current = next;
      chip.style.backgroundColor = next;
    }));
    return node;
  }

  const colorModal = $("color-dialog");
  const colorPlane = $("color-plane");
  const HEX = $("color-hex");
  const hueControl = $("color-hue");
  const presetColors = [
    "#000000", "#25262b", "#595969", "#9496a1", "#ffffff", "#21111f", "#512037", "#b16b78", "#ffc4bc",
    "#ff466d", "#ec793b", "#ffc559", "#94cb65", "#39b99b", "#68b9e8", "#526fe9", "#9562d7", "#df72c4",
  ];
  let pickerColor = { hue: 0, saturation: 0, value: 0 };
  let commitColor = null;

  function colorHex(value) {
    const cleaned = value.trim().replace(/^#/, "");
    if (/^[0-9a-f]{6}$/i.test(cleaned)) return "#" + cleaned.toLowerCase();
    if (/^[0-9a-f]{3}$/i.test(cleaned)) return "#" + [...cleaned.toLowerCase()].map(char => char + char).join("");
    return "";
  }

  function readHex(hex) {
    const [red, green, blue] = hex.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255);
    const value = Math.max(red, green, blue);
    const span = value - Math.min(red, green, blue);
    let hue = pickerColor.hue;
    if (span > 0) {
      if (value === red) hue = (green - blue) / span;
      else if (value === green) hue = 2 + (blue - red) / span;
      else hue = 4 + (red - green) / span;
      hue = ((hue * 60) + 360) % 360;
    }
    return { hue, saturation: value ? span / value : 0, value };
  }

  function writeHex({ hue, saturation, value }) {
    const channel = (offset) => {
      const location = (offset + hue / 60) % 6;
      const level = value - value * saturation * Math.max(0, Math.min(location, 4 - location, 1));
      return Math.round(level * 255).toString(16).padStart(2, "0");
    };
    return "#" + channel(5) + channel(3) + channel(1);
  }

  function drawPicker(hex = writeHex(pickerColor), writeField = true) {
    const { hue, saturation, value } = pickerColor;
    colorPlane.style.setProperty("--picker-hue", hue);
    $("color-cursor").style.left = `${saturation * 100}%`;
    $("color-cursor").style.top = `${(1 - value) * 100}%`;
    const scaled = Math.round(saturation * 100);
    colorPlane.setAttribute("aria-valuenow", scaled);
    colorPlane.setAttribute("aria-valuetext", `Насыщенность ${scaled}%, яркость ${Math.round(value * 100)}%`);
    hueControl.value = Math.floor(hue);
    $("color-after").style.backgroundColor = hex;
    if (writeField) HEX.value = hex;
    HEX.setCustomValidity("");
  }

  function openColor(label, value, apply) {
    commitColor = apply;
    pickerColor = { hue: 0, saturation: 0, value: 0 };
    pickerColor = readHex(value);
    $("color-target").textContent = label;
    $("color-before").style.backgroundColor = value;
    drawPicker(value);
    colorModal.showModal();
  }

  function pickPoint(event) {
    const rect = colorPlane.getBoundingClientRect();
    pickerColor.saturation = clamp((event.clientX - rect.x) / rect.width, 0, 1);
    pickerColor.value = 1 - clamp((event.clientY - rect.y) / rect.height, 0, 1);
    drawPicker();
  }

  colorPlane.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    colorPlane.setPointerCapture(event.pointerId);
    pickPoint(event);
  });
  colorPlane.addEventListener("pointermove", event => {
    if (colorPlane.hasPointerCapture(event.pointerId)) pickPoint(event);
  });
  colorPlane.addEventListener("keydown", event => {
    const delta = event.shiftKey ? .05 : .01;
    const adjust = { ArrowLeft: ["saturation", -delta], ArrowRight: ["saturation", delta],
      ArrowDown: ["value", -delta], ArrowUp: ["value", delta] }[event.key];
    if (!adjust) return;
    event.preventDefault();
    const [channel, amount] = adjust;
    pickerColor[channel] = clamp(pickerColor[channel] + amount, 0, 1);
    drawPicker();
  });
  hueControl.addEventListener("input", () => { pickerColor.hue = hueControl.valueAsNumber; drawPicker(); });
  HEX.addEventListener("input", () => {
    const value = colorHex(HEX.value);
    HEX.setCustomValidity("");
    if (!value) return;
    pickerColor = readHex(value);
    drawPicker(value, false);
  });
  for (const preset of presetColors) {
    const item = el("button", { type: "button", title: preset, "aria-label": preset });
    item.style.setProperty("--swatch", preset);
    item.addEventListener("click", () => { pickerColor = readHex(preset); drawPicker(preset); });
    $("color-presets").append(item);
  }
  $("color-form").addEventListener("submit", event => {
    event.preventDefault();
    const value = colorHex(HEX.value);
    if (!value) { HEX.setCustomValidity("Введи HEX из трёх или шести цифр."); HEX.reportValidity(); return; }
    commitColor?.(value);
    colorModal.close();
  });
  colorModal.addEventListener("close", () => { commitColor = null; });

  function controlsForPosition(model) {
    const wrap = el("div", { class: "coordinates" });
    const config = [["x", "X", "width", 0, 1 - model.w], ["y", "Y", "height", 0, 1 - model.h],
      ["w", "Ш", "width", 96, 1 - model.x], ["h", "В", "height", 78, 1 - model.y]];
    for (const [key, label, axis, low, high] of config) {
      const value = px(model[key], axis);
      const max = px(high, axis);
      const box = el("label", { class: "dimension-field" });
      box.append(el("span", {}, label));
      const input = el("input", { type: "number", min: Math.min(low, max), max, value,
        "aria-label": ({ x: "Позиция X", y: "Позиция Y", w: "Ширина модуля", h: "Высота модуля" })[key], "data-coordinate": key });
      input.addEventListener("change", () => change(() => {
        model[key] = num(input.valueAsNumber, value, Math.min(low, max), max) / project[axis];
      }, true));
      box.append(input);
      wrap.append(box);
    }
    return wrap;
  }

  function fileChoice(label, accept, callback, symbol = "") {
    const input = el("input", { type: "file", accept, hidden: "" });
    input.addEventListener("change", () => {
      const file = input.files[0];
      input.value = "";
      if (file) callback(file).catch(error => toast(error.message || "Не удалось открыть файл."));
    });
    const wrapper = el("span");
    wrapper.append(button(label, () => input.click(), symbol), input);
    return wrapper;
  }

  async function rememberAsset(id, blob) {
    if (blobUrls.has(id)) URL.revokeObjectURL(blobUrls.get(id));
    rawFiles.set(id, blob);
    blobUrls.set(id, URL.createObjectURL(blob));
    if (db) {
      try { await query("assets", "readwrite", store => store.put(blob, id)); }
      catch { toast("Файл доступен в этом сеансе. Сохрани макет, чтобы не потерять его."); }
    }
  }

  async function addAsset(file, kind, done) {
    const ext = file.name.split(".").at(-1).toLowerCase();
    const mime = kind === "font" ? fontMime[ext] : file.type;
    const limit = kind === "font" ? 9 : 18;
    if (!mime || !mimeTypes[mime] || !mime.startsWith(kind + "/")) throw new Error("Этот формат файла не поддерживается");
    if (file.size > limit * 1024 ** 2) throw new Error(`Размер файла ограничен ${limit} МБ`);
    const sum = Object.keys(project.assets).reduce((total, key) => total + (rawFiles.get(key)?.size || 0), 0);
    if (sum + file.size > 80 * 1024 ** 2) throw new Error("Изображения и шрифты проекта занимают больше 80 МБ");
    const blob = file.slice(0, file.size, mime);
    if (kind === "image") {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.src = url;
      try { await img.decode(); }
      catch { throw new Error("Изображение не открылось"); }
      finally { URL.revokeObjectURL(url); }
    } else {
      try { await new FontFace("StudioTestFont", await blob.arrayBuffer()).load(); }
      catch { throw new Error("Браузер не смог открыть этот шрифт"); }
    }
    const id = "a" + crypto.randomUUID().replace(/-/g, "");
    await rememberAsset(id, blob);
    change(() => {
      project.assets[id] = { mime, ext: mimeTypes[mime], name: file.name };
      done(id);
    }, true);
  }

  function imagePicker(label, current, update) {
    const wrap = el("div");
    wrap.append(el("p", { class: "asset-name" }, project.assets[current]?.name || "Изображение не выбрано"));
    const actions = el("div", { class: "asset-actions" });
    actions.append(fileChoice(label, "image/png,image/jpeg,image/webp,image/gif,image/avif", file => addAsset(file, "image", update), "image"));
    if (current) actions.append(button("Убрать", () => change(() => update(""), true)));
    wrap.append(actions);
    return wrap;
  }

  function locationSearch(m) {
    const s = m.settings;
    const wrap = el("div");
    wrap.append(el("p", { class: "editor-subtext" }, `Город · ${s.city}`));
    const search = el("div", { class: "search-row" });
    const query = el("input", { type: "search", placeholder: "Название города", "aria-label": "Поиск города", maxlength: 70 });
    const results = el("div", { class: "city-results", "aria-live": "polite" });
    let searchId = 0;
    const submit = async () => {
      const text = query.value.trim();
      if (text.length < 2) { results.textContent = "Введи хотя бы две буквы."; return; }
      results.textContent = "Ищу…";
      const id = ++searchId;
      try {
        const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
        url.search = new URLSearchParams({ name: text, count: "6", language: m.language || "ru", format: "json" });
        const reply = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(9000) });
        if (!reply.ok) throw new Error("Request failed");
        const { results: cities = [] } = await reply.json();
        if (id !== searchId) return;
        results.replaceChildren();
        if (!cities.length) results.textContent = "Город не найден.";
        for (const city of cities) {
          if (!Number.isFinite(city.latitude) || !Number.isFinite(city.longitude)) continue;
          const b = el("button", { type: "button" }, [city.name, city.admin1, city.country].filter((value, i, a) => value && a.indexOf(value) === i).join(", "));
          b.addEventListener("click", () => change(() => Object.assign(s, { city: city.name, lat: city.latitude, lon: city.longitude }), true));
          results.append(b);
        }
      } catch {
        if (id === searchId) results.textContent = "Сервис недоступен. Можно указать координаты вручную.";
      }
    };
    search.append(query, button("Найти", submit));
    query.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); submit(); } });
    const manual = el("details");
    manual.append(el("summary", { class: "editor-subtext" }, "Координаты вручную"), textField("Название города", s.city, value => { s.city = value; }, { max: 80 }));
    for (const [key, label, limit] of [["lat", "Широта", 90], ["lon", "Долгота", 180]]) {
      const input = el("input", { type: "number", min: -limit, max: limit, step: "any", value: s[key] });
      input.addEventListener("change", () => change(() => {
        s[key] = num(input.valueAsNumber, s[key], -limit, limit);
        input.value = s[key];
      }));
      manual.append(field(label, input));
    }
    wrap.append(search, results, manual);
    return wrap;
  }

  function moduleSettings(model) {
    const s = model.settings;
    const set = (key) => (value) => { s[key] = value; };
    const pick = (label, key, values) => selectField(label, s[key], set(key), values);
    switch (model.kind) {
      case "clock":
        return section("Время", pick("Часовой формат", "format", [["24", "24 часа"], ["12", "12 часов"]]),
          pick("Часовой пояс", "zone", [["", "Системный"], ["UTC", "UTC"], ["Europe/Moscow", "Москва"], ["Europe/London", "Лондон"], ["Europe/Berlin", "Берлин"], ["America/New_York", "Нью-Йорк"], ["Asia/Tokyo", "Токио"]]),
          checkbox("Показывать секунды", s.seconds, set("seconds")));
      case "weather":
        return section("Прогноз", locationSearch(model),
          pick("Температура", "units", [["celsius", "Градусы Цельсия"], ["fahrenheit", "Градусы Фаренгейта"]]),
          checkbox("Прогноз на три дня", s.forecast, set("forecast")));
      case "calendar":
        return section("Календарь", checkbox("Дни соседних месяцев", s.adjacent, set("adjacent")));
      case "music": {
        const actions = el("div", { class: "asset-actions" });
        actions.append(fileChoice("Тестовый аудиофайл", "audio/*", file => renderer.playTest(file), "music"),
          button("Остановить", () => renderer.stopTest()));
        return section("Визуализатор", pick("Тип графика", "visualizer", [["bars", "Столбцы"], ["wave", "Волна"]]),
          slider("Чувствительность", s.sensitivity, 10, 250, "%", set("sensitivity")), actions);
      }
      case "image":
        return section("Изображение", imagePicker("Загрузить", s.asset, set("asset")),
          pick("Заполнение", "fit", [["cover", "Заполнить окно"], ["contain", "Вписать целиком"], ["fill", "Растянуть"]]),
          slider("Смещение по ширине", s.focus, 0, 100, "%", set("focus")));
      case "processes":
        return section("Список процессов", pick("Исходная сортировка", "sort", [["memory", "Память"], ["cpu", "ЦП"], ["io", "Ввод-вывод"], ["name", "Имя"]]),
          pick("Показывать", "scope", [["all", "Все процессы"], ["window", "Программы с открытым окном"]]),
          numberField("Групп в таблице", s.rows, 5, 250, set("rows")));
      case "system":
        return section("Показатели Windows", checkbox("Модель ГП и видеопамять", s.hardware, set("hardware")));
      case "note":
        return section("Текст заметки", textField("Содержимое", s.text, set("text"), { rows: 4, max: 2000 }));
      case "countdown":
        return section("Событие", textField("Название события", s.event, set("event"), { max: 120 }),
          textField("Дата и время", s.date, set("date"), { type: "datetime-local" }));
    }
  }

  function renderInspector() {
    const moduleTab = panel === "module";
    $("tab-module").setAttribute("aria-selected", String(moduleTab));
    $("tab-wall").setAttribute("aria-selected", String(!moduleTab));
    const root = $("inspector-body");
    const previousPosition = root.scrollTop;
    const model = selectedModule();
    if (moduleTab && !model) {
      root.replaceChildren(section("Модуль не выбран", el("p", { class: "editor-subtext" }, "Выбери окно на макете или добавь модуль из библиотеки.")));
      return;
    }
    if (moduleTab) {
      const heading = el("div", { class: "inspector-heading" });
      heading.append(icon(kinds[model.kind].icon), el("strong", {}, kinds[model.kind].label));
      const actions = el("div", { class: "row-actions" });
      actions.append(button("Дублировать", () => duplicate(model), "copy", "tool-button square", false),
        button("На передний план", () => layer(model, true), "front", "tool-button square", false),
        button("На задний план", () => layer(model, false), "back", "tool-button square", false),
        button("Удалить", () => remove(model), "trash", "tool-button square danger", false));
      const top = section("", heading,
        selectField("Язык модуля", model.language || "ru", value => setModuleLanguage(model, value), [["ru", "Русский"], ["en", "English"]], true),
        textField("Заголовок окна", model.title, value => { model.title = value; }, { max: 75, live: true }), actions);
      top.classList.add("intro");
      const colors = el("div", { class: "color-settings" });
      for (const [key, label] of [["background", "Фон"], ["header", "Шапка"], ["text", "Текст"], ["accent", "Акцент"], ["border", "Рамка"]]) {
        colors.append(color(label, model.style[key], value => { model.style[key] = value; }));
      }
      const allFonts = [...Object.entries(fontLabels), ...Object.entries(project.assets).filter(([, asset]) => asset.mime.startsWith("font/")).map(([id, asset]) => [id, asset.name])];
      const fontActions = el("div", { class: "asset-actions" });
      fontActions.append(fileChoice("Свой шрифт", ".woff2,.woff,.ttf,.otf", file => addAsset(file, "font", id => { model.style.font = id; })));
      const appearance = section("Оформление", colors, slider("Непрозрачность фона", model.style.opacity, 5, 100, "%", value => { model.style.opacity = value; }), profileControls(model));
      const typography = section("Типографика", selectField("Шрифт", model.style.font, value => { model.style.font = value; }, allFonts),
        slider("Размер шрифта", model.style.size, 12, 72, " px", value => { model.style.size = value; }), fontActions);
      root.replaceChildren(top, section("Положение и размер", controlsForPosition(model)), appearance, typography, moduleSettings(model));
    } else {
      const dimension = (key, value) => {
        project[key] = value;
        for (const m of project.modules) {
          m.w = clamp(m.w, 96 / project.width, 1);
          m.h = clamp(m.h, 78 / project.height, 1);
          m.x = clamp(m.x, 0, 1 - m.w);
          m.y = clamp(m.y, 0, 1 - m.h);
        }
      };
      const presets = [["1920×1080", "1920 × 1080 · 16:9"], ["2560×1440", "2560 × 1440 · 16:9"], ["3840×2160", "3840 × 2160 · 4K"], ["3440×1440", "3440 × 1440 · ультраширокий"], ["1080×1920", "1080 × 1920 · вертикальный"], ["custom", "Свои размеры"]];
      const preset = `${project.width}×${project.height}`;
      const size = selectField("Формат", presets.some(([value]) => value === preset) ? preset : "custom", value => {
        if (value === "custom") return;
        const [width, height] = value.split("×").map(Number);
        dimension("width", width); dimension("height", height);
      }, presets, true);
      const coordinates = el("div", { class: "coordinates" });
      coordinates.append(numberField("Ширина", project.width, 360, 7680, value => dimension("width", value), true),
        numberField("Высота", project.height, 360, 4320, value => dimension("height", value), true));
      const wall = project.wall;
      const colorWrap = el("div", { class: "color-settings" });
      colorWrap.append(color("Цвет фона", wall.color, value => { wall.color = value; }));
      const bg = section("Фон", colorWrap, imagePicker("Загрузить фон", wall.image, value => { wall.image = value; }),
        selectField("Изображение", wall.fit, value => { wall.fit = value; }, [["cover", "Заполнить"], ["contain", "Вписать"], ["100% 100%", "Растянуть"]]),
        slider("Затемнение фона", wall.shade, 0, 85, "%", value => { wall.shade = value; }));
      const grade = section("Цветокоррекция",
        slider("Яркость", wall.brightness, 25, 175, "%", value => { wall.brightness = value; }),
        slider("Контраст", wall.contrast, 35, 175, "%", value => { wall.contrast = value; }),
        slider("Насыщенность", wall.saturation, 0, 220, "%", value => { wall.saturation = value; }),
        slider("Тон", wall.hue, -180, 180, "°", value => { wall.hue = value; }));
      const actions = el("div", { class: "asset-actions" });
      actions.append(button("Очистить макет", () => change(() => { project.modules = []; selected = ""; }, true), "trash"),
        button("Вернуть пример", () => change(() => { project = starter(); selected = project.modules[0].id; }, true), "reset"));
      root.replaceChildren(section("Размер рабочего стола", size, coordinates), bg, grade, section("", actions));
    }
    root.scrollTop = previousPosition;
  }

  function makePalette() {
    const root = $("palette");
    let group = "";
    for (const [kind, definition] of Object.entries(kinds)) {
      if (definition.group !== group) {
        group = definition.group;
        root.append(el("p", { class: "group-name" }, group));
      }
      const item = el("button", { type: "button", class: "palette-row", draggable: "true", "data-kind": kind,
        "aria-label": "Добавить: " + definition.label });
      item.append(icon(definition.icon, "item-icon"), el("span", {}, definition.label), icon("plus", "plus"));
      item.addEventListener("click", () => addModule(kind));
      item.addEventListener("dragstart", event => {
        event.dataTransfer.effectAllowed = "copy";
        event.dataTransfer.setData("application/x-wallpaper-studio-module", kind);
      });
      root.append(item);
    }
  }

  function point(event) {
    const rect = stage.getBoundingClientRect();
    return { x: (event.clientX - rect.x) / rect.width, y: (event.clientY - rect.y) / rect.height };
  }

  const dropClass = () => $("stage-well").classList.remove("dragging");
  stage.addEventListener("dragover", event => {
    if (!event.dataTransfer.types.includes("application/x-wallpaper-studio-module")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    $("stage-well").classList.add("dragging");
  });
  stage.addEventListener("dragleave", event => { if (!stage.contains(event.relatedTarget)) dropClass(); });
  stage.addEventListener("drop", event => {
    event.preventDefault();
    dropClass();
    addModule(event.dataTransfer.getData("application/x-wallpaper-studio-module"), point(event));
  });
  document.addEventListener("dragend", dropClass);

  function gridValue(value, axis, enabled) {
    return enabled ? Math.round(value * project[axis] / 16) * 16 / project[axis] : value;
  }

  stage.addEventListener("pointerdown", event => {
    if (preview || event.button !== 0 || gesture) return;
    const node = event.target.closest("[data-module]");
    if (!node) { if (selected) select("", panel); return; }
    const id = node.dataset.module;
    const model = project.modules.find(item => item.id === id);
    if (!model) return;
    event.preventDefault();
    if (selected !== id || panel !== "module") select(id);
    const p = point(event);
    gesture = { model, p, id: event.pointerId, resize: !!event.target.closest(".resizer"),
      x: model.x, y: model.y, w: model.w, h: model.h, before: clone(project), moved: false };
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener("pointermove", event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const { model, p, x, y, w, h } = gesture;
    const end = point(event);
    const dx = end.x - p.x, dy = end.y - p.y;
    if (Math.abs(dx) + Math.abs(dy) < .003 && !gesture.moved) return;
    gesture.moved = true;
    const snapping = snap && !event.altKey;
    if (gesture.resize) {
      model.w = clamp(gridValue(w + dx, "width", snapping), Math.min(1 - x, 96 / project.width), 1 - x);
      model.h = clamp(gridValue(h + dy, "height", snapping), Math.min(1 - y, 78 / project.height), 1 - y);
    } else {
      model.x = clamp(gridValue(x + dx, "width", snapping), 0, 1 - w);
      model.y = clamp(gridValue(y + dy, "height", snapping), 0, 1 - h);
    }
    renderer.move(model);
    for (const input of document.querySelectorAll("[data-coordinate]"))
      input.value = px(model[input.dataset.coordinate], ["x", "w"].includes(input.dataset.coordinate) ? "width" : "height");
  });

  function endDrag(event) {
    if (!gesture || gesture.id !== event.pointerId) return;
    const last = gesture;
    gesture = null;
    if (!last.moved) return;
    checkpoint(last.before);
    renderInspector();
    queueSave();
  }
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  async function getKey() {
    if (pairingKey) return pairingKey;
    const response = await fetch("/api/pairing", { headers: { "X-Wallpaper-Studio": "editor" }, cache: "no-store" });
    if (!response.ok) throw new Error("Локальный сборщик недоступен");
    pairingKey = (await response.json()).key;
    renderer.bridge(pairingKey);
    return pairingKey;
  }

  async function restore(file) {
    if (file.size > 115 * 1024 ** 2) throw new Error("Макет слишком большой");
    const payload = JSON.parse(await file.text());
    if (payload?.format !== "Wallpaper Studio" || !payload.model || !payload.assets) throw new Error("Выбери сохранённый JSON макета Wallpaper Studio");
    let size = 0;
    const assetMapping = {};
    for (const [id, uri] of Object.entries(payload.assets).slice(0, 128)) {
      const meta = payload.model.assets?.[id];
      if (!idPattern.test(id) || !meta || !mimeTypes[meta.mime] || typeof uri !== "string" || !uri.startsWith(`data:${meta.mime};base64,`)) continue;
      if (uri.length > 25 * 1024 ** 2) throw new Error("Один из файлов макета слишком большой");
      const binary = atob(uri.substring(uri.indexOf(",") + 1));
      size += binary.length;
      if (size > 80 * 1024 ** 2) throw new Error("Файлы макета занимают больше 80 МБ");
      const bytes = Uint8Array.from(binary, byte => byte.charCodeAt(0));
      const assetId = rawFiles.has(id) ? "a" + crypto.randomUUID().replace(/-/g, "") : id;
      assetMapping[id] = assetId;
      await rememberAsset(assetId, new Blob([bytes], { type: meta.mime }));
    }
    const incoming = clone(payload.model);
    for (const [old, id] of Object.entries(assetMapping)) {
      if (old === id) continue;
      incoming.assets[id] = incoming.assets[old];
      delete incoming.assets[old];
      if (incoming.wall?.image === old) incoming.wall.image = id;
      if (Array.isArray(incoming.modules)) {
        for (const m of incoming.modules.filter(Boolean)) {
          if (m.settings?.asset === old) m.settings.asset = id;
          if (m.style?.font === old) m.style.font = id;
        }
      }
    }
    const model = cleanModel(incoming);
    const importedProfiles = cleanProfiles(payload.model.colorProfiles);
    for (const profile of importedProfiles)
      if (colorProfiles.length < 60 && !colorProfiles.some(item => item.name.toLocaleLowerCase() === profile.name.toLocaleLowerCase()))
        colorProfiles.push(profile);
    if (importedProfiles.length) persistProfiles();
    change(() => { project = model; selected = model.modules[0]?.id || ""; }, true);
    toast("Макет загружен");
  }

  $("open-project").addEventListener("click", () => $("open-input").click());
  $("open-input").addEventListener("change", async (event) => {
    const input = event.target, file = input.files[0];
    input.value = "";
    if (!file) return;
    try { await restore(file); }
    catch (error) { toast(error instanceof SyntaxError ? "Файл макета повреждён или имеет неверный формат" : error.message); }
  });
  $("save-project").addEventListener("click", async () => {
    try { await window.StudioExport.backup({ ...project, colorProfiles }, rawFiles); toast("Редактируемый макет скачан"); }
    catch { toast("Не удалось сохранить файл макета"); }
  });
  $("project-name").addEventListener("change", event => {
    change(() => { project.title = event.target.value.trim() || "Обои Wallpaper Studio"; });
    event.target.value = project.title;
  });
  $("grid").addEventListener("click", () => { snap = !snap; paint(); });
  $("preview").addEventListener("click", () => { preview = !preview; paint(); });
  $("tab-module").addEventListener("click", () => { panel = "module"; renderInspector(); });
  $("tab-wall").addEventListener("click", () => { panel = "wall"; renderInspector(); });
  $("help").addEventListener("click", () => $("help-dialog").showModal());
  $("copy-key").addEventListener("click", async () => {
    try {
      const key = await getKey();
      try {
        await navigator.clipboard.writeText(key);
        toast("Код скопирован");
      } catch {
        $("key-field").hidden = false;
        $("key-value").value = key;
        $("key-value").select();
        toast("Нажми Ctrl+C, чтобы скопировать код");
      }
    } catch (error) { toast(error.message || "Не удалось получить код"); }
  });
  for (const button of document.querySelectorAll("[data-close]"))
    button.addEventListener("click", () => $(button.dataset.close).close());
  $("export").addEventListener("click", () => {
    $("export-title").value = project.title;
    $("export-description").value = project.description;
    $("export-rating").value = project.rating;
    $("export-bridge-note").hidden = !project.modules.some(m => ["system", "processes"].includes(m.kind));
    $("export-dialog").showModal();
  });
  let installing = false;
  $("install-dialog").addEventListener("cancel", event => { if (installing) event.preventDefault(); });
  $("install").addEventListener("click", async () => {
    if (installing) return;
    installing = true;
    $("install").disabled = true;
    $("install-close").disabled = true;
    $("install-status").textContent = "Собираю проект с твоими настройками…";
    $("install-dialog").showModal();
    try {
      save();
      const key = await getKey();
      const bundle = await window.StudioExport.package(project, rawFiles);
      $("install-status").textContent = "Сохраняю проект и запускаю Wallpaper Engine…";
      const response = await fetch("/api/install", {
        method: "POST",
        headers: { "Content-Type": "application/zip", "X-Wallpaper-Studio": key, "X-Wallpaper-Project": project.installId },
        body: bundle,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Не удалось установить обои");
      $("install-status").textContent = result.message;
    } catch (error) {
      $("install-status").textContent = error.message || "Не удалось установить обои. Попробуй ещё раз.";
    } finally {
      installing = false;
      $("install").disabled = false;
      $("install-close").disabled = false;
    }
  });
  $("export-form").addEventListener("submit", async event => {
    event.preventDefault();
    const download = $("download");
    download.disabled = true;
    try {
      change(() => {
        project.title = $("export-title").value.trim() || "Обои Wallpaper Studio";
        project.description = $("export-description").value;
        project.rating = $("export-rating").value;
      });
      await window.StudioExport.wallpaper(project, rawFiles);
      $("export-dialog").close();
      toast("ZIP Wallpaper Engine скачан");
    } catch (error) {
      toast("Не удалось собрать ZIP. " + error.message);
    } finally { download.disabled = false; }
  });

  document.addEventListener("keydown", event => {
    if (document.querySelector("dialog[open]") || event.target.closest("input,textarea,select") || event.target.isContentEditable) return;
    if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ") { event.preventDefault(); undo(event.shiftKey); return; }
    if (preview || !selectedModule()) return;
    const m = selectedModule();
    if (event.code === "Delete") { event.preventDefault(); remove(m); }
    const direction = { ArrowLeft: ["x", "width", -1, m.w], ArrowRight: ["x", "width", 1, m.w],
      ArrowUp: ["y", "height", -1, m.h], ArrowDown: ["y", "height", 1, m.h] }[event.code];
    if (direction) {
      event.preventDefault();
      const [key, axis, sign, size] = direction;
      change(() => { m[key] = clamp(m[key] + sign * (event.shiftKey ? 16 : 1) / project[axis], 0, 1 - size); }, true);
    }
  });
  new ResizeObserver(fit).observe($("stage-well"));
  window.addEventListener("pagehide", () => { if (writeTimer) { clearTimeout(writeTimer); save(); } });
  makePalette();
  paint(true);
  getKey().catch(() => {});
  (async () => {
    try {
      db = await openDatabase();
      const last = await query("project", "readonly", store => store.get("current"));
      if (last) {
        for (const id of Object.keys(last.assets || {})) {
          if (!idPattern.test(id)) continue;
          const blob = await query("assets", "readonly", store => store.get(id));
          if (blob) { rawFiles.set(id, blob); blobUrls.set(id, URL.createObjectURL(blob)); }
        }
        project = cleanModel(last);
        selected = project.modules[0]?.id || "";
        paint(true);
      }
      $("save-status").textContent = "Сохранено локально";
    } catch {
      $("save-status").textContent = "Автосохранение недоступно";
    }
  })();
})();
