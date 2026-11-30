const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { getEvents } = require('./calendar');
const { startWatcher, classify, parseSites, DEFAULT_SITES } = require('./watcher');

// Lets the meow play without a click first.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const WIDTH = 320;
const HEIGHT = 300; // extra headroom above the cat for the taller forms (was 250)
const REFRESH_MS = 5 * 60 * 1000;

let win = null;
let tray = null;
let catHidden = false; // hidden from the tray icon (not saved: the cat comes back on restart)
// mode: 'calendar' (Google Calendar), 'manual' (typed tasks) or null (not chosen yet).
let config = { snapToTaskbar: true, customSites: [...DEFAULT_SITES], sitesVersion: 2, tutorialDone: false, mode: null, task: null, icsUrls: [], position: null, showSign: true, hideInFullscreen: true, analyticsPolice: true, redditPolice: true, meowSound: true };
let mood = { fullscreen: false, angry: null, site: null };
let lastWindow = {}; // latest active-window info from the watcher
let sites = [];      // parsed config.customSites
let stopWatcher = () => {};
let lastPayload = { events: [], errors: [], updatedAt: null };

const configPath = () => path.join(app.getPath('userData'), 'config.json');

function loadConfig() {
  try {
    const saved = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
    if (!saved.sitesVersion) saved.sitesVersion = 1; // saved before the sites list held Reddit/Analytics
    if (!Array.isArray(saved.customSites)) saved.customSites = [];
    config = { ...config, ...saved };
  } catch (_) { /* first run */ }
  if (process.env.CAT_ICS) config.icsUrls = [process.env.CAT_ICS]; // testing only
  // People set up before typed tasks existed keep using their calendar.
  if (!config.mode && config.icsUrls.length) config.mode = 'calendar';
  // Anyone already set up has met the cat, so skip the first-run tutorial.
  if (config.mode) config.tutorialDone = true;
  if (process.env.CAT_TUTORIAL) config.tutorialDone = false; // testing only
  // The window grew taller (from the top); keep a saved cat in the same spot on screen.
  if (config.position && (config.windowHeight || 250) !== HEIGHT) {
    config.position = { x: config.position.x, y: config.position.y - (HEIGHT - (config.windowHeight || 250)) };
  }
  if (config.windowHeight !== HEIGHT) { config.windowHeight = HEIGHT; saveConfig(); }
  // Reddit and YouTube Analytics used to be menu switches; they now live in the
  // sites list. Carry over whatever was switched on.
  if ((config.sitesVersion || 1) < 2) {
    const built = [];
    if (config.redditPolice !== false) built.push('reddit.com');
    if (config.analyticsPolice !== false) built.push('studio.youtube.com/*/analytics');
    config.customSites = [...built, ...(config.customSites || []).filter((x) => !built.includes(x))];
    config.sitesVersion = 2;
    saveConfig();
  }
}

function saveConfig() {
  try {
    fs.mkdirSync(path.dirname(configPath()), { recursive: true });
    fs.writeFileSync(configPath(), JSON.stringify(config, null, 2));
  } catch (err) {
    console.error('Could not save config', err);
  }
}

function now() {
  return process.env.CAT_NOW ? new Date(process.env.CAT_NOW) : new Date();
}

// Bottom-right corner, with the cat's paws resting on top of the taskbar.
function defaultPosition() {
  const { workArea } = screen.getPrimaryDisplay();
  return { x: workArea.x + workArea.width - WIDTH - 140, y: workArea.y + workArea.height - HEIGHT + 4 };
}

function createWindow() {
  const pos = config.position || defaultPosition();
  win = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.setAlwaysOnTop(true, 'screen-saver'); // stay above the Windows taskbar
  win.setVisibleOnAllWorkspaces(true);
  win.setIgnoreMouseEvents(true, { forward: true }); // clicks pass through empty space
  win.loadFile('index.html');
  if (process.env.CAT_SCREENSHOT) win.webContents.on('console-message', (_e, _l, msg, line) => console.log('[page]', msg, line));

  if (process.env.CAT_SCREENSHOT) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        const img = await win.webContents.capturePage();
        fs.writeFileSync(process.env.CAT_SCREENSHOT, img.toPNG());
        app.quit();
      }, 2500);
    });
  }
}

async function refresh() {
  if (config.mode !== 'calendar' || !config.icsUrls.length) {
    lastPayload = { events: [], errors: [], updatedAt: null };
  } else {
    const start = new Date(now());
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 2); // today and tomorrow
    const { events, errors } = await getEvents(config.icsUrls, start, end);
    lastPayload = {
      events: events.map((e) => ({ title: e.title, start: +e.start, end: +e.end })),
      errors,
      updatedAt: Date.now(),
    };
  }
  if (win && !win.isDestroyed()) win.webContents.send('calendar', payload());
}

function payload() {
  return {
    ...lastPayload,
    hasUrl: config.icsUrls.length > 0,
    mode: config.mode,
    tutorialDone: config.tutorialDone,
    task: config.task,
    showSign: config.showSign,
    now: process.env.CAT_NOW || null,
    angry: angryReason(),
    angrySite: mood.site,
    meow: config.meowSound,
  };
}

function angryReason() {
  return mood.angry || null; // only sites on your list ever make the cat angry
}

// Hide while anything is full screen; get grumpy on YouTube Analytics and Reddit.
function applyMood(next) {
  mood = next;
  if (!win || win.isDestroyed()) return;
  const hide = catHidden || (config.hideInFullscreen && mood.fullscreen);
  if (hide && win.isVisible()) win.hide();
  if (!hide && !win.isVisible()) {
    win.showInactive(); // don't steal focus from what you're doing
    win.setAlwaysOnTop(true, 'screen-saver');
  }
  win.webContents.send('calendar', payload());
}

function setCatHidden(hidden) {
  catHidden = hidden;
  applyMood(mood);
}

// Messages for the sign need the cat on screen first.
function sendToCat(channel) {
  if (catHidden) setCatHidden(false);
  win.webContents.send(channel);
}

function menuTemplate(fromTray = false) {
  const startup = app.getLoginItemSettings().openAtLogin;
  const manual = config.mode === 'manual';
  const setMode = (m) => { config.mode = m; saveConfig(); refresh(); };
  return [
    ...(fromTray ? [
      { label: catHidden ? '🐱 Show the cat' : '🙈 Hide the cat', click: () => setCatHidden(!catHidden) },
      { type: 'separator' },
    ] : []),
    ...(manual ? [
      { label: 'New task…', click: () => sendToCat('new-task') },
      ...(config.task ? [{ label: 'Finish this task', click: () => { config.task = null; saveConfig(); refresh(); } }] : []),
    ] : [
      { label: 'Refresh now', click: () => refresh() },
      { label: 'Open Google Calendar', click: () => shell.openExternal('https://calendar.google.com') },
    ]),
    { type: 'separator' },
    { label: 'Where my tasks come from', submenu: [
      { label: 'Google Calendar', type: 'radio', checked: !manual, click: () => setMode('calendar') },
      { label: 'I type them in myself', type: 'radio', checked: manual, click: () => setMode('manual') },
    ] },
    { label: config.showSign ? 'Hide the sign' : 'Show the sign', click: () => { config.showSign = !config.showSign; saveConfig(); refresh(); } },
    ...(manual ? [] : [{ label: 'Change Google Calendar link…', click: () => sendToCat('edit-settings') }]),
    { label: 'Show the tutorial again', click: () => sendToCat('show-tutorial') },
    { label: 'Snap to the taskbar', type: 'checkbox', checked: config.snapToTaskbar, click: (item) => { config.snapToTaskbar = item.checked; saveConfig(); } },
    { label: 'Move back to the corner', click: () => { config.position = null; saveConfig(); const p = defaultPosition(); win.setPosition(p.x, p.y); } },
    { type: 'separator' },
    { label: 'Hide when anything is full screen', type: 'checkbox', checked: config.hideInFullscreen, click: (item) => { config.hideInFullscreen = item.checked; saveConfig(); applyMood(mood); } },
    { label: 'Distracting sites', click: () => sendToCat('edit-sites') },
    { label: 'Meow sound', type: 'checkbox', checked: config.meowSound, click: (item) => { config.meowSound = item.checked; saveConfig(); applyMood(mood); } },
    { label: 'Start with Windows', type: 'checkbox', checked: startup, click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }) },
    { type: 'separator' },
    { label: 'Quit Calendar Cat', click: () => app.quit() },
  ];
}

function updateMood() {
  applyMood(classify(lastWindow, sites));
}

function showMenu() {
  Menu.buildFromTemplate(menuTemplate()).popup({ window: win });
}

// Icon in the Windows taskbar tray: left-click hides/shows the cat,
// right-click opens the same menu as right-clicking the cat.
function createTray() {
  const icon = nativeImage.createEmpty();
  [[16, 1], [24, 1.5], [32, 2]].forEach(([size, scaleFactor]) => {
    const img = nativeImage.createFromPath(path.join(__dirname, `tray-${size}.png`));
    if (!img.isEmpty()) icon.addRepresentation({ scaleFactor, width: size, height: size, buffer: img.toPNG() });
  });
  tray = new Tray(icon.isEmpty() ? nativeImage.createFromPath(path.join(__dirname, 'tray-32.png')) : icon);
  tray.setToolTip('Calendar Cat');
  tray.on('click', () => setCatHidden(!catHidden));
  tray.on('right-click', () => tray.popUpContextMenu(Menu.buildFromTemplate(menuTemplate(true))));
}

ipcMain.handle('get-calendar', () => payload());
ipcMain.handle('get-urls', () => config.icsUrls.join('\n'));
ipcMain.handle('save-urls', async (_e, text) => {
  const urls = String(text).split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
  // Only web links (Google's "Secret address in iCal format" starts with https://).
  const bad = urls.find((u) => !/^(https?|webcal):\/\//i.test(u));
  if (!urls.length || bad) {
    const msg = !urls.length
      ? 'Paste your calendar link first.'
      : `That isn't a calendar link. It should start with https://`;
    return { ...payload(), errors: [msg], badLink: true }; // nothing saved
  }
  config.icsUrls = urls;
  saveConfig();
  await refresh();
  return payload();
});
// Your own list of distracting sites (one per line).
ipcMain.handle('get-sites', () => (config.customSites || []).join('\n'));
ipcMain.handle('save-sites', (_e, text) => {
  config.customSites = String(text).split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 100);
  sites = parseSites(config.customSites);
  saveConfig();
  updateMood();
  return payload();
});
ipcMain.handle('tutorial-done', () => {
  config.tutorialDone = true;
  saveConfig();
  return payload();
});
ipcMain.handle('set-mode', async (_e, m) => {
  config.mode = m === 'manual' ? 'manual' : 'calendar';
  saveConfig();
  await refresh();
  return payload();
});
// Typed tasks: a name and a length in minutes. Saved, so a restart keeps the timer.
ipcMain.handle('start-task', (_e, title, minutes) => {
  const start = +now();
  config.task = { title: String(title).trim().slice(0, 120), start, end: start + Math.round(minutes * 60000) };
  saveConfig();
  return payload();
});
ipcMain.handle('extend-task', (_e, minutes) => {
  if (config.task) {
    config.task.end = Math.max(config.task.end, +now()) + Math.round(minutes * 60000);
    saveConfig();
  }
  return payload();
});
ipcMain.handle('end-task', () => {
  config.task = null;
  saveConfig();
  return payload();
});
ipcMain.on('set-interactive', (_e, on) => {
  if (!win) return;
  if (on) win.setIgnoreMouseEvents(false);
  else win.setIgnoreMouseEvents(true, { forward: true });
});
// ---- dragging, with a magnetic snap onto the taskbar ----
const SNAP_PX = 48;      // how close (in pixels) the paws must get to the taskbar
const CAT_W = 112;       // the cat's own width inside the window
let dragRaw = null;      // where the mouse would put the cat without snapping
let snapped = false;

// Where the cat sits "on" the taskbar of the screen it's over (paws resting on
// top of it, like the default spot). With an auto-hidden taskbar that's the
// bottom of the screen.
function taskbarRestY(x, y) {
  const { workArea: wa } = screen.getDisplayNearestPoint({ x: Math.round(x + WIDTH / 2), y: Math.round(y + HEIGHT) });
  return { restY: wa.y + wa.height - HEIGHT + 4, wa };
}

function snapPosition(x, y) {
  if (!config.snapToTaskbar) return { x, y, snap: false };
  const { restY, wa } = taskbarRestY(x, y);
  if (y < restY - SNAP_PX) return { x, y, snap: false }; // still well above the taskbar
  // close to it, or dragged past it: stick to it
  // on the taskbar: lock the height and keep the cat itself on screen
  const margin = (WIDTH - CAT_W) / 2;
  const minX = wa.x - margin, maxX = wa.x + wa.width - WIDTH + margin;
  return { x: Math.min(maxX, Math.max(minX, x)), y: restY, snap: true };
}

ipcMain.on('move-by', (_e, dx, dy) => {
  if (!win) return;
  if (!dragRaw) { const [x, y] = win.getPosition(); dragRaw = { x, y }; }
  dragRaw = { x: dragRaw.x + dx, y: dragRaw.y + dy };
  const p = snapPosition(dragRaw.x, dragRaw.y);
  if (p.snap) dragRaw.x = p.x; // don't let sideways overshoot build up while stuck at a screen edge
  win.setPosition(Math.round(p.x), Math.round(p.y));
  if (p.snap && !snapped) win.webContents.send('snapped'); // little hop as it lands
  snapped = p.snap;
});
ipcMain.on('move-done', () => {
  if (!win) return;
  dragRaw = null;
  const [x, y] = win.getPosition();
  config.position = { x, y };
  saveConfig();
});
ipcMain.on('show-menu', () => showMenu());
ipcMain.on('open-calendar', () => shell.openExternal('https://calendar.google.com'));

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(() => {
    loadConfig();
    createWindow();
    createTray();
    refresh();
    setInterval(refresh, REFRESH_MS);
    if (process.env.CAT_MOOD) mood = { fullscreen: false, angry: process.env.CAT_MOOD, site: 'Facebook' }; // testing only
    sites = parseSites(config.customSites);
    stopWatcher = startWatcher((info) => { lastWindow = info; updateMood(); });
  });
  app.on('before-quit', () => stopWatcher());
  app.on('window-all-closed', () => app.quit());
}
