"use strict";

window.WallStudio = (() => {
  const kinds = {
    clock: { label: "Часы и дата", icon: "clock", group: "Время и день", w: 440, h: 211, title: "Местное время", font: 28, settings: { seconds: true, zone: "", format: "24" } },
    weather: { label: "Погода", icon: "weather", group: "Время и день", w: 420, h: 245, title: "Погода", font: 28, settings: { city: "Москва", lat: 55.7558, lon: 37.6173, units: "celsius", forecast: true } },
    calendar: { label: "Календарь", icon: "calendar", group: "Время и день", w: 445, h: 349, title: "Календарь", font: 31, settings: { adjacent: true } },
    countdown: { label: "Обратный отсчёт", icon: "timer", group: "Время и день", w: 453, h: 181, title: "До события", font: 31, settings: { event: "Моё событие", date: "" } },
    music: { label: "Музыка", icon: "music", group: "Медиа", w: 600, h: 290, title: "Аудио", font: 29, settings: { sensitivity: 100, visualizer: "bars" } },
    image: { label: "Изображение", icon: "image", group: "Медиа", w: 466, h: 318, title: "Изображение", font: 28, settings: { asset: "", fit: "cover", focus: 50 } },
    processes: { label: "Процессы", icon: "layers", group: "Информация", w: 600, h: 333, title: "Процессы Windows", font: 26, settings: { sort: "memory", scope: "all", rows: 35 } },
    system: { label: "Система", icon: "cpu", group: "Информация", w: 506, h: 345, title: "Монитор системы", font: 29, settings: { hardware: true } },
    note: { label: "Заметка", icon: "note", group: "Информация", w: 485, h: 234, title: "Заметка", font: 31, settings: { text: "Запиши здесь то, что хочешь видеть на рабочем столе." } },
  };
  const fonts = {
    oldenglish: '"StudioOldEnglish", "Old English Text MT", "StudioBlackletter", Georgia, serif',
    mono: '"Cascadia Mono", Consolas, monospace', ui: '"Segoe UI", Arial, sans-serif',
    classic: 'Georgia, "Times New Roman", serif', typewriter: '"Courier New", monospace',
    compact: '"Arial Narrow", "Segoe UI", sans-serif', terminal: '"Lucida Console", Consolas, monospace',
    heavy: 'Impact, "Arial Black", sans-serif', book: '"Palatino Linotype", Georgia, serif',
  };
  const fontLabels = { oldenglish: "Old English Text MT", mono: "Cascadia Mono", ui: "Segoe UI", classic: "Georgia", typewriter: "Courier New", compact: "Arial Narrow", terminal: "Lucida Console", heavy: "Impact", book: "Palatino" };
  const translations = {
    ru: {
      locale: "ru-RU",
      titles: { clock: ["Местное время", "Система времени"], weather: ["Погода"], calendar: ["Календарь"],
        countdown: ["До события"], music: ["Аудио", "Аудиосигнал"], image: ["Изображение"],
        processes: ["Процессы Windows", "Процессы"], system: ["Монитор системы"], note: ["Заметка"] },
      weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
      name: "Имя", cpu: "ЦП", gpu: "ГП", ram: "ОЗУ", disk: "Диски", rx: "Приём", tx: "Отдача",
      memory: "Память", io: "Ввод-вывод", mb: "МБ", gb: "ГБ", mbPerSecond: "МБ/с", mbitsPerSecond: "Мбит/с",
      duration: "2 мин", chartHistory: "история за две минуты", previousMonth: "Предыдущий месяц", nextMonth: "Следующий месяц",
      day: "д", eventDue: "Время пришло", setEventDate: "Укажи дату события", defaultEvent: "Моё событие",
      defaultNote: "Запиши здесь то, что хочешь видеть на рабочем столе.", addImage: "Добавь изображение",
      clear: "Ясно", partlyCloudy: "Переменная облачность", overcast: "Пасмурно", fog: "Туман",
      drizzle: "Морось", rain: "Дождь", snow: "Снег", storm: "Гроза", feelsLike: "ощущается",
      loadingWeather: "Загрузка погоды…", weatherUnavailable: "Погода недоступна",
      systemAudio: "Системный звук", testAudio: "Тестовый аудиофайл", audioVisualizer: "Визуализатор звука",
      playing: "Playing", paused: "Paused", audioUnavailable: "Системный звук недоступен", waitingAudio: "Ожидание звука",
      staleData: "Нет свежих данных. Последнее обновление", reconnecting: "Переподключение…",
      connectingMonitor: "Подключение к локальному монитору…", connectingWindows: "Подключение к Windows…",
      enterKey: "Введи «Код локального мониторинга» в свойствах обоев.",
      startStudio: "Запусти Wallpaper Studio для данных Windows.", noProcesses: "Нет доступных процессов.",
      windowsDataHint: "Данные Windows по локальному коду",
    },
    en: {
      locale: "en-GB",
      titles: { clock: ["Local time", "Time system"], weather: ["Weather"], calendar: ["Calendar"],
        countdown: ["Countdown"], music: ["Audio", "Audio signal"], image: ["Image"],
        processes: ["Windows processes", "Processes"], system: ["System monitor"], note: ["Note"] },
      weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      name: "Name", cpu: "CPU", gpu: "GPU", ram: "RAM", disk: "Disks", rx: "Download", tx: "Upload",
      memory: "Memory", io: "I/O", mb: "MB", gb: "GB", mbPerSecond: "MB/s", mbitsPerSecond: "Mbit/s",
      duration: "2 min", chartHistory: "two-minute history", previousMonth: "Previous month", nextMonth: "Next month",
      day: "d", eventDue: "Time is up", setEventDate: "Set the event date", defaultEvent: "My event",
      defaultNote: "Write what you would like to see on your desktop.", addImage: "Add an image",
      clear: "Clear", partlyCloudy: "Partly cloudy", overcast: "Overcast", fog: "Fog",
      drizzle: "Drizzle", rain: "Rain", snow: "Snow", storm: "Thunderstorm", feelsLike: "feels like",
      loadingWeather: "Loading weather…", weatherUnavailable: "Weather unavailable",
      systemAudio: "System audio", testAudio: "Test audio file", audioVisualizer: "Audio visualizer",
      playing: "Playing", paused: "Paused", audioUnavailable: "System audio unavailable", waitingAudio: "Waiting for audio",
      staleData: "No recent data. Last updated", reconnecting: "Reconnecting…",
      connectingMonitor: "Connecting to the local monitor…", connectingWindows: "Connecting to Windows…",
      enterKey: "Enter your local monitoring code in the wallpaper properties.",
      startStudio: "Start Wallpaper Studio to view Windows data.", noProcesses: "No processes available.",
      windowsDataHint: "Windows data via local monitoring",
    },
  };
  for (const text of Object.values(translations)) {
    text.number = new Intl.NumberFormat(text.locale, { maximumFractionDigits: 1 });
    text.short = new Intl.NumberFormat(text.locale, { maximumFractionDigits: 2 });
    text.compare = new Intl.Collator(text.locale, { sensitivity: "base", numeric: true });
  }
  const moduleText = (model) => translations[model.language] || translations.ru;

  function setModuleLanguage(model, language) {
    const previous = moduleText(model);
    const next = translations[language] || translations.ru;
    const titleIndex = previous.titles[model.kind].indexOf(model.title);
    if (titleIndex >= 0) model.title = next.titles[model.kind][titleIndex];
    if (model.kind === "note" && model.settings.text === previous.defaultNote) model.settings.text = next.defaultNote;
    if (model.kind === "countdown" && model.settings.event === previous.defaultEvent) model.settings.event = next.defaultEvent;
    model.language = next === translations.en ? "en" : "ru";
  }

  const cyrillic = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";
  const latin = ["a", "b", "v", "g", "d", "e", "yo", "zh", "z", "i", "y", "k", "l", "m", "n", "o", "p", "r", "s", "t", "u", "f", "kh", "ts", "ch", "sh", "shch", "", "y", "", "e", "yu", "ya"];
  const latinText = (value) => String(value).replace(/[а-яё]/gi, character => {
    const replacement = latin[cyrillic.indexOf(character.toLowerCase())];
    return character === character.toUpperCase() ? replacement.charAt(0).toUpperCase() + replacement.slice(1) : replacement;
  });
  function weatherCity(model) {
    const city = model.settings.city;
    if (model.language !== "en") return city;
    const names = { "москва": "Moscow", "санкт-петербург": "Saint Petersburg" };
    return names[city.toLowerCase()] || latinText(city);
  }
  const BRIDGE = "http://127.0.0.1:44281";
  const available = Number.isFinite;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const pct = (value, text) => available(value) ? `${text.number.format(value)}%` : "—";
  const mb = (value, text) => available(value) ? `${text.number.format(value / 2 ** 20)} ${text.mb}` : "—";
  const io = (value, text) => available(value) ? `${text.short.format(value / 1e6)} ${text.mbPerSecond}` : "—";
  const net = (value, text) => available(value) ? `${text.short.format(value * 8 / 1e6)} ${text.mbitsPerSecond}` : "—";
  const systemMetrics = [
    ["cpu", pct], ["gpu", pct], ["ram", pct], ["disk", pct], ["rx", net], ["tx", net],
  ];
  const historyDuration = 120000;
  const formatPct = (value) => value * 100 + "%";
  const dataFor = (id, asset) => asset && (asset.url || asset.path) ? (asset.url || asset.path) : "";

  function element(tag, attributes = {}, text = "") {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (text) node.textContent = text;
    return node;
  }

  function moduleDefaults(kind, model) {
    const def = kinds[kind];
    return {
      id: "m" + globalThis.crypto.randomUUID().replace(/-/g, ""),
      kind, language: "ru", title: def.title, x: .045, y: .07,
      w: Math.min(.95, def.w / model.width), h: Math.min(.95, def.h / model.height),
      style: { background: "#21111f", header: "#2a1425", text: "#fff0f2", accent: "#ffc4bc", border: "#b16b78", opacity: 91, font: "oldenglish", size: def.font },
      settings: { ...def.settings },
    };
  }

  function starter() {
    const model = { version: 1, installId: crypto.randomUUID().replace(/-/g, ""), title: "Ночной город", description: "", rating: "Everyone", width: 1920, height: 1080,
      wall: { image: "starter", color: "#16101c", shade: 18, fit: "cover", brightness: 100, contrast: 103, saturation: 94, hue: 0 },
      assets: { starter: { name: "Ночной город", mime: "image/jpeg", ext: "jpg", builtin: true } }, modules: [] };
    const add = (kind, title, x, y, w, h, style = {}) => {
      const m = moduleDefaults(kind, model);
      Object.assign(m, { title, x: x / model.width, y: y / model.height, w: w / model.width, h: h / model.height });
      Object.assign(m.style, style);
      model.modules.push(m);
    };
    add("clock", "Система времени", 55, 55, 457, 214, { opacity: 94 });
    add("weather", "Погода", 55, 298, 396, 238, { opacity: 88 });
    add("music", "Аудиосигнал", 55, 844, 514, 182, { opacity: 93 });
    add("calendar", "Календарь", 1432, 55, 432, 363, { opacity: 94 });
    add("processes", "Процессы", 1290, 695, 574, 331, { opacity: 97 });
    return model;
  }

  function filters(settings) {
    return `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${settings.saturation}%) hue-rotate(${settings.hue}deg)`;
  }

  const icons = {
    clear: "M12 2v3m0 14v3M4.93 4.93l2.12 2.12m9.9 9.9 2.12 2.12M2 12h3m14 0h3M4.93 19.07l2.12-2.12m9.9-9.9 2.12-2.12 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
    night: "M20.9 13.35A8.68 8.68 0 0 1 10.65 3.1a8.8 8.8 0 1 0 10.25 10.25Z",
    cloud: "M6.5 18H18a3.5 3.5 0 0 0 .23-7 6.25 6.25 0 0 0-12-1.42A4.25 4.25 0 0 0 6.5 18Z",
    rain: "M6 15a4 4 0 1 1 .3-8A5.4 5.4 0 0 1 16.8 9H18a3 3 0 0 1 0 6m-9 2-1 4m5-4-1 4m5-4-1 4",
    snow: "M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 5l3 3 3-3m-6 14 3-3 3 3",
    storm: "M7 16a4 4 0 1 1 .1-8 5.5 5.5 0 0 1 10.3 1A3.5 3.5 0 0 1 19 16m-6-4-4 5h4l-2 5",
  };
  const weatherIcon = (name) => `<svg class="weather-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  function condition(code, day, text) {
    if (!available(code)) return ["—", "cloud"];
    if (code === 0) return [text.clear, day ? "clear" : "night"];
    if (code < 3) return [text.partlyCloudy, "cloud"];
    if (code === 3) return [text.overcast, "cloud"];
    if (code < 50) return [text.fog, "cloud"];
    if (code < 60) return [text.drizzle, "rain"];
    if (code < 70 || code >= 80 && code <= 82) return [text.rain, "rain"];
    if (code < 90) return [text.snow, "snow"];
    return [text.storm, "storm"];
  }

  const templates = {
    clock: '<div class="clock-main"><strong class="clock-face"></strong><p class="clock-date muted"></p><span class="clock-zone" hidden></span></div>',
    weather: '<div class="weather-main"><div class="weather-top"><div><p class="weather-city muted"></p><strong class="temperature">—°</strong></div><div class="condition-icon"></div></div><p class="weather-line muted"></p><div class="weather-forecast"></div><a class="weather-attribution" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></div>',
    calendar: '<div class="calendar-head"><strong></strong><div class="calendar-actions"><button type="button" data-cal="-1" data-label="previousMonth">−</button><button type="button" data-cal="1" data-label="nextMonth">+</button></div></div><div class="calendar-grid"></div>',
    music: '<div class="music-inner"><div class="music-titles"><strong></strong><span class="muted"></span></div><div class="music-cover" aria-hidden="true">♫<img alt="" hidden></div><canvas class="spectrum" data-label="audioVisualizer"></canvas><p class="music-state muted"></p></div>',
    image: '<img alt="" hidden><div class="picture-empty" data-text="addImage"></div>',
    processes: '<p class="telemetry-status" role="status" hidden></p><table class="process-table"><thead><tr><th><button data-sort="name" data-text="name" type="button"></button></th><th><button data-sort="cpu" data-text="cpu" type="button"></button></th><th><button data-sort="memory" data-text="memory" type="button"></button></th><th><button data-sort="io" data-text="io" type="button"></button></th></tr></thead><tbody></tbody></table><p class="module-empty"></p>',
    system: '<div class="system-inner" hidden><p class="telemetry-status" role="status" hidden></p><div class="system-grid"></div><footer class="system-foot"><span class="system-hardware"></span><span class="system-duration" data-text="duration"></span></footer></div><p class="module-empty" hidden></p>',
    note: '<p class="notes-text"></p>',
    countdown: '<div class="countdown-main"><strong class="countdown-value"></strong><p class="countdown-event muted"></p></div>',
  };
  const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };

  function createRenderer(stage, options = {}) {
    const isEditor = !!options.editor;
    const scene = element("div", { class: "wall-scene" });
    const backdrop = element("div", { class: "wall-backdrop" });
    const dimmer = element("div", { class: "wall-dimmer" });
    const layer = element("div", { class: "wall-layer" });
    scene.append(backdrop, dimmer, layer);
    stage.append(scene);
    const modules = new Map(), forecasts = new Map(), fontLoads = new Map(), calendarFormatters = new Map();
    let activeModel, assetResolvers = {};
    let bridgeKey = "", telemetry = null, bridgeRequest = null, bridgeStatus = "unpaired", bridgeLast = 0;
    let wallpaperPaused = false;
    let nowPlaying = {}, testAudio = null, audioContext = null, analyser = null, testUrl = null;
    let nativeMedia = {}, nativeAudioReady = null, nativeAudioBusy = false, nativeMediaBusy = false, lastSound = 0, lastNativeAudio = 0;
    const silentAudio = Array(128).fill(0);
    let audioUpdate = 0, musicFrame = 0, renderMode = "edit";
    let systemFrame = 0;
    const systemHistory = [];

    function fontFamily(key) {
      if (fonts[key]) return fonts[key];
      const asset = assetResolvers[key];
      const fontSource = dataFor(key, asset);
      if (!fontSource || !key.startsWith("a")) return fonts.mono;
      const family = "StudioFont_" + key;
      if (!fontLoads.has(key)) {
        const face = new FontFace(family, `url("${fontSource}")`);
        fontLoads.set(key, face);
        face.load().then(() => document.fonts.add(face)).catch(() => {});
      }
      return `"${family}", Consolas, monospace`;
    }

    function geometry(record, model) {
      const { node } = record;
      const { style } = model;
      node.style.left = formatPct(model.x);
      node.style.top = formatPct(model.y);
      node.style.width = formatPct(model.w);
      node.style.height = formatPct(model.h);
      node.style.setProperty("--ink", style.text);
      node.style.setProperty("--accent", style.accent);
      node.style.setProperty("--border", style.border);
      node.style.setProperty("--panel-color", style.header);
      node.style.setProperty("--card", style.background + Math.round(style.opacity * 2.55).toString(16).padStart(2, "0"));
      node.style.setProperty("--grid", style.border + "58");
      node.style.setProperty("--font-size", style.size);
      node.style.setProperty("--module-font", fontFamily(style.font));
      node.lang = model.language === "en" ? "en" : "ru";
      const text = moduleText(model);
      for (const label of record.content.querySelectorAll("[data-text]")) setText(label, text[label.dataset.text]);
      for (const label of record.content.querySelectorAll("[data-label]")) label.setAttribute("aria-label", text[label.dataset.label]);
      setText(record.title, model.title);
      if (model.kind === "system") scheduleSystemCharts();
    }

    function resize() {
      if (!activeModel) return;
      const scale = Math.min(stage.clientWidth / activeModel.width, stage.clientHeight / activeModel.height);
      stage.style.setProperty("--unit", `${Math.max(.05, scale)}px`);
      drawAudio();
      scheduleSystemCharts();
    }

    function updateWall(model) {
      const asset = dataFor(model.wall.image, assetResolvers[model.wall.image]);
      backdrop.style.backgroundImage = asset ? `url("${asset}")` : "none";
      backdrop.style.backgroundColor = model.wall.color;
      backdrop.style.backgroundSize = model.wall.fit;
      dimmer.style.opacity = model.wall.shade / 100;
      scene.style.filter = filters(model.wall);
    }

    function createModule(model) {
      const node = element("section", { class: "module module-" + model.kind, "data-module": model.id });
      const head = element("header", { class: "module-head" });
      const title = element("h3");
      const mark = element("span", { class: "window-mark", "aria-hidden": "true" });
      mark.append(element("i"), element("i"));
      head.append(title, mark);
      const content = element("div", { class: "module-content" });
      content.innerHTML = templates[model.kind];
      if (model.kind === "processes") content.classList.add("processes-content");
      if (model.kind === "image") content.classList.add("picture-content");
      node.append(head, content);
      if (isEditor) node.append(element("span", { class: "resizer", "aria-hidden": "true" }));
      const record = { model, node, content, title, calendarOffset: 0, sort: "", descending: true, expanded: new Set(), audio: Array(38).fill(0) };
      if (model.kind === "system") prepareSystem(record);
      node.addEventListener("click", (event) => {
        if (isEditor && renderMode === "edit") { event.preventDefault(); return; }
        const button = event.target.closest("button");
        if (!button) return;
        if (button.dataset.cal) {
          record.calendarOffset = clamp(record.calendarOffset + Number(button.dataset.cal), -120, 120);
          renderCalendar(record);
        }
        if (button.dataset.sort) {
          const next = button.dataset.sort;
          const current = record.sort || record.model.settings.sort;
          const descending = record.sort ? record.descending : current !== "name";
          record.descending = next === current ? !descending : next !== "name";
          record.sort = next;
          renderProcesses(record, true);
        }
        if (button.dataset.proc) {
          const key = button.dataset.proc;
          if (record.expanded.has(key)) record.expanded.delete(key);
          else record.expanded.add(key);
          renderProcesses(record, true);
        }
      });
      return record;
    }

    function render(model, assets, selected = "", mode = "edit") {
      activeModel = model;
      assetResolvers = assets;
      renderMode = mode;
      updateWall(model);
      const inside = new Set(model.modules.map(item => item.id));
      for (const [id, record] of modules) {
        if (!inside.has(id)) { record.node.remove(); modules.delete(id); }
      }
      let before = layer.firstElementChild;
      for (const item of model.modules) {
        let record = modules.get(item.id);
        if (!record || record.model.kind !== item.kind) {
          if (record) {
            if (before === record.node) before = before.nextElementSibling;
            record.node.remove();
          }
          record = createModule(item);
          modules.set(item.id, record);
        }
        record.model = item;
        if (record.node === before) before = before.nextElementSibling;
        else layer.insertBefore(record.node, before);
        record.node.classList.toggle("selected", item.id === selected);
        geometry(record, item);
        refresh(record);
      }
      resize();
      if (hasTelemetry() && bridgeKey) requestTelemetry();
      scheduleAudio();
      requestNativeMedia();
    }

    function renderClock(record, date = new Date()) {
      const s = record.model.settings;
      const { locale } = moduleText(record.model);
      const signature = [locale, s.zone, s.format, s.seconds].join("|");
      let formatter = calendarFormatters.get(signature);
      if (!formatter) {
        const zone = s.zone || undefined;
        try {
          formatter = {
            time: new Intl.DateTimeFormat(locale, { timeZone: zone, hour: "2-digit", minute: "2-digit",
              second: s.seconds ? "2-digit" : undefined, hour12: s.format === "12" }),
            date: new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: "long", day: "numeric", month: "long", year: "numeric" }),
          };
        } catch { return; }
        if (calendarFormatters.size > 64) calendarFormatters.clear();
        calendarFormatters.set(signature, formatter);
      }
      setText(record.content.querySelector(".clock-face"), formatter.time.format(date));
      setText(record.content.querySelector(".clock-date"), formatter.date.format(date));
      const zone = record.content.querySelector(".clock-zone");
      zone.hidden = !s.zone;
      setText(zone, s.zone);
    }

    function renderCalendar(record, date = new Date()) {
      const text = moduleText(record.model);
      const month = new Date(date.getFullYear(), date.getMonth() + record.calendarOffset, 1);
      const signature = [text.locale, month.getFullYear(), month.getMonth(), date.getFullYear(), date.getDate(), date.getMonth(), record.model.settings.adjacent].join("|");
      if (record.calendarSignature === signature) return;
      record.calendarSignature = signature;
      const label = new Intl.DateTimeFormat(text.locale, { month: "long", year: "numeric" }).format(month);
      setText(record.content.querySelector(".calendar-head strong"), label);
      const grid = record.content.querySelector(".calendar-grid");
      const cells = text.weekdays.map((day) => element("span", { class: "weekday" }, day));
      const shift = (month.getDay() + 6) % 7;
      for (let i = 0; i < 42; i++) {
        const item = new Date(month.getFullYear(), month.getMonth(), 1 + i - shift);
        const adjacent = item.getMonth() !== month.getMonth();
        const today = item.toDateString() === date.toDateString();
        cells.push(element("span", { class: today ? "today" : adjacent ? "adjacent" : "" }, adjacent && !record.model.settings.adjacent ? "" : String(item.getDate())));
      }
      grid.replaceChildren(...cells);
    }

    function renderCountdown(record, date = new Date()) {
      const text = moduleText(record.model);
      const settings = record.model.settings;
      const target = new Date(settings.date);
      const value = record.content.querySelector(".countdown-value");
      if (!settings.date || !available(target.getTime())) setText(value, "—");
      else {
        const left = Math.max(0, Math.ceil((target - date) / 1000));
        const day = Math.floor(left / 86400);
        const clock = [Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].map(n => String(n).padStart(2, "0")).join(":");
        setText(value, left ? `${day ? day + " " + text.day + " " : ""}${clock}` : text.eventDue);
      }
      setText(record.content.querySelector(".countdown-event"), settings.date ? settings.event : text.setEventDate);
    }

    function renderImage(record) {
      const { asset, fit, focus } = record.model.settings;
      const src = dataFor(asset, assetResolvers[asset]);
      const image = record.content.querySelector("img");
      image.hidden = !src;
      record.content.querySelector(".picture-empty").hidden = !!src;
      if (src && image.getAttribute("src") !== src) image.src = src;
      if (!src) image.removeAttribute("src");
      image.style.objectFit = fit;
      image.style.objectPosition = `${focus}% center`;
    }

    function fetchForecast(settings, key) {
      const current = forecasts.get(key);
      if (current && (current.loading || Date.now() - current.time < (current.data ? 900000 : 60000))) return;
      const entry = { loading: true, time: Date.now(), data: current?.data || null };
      forecasts.set(key, entry);
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.search = new URLSearchParams({
        latitude: settings.lat, longitude: settings.lon, temperature_unit: settings.units,
        current: "temperature_2m,apparent_temperature,is_day,weather_code",
        daily: "weather_code,temperature_2m_max,temperature_2m_min",
        timezone: "auto", forecast_days: "4",
      });
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9500);
      fetch(url, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" })
        .then(response => { if (!response.ok) throw new Error("Weather unavailable"); return response.json(); })
        .then(data => { if (!data.current || !data.daily) throw new Error("No forecast"); entry.data = data; })
        .catch(() => { entry.failed = true; })
        .finally(() => {
          clearTimeout(timer);
          entry.loading = false;
          entry.time = Date.now();
          for (const record of modules.values()) if (record.model.kind === "weather") renderWeather(record);
        });
    }

    function renderWeather(record) {
      const s = record.model.settings;
      const text = moduleText(record.model);
      const key = [s.lat, s.lon, s.units].join("|");
      fetchForecast(s, key);
      const entry = forecasts.get(key);
      const data = entry?.data;
      const version = [text.locale, key, s.city, s.forecast, entry?.time, !!entry?.loading, !!data].join("|");
      if (record.weatherVersion === version) return;
      record.weatherVersion = version;
      setText(record.content.querySelector(".weather-city"), weatherCity(record.model));
      const current = data?.current;
      const [description, icon] = condition(current?.weather_code, current?.is_day, text);
      record.content.querySelector(".condition-icon").innerHTML = weatherIcon(icon);
      setText(record.content.querySelector(".temperature"), current ? Math.round(current.temperature_2m) + "°" + (s.units === "fahrenheit" ? "F" : "") : "—°");
      setText(record.content.querySelector(".weather-line"), current ? `${description} · ${text.feelsLike} ${Math.round(current.apparent_temperature)}°`
        : entry?.loading ? text.loadingWeather : text.weatherUnavailable);
      const days = record.content.querySelector(".weather-forecast");
      days.hidden = !s.forecast;
      const dayName = new Intl.DateTimeFormat(text.locale, { weekday: "short", timeZone: "UTC" });
      const items = data && s.forecast ? data.daily.time.slice(1, 4).map((date, index) => {
        const wrap = element("div", { class: "weather-day" });
        wrap.append(element("span", { class: "subtle" }, dayName.format(new Date(date + "T12:00:00Z"))),
          element("strong", {}, `${Math.round(data.daily.temperature_2m_max[index + 1])}° / ${Math.round(data.daily.temperature_2m_min[index + 1])}°`));
        return wrap;
      }) : [];
      days.replaceChildren(...items);
    }

    function renderMusic(record) {
      const text = moduleText(record.model);
      const active = isEditor && testAudio && !testAudio.paused;
      const current = nowPlaying.title ? nowPlaying : nativeMedia;
      setText(record.content.querySelector(".music-titles strong"), active ? testAudio.trackTitle : current.title || current.source || text.systemAudio);
      setText(record.content.querySelector(".music-titles span"), active ? text.testAudio : current.artist || "");
      const sounding = performance.now() - lastSound < 450;
      const state = active ? text.playing : current.state === "paused" ? text.paused : current.state === "playing" || sounding ? text.playing
        : isEditor && nativeAudioReady === false ? text.audioUnavailable : text.waitingAudio;
      setText(record.content.querySelector(".music-state"), state);
      const image = record.content.querySelector(".music-cover img");
      const cover = active ? "" : current.cover;
      image.hidden = !cover;
      if (cover && image.getAttribute("src") !== cover) image.src = cover;
      if (!cover) image.removeAttribute("src");
    }

    function audioInput(values) {
      const moment = performance.now();
      if (moment - audioUpdate < 30) return;
      audioUpdate = moment;
      if (values.some(value => value > .002)) lastSound = moment;
      for (const record of modules.values()) {
        if (record.model.kind !== "music") continue;
        const gain = record.model.settings.sensitivity / 100;
        for (let i = 0; i < record.audio.length; i++) {
          const band = Math.floor(Math.pow(i / record.audio.length, 1.56) * 58);
          const sample = Math.max(values[band] || 0, values[band + 64] || 0);
          record.audio[i] = Math.max(Math.min(1, Math.sqrt(sample) * gain), record.audio[i] * .76);
        }
      }
      drawAudio();
    }

    function drawAudio() {
      for (const record of modules.values()) {
        if (record.model.kind !== "music") continue;
        const canvas = record.content.querySelector("canvas");
        const ratio = Math.min(2, devicePixelRatio || 1);
        const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
        if (w < 2 || h < 2) continue;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        const context = canvas.getContext("2d");
        context.clearRect(0, 0, w, h);
        const color = record.model.style.accent;
        const step = w / record.audio.length;
        if (record.model.settings.visualizer === "wave") {
          context.strokeStyle = color;
          context.lineWidth = Math.max(1, ratio);
          context.beginPath();
          record.audio.forEach((value, i) => {
            const x = i * w / (record.audio.length - 1), y = h / 2 + (i % 2 ? -1 : 1) * value * h * .46;
            if (i) context.lineTo(x, y); else context.moveTo(x, y);
          });
          context.stroke();
        } else {
          record.audio.forEach((value, i) => {
            const high = Math.max(ratio, value * h * .96);
            context.fillStyle = i % 4 === 0 ? color : color + "94";
            context.fillRect(i * step, h - high, Math.max(ratio, step - ratio * 1.5), high);
          });
        }
      }
    }

    function scheduleAudio() {
      if (musicFrame || ![...modules.values()].some(record => record.model.kind === "music")) return;
      const pulse = (moment) => {
        musicFrame = 0;
        if (![...modules.values()].some(record => record.model.kind === "music")) return;
        if (moment - audioUpdate >= 33) {
          if (testAudio && !testAudio.paused && analyser) {
            const data = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(data);
            audioInput(Array.from(data, x => x / 255));
          } else if (moment - audioUpdate > 120) audioInput(silentAudio);
        }
        for (const record of modules.values()) if (record.model.kind === "music") renderMusic(record);
        musicFrame = requestAnimationFrame(pulse);
      };
      musicFrame = requestAnimationFrame(pulse);
    }

    function safeCover(value) {
      let cover = typeof value === "string" ? value : "";
      if (/^[A-Za-z0-9+/]+=*$/.test(cover)) cover = "data:image/png;base64," + cover;
      return /^data:image\/(png|jpeg|webp);base64,/i.test(cover) ? cover : "";
    }

    function wantsMedia() {
      return bridgeKey && [...modules.values()].some(record => record.model.kind === "music") && (!isEditor || !document.hidden);
    }

    async function requestNativeAudio() {
      if (!isEditor || !wantsMedia() || nativeAudioBusy || testAudio && !testAudio.paused ||
          performance.now() - lastNativeAudio < (nativeAudioReady === false ? 1500 : 40)) return;
      nativeAudioBusy = true;
      lastNativeAudio = performance.now();
      try {
        const reply = await fetchNative("audio");
        if (!reply.ok) throw new Error();
        const data = await reply.json();
        nativeAudioReady = !!data.available;
        if (nativeAudioReady && Array.isArray(data.levels) && data.levels.length === 128) audioInput(data.levels);
      } catch { nativeAudioReady = false; }
      finally { nativeAudioBusy = false; }
    }

    async function requestNativeMedia() {
      if (!wantsMedia() || nativeMediaBusy) return;
      nativeMediaBusy = true;
      try {
        const reply = await fetchNative("media");
        if (!reply.ok) throw new Error();
        const data = await reply.json();
        nativeMedia = { title: data.title || "", artist: data.artist || "", cover: safeCover(data.cover), state: data.state, source: data.source || "" };
      } catch { nativeMedia = {}; }
      finally { nativeMediaBusy = false; }
    }

    async function fetchNative(endpoint) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1400);
      try {
        return await fetch(`${BRIDGE}/bridge/${bridgeKey}/${endpoint}`, { cache: "no-store", signal: controller.signal, referrerPolicy: "no-referrer" });
      } finally { clearTimeout(timer); }
    }

    async function playTest(file) {
      stopTest();
      audioContext ||= new AudioContext();
      await audioContext.resume();
      const url = URL.createObjectURL(file);
      const audio = new Audio(url);
      testUrl = url;
      testAudio = audio;
      testAudio.trackTitle = file.name.replace(/\.[^.]+$/, "");
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      audioContext.createMediaElementSource(audio).connect(analyser);
      analyser.connect(audioContext.destination);
      audio.addEventListener("ended", () => { if (testAudio === audio) stopTest(); });
      try { await audio.play(); }
      catch (error) { if (testAudio === audio) stopTest(); throw error; }
      for (const record of modules.values()) if (record.model.kind === "music") renderMusic(record);
    }

    function stopTest() {
      if (testAudio) { testAudio.pause(); testAudio.removeAttribute("src"); }
      if (analyser) analyser.disconnect();
      if (testUrl) URL.revokeObjectURL(testUrl);
      testAudio = testUrl = analyser = null;
      for (const record of modules.values()) if (record.model.kind === "music") renderMusic(record);
    }

    function hasTelemetry() {
      return [...modules.values()].some(record => ["system", "processes"].includes(record.model.kind));
    }

    function bridge(newKey) {
      const key = typeof newKey === "string" && /^[0-9a-f]{48}$/i.test(newKey.trim()) ? newKey.trim().toLowerCase() : "";
      if (key === bridgeKey) return;
      bridgeRequest?.abort();
      bridgeRequest = null;
      bridgeKey = key;
      bridgeLast = 0;
      bridgeStatus = key ? "loading" : "unpaired";
      telemetry = null;
      systemHistory.length = 0;
      nativeMedia = {};
      nativeAudioReady = null;
      redrawTelemetry();
      if (key && hasTelemetry()) requestTelemetry();
      requestNativeMedia();
    }

    function redrawTelemetry() {
      for (const record of modules.values()) {
        if (record.model.kind === "processes") renderProcesses(record);
        if (record.model.kind === "system") renderSystem(record);
      }
    }

    async function requestTelemetry() {
      if (bridgeRequest || !bridgeKey || !hasTelemetry() || wallpaperPaused || (isEditor && document.hidden) || Date.now() - bridgeLast < 800) return;
      bridgeLast = Date.now();
      const key = bridgeKey;
      const controller = new AbortController();
      bridgeRequest = controller;
      const timer = setTimeout(() => controller.abort(), 1750);
      try {
        const response = await fetch(`${BRIDGE}/bridge/${key}/stats`, { cache: "no-store", signal: controller.signal, referrerPolicy: "no-referrer" });
        if (!response.ok) throw new Error(String(response.status));
        const values = await response.json();
        if (!available(values.timestamp) || Date.now() - values.timestamp > 12000 || !Array.isArray(values.groups))
          throw new Error("Old data");
        if (key === bridgeKey && bridgeRequest === controller &&
            (values.timestamp !== telemetry?.timestamp || bridgeStatus !== "live")) {
          recordSystemSample(values);
          telemetry = values;
          bridgeStatus = "live";
          redrawTelemetry();
        }
      } catch {
        if (key === bridgeKey && bridgeRequest === controller) {
          if (!telemetry || Date.now() - telemetry.timestamp > 9500) {
            bridgeStatus = telemetry ? "stale" : "offline";
            redrawTelemetry();
          }
        }
      } finally {
        clearTimeout(timer);
        if (bridgeRequest === controller) bridgeRequest = null;
      }
    }

    function resumeTelemetry() {
      tick();
      // Discard a request whose timeout was frozen together with the wallpaper.
      if (bridgeRequest && Date.now() - bridgeLast < 1750) return;
      bridgeRequest?.abort();
      bridgeRequest = null;
      bridgeLast = 0;
      requestTelemetry();
    }

    function renderTelemetryStatus(record) {
      const text = moduleText(record.model);
      const status = record.content.querySelector(".telemetry-status");
      status.hidden = !telemetry || bridgeStatus !== "stale";
      if (!status.hidden) {
        const time = new Date(telemetry.timestamp).toLocaleTimeString(text.locale);
        setText(status, `${text.staleData} ${time}. ${text.reconnecting}`);
      }
    }

    function telemetryMessage(record) {
      const text = moduleText(record.model);
      if (bridgeStatus === "unpaired") return isEditor ? text.connectingMonitor : text.enterKey;
      if (bridgeStatus === "loading") return text.connectingWindows;
      return text.startStudio;
    }

    function renderProcesses(record, force = false) {
      const s = record.model.settings;
      const text = moduleText(record.model);
      const version = [text.locale, bridgeStatus, telemetry?.timestamp, s.sort, s.scope, s.rows].join("|");
      if (!force && record.processVersion === version) return;
      record.processVersion = version;
      renderTelemetryStatus(record);
      const tbody = record.content.querySelector("tbody");
      const note = record.content.querySelector(".module-empty");
      const sort = record.sort || s.sort;
      const descending = record.sort ? record.descending : sort !== "name";
      for (const button of record.content.querySelectorAll("th button")) {
        const th = button.parentElement;
        th.classList.toggle("active", button.dataset.sort === sort);
        if (button.dataset.sort === sort) th.setAttribute("aria-sort", descending ? "descending" : "ascending");
        else th.removeAttribute("aria-sort");
      }
      if (!telemetry) {
        tbody.replaceChildren();
        note.hidden = false;
        setText(note, telemetryMessage(record));
        return;
      }
      const groups = telemetry.groups.filter(group => s.scope !== "window" || group.window);
      const nameFor = group => record.model.language === "en" && /[а-яё]/i.test(group.name) ? latinText(group.image || group.name) : group.name;
      const sign = descending ? -1 : 1;
      groups.sort((a, b) => {
        if (sort === "name") return sign * text.compare.compare(nameFor(a), nameFor(b));
        if (available(a[sort]) !== available(b[sort])) return available(a[sort]) ? -1 : 1;
        return sign * ((a[sort] || 0) - (b[sort] || 0)) || text.compare.compare(nameFor(a), nameFor(b));
      });
      const rows = [];
      const parentCell = (group) => {
        const row = element("tr");
        const cell = row.insertCell();
        const opened = record.expanded.has(group.key);
        const button = element("button", { class: "process-label", type: "button", "data-proc": group.key, "aria-expanded": String(opened) });
        button.append(element("span", { class: "toggle-mark", "aria-hidden": "true" }, opened ? "−" : "+"));
        if (group.icon) {
          const image = element("img", { alt: "", referrerpolicy: "no-referrer", src: `${BRIDGE}/bridge/${bridgeKey}/icon/${group.icon}` });
          image.addEventListener("error", () => image.remove(), { once: true });
          button.append(image);
        }
        button.append(element("span", { title: group.name }, nameFor(group) + (group.items.length > 1 ? ` (${group.items.length})` : "")));
        cell.append(button);
        return row;
      };
      function values(row, group) {
        for (const [key, format, max] of [["cpu", pct, 40], ["memory", mb, 1.6 * 2 ** 30], ["io", io, 5e6]]) {
          const td = row.insertCell();
          td.textContent = format(group[key], text);
          if (!available(group[key])) continue;
          td.classList.add("load");
          td.style.setProperty("--heat", `${Math.min(48, 4 + 39 * group[key] / max)}%`);
        }
      }
      for (const group of groups.slice(0, s.rows)) {
        const row = parentCell(group);
        values(row, group);
        rows.push(row);
        if (record.expanded.has(group.key)) {
          for (const process of group.items) {
            const child = element("tr", { class: "process-child" });
            child.insertCell().textContent = `${group.image} · ${process.pid}`;
            values(child, process);
            rows.push(child);
          }
        }
      }
      tbody.replaceChildren(...rows);
      note.hidden = rows.length > 0;
      setText(note, text.noProcesses);
    }

    function prepareSystem(record) {
      const grid = record.content.querySelector(".system-grid");
      record.systemCards = systemMetrics.map(([key, format]) => {
        const card = element("div", { class: "sys-value" });
        const caption = element("div", { class: "sys-caption" });
        const value = element("strong", {}, "—");
        const chart = element("canvas", { class: "sys-chart", role: "img" });
        const label = element("span");
        caption.append(label, value);
        card.append(caption, chart);
        grid.append(card);
        return { key, format, value, chart, label };
      });
    }

    function ramUsage(values) {
      return values.memoryTotal > 0 && available(values.memoryUsed) ? values.memoryUsed / values.memoryTotal * 100 : null;
    }

    function recordSystemSample(values) {
      if (values.timestamp < systemHistory.at(-1)?.timestamp) systemHistory.length = 0;
      const cutoff = values.timestamp - historyDuration;
      const samples = new Map(systemHistory.map(sample => [sample.timestamp, sample]));
      // Restore the bounded native history after Wallpaper Engine resumes playback.
      for (const entry of (Array.isArray(values.history) ? values.history.slice(-64) : [])) {
        if (!available(entry?.timestamp) || entry.timestamp < cutoff || entry.timestamp > values.timestamp) continue;
        const sample = { timestamp: entry.timestamp };
        for (const [key] of systemMetrics) sample[key] = available(entry[key]) ? entry[key] : null;
        samples.set(sample.timestamp, sample);
      }
      const sample = { timestamp: values.timestamp, ram: ramUsage(values) };
      for (const [key] of systemMetrics) {
        if (key !== "ram") sample[key] = available(values[key]) ? values[key] : null;
      }
      samples.set(sample.timestamp, sample);
      systemHistory.splice(0, systemHistory.length, ...[...samples.values()]
        .filter(entry => entry.timestamp >= cutoff).sort((a, b) => a.timestamp - b.timestamp).slice(-64));
    }

    function drawSystemChart(canvas, key, accent, grid, networkMax) {
      const ratio = Math.min(2, devicePixelRatio || 1);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (width < 3 || height < 3) return;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const context = canvas.getContext("2d");
      context.clearRect(0, 0, width, height);
      context.beginPath();
      context.strokeStyle = grid;
      context.lineWidth = Math.max(.5, ratio * .55);
      for (let i = 1; i < 6; i++) {
        const x = width * i / 6;
        context.moveTo(x, 0);
        context.lineTo(x, height);
      }
      for (let i = 1; i < 4; i++) {
        const y = height * i / 4;
        context.moveTo(0, y);
        context.lineTo(width, y);
      }
      context.stroke();
      if (!systemHistory.length) return;

      const network = key === "rx" || key === "tx";
      const maximum = network ? networkMax : 100;
      const baseline = height - ratio;
      const latest = systemHistory.at(-1).timestamp;
      const inset = Math.min(ratio * 1.5, width / 4);
      let segment = [], previous;
      function drawSegment() {
        if (!segment.length) return;
        const first = segment[0], last = segment.at(-1);
        context.strokeStyle = accent;
        context.fillStyle = accent + "36";
        context.lineWidth = Math.max(.75, ratio);
        context.beginPath();
        if (segment.length === 1) {
          context.fillStyle = accent;
          context.arc(last.x, last.y, Math.max(.9, ratio), 0, Math.PI * 2);
          context.fill();
        } else {
          context.moveTo(first.x, first.y);
          for (const point of segment.slice(1)) context.lineTo(point.x, point.y);
          context.stroke();
          context.lineTo(last.x, baseline);
          context.lineTo(first.x, baseline);
          context.closePath();
          context.fill();
        }
        segment = [];
      }
      for (const entry of systemHistory) {
        if (!available(entry[key]) || (previous !== undefined && entry.timestamp - previous > 6500)) drawSegment();
        previous = entry.timestamp;
        if (!available(entry[key])) continue;
        const elapsed = latest - entry.timestamp;
        segment.push({ x: width - inset - elapsed * (width - 2 * inset) / historyDuration,
          y: baseline - clamp(entry[key] / maximum, 0, 1) * Math.max(0, baseline - ratio) });
      }
      drawSegment();
    }

    function scheduleSystemCharts() {
      if (systemFrame || ![...modules.values()].some(record => record.model.kind === "system")) return;
      systemFrame = requestAnimationFrame(() => {
        systemFrame = 0;
        if (!telemetry) return;
        let networkMax = 125000;
        for (const sample of systemHistory) networkMax = Math.max(networkMax, sample.rx ?? 0, sample.tx ?? 0);
        for (const record of modules.values()) {
          if (record.model.kind !== "system") continue;
          const { accent, border } = record.model.style;
          for (const card of record.systemCards) drawSystemChart(card.chart, card.key, accent, border + "30", networkMax);
        }
      });
    }

    function renderSystem(record) {
      const text = moduleText(record.model);
      const hardware = record.model.settings.hardware;
      const version = [text.locale, bridgeStatus, telemetry?.timestamp, hardware].join("|");
      if (record.systemVersion === version) return;
      record.systemVersion = version;
      renderTelemetryStatus(record);
      const inner = record.content.querySelector(".system-inner");
      const note = record.content.querySelector(".module-empty");
      note.hidden = !!telemetry;
      inner.hidden = !telemetry;
      for (const card of record.systemCards) {
        setText(card.label, text[card.key]);
        card.chart.setAttribute("aria-label", `${text[card.key]}, ${text.chartHistory}`);
      }
      if (!telemetry) { setText(note, telemetryMessage(record)); return; }
      for (const card of record.systemCards)
        setText(card.value, card.format(card.key === "ram" ? ramUsage(telemetry) : telemetry[card.key], text));
      const details = [];
      if (hardware && telemetry.gpuName) details.push(telemetry.gpuName);
      if (hardware && available(telemetry.vramUsed))
        details.push(`VRAM ${text.number.format(telemetry.vramUsed / 2 ** 30)} ${text.gb}`);
      setText(record.content.querySelector(".system-hardware"), details.join(" · "));
      scheduleSystemCharts();
    }

    function refresh(record) {
      switch (record.model.kind) {
        case "clock": renderClock(record); break;
        case "weather": renderWeather(record); break;
        case "calendar": renderCalendar(record); break;
        case "music": renderMusic(record); break;
        case "image": renderImage(record); break;
        case "processes": renderProcesses(record); break;
        case "system": renderSystem(record); break;
        case "countdown": renderCountdown(record); break;
        case "note": setText(record.content.querySelector(".notes-text"), record.model.settings.text); break;
      }
    }

    function tick() {
      const date = new Date();
      for (const record of modules.values()) {
        if (record.model.kind === "clock") renderClock(record, date);
        if (record.model.kind === "calendar") renderCalendar(record, date);
        if (record.model.kind === "countdown") renderCountdown(record, date);
      }
    }
    setInterval(tick, 1000);
    setInterval(requestTelemetry, 2100);
    setInterval(requestNativeAudio, 50);
    setInterval(requestNativeMedia, 1500);
    setInterval(() => {
      for (const record of modules.values()) if (record.model.kind === "weather") renderWeather(record);
    }, 75000);
    new ResizeObserver(resize).observe(stage);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) resumeTelemetry(); });
    window.addEventListener("focus", resumeTelemetry);

    function setupWallpaperEngine() {
      window.wallpaperPropertyListener = {
        applyUserProperties(properties) {
          if (properties.studiokey) bridge(properties.studiokey.value);
        },
        setPaused(paused) {
          wallpaperPaused = !!paused;
          if (wallpaperPaused) {
            bridgeRequest?.abort();
            bridgeRequest = null;
          } else resumeTelemetry();
        },
      };
      if (!activeModel.modules.some(module => module.kind === "music")) return;
      window.wallpaperRegisterAudioListener?.(audioInput);
      const update = () => { for (const record of modules.values()) if (record.model.kind === "music") renderMusic(record); };
      window.wallpaperRegisterMediaPropertiesListener?.(event => {
        if (nowPlaying.title !== event.title) nowPlaying.cover = "";
        nowPlaying.title = event.title;
        nowPlaying.artist = event.artist || event.albumTitle;
        update();
      });
      window.wallpaperRegisterMediaPlaybackListener?.(event => {
        const media = window.wallpaperMediaIntegration;
        nowPlaying.state = media && event.state === (media.PLAYBACK_PLAYING ?? media.playback?.PLAYING) ? "playing"
          : media && event.state === (media.PLAYBACK_PAUSED ?? media.playback?.PAUSED) ? "paused" : "stopped";
        if (nowPlaying.state === "stopped") nowPlaying = {};
        update();
      });
      window.wallpaperRegisterMediaThumbnailListener?.(event => {
        nowPlaying.cover = safeCover(event.thumbnail);
        update();
      });
      window.wallpaperRegisterMediaStatusListener?.(event => { if (!event.enabled) { nowPlaying = {}; update(); } });
    }

    return { render, resize, bridge, playTest, stopTest, setupWallpaperEngine,
      move(item) { const record = modules.get(item.id); if (record) { record.model = item; geometry(record, item); } } };
  }

  const wall = document.getElementById("wallpaper");
  if (wall && window.WALL_STUDIO_PROJECT) {
    const model = window.WALL_STUDIO_PROJECT;
    const renderer = createRenderer(wall);
    renderer.render(model, model.assets, "", "preview");
    renderer.setupWallpaperEngine();
  }

  return { kinds, fonts, fontLabels, element, moduleDefaults, moduleText, setModuleLanguage, weatherCity, starter, createRenderer, filters, clamp, BRIDGE };
})();
