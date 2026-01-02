const express = require("express");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const PDFDocument = require("pdfkit");
const nodemailer = require("nodemailer");
const { exec } = require("child_process"); // <-- keep only this one

function createServer() {
  const app = express();
  const PORT = 3000;

  // --- Middleware ---
  app.use(bodyParser.json({ limit: "10mb" }));
  app.use(express.static(path.join(__dirname, "public")));
  
  // Welcome page
  app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public/templates/welcome.html"));
  });

  // Gallery page
  app.get("/gallery", (req, res) => {
    res.sendFile(path.join(__dirname, "public/templates/gallery.html"));
  });


  app.get("/index", (req, res) => {
    res.sendFile(path.join(__dirname, "public/templates/index.html"));
  });

  app.get("/settings", (req, res) => {
    res.sendFile(path.join(__dirname, "public/templates/settings.html"));
  });

  // Save canvas image
  app.post("/save-image", (req, res) => {
    const { imageData, format } = req.body; // add format parameter ('jpeg' or 'png')
    
    // Default to PNG
    const fileFormat = format === "jpeg" ? "jpeg" : "png";
    const base64Prefix = fileFormat === "jpeg" ? /^data:image\/jpeg;base64,/ : /^data:image\/png;base64,/;
    
    const base64Data = imageData.replace(base64Prefix, "");
    const fileName = `coloring_${Date.now()}.${fileFormat}`;
    const filePath = path.join(__dirname, "public/images", fileName);

    fs.writeFile(filePath, base64Data, "base64", (err) => {
      if (err) return res.status(500).json({ success: false });
      res.json({ success: true, url: `/templates/preview.html?file=${fileName}` });
    });
  });


  // Dynamic Outline Images Endpoint
  app.get("/api/outline-images", (req, res) => {
    const dirPath = path.join(__dirname, "public/assets");
    fs.readdir(dirPath, (err, files) => {
      if (err) return res.status(500).json({ success: false, error: err });
      const images = files
        .filter(f => f.toLowerCase().endsWith(".png"))
        .map(f => `assets/${f}`);
      res.json({ success: true, images });
    });
  });

  // Update CSS variables
  const globalCSSPath = path.join(__dirname, 'public/css/global.css');

  app.post("/api/update-css-file", (req, res) => {
    const { variable, value } = req.body;

    fs.readFile(globalCSSPath, "utf8", (err, data) => {
      if (err) return res.status(500).json({ success: false, error: err });

      const regex = new RegExp(`(${variable}:\\s*)([^;]+)(;)`);
      let newData;
      if (regex.test(data)) {
        newData = data.replace(regex, `$1${value}$3`);
      } else {
        newData = data.replace(/:root\s*{/, `:root {\n  ${variable}: ${value};`);
      }

      fs.writeFile(globalCSSPath, newData, "utf8", (err) => {
        if (err) return res.status(500).json({ success: false, error: err });
        res.json({ success: true });
      });
    });
  });

  // Background image upload
  const upload = multer({ dest: path.join(__dirname, 'public/background/') });

  app.post('/api/upload-background', upload.single('background'), (req, res) => {
    const { fileName } = req.body;
    const tempPath = req.file.path;
    const targetPath = path.join(__dirname, 'public/background', fileName);

    fs.rename(tempPath, targetPath, (err) => {
      if (err) return res.status(500).json({ success: false, error: err });
      res.json({ success: true });
    });
  });

  // Delete background image
  app.post('/api/delete-background', (req, res) => {
    const { fileName } = req.body;
    const targetPath = path.join(__dirname, 'public/background', fileName);

    fs.unlink(targetPath, (err) => {
      if (err) {
        if (err.code === 'ENOENT') return res.json({ success: false, error: 'File not found' });
        return res.status(500).json({ success: false, error: err });
      }
      res.json({ success: true });
    });
  });

  // --- Get existing backgrounds dynamically ---
  app.get('/api/backgrounds', (req, res) => {
    const bgDir = path.join(__dirname, 'public/background');
    fs.readdir(bgDir, (err, files) => {
      if (err) return res.status(500).json({ success: false, error: err });
      const images = files.filter(f => /\.(png|jpe?g|gif)$/i.test(f));
      res.json({ success: true, images });
    });
  });

const assetsDir = path.join(__dirname, 'public/assets');
const uploadAssetsMulter = multer({ dest: assetsDir });

// List all assets
app.get('/api/assets', (req, res) => {
  fs.readdir(assetsDir, (err, files) => {
    if (err) return res.status(500).json({ success: false });
    const images = files.filter(f => /\.(png|jpe?g|gif)$/i.test(f));
    res.json({ success: true, images });
  });
});

// Upload asset
app.post('/api/upload-asset', uploadAssetsMulter.single('asset'), (req, res) => {
  const { fileName } = req.body;
  const tempPath = req.file.path;
  const targetPath = path.join(assetsDir, fileName);

  fs.rename(tempPath, targetPath, (err) => {
    if (err) return res.status(500).json({ success: false, error: err });
    res.json({ success: true });
  });
});

// Delete asset
app.post('/api/delete-asset', (req, res) => {
  const { fileName } = req.body;
  const targetPath = path.join(assetsDir, fileName);
  fs.unlink(targetPath, (err) => {
    if (err) {
      if (err.code === 'ENOENT') return res.json({ success: false, error: 'File not found' });
      return res.status(500).json({ success: false, error: err });
    }
    res.json({ success: true });
  });
});

// Update email credentials
app.post("/api/update-email-credentials", (req, res) => {
  const { email, password } = req.body;

  fs.readFile(configPath, "utf8", (err, data) => {
    if (err) return res.status(500).json({ success: false, error: err.message });

    const config = JSON.parse(data);
    config.email = email;
    config.emailPassword = password;

    fs.writeFile(configPath, JSON.stringify(config, null, 2), "utf8", (err) => {
      if (err) return res.status(500).json({ success: false, error: err.message });
      res.json({ success: true });
    });
  });
});



app.post("/api/send-email", async (req, res) => {
  try {
    const { email: toEmail, fileName } = req.body;
    const filePath = path.join(__dirname, "public/images", fileName);

    if (!toEmail || !fileName) throw new Error("Email or fileName missing");
    if (!fs.existsSync(filePath)) throw new Error("File not found");

    // Read email credentials from config
    const configData = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const { email: fromEmail, emailPassword } = configData;

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: fromEmail,
        pass: emailPassword
      }
    });

    await transporter.sendMail({
      from: fromEmail,
      to: toEmail,
      subject: "Here is your saved image",
      text: "Please find the attached image.",
      attachments: [
        { filename: fileName, path: filePath }
      ]
    });

    res.json({ success: true });
  } catch (err) {
    console.error("Send email error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Path to config.json
const configPath = path.join(__dirname, "config.json");

// Get current config
app.get("/api/config", (req, res) => {
  fs.readFile(configPath, "utf8", (err, data) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    res.json(JSON.parse(data));
  });
});

// Update brush sizes
app.post("/api/update-brush-sizes", (req, res) => {
  const { brushSizes } = req.body;

  if (!Array.isArray(brushSizes) || brushSizes.some(s => isNaN(s))) {
    return res.status(400).json({ success: false, error: "brushSizes must be an array of numbers" });
  }

  fs.readFile(configPath, "utf8", (err, data) => {
    if (err) return res.status(500).json({ success: false, error: err.message });

    const config = JSON.parse(data);
    config.brushSizes = brushSizes; // update only brushSizes

    fs.writeFile(configPath, JSON.stringify(config, null, 2), "utf8", (err) => {
      if (err) return res.status(500).json({ success: false, error: err.message });
      res.json({ success: true });
    });
  });
});


// Update export settings
app.post("/api/update-export-settings", (req, res) => {
  const { exportWidth, exportHeight, exportQuality, exportOrientation } = req.body;

  fs.readFile(configPath, "utf8", (err, data) => {
    if (err) return res.status(500).json({ success: false, error: err.message });

    const config = JSON.parse(data);
    config.exportWidth = exportWidth;
    config.exportHeight = exportHeight;
    config.exportQuality = exportQuality;
    config.exportOrientation = exportOrientation; // save orientation

    fs.writeFile(configPath, JSON.stringify(config, null, 2), "utf8", (err) => {
      if (err) return res.status(500).json({ success: false, error: err.message });
      res.json({ success: true });
    });
  });
});

const { exec } = require("child_process");

app.get("/api/printers", (req, res) => {
  // Get printers on Windows
  exec('powershell -Command "Get-Printer | Select-Object -ExpandProperty Name"', (err, stdout, stderr) => {
    if (err) {
      console.error("Failed to list printers:", err);
      return res.status(500).json({ success: false, error: err.message });
    }

    const printers = stdout.split(/\r?\n/).map(p => p.trim()).filter(p => p);
    res.json({ success: true, printers });
  });
});

// Save default printer and orientation
app.post("/api/update-print-settings", (req, res) => {
  const { defaultPrinter, defaultOrientation } = req.body;

  if (!defaultPrinter || !defaultOrientation) {
    return res.status(400).json({ success: false, error: "Printer and orientation are required" });
  }

  fs.readFile(configPath, "utf8", (err, data) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    const config = JSON.parse(data);
    config.defaultPrinter = defaultPrinter;
    config.defaultOrientation = defaultOrientation;

    fs.writeFile(configPath, JSON.stringify(config, null, 2), "utf8", (err) => {
      if (err) return res.status(500).json({ success: false, error: err.message });
      res.json({ success: true });
    });
  });
});

// Get saved print settings
app.get("/api/print-settings", (req, res) => {
  try {
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    res.json({ success: true, defaultPrinter: config.defaultPrinter || "", defaultOrientation: config.defaultOrientation || "portrait" });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});


  // Step 1: Prepare a PDF with exact size and correct orientation
  const sizeOf = require("image-size");

  app.post("/api/prepare-print", (req, res) => {
    const { fileName } = req.body;
    const filePath = path.join(__dirname, "public/images", fileName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: "File not found" });
    }

    const pdfDir = path.join(__dirname, "public/images/pdf");
    if (!fs.existsSync(pdfDir)) fs.mkdirSync(pdfDir, { recursive: true });

    let config;
    try {
      config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    } catch (err) {
      console.error("Failed to read config.json:", err);
      return res.status(500).json({ success: false, error: "Failed to read config" });
    }

    let orientation = "portrait"; // default
    try {
      const dimensions = sizeOf(filePath);
      orientation = dimensions.width >= dimensions.height ? "landscape" : "portrait";
    } catch (err) {
      console.warn("Failed to detect image size, using default orientation");
      orientation = config.exportOrientation || "portrait";
    }

    const pdfSize = orientation === "portrait" ? [288, 432] : [432, 288];
    const pdfName = `print_${Date.now()}.pdf`;
    const pdfPath = path.join(pdfDir, pdfName);

    const doc = new PDFDocument({ size: pdfSize });
    const stream = fs.createWriteStream(pdfPath);

    doc.pipe(stream);

    try {
      doc.image(filePath, 0, 0, { width: pdfSize[0], height: pdfSize[1] });
    } catch (err) {
      console.error("Failed to add image to PDF:", err);
      doc.end();
      return res.status(500).json({ success: false, error: "Failed to add image to PDF" });
    }

    doc.end();

    stream.on("finish", () => {
      res.json({ success: true, pdfPath: `/images/pdf/${pdfName}` });
    });

    stream.on("error", (err) => {
      console.error("PDF creation stream error:", err);
      res.status(500).json({ success: false, error: "Failed to create PDF" });
    });
  });

// Step 2: Print prepared PDF using SumatraPDF (debug with exec)
const { app: electronApp } = require("electron");

app.post("/api/print-image", (req, res) => {
  const { pdfPath, printerName: userPrinterName } = req.body;

  // pdfPath looks like: /images/pdf/print_12345.pdf
  const filePath = electronApp.isPackaged
    ? path.join(process.resourcesPath, "app", "public", pdfPath)
    : path.join(__dirname, "public", pdfPath);

  if (!fs.existsSync(filePath)) {
    console.error("PDF NOT FOUND:", filePath);
    return res.status(404).json({ success: false, error: "PDF not found" });
  }

  if (!userPrinterName) {
    return res.status(400).json({ success: false, error: "Printer name is required" });
  }

  // Sumatra path (MATCHES YOUR FOLDER)
  const sumatraPath = electronApp.isPackaged
    ? path.join(process.resourcesPath, "app", "tools", "SumatraPDF", "SumatraPDF.exe")
    : path.join(__dirname, "tools", "SumatraPDF", "SumatraPDF.exe");

  const absSumatra = path.resolve(sumatraPath);
  const absFile = path.resolve(filePath);

  console.log("Sumatra exists:", fs.existsSync(absSumatra), absSumatra);
  console.log("PDF exists:", fs.existsSync(absFile), absFile);
  console.log("Printer:", userPrinterName);

  const command = [
    `"${absSumatra}"`,
    `-print-to`,
    `"${userPrinterName}"`,
    `-silent`,
    `-exit-on-print`,
    `"${absFile}"`
  ].join(" ");

  console.log("PRINT COMMAND:", command);

  exec(command, (error, stdout, stderr) => {
    if (error) {
      console.error("PRINT FAILED:", error);
      console.error("STDERR:", stderr);
      return res.status(500).json({
        success: false,
        error: error.message,
        details: stderr
      });
    }

    console.log("PRINT SUCCESS");
    res.json({ success: true });
  });
});

  const serverInstance = app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });

  return serverInstance;
}

module.exports = { createServer };
