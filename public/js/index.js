const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");

let state = { color: "#FF0000", brushSize: 6 };
let selectedIndex = 0;  // Track selected palette color index

const currentColorDiv = document.getElementById("currentColor");
currentColorDiv.style.background = state.color;

function getCSSVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const paletteColors = [
  getCSSVar('--palette-color-1'),
  getCSSVar('--palette-color-2'),
  getCSSVar('--palette-color-3'),
  getCSSVar('--palette-color-4'),
  getCSSVar('--palette-color-5'),
  getCSSVar('--palette-color-6'),
  getCSSVar('--palette-color-7'),
  getCSSVar('--palette-color-8'),
  getCSSVar('--palette-color-9'),
  getCSSVar('--palette-color-10'),
  getCSSVar('--palette-color-11'),
  getCSSVar('--palette-color-12'),
  getCSSVar('--palette-color-13'),
  getCSSVar('--palette-color-14'),
  getCSSVar('--palette-color-15'),
  getCSSVar('--palette-color-16'),
];

const palette = document.getElementById("palette");
function renderPalette(colors) {
  palette.innerHTML = "";
  colors.forEach((color, i) => {
    const swatch = document.createElement("div");
    swatch.style.background = color;

    // Highlight selected color
    if (i === selectedIndex) {
      swatch.style.borderColor = "lime";
      swatch.style.transform = "scale(1.1)";
    } else {
      swatch.style.borderColor = "#ccc";
      swatch.style.transform = "none";
    }

    swatch.onclick = () => {
      selectedIndex = i;
      state.color = paletteColors[selectedIndex];
      currentColorDiv.style.background = state.color;
      pickr.setColor(state.color);
      renderPalette(paletteColors);
    };
    palette.appendChild(swatch);
  });
}
renderPalette(paletteColors);

// Color Picker
const pickr = Pickr.create({
  el: currentColorDiv,
  theme: 'classic',
  default: state.color,
  swatches: paletteColors,
  components: {
    preview: true,
    opacity: true,
    hue: true,
    interaction: {
      hex: true,
      rgba: true,
      input: true,
      save: true
    }
  }
});

pickr.on('save', color => {
  const hex = color.toHEXA().toString();
  state.color = hex;
  currentColorDiv.style.background = hex;

  // Update the currently selected palette color in place
  paletteColors[selectedIndex] = hex;

  // 🔹 Update CSS variable in DOM
  const variableName = `--palette-color-${selectedIndex + 1}`;
  document.documentElement.style.setProperty(variableName, hex);

  // 🔹 Persist change in global.css via server
  fetch('/api/update-css-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ variable: variableName, value: hex })
  })
  .then(res => res.json())
  .then(data => {
    if (!data.success) {
      console.error("Failed to update CSS file!");
    }
  })
  .catch(err => console.error("Error updating CSS file:", err));

  // Re-render palette so UI updates
  renderPalette(paletteColors);

  pickr.hide();
});

function isOutlineColor(pixel) {
  // Detect dark pixels (black or very dark gray)
  return pixel[0] < 50 && pixel[1] < 50 && pixel[2] < 50 && pixel[3] > 200;
}

// Brush Sizes
let brushSizes = [];
const brushIcons = ["fa-pen", "fa-marker", "fa-paint-brush", "fa-highlighter"];
let selectedBrushSize;

async function loadConfig() {
  try {
    const res = await fetch("/api/config");
    const data = await res.json();
    brushSizes = data.brushSizes || [6, 12, 18, 24];
    selectedBrushSize = brushSizes[0];
    renderBrushSizes();
  } catch (err) {
    console.error("Error loading config:", err);
    brushSizes = [6, 12, 18, 24];
    selectedBrushSize = brushSizes[0];
    renderBrushSizes();
  }
}

loadConfig();

const brushContainer = document.getElementById("brushSizes");

/**
 * Create a custom canvas cursor using Font Awesome icon
 */
function setCanvasCursor(iconClass, size = 20) {
  const cursorCanvas = document.createElement("canvas");
  cursorCanvas.width = 32;
  cursorCanvas.height = 32;
  const cctx = cursorCanvas.getContext("2d");

  const faUnicodeMap = {
    "fa-pen": "\uf304",
    "fa-marker": "\uf5a1",
    "fa-paint-brush": "\uf1fc",
    "fa-highlighter": "\uf591"
  };

  const unicode = faUnicodeMap[iconClass] || "\uf304";

  cctx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);
  cctx.fillStyle = "black";

  let fontSize = size;
  let x = 4;
  let y = 24;

  if (iconClass === "fa-fill-drip") {
    fontSize = size + 6;
    x = 2;             
    y = 28;
  }

  cctx.font = `${fontSize}px FontAwesome`;
  cctx.fillText(unicode, x, y);

  const dataURL = cursorCanvas.toDataURL("image/png");
  canvas.style.cursor = `url(${dataURL}) 0 20, auto`;
}

function renderBrushSizes() {
  brushContainer.innerHTML = "";
  brushSizes.forEach((size, i) => {
    const btn = document.createElement("button");
    btn.classList.add("brushButton");
    btn.setAttribute("data-size", size);
    btn.innerHTML = `<i class="fas ${brushIcons[i]}"></i>`;
    if (size === selectedBrushSize) {
      btn.classList.add("selected");
      btn.innerHTML += `<i class="fas fa-check" style="color: lime;"></i>`;
    }
    btn.onclick = () => {
      state.brushSize = size;
      selectedBrushSize = size;
      renderBrushSizes();
      // Update canvas cursor to match selected brush
      setCanvasCursor(brushIcons[i], Math.max(16, size));
    };
    brushContainer.appendChild(btn);
  });
}
renderBrushSizes();
setCanvasCursor(brushIcons[0]); // Default cursor

// Undo/Redo Stack
let undoStack = [];
let redoStack = [];

function saveState() {
  undoStack.push(canvas.toDataURL());
  if (undoStack.length > 20) undoStack.shift();
  redoStack = [];
}

function restoreState(fromStack, toStack) {
  if (fromStack.length === 0) return;

  toStack.push(canvas.toDataURL());

  const dataURL = fromStack.pop();
  const imgRestore = new Image();
  imgRestore.onload = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imgRestore, 0, 0);
  };
  imgRestore.src = dataURL;
}

function initState() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (img) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  saveState();
}

document.getElementById("undo").onclick = () => restoreState(undoStack, redoStack);
document.getElementById("redo").onclick = () => restoreState(redoStack, undoStack);

document.getElementById("clear").onclick = () => {
  saveState();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (img) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
};

document.getElementById("save").onclick = async () => {
  if (!img) return;

  // 1️⃣ Load config
  let config;
  try {
    const res = await fetch("/api/config");
    config = await res.json();
  } catch (err) {
    console.error("Failed to fetch config:", err);
    return;
  }

  let { exportWidth, exportHeight, exportOrientation, exportQuality } = config;

  // Convert exportQuality to 0–1
  if (exportQuality > 1) exportQuality = Math.min(1, exportQuality / 100);

  // Swap width/height if orientation is portrait
  if (exportOrientation === "portrait" && exportWidth > exportHeight) {
    [exportWidth, exportHeight] = [exportHeight, exportWidth];
  } else if (exportOrientation === "landscape" && exportWidth < exportHeight) {
    [exportWidth, exportHeight] = [exportHeight, exportWidth];
  }

  // 2️⃣ Create offscreen canvas
  const offCanvas = document.createElement("canvas");
  offCanvas.width = exportWidth;
  offCanvas.height = exportHeight;
  const offCtx = offCanvas.getContext("2d");
  offCtx.imageSmoothingEnabled = true;
  offCtx.imageSmoothingQuality = "high";

  // 3️⃣ Fill background
  offCtx.fillStyle = getComputedStyle(document.body).getPropertyValue('--canvas-bg').trim() || "#ffffff";
  offCtx.fillRect(0, 0, exportWidth, exportHeight);

  // 4️⃣ Draw base image scaled to export dimensions proportionally
  const imgRatio = img.width / img.height;
  const canvasRatio = exportWidth / exportHeight;

  let drawWidth, drawHeight, offsetX, offsetY;

  if (imgRatio > canvasRatio) {
    drawWidth = exportWidth;
    drawHeight = exportWidth / imgRatio;
    offsetX = 0;
    offsetY = (exportHeight - drawHeight) / 2;
  } else {
    drawHeight = exportHeight;
    drawWidth = exportHeight * imgRatio;
    offsetX = (exportWidth - drawWidth) / 2;
    offsetY = 0;
  }

  offCtx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

  // 5️⃣ Draw canvas content **scaled exactly to exportWidth/exportHeight**
  offCtx.drawImage(canvas, 0, 0, exportWidth, exportHeight);

  // 6️⃣ Export image
  const imageData = offCanvas.toDataURL("image/png", exportQuality);

  try {
    const res = await fetch("/save-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageData })
    });
    const data = await res.json();
    if (data.success) window.location.href = data.url;
    else alert("Failed to save image!");
  } catch (err) {
    console.error("Error saving image:", err);
    alert("Error saving image!");
  }
};

// Flood Fill Logic
function hexToRgba(hex) {
  const h = hex.replace("#", "");
  const bigint = parseInt(h, 16);
  return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255, 255];
}

function colorDistance(a, b) {
  return Math.sqrt(
    (a[0] - b[0]) ** 2 +
    (a[1] - b[1]) ** 2 +
    (a[2] - b[2]) ** 2
  );
}


function getPixel(data, x, y) {
  const i = (y * canvas.width + x) * 4;
  return [data[i], data[i+1], data[i+2], data[i+3]];
}

// function floodFill(x, y, fillColor) {
//   const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
//   const data = imageData.data;
//   const target = getPixel(data, x, y);
//   const replacement = hexToRgba(fillColor);
//   if (colorsMatch(target, replacement)) return;

//   const stack = [[x, y]];
//   while (stack.length) {
//     const [nx, ny] = stack.pop();
//     const i = (ny * canvas.width + nx) * 4;
//     const current = [data[i], data[i+1], data[i+2], data[i+3]];
//     if (colorsMatch(current, target)) {
//       [data[i], data[i+1], data[i+2], data[i+3]] = replacement;
//       if (nx > 0) stack.push([nx-1, ny]);
//       if (nx < canvas.width-1) stack.push([nx+1, ny]);
//       if (ny > 0) stack.push([nx, ny-1]);
//       if (ny < canvas.height-1) stack.push([nx, ny+1]);
//     }
//   }
//   ctx.putImageData(imageData, 0, 0);
// }
function floodFill(x, y, fillColor) {
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  const replacement = hexToRgba(fillColor);
  const start = getPixel(data, x, y);

  // Do nothing if clicking outline or already filled
  if (isOutlineColor(start) || colorDistance(start, replacement) < 10) return;

  const stack = [[x, y]];
  const visited = new Uint8Array(canvas.width * canvas.height);

  const FILL_TOLERANCE = 55; // 🔥 adjust: 45–70 works well

  while (stack.length) {
    const [cx, cy] = stack.pop();
    const idx = cy * canvas.width + cx;
    if (visited[idx]) continue;
    visited[idx] = 1;

    if (cx < 0 || cy < 0 || cx >= canvas.width || cy >= canvas.height) continue;

    const i = idx * 4;
    const current = [
      data[i],
      data[i + 1],
      data[i + 2],
      data[i + 3]
    ];

    // ⛔ Stop at outline
    if (isOutlineColor(current)) continue;

    // ⛔ Stop if color is too different from start
    if (colorDistance(current, start) > FILL_TOLERANCE) continue;

    // ✅ Fill pixel
    data[i]     = replacement[0];
    data[i + 1] = replacement[1];
    data[i + 2] = replacement[2];
    data[i + 3] = 255;

    stack.push([cx + 1, cy]);
    stack.push([cx - 1, cy]);
    stack.push([cx, cy + 1]);
    stack.push([cx, cy - 1]);
  }

  ctx.putImageData(imageData, 0, 0);
}

canvas.addEventListener("click", e => {
  if (!img) return;

  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) * canvas.width / rect.width);
  const y = Math.floor((e.clientY - rect.top) * canvas.height / rect.height);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixel = getPixel(imageData.data, x, y);

  if (isOutlineColor(pixel)) return; // ⛔ hard stop

  saveState();
  floodFill(x, y, state.color);
});

// canvas.addEventListener("click", e => {
//   if (!img) return;

//   const rect = canvas.getBoundingClientRect();
//   const x = Math.floor((e.clientX - rect.left) * canvas.width / rect.width);
//   const y = Math.floor((e.clientY - rect.top) * canvas.height / rect.height);

//   const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
//   const pixel = getPixel(imageData.data, x, y);

//   // ✅ Skip if clicked on the outline
//   if (isOutlineColor(pixel)) return;

//   saveState();
//   floodFill(x, y, state.color);
// });

// Load base images
let loadedImages = [], img;

async function loadOutlineImages() {
  const params = new URLSearchParams(window.location.search);
  const selectedFile = params.get("file");

  if (selectedFile) {
    // Load only the selected file
    img = new Image();
    img.src = selectedFile;
    img.onload = () => {
      canvas.width = 900;
      canvas.height = 850;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      initState();
    };
  } else {
    // Fallback: random image if no file param
    const res = await fetch("/api/outline-images");
    const data = await res.json();
    if (!data.success) return;

    let count = 0;
    data.images.forEach(path => {
      const i = new Image();
      i.src = path;
      i.onload = () => {
        loadedImages.push(i);
        if (++count === data.images.length) showRandomImage();
      };
    });
  }
}

loadOutlineImages();

// Touch support: treat tap like mouse click
canvas.addEventListener("touchstart", e => {
  e.preventDefault(); 
  if (!img) return;

  const rect = canvas.getBoundingClientRect();
  const touch = e.touches[0];
  const x = Math.floor((touch.clientX - rect.left) * canvas.width / rect.width);
  const y = Math.floor((touch.clientY - rect.top) * canvas.height / rect.height);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixel = getPixel(imageData.data, x, y);

  if (isOutlineColor(pixel)) return;

  saveState();
  floodFill(x, y, state.color);
});


function showRandomImage() {
  img = loadedImages[Math.floor(Math.random() * loadedImages.length)];
  canvas.width = 900;
  canvas.height = 850;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  initState();
}

loadOutlineImages();
