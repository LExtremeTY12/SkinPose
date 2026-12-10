"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const { Renderer, normalize, poses } = SkinRenderer;
  const { text } = SkinLanguage;
  const viewport = $("viewport");
  const scratch = document.createElement("canvas");
  const output = document.createElement("canvas");
  const defaultCamera = { yaw: 26, pitch: 8, zoom: 1 };
  const state = {
    skin: null, pose: poses[0], camera: { ...defaultCamera }, selected: new Set([poses[0].id]),
    spin: false, lastFrame: 0, frame: 0, busy: false, load: 0, feedback: null
  };
  const themes = { purple: "#2b193c", green: "#23402f", white: "#ffffff" };
  const cards = new Map();
  let scene, renderer, drag;

  function paintFeedback() {
    const { key, error, value } = state.feedback || {};
    $("feedback").textContent = key ? text(key, value) : "";
    $("feedback").classList.toggle("error", error);
    $("feedback").hidden = !key;
  }

  function message(key, error = false, value) {
    state.feedback = key ? { key, error, value } : null;
    paintFeedback();
  }

  function reportError(error, fallback) {
    if (text(error.message)) message(error.message, true);
    else {
      console.error(error);
      message(fallback, true);
    }
  }

  function paintSkinName() {
    const name = state.skin?.filename ?? text("defaultSkin");
    $("skin-name").textContent = name;
    $("skin-name").title = name;
  }

  function settings(camera = state.camera) {
    return {
      ...camera,
      slim: !state.skin.legacy && ($("model").value === "slim" || ($("model").value === "auto" && state.skin.slim)),
      layers: $("layers").checked
    };
  }

  function refreshButtons() {
    $("save-png").disabled = !state.skin || state.busy;
    $("save-zip").disabled = !state.skin || state.busy || state.selected.size === 0;
    $("zip-count").textContent = state.selected.size;
    $("select-all").querySelector("span").textContent =
      text(state.selected.size === poses.length ? "clearSelection" : "selectAll");
  }

  function refreshCards() {
    $("active-name").textContent = text(state.pose.id);
    for (const [id, { card, button, check, title, label }] of cards) {
      const active = state.pose.id === id;
      card.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      title.textContent = text(id);
      label.title = text("includePose", title.textContent);
      check.setAttribute("aria-label", label.title);
      check.checked = state.selected.has(id);
    }
    refreshButtons();
  }

  function buildGallery() {
    for (const pose of poses) {
      const card = document.createElement("article");
      card.className = "pose";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pose-view";
      const thumbnail = document.createElement("canvas");
      thumbnail.width = 180;
      thumbnail.height = 140;
      thumbnail.className = "pose-image";
      thumbnail.setAttribute("aria-hidden", "true");
      const title = document.createElement("span");
      title.className = "pose-title";
      button.append(thumbnail, title);
      button.addEventListener("click", () => {
        state.pose = pose;
        refreshCards();
        requestDraw();
      });
      const label = document.createElement("label");
      label.className = "pose-pick";
      const check = document.createElement("input");
      check.type = "checkbox";
      check.addEventListener("change", () => {
        if (check.checked) state.selected.add(pose.id);
        else state.selected.delete(pose.id);
        refreshButtons();
      });
      label.append(check);
      card.append(button, label);
      $("pose-grid").append(card);
      cards.set(pose.id, { card, button, check, thumbnail, title, label });
    }
    refreshCards();
  }

  function thumbOptions() {
    return { ...settings(defaultCamera), fit: .87, minHeight: 34 };
  }

  function drawThumbnails() {
    scratch.width = 180;
    scratch.height = 140;
    for (const pose of poses) {
      const { thumbnail } = cards.get(pose.id);
      renderer.draw(pose, thumbOptions());
      const ctx = thumbnail.getContext("2d");
      ctx.clearRect(0, 0, thumbnail.width, thumbnail.height);
      ctx.drawImage(scratch, 0, 0);
    }
  }

  function draw(timestamp) {
    state.frame = 0;
    if (!state.skin || document.hidden) return;
    if (state.spin && state.lastFrame) {
      state.camera.yaw = (state.camera.yaw + Math.min(timestamp - state.lastFrame, 50) * .029) % 360;
    }
    state.lastFrame = state.spin ? timestamp : 0;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.min(scene.maxSize, Math.round(viewport.clientWidth * pixelRatio)));
    const height = Math.max(1, Math.min(scene.maxSize, Math.round(viewport.clientHeight * pixelRatio)));
    if (viewport.width !== width) viewport.width = width;
    if (viewport.height !== height) viewport.height = height;
    scene.draw(state.pose, { ...settings(), fit: .72, offset: .10, minHeight: 33 });
    if (state.spin) requestDraw();
  }

  function requestDraw() {
    if (!state.frame) state.frame = requestAnimationFrame(draw);
  }

  function readImage(source) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("openPng"));
      img.src = source;
    });
  }

  function applySkin(img, filename = null) {
    const skin = normalize(img);
    scene.setSkin(skin);
    renderer.setSkin(skin);
    state.skin = { ...skin, filename };
    $("model").value = "auto";
    $("model").options[2].disabled = skin.legacy;
    paintSkinName();
    $("skin-size").textContent = `PNG · ${skin.width} × ${skin.height}`;
    $("restore-skin").hidden = filename === null;
    updateLayers();
    refreshButtons();
  }

  async function restore() {
    const token = ++state.load;
    try {
      const img = await readImage("./assets/skin-padrao.png");
      if (token !== state.load) return;
      applySkin(img);
      message();
    } catch (error) {
      if (token === state.load) reportError(error, "openPng");
    }
  }

  async function upload(file) {
    if (!file) return;
    const token = ++state.load;
    let url;
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error("sizeLimit");
      const signature = [137, 80, 78, 71, 13, 10, 26, 10];
      const header = new Uint8Array(await file.slice(0, 24).arrayBuffer());
      if (header.length !== 24 || !signature.every((byte, i) => byte === header[i])) {
        throw new Error("invalidPng");
      }
      const dimensions = new DataView(header.buffer);
      const width = dimensions.getUint32(16);
      const height = dimensions.getUint32(20);
      if (width === 0 || width > 1024 || width % 64 || (height !== width && height !== width / 2)) {
        throw new Error("invalidDimensions");
      }
      url = URL.createObjectURL(file);
      const img = await readImage(url);
      if (token !== state.load) return;
      applySkin(img, file.name);
      message("skinLoaded");
    } catch (error) {
      if (token === state.load) reportError(error, "openPng");
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }

  function updateLayers() {
    if (!state.skin) return;
    const face = $("skin-face");
    const ctx = face.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, face.width, face.height);
    ctx.drawImage(state.skin.canvas, 8, 8, 8, 8, 0, 0, face.width, face.height);
    if ($("layers").checked) ctx.drawImage(state.skin.canvas, 40, 8, 8, 8, 0, 0, face.width, face.height);
    drawThumbnails();
    requestDraw();
  }

  function setSpin(active) {
    state.spin = active;
    $("spin").setAttribute("aria-pressed", String(active));
    state.lastFrame = 0;
    requestDraw();
  }

  function orbit(dx, dy) {
    state.camera.yaw = (state.camera.yaw + dx) % 360;
    state.camera.pitch = Math.max(-65, Math.min(65, state.camera.pitch + dy));
    requestDraw();
  }

  function zoom(delta) {
    state.camera.zoom = Math.max(.55, Math.min(1.7, state.camera.zoom + delta));
    requestDraw();
  }

  function fileStem() {
    if (!state.skin.filename) return "skinpose";
    return state.skin.filename.replace(/\.png$/i, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 75) || "skinpose";
  }

  function renderPNG(pose, size, background, options) {
    scratch.width = scratch.height = size;
    renderer.draw(pose, { ...options, zoom: 1, fit: .84 });
    output.width = output.height = size;
    const ctx = output.getContext("2d");
    if (themes[background]) {
      ctx.fillStyle = themes[background];
      ctx.fillRect(0, 0, size, size);
    }
    ctx.drawImage(scratch, 0, 0);
    return new Promise((resolve, reject) => output.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("renderPng")), "image/png"));
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function exportImages(batch) {
    if (!state.skin || state.busy) return;
    const selected = batch ? poses.filter(pose => state.selected.has(pose.id)) : [state.pose];
    const chosen = selected.map(pose => ({
      pose, suffix: SkinLanguage.current === "pt" ? pose.id : text(pose.id).toLowerCase().replaceAll(" ", "-")
    }));
    if (!chosen.length) return;
    const name = fileStem();
    const options = settings();
    const skin = state.skin;
    const size = Number($("size").value);
    const background = $("background").value;
    state.busy = true;
    refreshButtons();
    message(batch ? "preparingZip" : "preparingPng");
    try {
      if (size > renderer.maxSize) throw new Error("lowerResolution");
      const files = [];
      for (const { pose, suffix } of chosen) {
        renderer.setSkin(skin);
        const blob = await renderPNG(pose, size, background, options);
        const filename = `${name}-${suffix}.png`;
        if (batch) files.push({ name: filename, bytes: new Uint8Array(await blob.arrayBuffer()) });
        else download(blob, filename);
      }
      if (batch) download(Zip.pack(files), `${name}-poses.zip`);
      message(batch ? "zipReady" : "pngReady", false, chosen.length);
    } catch (error) {
      reportError(error, "exportFailed");
    } finally {
      renderer.setSkin(state.skin);
      state.busy = false;
      refreshButtons();
    }
  }

  SkinLanguage.paint();
  paintSkinName();
  refreshCards();
  $("language-toggle").onclick = () => {
    SkinLanguage.toggle();
    paintSkinName();
    refreshCards();
    paintFeedback();
  };

  try {
    scene = new Renderer(viewport);
    renderer = new Renderer(scratch);
  } catch (error) {
    $("stage-error").hidden = false;
    $("drop").disabled = true;
    message("graphicsHelp", true);
    console.error(error);
    return;
  }
  buildGallery();
  new ResizeObserver(requestDraw).observe(viewport);
  document.addEventListener("visibilitychange", () => { state.lastFrame = 0; requestDraw(); });
  viewport.addEventListener("pointerdown", event => {
    if (drag || event.button !== 0) return;
    setSpin(false);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener("pointermove", event => {
    if (event.pointerId !== drag?.id) return;
    orbit((event.clientX - drag.x) * .55, (event.clientY - drag.y) * .40);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  viewport.addEventListener("lostpointercapture", event => {
    if (event.pointerId === drag?.id) drag = null;
  });
  viewport.addEventListener("keydown", event => {
    const orbitKeys = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, -7], ArrowDown: [0, 7] };
    if (Object.hasOwn(orbitKeys, event.key)) {
      event.preventDefault();
      setSpin(false);
      orbit(...orbitKeys[event.key]);
    }
    if (event.key === "+" || event.key === "-") {
      event.preventDefault();
      zoom(event.key === "+" ? .14 : -.14);
    }
  });
  $("reset-camera").onclick = () => { state.camera = { ...defaultCamera }; setSpin(false); };
  $("spin").onclick = () => setSpin(!state.spin);
  $("zoom-in").onclick = () => zoom(.14);
  $("zoom-out").onclick = () => zoom(-.14);
  $("drop").onclick = () => $("upload").click();
  $("upload").onchange = event => {
    upload(event.target.files[0]);
    event.target.value = "";
  };
  for (const eventName of ["dragover", "dragleave", "drop"]) {
    $("drop").addEventListener(eventName, event => {
      event.preventDefault();
      $("drop").classList.toggle("dragging", event.type === "dragover");
      if (event.type === "drop") upload(event.dataTransfer.files[0]);
    });
  }
  $("restore-skin").onclick = restore;
  $("model").onchange = updateLayers;
  $("layers").onchange = updateLayers;
  $("save-png").onclick = () => exportImages(false);
  $("save-zip").onclick = () => exportImages(true);
  $("select-all").onclick = () => {
    state.selected = state.selected.size === poses.length ? new Set() : new Set(poses.map(pose => pose.id));
    refreshCards();
  };
  restore();
})();
