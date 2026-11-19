#!/usr/bin/env node
// Desktop notification when Claude finishes a long turn.
//   UserPromptSubmit -> `notify.js start` records when the turn began
//   Stop             -> `notify.js stop`  notifies if it took >= NOTIFY_MIN_SECONDS (default 60)
// Windows: toast via PowerShell. macOS: osascript. Linux: notify-send.
// Always exits 0 and prints nothing, so it can never block or pollute a session.

'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const mode = process.argv[2];
const MIN = Number(process.env.NOTIFY_MIN_SECONDS || 60);

function readStdin() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

function stampFile(sessionId) {
  const safe = String(sessionId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(os.tmpdir(), `claude-notify-${safe}.txt`);
}

function notify(title, body) {
  const opts = { detached: true, stdio: 'ignore', windowsHide: true };
  if (process.platform === 'win32') {
    const esc = (s) => s.replace(/'/g, "''").replace(/[<>&]/g, '');
    const ps = [
      '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null',
      '$t = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)',
      "$n = $t.GetElementsByTagName('text')",
      `$n.Item(0).AppendChild($t.CreateTextNode('${esc(title)}')) | Out-Null`,
      `$n.Item(1).AppendChild($t.CreateTextNode('${esc(body)}')) | Out-Null`,
      "$app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'",
      '[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($t))',
    ].join('; ');
    spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], opts).unref();
  } else if (process.platform === 'darwin') {
    const q = (s) => JSON.stringify(s);
    spawn('osascript', ['-e', `display notification ${q(body)} with title ${q(title)} sound name "Glass"`], opts).unref();
  } else {
    spawn('notify-send', [title, body], opts).on('error', () => {}).unref();
  }
}

try {
  const input = readStdin();
  const file = stampFile(input.session_id);
  if (mode === 'start') {
    fs.writeFileSync(file, String(Date.now()));
  } else if (mode === 'stop') {
    const started = Number(fs.readFileSync(file, 'utf8'));
    fs.unlinkSync(file);
    const secs = Math.round((Date.now() - started) / 1000);
    if (started && secs >= MIN) {
      const folder = path.basename(input.cwd || process.cwd());
      const time = secs >= 60 ? `${Math.floor(secs / 60)} min ${secs % 60} s` : `${secs} s`;
      notify('Claude Code terminó', `${folder} · ${time}`);
    }
  }
} catch { /* no start stamp or unwritable tmp: stay silent */ }
process.exit(0);
