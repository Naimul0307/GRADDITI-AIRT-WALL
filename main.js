const { app, BrowserWindow, globalShortcut } = require("electron");
const path = require("path");
const { createServer } = require("./server");

let mainWindow;
let settingsWindow;
let server;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: path.join(__dirname, "public/background/favicon.ico"),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });
  mainWindow.loadURL("http://localhost:3000/");
}


function openSettingsWindow() {
  if (settingsWindow) {
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 600,
    height: 500,
    title: "Settings",
    parent: mainWindow,
    modal: false,
    icon: path.join(__dirname, "public/background/favicon.ico"),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  settingsWindow.loadURL("http://localhost:3000/settings");

  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });
}

app.whenReady().then(() => {
  server = createServer();
  setTimeout(() => {
    createWindow();
    globalShortcut.register("F2", () => {
      openSettingsWindow();
    });
  }, 500);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (server) {
    server.close(() => console.log("Server stopped"));
  }
  globalShortcut.unregisterAll();

  if (process.platform !== "darwin") app.quit();
});
