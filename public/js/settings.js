const themeVars = [
  '--body-bg','--controls-bg','--canvas-bg','--brush-btn-bg','--brush-btn-bg-selected',
  '--button-bg','--button-hover-bg','--text-color','--window-bg','--window-shadow',
  '--start-btn-bg','--start-btn-bg-hover','--start-btn-text','--border-color',
  '--border-color-hover','--border-color-selected','--button-hover-shadow','--color-icon',
  '--palette-color-1','--palette-color-2','--palette-color-3','--palette-color-4',
  '--palette-color-5','--palette-color-6','--palette-color-7','--palette-color-8',
  '--palette-color-9','--palette-color-10','--palette-color-11','--palette-color-12',
  '--palette-color-13','--palette-color-14','--palette-color-15','--palette-color-16',
  '--success','--error','--loader-primary','--loader-transparent'
];

const container = document.getElementById('colorPickersContainer');

// --- Update CSS variables ---
function updateCSS(varName, value) {
  document.documentElement.style.setProperty(varName, value);
  fetch('/api/update-css-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ variable: varName, value })
  }).catch(err => console.error('Failed to update global.css:', err));
}

// --- Initialize color pickers ---
function initPickers() {
  themeVars.forEach(varName => {
    const div = document.createElement('div');
    div.classList.add('form-group');

    const lbl = document.createElement('label');
    lbl.textContent = varName.replace('--','').replace(/-/g,' ').replace(/\b\w/g, c => c.toUpperCase());

    const pickerDiv = document.createElement('div');
    pickerDiv.id = varName;
    pickerDiv.classList.add('color-picker');

    div.appendChild(lbl);
    div.appendChild(pickerDiv);
    container.appendChild(div);

    const defaultValue = getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || '#ffffff';

    const pickr = Pickr.create({
      el: `#${varName}`,
      theme: 'classic',
      default: defaultValue,
      components: { preview:true, opacity:true, hue:true, interaction:{ input:true, save:true } }
    });

    pickr.on('save', color => {
      const hex = color.toHEXA().toString();
      updateCSS(varName, hex);
    });
  });
}

// --- Initialize font family and style ---
function initFonts() {
  const fontFamily = document.getElementById('fontFamily');
  const fontStyle = document.getElementById('fontStyle');

  fontFamily.value = getComputedStyle(document.documentElement).getPropertyValue('--font-family').trim() || "'Mozilla Headline', serif";
  fontStyle.value = getComputedStyle(document.documentElement).getPropertyValue('--font-style').trim() || 'bold';

  fontFamily.addEventListener('change', () => updateCSS('--font-family', fontFamily.value));
  fontStyle.addEventListener('change', () => updateCSS('--font-style', fontStyle.value));
}

// --- Upload background with live preview ---
function uploadBackground(fileInputId, cssVar) {
  const input = document.getElementById(fileInputId);
  const thumb = document.getElementById(fileInputId + 'Thumb');

  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;

    // Live preview
    thumb.src = URL.createObjectURL(file);

    // Upload to server
    const formData = new FormData();
    formData.append('background', file);
    formData.append('fileName', file.name);

    try {
      const res = await fetch('/api/upload-background', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.success) {
        thumb.src = `../background/${file.name}?t=${Date.now()}`;
        updateCSS(cssVar, `url('../background/${file.name}')`);
      }
    } catch (err) {
      console.error(err);
    }
  });
}

// --- Delete background ---
function deleteBackground(fileInputId, cssVar) {
  const btn = document.getElementById('delete' + fileInputId.charAt(0).toUpperCase() + fileInputId.slice(1));
  const thumb = document.getElementById(fileInputId + 'Thumb');

  btn.addEventListener('click', async () => {
    if (!thumb.src) return;
    const fileName = thumb.src.split('/').pop();

    try {
      const res = await fetch('/api/delete-background', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName })
      });
      const data = await res.json();
      if (data.success) {
        thumb.src = '';
        updateCSS(cssVar, 'none');
      }
    } catch (err) { console.error(err); }
  });
}

// --- Load existing background images dynamically ---
async function loadExistingBackgrounds() {
  try {
    const res = await fetch('/api/backgrounds');
    const data = await res.json();
    if (!data.success) return;

    data.images.forEach(fileName => {
      if (fileName.toLowerCase().includes('landscape')) {
        document.getElementById('landscapeUploadThumb').src = `../background/${fileName}`;
      } else if (fileName.toLowerCase().includes('portrait')) {
        document.getElementById('portraitUploadThumb').src = `../background/${fileName}`;
      }
    });
  } catch (err) {
    console.error('Failed to load existing backgrounds:', err);
  }
}

// --- Load existing assets dynamically ---
async function loadExistingAssets() {
  const container = document.getElementById('assetsThumbContainer');
  container.innerHTML = ''; // Clear existing

  try {
    const res = await fetch('/api/assets'); // endpoint for assets
    const data = await res.json();
    if (!data.success) return;

    data.images.forEach(fileName => {
      const wrapper = document.createElement('div');
      wrapper.classList.add('asset-thumb-wrapper');

      const img = document.createElement('img');
      img.src = `../assets/${fileName}`;
      img.alt = fileName;

      const delBtn = document.createElement('button');
      delBtn.classList.add('asset-delete-btn');
      delBtn.innerHTML = '&times;'; // "x"
      delBtn.addEventListener('click', async () => {
        try {
          const res = await fetch('/api/delete-asset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileName })
          });
          const result = await res.json();
          if (result.success) wrapper.remove();
        } catch (err) { console.error(err); }
      });

      wrapper.appendChild(img);
      wrapper.appendChild(delBtn);
      container.appendChild(wrapper);
    });
  } catch (err) {
    console.error('Failed to load assets:', err);
  }
}

// --- Upload new assets ---
function uploadAssets(fileInputId) {
  const input = document.getElementById(fileInputId);

  input.addEventListener('change', async () => {
    const files = Array.from(input.files);
    for (const file of files) {
      const formData = new FormData();
      formData.append('asset', file);
      formData.append('fileName', file.name);

      try {
        const res = await fetch('/api/upload-asset', { method: 'POST', body: formData });
        const data = await res.json();
        if (data.success) loadExistingAssets(); // refresh grid
      } catch (err) { console.error(err); }
    }
  });
}

// --- Initialize everything ---
window.addEventListener('DOMContentLoaded', () => {
  initPickers();
  initFonts();
  loadExistingBackgrounds();

  uploadBackground('landscapeUpload', '--background-landscape');
  deleteBackground('landscapeUpload', '--background-landscape');

  uploadBackground('portraitUpload', '--background-portrait');
  deleteBackground('portraitUpload', '--background-portrait');

  // Assets
  uploadAssets('assetsUpload');
  loadExistingAssets();
});

// --- Brush Sizes ---
// --- Brush Sizes ---
async function loadBrushSizes() {
  try {
    const res = await fetch("/api/config");
    const data = await res.json();
    const sizes = data.brushSizes || [6, 12, 18, 24];
    renderBrushInputs(sizes);
  } catch (err) {
    console.error("Error loading brush sizes:", err);
    renderBrushInputs([6, 12, 18, 24]); // fallback
  }
}

function renderBrushInputs(sizes) {
  const container = document.getElementById("brushInputs");
  container.innerHTML = ""; // clear old inputs

  sizes.forEach(size => {
    const input = document.createElement("input");
    input.type = "number";
    input.value = size;
    input.classList.add("brush-size-input");
    input.min = 1;
    container.appendChild(input);
  });
}

// Save brush sizes
document.getElementById("saveBrush").addEventListener("click", async () => {
  const inputs = document.querySelectorAll(".brush-size-input");
  const sizes = Array.from(inputs)
    .map(inp => parseInt(inp.value, 10))
    .filter(n => !isNaN(n) && n > 0);

  if (sizes.length === 0) return; // do nothing if invalid

  try {
    const res = await fetch("/api/update-brush-sizes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brushSizes: sizes })
    });

    const data = await res.json();
    // silently update, no alerts
    if (data.success) {
      console.log("Brush sizes updated successfully.");
    } else {
      console.error("Failed to update brush sizes!");
    }
  } catch (err) {
    console.error("Error updating brush sizes!", err);
  }
});

// Load on settings page open
window.addEventListener("DOMContentLoaded", loadBrushSizes);

async function loadEmailSettings() {
  try {
    const res = await fetch("/api/config");
    const data = await res.json();
    if (data.email) document.getElementById("emailInput").value = data.email;
    if (data.emailPassword) document.getElementById("emailPasswordInput").value = data.emailPassword;
  } catch (err) {
    console.error("Failed to load email settings:", err);
  }
}

document.getElementById("saveEmail").addEventListener("click", async () => {
  const email = document.getElementById("emailInput").value;
  const password = document.getElementById("emailPasswordInput").value;

  if (!email || !password) return; // silently do nothing if invalid

  try {
    await fetch("/api/update-email-credentials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    console.log("Email settings updated.");
  } catch (err) {
    console.error("Failed to update email settings:", err);
  }
});

// Load email settings when settings page opens
window.addEventListener("DOMContentLoaded", loadEmailSettings);

// Load saved export settings from config.json
async function loadExportSettings() {
  try {
    const res = await fetch("/api/config");
    const data = await res.json();

    if (data.exportWidth) document.getElementById("exportWidth").value = data.exportWidth;
    if (data.exportHeight) document.getElementById("exportHeight").value = data.exportHeight;
    if(data.exportQuality) document.getElementById("exportQuality").value = data.exportQuality;
    if (data.exportOrientation) document.getElementById("exportOrientation").value = data.exportOrientation;

  } catch (err) {
    console.error("Failed to load export settings:", err);
  }
}

// Save new export settings to server
document.getElementById("saveExportSettings").addEventListener("click", async () => {
  const exportWidth = parseInt(document.getElementById("exportWidth").value, 10) || 1920;
  const exportHeight = parseInt(document.getElementById("exportHeight").value, 10) || 1080;
  const exportQuality = parseInt(document.getElementById("exportQuality").value, 10) || 1;
  const exportOrientation = document.getElementById("exportOrientation").value || "landscape";

  try {
    const res = await fetch("/api/update-export-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ exportWidth, exportHeight, exportQuality,exportOrientation })
    });
    const data = await res.json();
    if (data.success) console.log("Export settings saved.");
  } catch (err) {
    console.error("Failed to save export settings:", err);
  }
});

// Initialize on page load
window.addEventListener("DOMContentLoaded", () => {
  loadExportSettings();
});

document.getElementById("saveExportSettings").addEventListener("click", async () => {
  const exportWidth = parseInt(document.getElementById("exportWidth").value, 10) || 1920;
  const exportHeight = parseInt(document.getElementById("exportHeight").value, 10) || 1080;
  const exportQuality = parseFloat(document.getElementById("exportQuality").value) || 1.0;
  const exportOrientation = document.getElementById("exportOrientation").value || "landscape";

  try {
    const res = await fetch("/api/update-export-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ exportWidth, exportHeight, exportQuality, exportOrientation })
    });
    const data = await res.json();
    if (data.success) console.log("Export settings saved.");
  } catch (err) {
    console.error("Failed to save export settings:", err);
  }
});
// --- Printer Settings ---
const printerSelect = document.getElementById("printerSelect");
const printerOrientation = document.getElementById("printerOrientation");
const savePrintBtn = document.getElementById("savePrintSettings");

// Disable save button until printers are loaded
savePrintBtn.disabled = true;

async function loadPrinters() {
  try {
    const res = await fetch("/api/printers");
    const data = await res.json();
    if (!data.success) throw new Error("Failed to fetch printers");

    // Populate printer select
    printerSelect.innerHTML = "";
    data.printers.forEach(name => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      printerSelect.appendChild(opt);
    });

    // Load saved default printer and orientation
    const settingsRes = await fetch("/api/print-settings");
    const settingsData = await settingsRes.json();
    if (settingsData.success) {
      if (settingsData.defaultPrinter && data.printers.includes(settingsData.defaultPrinter)) {
        printerSelect.value = settingsData.defaultPrinter;
      } else if (data.printers.length > 0) {
        printerSelect.value = data.printers[0]; // fallback to first printer
      }

      printerOrientation.value = settingsData.defaultOrientation || "landscape";
    } else {
      // Fallback defaults
      printerOrientation.value = "landscape";
      if (data.printers.length > 0) printerSelect.value = data.printers[0];
    }

    // Enable save button after printers are loaded
    savePrintBtn.disabled = false;

  } catch (err) {
    console.error("Failed to load printers:", err);
    printerSelect.innerHTML = "<option value=''>No printers found</option>";
    savePrintBtn.disabled = true;
  }
}

// Save printer settings
savePrintBtn.addEventListener("click", async () => {
  const defaultPrinter = printerSelect.value;
  const defaultOrientation = printerOrientation.value || "landscape";

  if (!defaultPrinter) {
    console.error("No printer selected. Please wait for the printer list to load.");
    return;
  }

  try {
    const res = await fetch("/api/update-print-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ defaultPrinter, defaultOrientation })
    });
    const data = await res.json();

    if (data.success) {
      console.log("Print settings saved successfully.");
    } else {
      console.error("Failed to save print settings:", data.error);
    }
  } catch (err) {
    console.error("Error saving print settings:", err);
  }
});

// Initialize printer settings on page load
window.addEventListener("DOMContentLoaded", loadPrinters);

// Initialize on page load
window.addEventListener("DOMContentLoaded", () => {
  loadPrinters();
});

