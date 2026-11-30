<p align="center"><img src="docs/icon.png" width="96" alt="Calendar Cat"></p>

<h1 align="center">Calendar Cat</h1>

<p align="center">A little ginger cat that sits on your Windows taskbar, shows what you should be working on, and gets grumpy when you wander off to Reddit.</p>

<p align="center"><a href="https://github.com/MarcoJHB/calendar-cat/releases/latest"><b>⬇️ Download the latest version</b></a></p>

![Calendar Cat screens](docs/screens.png)

## Install it

1. Go to the [latest release](https://github.com/MarcoJHB/calendar-cat/releases/latest) and download **Calendar Cat Setup.exe**.
2. Double-click it. Windows will probably say "Windows protected your PC" because this is a homemade app that isn't signed. Click **More info**, then **Run anyway**.
3. Click through the installer. It installs just for you, so you don't need admin rights.
4. The cat gives you a quick tour, then asks how you want to tell it what you're working on.

Calendar Cat then shows up in your Start menu and in Settings > Apps, where you can uninstall it. To update, run a newer Setup over the top. You don't need to uninstall first, and your settings are kept.

Calendar Cat is for Windows 10 and 11.

## What it does

**Shows what you're working on.** Use your Google Calendar, or just type in a task and how long it should take. The sign shows the task, a progress bar and the time left. It pulses in the last 5 minutes and meows when time's up.

**Keeps you off distracting sites.** Open Reddit or YouTube Studio Analytics and the cat gets angry, hisses and tells you to get off. Add your own sites (Facebook, Instagram, TikTok, YouTube Shorts and so on) with right-click > **Distracting sites**, or remove the ones you don't mind.

**Stays out of the way.** It hides when a game or video is full screen. Clicks around it go straight through to whatever is underneath. Drag it near the taskbar and it snaps on.

**Lives in your tray.** The cat's head sits by the clock. Left-click it to hide or show the cat, right-click it for the menu.

### Using your Google Calendar

1. Open Google Calendar in your browser, click the gear icon, then **Settings**.
2. On the left, under "Settings for my calendars", click your calendar.
3. Scroll to "Integrate calendar" and copy the **Secret address in iCal format**.
4. Paste it into the cat's sign and click Save.

Treat that link like a password, because anyone who has it can see your calendar. It's only saved on your PC. If it ever leaks, you can reset it on the same Google page.

If you name events like `✂️ EDIT · My video` or `📝 SCRIPT · My video`, the sign uses that block's colour. The types are RESEARCH, SCRIPT, GAMEPLAY, VOICEOVER, EDIT, PUBLISH and IDEAS.

### Distracting sites

One site per line.

| You type | It catches |
|---|---|
| `reddit.com` | any page on Reddit, including old.reddit.com |
| `facebook` | facebook.com, facebook.fr and so on |
| `youtube.com/shorts` | only that part of a site |
| `studio.youtube.com/*/analytics` | YouTube Studio Analytics, for the whole channel or one video |
| `*.fandom.com` | `*` is a wildcard |

It works in Chrome, Edge and Brave by reading the address bar, and falls back to the tab title in other browsers.

## Privacy

Everything stays on your PC. The cat checks which window is in front once a second with a small hidden PowerShell helper, and nothing is sent anywhere. The only thing it downloads is your own calendar, if you give it a link. Your settings live in `%APPDATA%\Calendar Cat`.

## Building it yourself

The app is a small [Electron](https://www.electronjs.org/) app (Electron 33).

```
cd app
npm install
npx electron .
```

To make the installer you need [NSIS](https://nsis.sourceforge.io/).

1. Package the app for Windows (for example with `@electron/packager`) and copy the packaged folder into `installer/app`.
2. Copy `installer/cat.ico`, `installer/README.txt` and `SOUND-CREDITS.txt` into `installer/app` too.
3. In `installer`, run `python make-appfiles.py`, then `makensis installer.nsi`.

`make-appfiles.py` lists exactly which files the installer adds, so the uninstaller only ever removes those.

### All the files

Everything is on the [latest release](https://github.com/MarcoJHB/calendar-cat/releases/latest) page. Download **Calendar-Cat-Setup.exe** to install the cat, or **Source code (zip)** for all the files below.

| File | What it is |
|---|---|
| `app/main.js` | Runs the cat's window, menus, tray icon, settings and snapping |
| `app/index.html` | The cat, its sign, the forms and the tutorial (the sounds are built in) |
| `app/watcher.js` | Checks which window is in front, full screen, and the distracting-sites list |
| `app/calendar.js` | Reads Google Calendar iCal links |
| `app/preload.js` | Connects the sign to the main app |
| `app/package.json`, `app/package-lock.json` | The app's details and the one library it uses |
| `app/tray-16.png`, `tray-24.png`, `tray-32.png` | The tray icon at three sizes |
| `installer/installer.nsi` | The Windows installer script |
| `installer/make-appfiles.py` | Lists the installed files so uninstalling only removes those |
| `installer/README.txt` | The help file that comes with the installed cat |
| `installer/cat.ico` | The cat icon for the Start menu and installer |
| `assets/sounds/*.mp3` | The four cat sounds (time's up, Analytics, Reddit, done) |
| `docs/` | The pictures on this page |
| `SOUND-CREDITS.txt` | Who recorded the sounds, and their licences |

## Credits

Made by [Easily Distracted Games](https://easilydistractedgames.com).

The cat sounds are real recordings by Kerzoven (CC0) and cdonahueucsd (CC BY 4.0). See [SOUND-CREDITS.txt](SOUND-CREDITS.txt).
