const { app, BrowserWindow, shell } = require("electron");
const path = require("path");
const { spawn } = require("child_process");
const http = require("http");

let mainWindow;
let serverProcess;

function waitForServer(url, retries = 20, delay = 500) {
  return new Promise((resolve, reject) => {
    const attempt = (n) => {
      http.get(url, () => resolve()).on("error", () => {
        if (n <= 0) return reject(new Error("Server did not start"));
        setTimeout(() => attempt(n - 1), delay);
      });
    };
    attempt(retries);
  });
}

function startServer() {
  const serverPath = path.join(__dirname, "server", "server.js");
  serverProcess = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      PORT: "5000",
      DB_PATH: path.join(app.getPath("userData"), "engaz.db"),
    },
    stdio: "pipe",
  });
  serverProcess.stdout.on("data", (d) => console.log("[SERVER]", d.toString()));
  serverProcess.stderr.on("data", (d) => console.error("[SERVER ERR]", d.toString()));
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: path.join(__dirname, "assets", "icon.png"),
    titleBarStyle: "default",
    title: "إنجاز ERP",
  });

  mainWindow.setMenuBarVisibility(false);

  const isDev = process.env.NODE_ENV === "development";

  if (isDev) {
    // في التطوير: Vite dev server
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    // في الإنتاج: الملفات المبنية
    startServer();
    try {
      await waitForServer("http://localhost:5000/api");
    } catch (e) {
      console.error("Server failed to start:", e.message);
    }
    mainWindow.loadFile(path.join(__dirname, "dist", "index.html"));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (serverProcess) serverProcess.kill();
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on("before-quit", () => {
  if (serverProcess) serverProcess.kill();
});
