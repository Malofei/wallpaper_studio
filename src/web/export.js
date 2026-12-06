"use strict";

window.StudioExport = (() => {
  const { fonts, filters, moduleText, weatherCity } = window.WallStudio;
  const encoder = new TextEncoder();
  const index = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self' file:; script-src 'self' file:; style-src 'self' file: 'unsafe-inline'; img-src 'self' file: data: http://127.0.0.1:44281; font-src data:; connect-src https://api.open-meteo.com http://127.0.0.1:44281; object-src 'none'; base-uri 'none'">
  <meta name="referrer" content="no-referrer">
  <title>Wallpaper Studio</title>
  <link rel="stylesheet" href="wallpaper.css">
</head>
<body class="wall-output">
  <main id="wallpaper" class="wall-surface"></main>
  <script src="layout.js"></script>
  <script src="runtime.js"></script>
</body>
</html>
`;
  const bridgeHelp = "Для модулей «Процессы» и «Система» запусти Wallpaper Studio на своём ПК. В меню «Справка и подключение» скопируй код и вставь в свойство «Код локального мониторинга» в Wallpaper Engine. Приложение автор может предоставить отдельно.";
  const toData = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  const toBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Не удалось создать кадр обоев")), type, quality);
  });
  const stem = (title) => title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").trim().replace(/[. ]+$/, "").slice(0, 60) || "Wallpaper Studio";

  function download(name, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = name;
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    let crc = value;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    return crc;
  });

  function crc32(bytes) {
    let crc = -1;
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    return (crc ^ -1) >>> 0;
  }

  async function zip(files) {
    const localParts = [], centralParts = [];
    let offset = 0, centralSize = 0;
    const now = new Date();
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    for (const [path, content] of files) {
      const name = encoder.encode(path);
      const bytes = typeof content === "string" ? encoder.encode(content) : new Uint8Array(await content.arrayBuffer());
      const crc = crc32(bytes);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true); local.setUint16(6, 0x800, true);
      local.setUint16(10, time, true); local.setUint16(12, date, true);
      local.setUint32(14, crc, true); local.setUint32(18, bytes.length, true); local.setUint32(22, bytes.length, true);
      local.setUint16(26, name.length, true);
      localParts.push(local.buffer, name, bytes);
      const central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014b50, true);
      central.setUint16(4, 20, true); central.setUint16(6, 20, true); central.setUint16(8, 0x800, true);
      central.setUint16(12, time, true); central.setUint16(14, date, true);
      central.setUint32(16, crc, true); central.setUint32(20, bytes.length, true); central.setUint32(24, bytes.length, true);
      central.setUint16(28, name.length, true); central.setUint32(42, offset, true);
      centralParts.push(central.buffer, name);
      centralSize += 46 + name.length;
      offset += 30 + name.length + bytes.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
    return new Blob([...localParts, ...centralParts, end.buffer], { type: "application/zip" });
  }

  function drawFitted(ctx, image, x, y, w, h, fit, focus = 50) {
    if (fit === "fill" || fit === "100% 100%") { ctx.drawImage(image, x, y, w, h); return; }
    const scale = fit === "cover" ? Math.max(w / image.width, h / image.height) : Math.min(w / image.width, h / image.height);
    const width = image.width * scale, height = image.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(image, x + (w - width) * focus / 100, y + (h - height) / 2, width, height);
    ctx.restore();
  }

  function label(ctx, text, x, y, w, size, family, color, weight = 400) {
    if (w < 1) return;
    ctx.fillStyle = color;
    ctx.font = `${weight} ${Math.max(3, size)}px ${family}`;
    const input = String(text);
    const limit = input.length > 200 ? input.slice(0, 199) + "…" : input;
    ctx.fillText(limit, x, y, w);
  }

  async function makeThumbnail(model, assets) {
    const scale = Math.min(780 / model.width, 500 / model.height);
    const canvas = document.createElement("canvas");
    const width = canvas.width = Math.max(1, Math.round(model.width * scale));
    const height = canvas.height = Math.max(1, Math.round(model.height * scale));
    const ctx = canvas.getContext("2d");
    const imageCache = new Map();
    async function getImage(id) {
      if (!id || !assets.has(id)) return null;
      if (!imageCache.has(id)) {
        const url = URL.createObjectURL(assets.get(id));
        const image = new Image();
        image.src = url;
        try { await image.decode(); imageCache.set(id, image); }
        catch { imageCache.set(id, null); }
        finally { URL.revokeObjectURL(url); }
      }
      return imageCache.get(id);
    }
    ctx.fillStyle = model.wall.color;
    ctx.fillRect(0, 0, width, height);
    const background = await getImage(model.wall.image);
    if (background) drawFitted(ctx, background, 0, 0, width, height, model.wall.fit);
    ctx.fillStyle = `rgba(0,0,0,${model.wall.shade / 100})`;
    ctx.fillRect(0, 0, width, height);

    await document.fonts.ready;
    for (const m of model.modules) {
      const text = moduleText(m);
      const x = width * m.x, y = height * m.y, w = width * m.w, h = height * m.h;
      const header = Math.min(h, 40 * scale);
      const family = fonts[m.style.font] || `"StudioFont_${m.style.font}", Consolas, monospace`;
      const size = m.style.size * scale, ink = m.style.text, accent = m.style.accent;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = m.style.background + Math.round(m.style.opacity * 2.55).toString(16).padStart(2, "0");
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = m.style.border;
      ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
      ctx.beginPath(); ctx.moveTo(x, y + header); ctx.lineTo(x + w, y + header); ctx.stroke();
      const pad = 15 * scale;
      label(ctx, m.title, x + pad, y + header * .68, w - pad * 2, size * .76, family, accent, 700);
      if (m.kind === "image") {
        const image = await getImage(m.settings.asset);
        if (image) drawFitted(ctx, image, x, y + header, w, h - header, m.settings.fit, m.settings.focus);
      } else if (m.kind === "clock" || m.kind === "countdown" || m.kind === "weather") {
        const large = m.kind === "clock" ? (m.settings.seconds ? "21:45:08" : "21:45") : m.kind === "weather" ? "—°" : "00:00:00";
        const description = m.kind === "weather" ? weatherCity(m) : m.kind === "clock" ? text.titles.clock[0] : m.settings.event;
        label(ctx, large, x + pad, y + header + Math.min((h - header) * .63, size * 2.7), w - pad * 2, size * 2.35, family, accent, 700);
        label(ctx, description, x + pad, y + header + (h - header) * .84, w - pad * 2, size * .73, family, ink);
      } else if (m.kind === "calendar") {
        const cell = (w - pad * 2) / 7, row = (h - header - pad) / 7;
        text.weekdays.forEach((day, i) =>
          label(ctx, day, x + pad + i * cell, y + header + row, cell, size * .57, family, accent));
        for (let i = 0; i < 30; i++) label(ctx, String(i + 1), x + pad + (i % 7) * cell, y + header + (Math.floor(i / 7) + 2.1) * row, cell, size * .67, family, ink);
      } else if (m.kind === "music") {
        label(ctx, text.systemAudio, x + pad, y + header + size, w - 2 * pad, size * .76, family, ink, 600);
        const span = (w - pad * 2) / 38;
        for (let i = 0; i < 38; i++) {
          ctx.fillStyle = i % 4 === 0 ? accent : accent + "86";
          const amp = (.17 + .64 * Math.abs(Math.sin(.56 * i + .4))) * Math.exp(-i / 59) * (h - header) * .47;
          ctx.fillRect(x + pad + i * span, y + h - pad - amp, Math.max(.5, span - scale * 2.7), amp);
        }
      } else if (m.kind === "system") {
        const gap = pad * .36;
        const cardW = (w - pad * 2 - gap) / 2;
        const cardH = (h - header - pad - gap * 2) / 3;
        [text.cpu, text.gpu, text.ram, text.disk, text.rx, text.tx].forEach((value, i) => {
          const cx = x + pad + (i % 2) * (cardW + gap);
          const cy = y + header + pad * .48 + Math.floor(i / 2) * (cardH + gap);
          ctx.strokeStyle = m.style.border + "58";
          ctx.strokeRect(cx, cy, cardW, cardH);
          label(ctx, value, cx + gap, cy + cardH * .45, cardW - gap * 2, size * .55, family, accent);
          ctx.beginPath();
          for (let j = 1; j < 5; j++) {
            const gx = cx + j * cardW / 5;
            ctx.moveTo(gx, cy + cardH * .57);
            ctx.lineTo(gx, cy + cardH * .86);
          }
          ctx.moveTo(cx + gap, cy + cardH * .86);
          ctx.lineTo(cx + cardW - gap, cy + cardH * .86);
          ctx.stroke();
        });
      } else {
        const lines = m.kind === "note" ? m.settings.text.split("\n").slice(0, 8)
          : [`${text.name}                       ${text.cpu}    ${text.memory}`, text.windowsDataHint];
        lines.forEach((value, i) => label(ctx, value, x + pad, y + header + (i + 1) * size * 1.15, w - pad * 2, size * .74, family, ink));
      }
      ctx.restore();
    }
    const output = document.createElement("canvas");
    output.width = width; output.height = height;
    const presentation = output.getContext("2d");
    presentation.filter = filters(model.wall);
    presentation.drawImage(canvas, 0, 0);
    return toBlob(output, "image/jpeg", .91);
  }

  function usedAssets(model) {
    const ids = new Set([model.wall.image]);
    for (const m of model.modules) {
      if (m.kind === "image") ids.add(m.settings.asset);
      if (m.style.font.startsWith("a")) ids.add(m.style.font);
    }
    return [...ids].filter(id => id && model.assets[id]);
  }

  async function resource(url, type = "text") {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Не удалось прочитать " + url);
    return type === "blob" ? response.blob() : response.text();
  }

  async function packageWallpaper(project, rawFiles) {
    const model = structuredClone(project);
    delete model.installId;
    const music = model.modules.some(m => m.kind === "music");
    const weather = model.modules.some(m => m.kind === "weather");
    const bridge = model.modules.some(m => m.kind === "processes" || m.kind === "system" || m.kind === "music");
    const blackletter = model.modules.some(m => m.style.font === "oldenglish");
    const extra = [];
    if (bridge) extra.push(bridgeHelp);
    if (weather) extra.push("Данные погоды: Open-Meteo (https://open-meteo.com/).");
    const config = {
      title: model.title, description: [model.description.trim(), ...extra].filter(Boolean).join("\n\n"),
      type: "web", file: "index.html", preview: "preview.jpg", visibility: "private", contentrating: model.rating,
      general: { supportsaudioprocessing: music, properties: bridge ? {
        studiokey: { order: 0, text: "Код локального мониторинга", type: "textinput", value: "" },
      } : {} },
    };
    const files = [["index.html", index], ["project.json", JSON.stringify(config, null, 2)]];
    const ids = usedAssets(model);
    const packaged = {};
    const bitmaps = new Map();
    for (const id of ids) {
      const asset = model.assets[id];
      const blob = asset.builtin ? await resource("/starter.jpg", "blob") : rawFiles.get(id);
      if (!blob) throw new Error(`Отсутствует файл «${asset.name}»`);
      if (asset.mime.startsWith("font/")) {
        packaged[id] = { mime: asset.mime, url: await toData(blob) };
      } else {
        const path = `assets/${id}.${asset.ext}`;
        files.push([path, blob]);
        packaged[id] = { path, mime: asset.mime };
        bitmaps.set(id, blob);
      }
    }
    model.assets = packaged;
    const [css, script, preview, fallback] = await Promise.all([
      resource("/modules.css"), resource("/runtime.js"), makeThumbnail(model, bitmaps),
      blackletter ? resource("/blackletter.ttf", "blob").then(toData) : null,
    ]);
    const fontRule = fallback ? `\n@font-face { font-family: StudioBlackletter; src: url("${fallback}") format("truetype"); font-display: swap; }\n` : "";
    if (fallback) files.push(["font-OFL.txt", await resource("/font-OFL.txt")]);
    files.push(["preview.jpg", preview], ["wallpaper.css", css + fontRule], ["runtime.js", script],
      ["layout.js", "window.WALL_STUDIO_PROJECT = " + JSON.stringify(model) + ";\n"]);
    return zip(files);
  }

  async function wallpaper(project, rawFiles) {
    download(stem(project.title) + " - Wallpaper Engine.zip", await packageWallpaper(project, rawFiles));
  }

  async function backup(project, rawFiles) {
    const model = structuredClone(project);
    const assets = {};
    for (const [id, meta] of Object.entries(model.assets)) {
      if (meta.builtin) continue;
      const blob = rawFiles.get(id);
      if (blob) assets[id] = await toData(blob);
    }
    download(stem(model.title) + " - макет.json", new Blob([JSON.stringify({ format: "Wallpaper Studio", model, assets })], { type: "application/json" }));
  }

  return { wallpaper, backup, package: packageWallpaper };
})();
