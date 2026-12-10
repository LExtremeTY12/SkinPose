"use strict";

const SkinLanguage = (() => {
  const copy = {
    en: {
      switchLanguage: "Switch to Portuguese",
      pageTitle: "SkinPose — Skin Studio",
      description: "Try 3D poses with your Minecraft skin and download PNGs for your creations.",
      skip: "Skip to the studio",
      studio: "Studio",
      heading: "Skin Studio",
      viewport: "3D model. Drag or use the arrow keys to rotate. Use plus and minus to zoom.",
      stageError: "Your browser couldn’t start 3D rendering.",
      drag: "Drag to rotate",
      zoomOut: "Zoom out",
      zoomIn: "Zoom in",
      resetCamera: "Reset camera",
      autoRotate: "Auto-rotate",
      skinAndExport: "Skin and export",
      yourSkin: "Your skin",
      defaultSkin: "Default skin",
      restoreSkin: "Restore default skin",
      upload: "Upload skin",
      drop: "or drop a PNG here",
      model: "Model",
      automatic: "Automatic",
      classic: "Classic",
      slim: "Slim",
      export: "Export",
      resolution: "Resolution",
      background: "Background",
      transparent: "Transparent",
      purple: "Purple",
      green: "Green",
      white: "White",
      layers: "Show outer layer",
      downloadPng: "Download PNG",
      downloadZip: "Pose ZIP",
      poses: "Poses",
      selectAll: "Select all for ZIP",
      clearSelection: "Clear ZIP selection",
      includePose: name => `Include in ZIP: ${name}`,
      andar: "Walking",
      acenar: "Waving",
      correr: "Running",
      sentar: "Sitting",
      saltar: "Jumping",
      cruzar: "Arms crossed",
      vitoria: "Victory",
      espreitar: "Peeking",
      voar: "Flying",
      apontar: "Pointing",
      dancar: "Dancing",
      parado: "Standing",
      openPng: "Couldn’t open the PNG.",
      sizeLimit: "Choose a PNG up to 8 MB.",
      invalidPng: "Choose a skin file in PNG format.",
      invalidDimensions: "Use a 64 × 64 or 64 × 32 PNG, or a whole-number multiple up to 1024 px.",
      emptyFace: "The skin’s face is empty. Check that the PNG uses Minecraft’s skin layout.",
      skinLoaded: "Skin loaded.",
      exportFailed: "Couldn’t export the images.",
      renderPng: "Couldn’t create the PNG.",
      preparingZip: "Preparing ZIP…",
      preparingPng: "Preparing PNG…",
      lowerResolution: "Choose a lower resolution for this device.",
      zipReady: count => `ZIP ready · ${count} ${count === 1 ? "image" : "images"}.`,
      pngReady: "PNG ready to download.",
      graphicsHelp: "Enable hardware acceleration or try another browser."
    },
    pt: {
      switchLanguage: "Mudar para inglês",
      pageTitle: "SkinPose — Estúdio de skins",
      description: "Experimenta poses em 3D com a tua skin de Minecraft e descarrega PNGs para as tuas criações.",
      skip: "Saltar para o estúdio",
      studio: "Estúdio",
      heading: "Estúdio de skins",
      viewport: "Modelo 3D. Arrasta ou usa as setas para rodar. Usa mais e menos para ajustar o zoom.",
      stageError: "O navegador não conseguiu iniciar a renderização 3D.",
      drag: "Arrasta para rodar",
      zoomOut: "Afastar",
      zoomIn: "Aproximar",
      resetCamera: "Repor câmara",
      autoRotate: "Rotação automática",
      skinAndExport: "Skin e exportação",
      yourSkin: "A tua skin",
      defaultSkin: "Skin inicial",
      restoreSkin: "Repor skin inicial",
      upload: "Carregar skin",
      drop: "ou arrasta um PNG para aqui",
      model: "Modelo",
      automatic: "Automático",
      classic: "Clássico",
      slim: "Fino",
      export: "Exportar",
      resolution: "Resolução",
      background: "Fundo",
      transparent: "Transparente",
      purple: "Roxo",
      green: "Verde",
      white: "Branco",
      layers: "Mostrar camada exterior",
      downloadPng: "Descarregar PNG",
      downloadZip: "ZIP de poses",
      poses: "Poses",
      selectAll: "Selecionar todas para ZIP",
      clearSelection: "Limpar seleção do ZIP",
      includePose: name => `Incluir no ZIP: ${name}`,
      andar: "A andar",
      acenar: "A acenar",
      correr: "A correr",
      sentar: "Sentado",
      saltar: "A saltar",
      cruzar: "Braços cruzados",
      vitoria: "Vitória",
      espreitar: "A espreitar",
      voar: "A voar",
      apontar: "A apontar",
      dancar: "A dançar",
      parado: "Em pé",
      openPng: "Não foi possível abrir o PNG.",
      sizeLimit: "Escolhe um PNG com até 8 MB.",
      invalidPng: "Escolhe um ficheiro de skin em formato PNG.",
      invalidDimensions: "Usa um PNG de 64 × 64 ou 64 × 32, ou um múltiplo inteiro até 1024 px.",
      emptyFace: "A face da skin está vazia. Confirma que o PNG usa o formato de skin do Minecraft.",
      skinLoaded: "Skin carregada.",
      exportFailed: "Não foi possível exportar as imagens.",
      renderPng: "Não foi possível gerar o PNG.",
      preparingZip: "A preparar o ZIP…",
      preparingPng: "A preparar o PNG…",
      lowerResolution: "Escolhe uma resolução menor para este dispositivo.",
      zipReady: count => `ZIP pronto · ${count} ${count === 1 ? "imagem" : "imagens"}.`,
      pngReady: "PNG pronto para descarregar.",
      graphicsHelp: "Ativa a aceleração gráfica ou experimenta outro navegador."
    }
  };

  const storageKey = "skinpose-language";
  function readSavedLanguage() {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  }

  const savedLanguage = readSavedLanguage();
  const preferredLanguage = navigator.language || navigator.languages?.[0] || "";
  const detectedLanguage = /^pt(?:-|$)/i.test(preferredLanguage) ? "pt" : "en";
  let current = Object.hasOwn(copy, savedLanguage) ? savedLanguage : detectedLanguage;

  function text(key, value) {
    if (!Object.hasOwn(copy[current], key)) return undefined;
    const entry = copy[current][key];
    return typeof entry === "function" ? entry(value) : entry;
  }

  function paint() {
    document.documentElement.lang = current === "pt" ? "pt-PT" : "en";
    document.title = text("pageTitle");
    document.querySelector('meta[name="description"]').content = text("description");

    for (const element of document.querySelectorAll("[data-i18n]")) {
      element.textContent = text(element.dataset.i18n);
    }
    for (const element of document.querySelectorAll("[data-i18n-label], [data-i18n-title]")) {
      if (element.dataset.i18nLabel) element.setAttribute("aria-label", text(element.dataset.i18nLabel));
      if (element.dataset.i18nTitle) element.title = text(element.dataset.i18nTitle);
    }

    const button = document.getElementById("language-toggle");
    button.textContent = current === "en" ? "Português" : "English";
    button.lang = current === "en" ? "pt" : "en";
    button.title = text("switchLanguage");
  }

  function toggle() {
    current = current === "en" ? "pt" : "en";
    try {
      localStorage.setItem(storageKey, current);
    } catch {
      // Switching still works for the open page if storage is blocked.
    }
    paint();
  }

  return { text, paint, toggle, get current() { return current; } };
})();
