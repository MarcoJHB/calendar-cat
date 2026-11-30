// Watches the foreground window on Windows (no native modules needed): it runs
// one hidden PowerShell process that prints a JSON line every second with the
// active window's title, process name, whether it covers its whole monitor
// (true full screen), and, for browser windows, the URL
// from the address bar (read through UI Automation).
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PS_SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class CatWin {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO info);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
}
"@
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$lastHwnd = [IntPtr]::Zero
$lastUrl = ''
$lastTitle = ''
$lastUrlCheck = [datetime]::MinValue

while ($true) {
  $h = [CatWin]::GetForegroundWindow()
  $sb = New-Object System.Text.StringBuilder 512
  [void][CatWin]::GetWindowText($h, $sb, 512)
  $title = $sb.ToString()

  $procId = [uint32]0
  [void][CatWin]::GetWindowThreadProcessId($h, [ref]$procId)
  $proc = ''
  try { $proc = (Get-Process -Id $procId -ErrorAction Stop).ProcessName } catch {}

  $r = New-Object CatWin+RECT
  [void][CatWin]::GetWindowRect($h, [ref]$r)
  $mi = New-Object CatWin+MONITORINFO
  $mi.cbSize = [System.Runtime.InteropServices.Marshal]::SizeOf([type][CatWin+MONITORINFO])
  $mon = [CatWin]::MonitorFromWindow($h, 2)
  [void][CatWin]::GetMonitorInfo($mon, [ref]$mi)
  $full = ($r.Left -le $mi.rcMonitor.Left) -and ($r.Top -le $mi.rcMonitor.Top) -and ($r.Right -ge $mi.rcMonitor.Right) -and ($r.Bottom -ge $mi.rcMonitor.Bottom)

  $url = ''
  if ($proc -match '^(chrome|msedge|brave|opera|vivaldi|firefox)$') {
    $age = ((Get-Date) - $lastUrlCheck).TotalSeconds
    if (($h -ne $lastHwnd) -or ($title -ne $lastTitle) -or ($age -gt 4)) {
      $lastUrl = ''
      try {
        $root = [System.Windows.Automation.AutomationElement]::FromHandle($h)
        $cond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)
        $edit = $root.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $cond)
        if ($edit) {
          $vp = $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
          $lastUrl = [string]$vp.Current.Value
        }
      } catch { $lastUrl = '' }
      $lastUrlCheck = Get-Date
    }
    $url = $lastUrl
  } else {
    $lastUrl = ''
  }
  $lastHwnd = $h
  $lastTitle = $title

  $json = @{ title = $title; proc = $proc; full = [bool]$full; url = $url } | ConvertTo-Json -Compress
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
  Start-Sleep -Milliseconds 1000
}
`;

// YouTube Studio analytics, for the whole channel or a single video:
//   studio.youtube.com/channel/<any channel id>/analytics/...
//   studio.youtube.com/video/<any video id>/analytics/...
const ANALYTICS_URL = /studio\.youtube\.com\/(channel|video)\/[^/?#]+\/analytics/i;
// reddit.com, www./old./new. and any other subdomain, plus redd.it short links.
const REDDIT_URL = /(^|[/.@])(reddit\.com|redd\.it)([/:?#]|$)/i;

// Windows that cover the whole screen but aren't "full screen" in the sense
// you mean: the desktop itself, the taskbar/shell, the lock screen, and the cat.
const NOT_FULLSCREEN_PROCS = /^(explorer|shellexperiencehost|startmenuexperiencehost|searchhost|lockapp|calendar cat|electron)$/;

// Your own distracting sites, one pattern per line: "facebook.com" (any page,
// any subdomain), "youtube.com/shorts" (only that part of a site), and "*" as
// a wildcard ("*.fandom.com", "twitch.tv/*/videos").
function parseSite(line) {
  const raw = String(line).trim();
  if (!raw || raw.startsWith('#')) return null;
  let s = raw.toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
  const slash = s.indexOf('/');
  let host = slash < 0 ? s : s.slice(0, slash);
  const pathPart = slash < 0 ? '' : s.slice(slash);
  // Ignore lines with no real site name in them ("*", "***", "/", "http://"),
  // otherwise one stray wildcard would make every website "distracting".
  if (!/[a-z0-9]/.test(host)) return null;
  // Just a name, like "facebook" or "reddit": match facebook.com, facebook.fr...
  if (!host.includes('.') && !host.includes('*')) host += '.*';
  const rx = (str) => new RegExp('^' + str.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*'));
  const hostRx = rx(host);
  const pathRx = pathPart ? rx(pathPart) : null;
  // A friendly name for the sign: "facebook.com" -> "Facebook".
  const labels = host.replace(/\*\.?/g, '').split('.').filter(Boolean);
  const name = labels.length > 1 ? labels[labels.length - 2] : (labels[0] || host);
  const label = pathPart ? raw.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '')
    : name.charAt(0).toUpperCase() + name.slice(1);
  // studio.youtube.com/.../analytics: the tab title is all we have when the address bar can't be read
  const isAnalytics = /(^|\.)studio\.youtube\.com$/.test(host.replace(/\*\.?/g, '')) && /analytics/.test(pathPart);
  const titleRx = isAnalytics ? null
    : !pathPart && name.length >= 4 ? new RegExp(`\\b${name.replace(/[^a-z0-9-]/g, '')}\\b`, 'i') : null;
  return {
    label,
    isAnalytics,
    titleMatches(title) {
      if (isAnalytics) return /YouTube Studio/i.test(title) && /analytics/i.test(title);
      return !!titleRx && titleRx.test(title);
    },
    matches(url) {
      const u = url.toLowerCase().replace(/^[a-z]+:\/\//, '');
      const h = u.split(/[/?#]/)[0].replace(/:\d+$/, '').replace(/^www\./, '');
      const rest = u.slice(u.split(/[/?#]/)[0].length) || '/';
      // the host itself, or any subdomain of it
      const parts = h.split('.');
      const hostOk = parts.some((_, i) => hostRx.test(parts.slice(i).join('.')) && (hostRx.source.endsWith('.*') || parts.slice(i).join('.').match(hostRx)[0].length === parts.slice(i).join('.').length));
      return hostOk && (!pathRx || pathRx.test(rest));
    },
  };
}

function parseSites(list) {
  return (list || []).map(parseSite).filter(Boolean);
}

function classify(info, sites = []) {
  const proc = (info.proc || '').toLowerCase();
  const title = info.title || '';
  const url = info.url || '';
  const isBrowser = /^(chrome|msedge|brave|opera|vivaldi|firefox)$/.test(proc);
  // Any app or game that covers the whole monitor (a game, a full-screen video,
  // F11 in a browser, Resolve in full-screen playback...). A normal maximised
  // window doesn't count, because it leaves the taskbar visible.
  const fullscreen = !!info.full && !!proc && !NOT_FULLSCREEN_PROCS.test(proc);
  // Use the address bar when we could read it; otherwise fall back to the tab title.
  // Everything comes from your list. Reddit and YouTube Analytics are in it by
  // default, and keep their own message and sound when they match.
  let angry = null, site = null;
  if (isBrowser && sites.length) {
    const hit = url ? sites.find((x) => x.matches(url)) : sites.find((x) => x.titleMatches(title));
    if (hit) {
      if (url ? ANALYTICS_URL.test(url) : hit.isAnalytics) angry = 'analytics';
      else if (url ? REDDIT_URL.test(url) : /reddit/i.test(hit.label)) angry = 'reddit';
      else { angry = 'custom'; site = hit.label; }
    }
  }
  return { fullscreen, angry, site };
}

function startWatcher(onChange) {
  if (process.platform !== 'win32') return () => {};
  const scriptPath = path.join(os.tmpdir(), 'calendar-cat-watcher.ps1');
  // Write with a BOM so Windows PowerShell reads it as UTF-8.
  fs.writeFileSync(scriptPath, '﻿' + PS_SCRIPT, 'utf8');

  let child = null;
  let stopped = false;
  let last = '';
  let buffer = '';

  const launch = () => {
    child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath], { windowsHide: true });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let i;
      while ((i = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, i).trim();
        buffer = buffer.slice(i + 1);
        if (!line.startsWith('{')) continue;
        try {
          const info = JSON.parse(line);
          if (line !== last) { last = line; onChange(info); }
        } catch (_) { /* ignore a bad line */ }
      }
    });
    child.on('exit', () => { if (!stopped) setTimeout(launch, 5000); }); // restart if it dies
  };
  launch();
  return () => { stopped = true; if (child) child.kill(); };
}

// What a new cat starts with (people can delete either line).
const DEFAULT_SITES = ['reddit.com', 'studio.youtube.com/*/analytics'];

module.exports = { startWatcher, classify, parseSites, DEFAULT_SITES };
