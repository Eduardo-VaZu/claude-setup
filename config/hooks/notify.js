#!/usr/bin/env node
// Desktop notifications with sound, for any OS.
//   UserPromptSubmit -> `notify.js start`       records when the turn began
//   Stop             -> `notify.js stop`        "finished" if the turn took >= NOTIFY_MIN_SECONDS (default 60)
//   Notification     -> `notify.js permission`  "needs your permission" when Claude waits on an approval
// Env: NOTIFY_MIN_SECONDS (default 60), NOTIFY_SOUND=0 to mute.
// Windows: toast via PowerShell. macOS: osascript (+ its sound). Linux: notify-send + paplay/canberra.
// Always exits 0 and prints nothing, so it can never block or pollute a session.

'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const mode = process.argv[2];
// The desktop app shows its own banners for these events: notify only from the terminal CLI.
if (process.env.CLAUDE_CODE_ENTRYPOINT === 'claude-desktop' && mode !== 'test') process.exit(0);
const MIN = Number(process.env.NOTIFY_MIN_SECONDS || 60);
const SOUND = process.env.NOTIFY_SOUND !== '0';

// One sound per kind of event, per OS. Missing players or files fail silently.
const SOUNDS = {
  done:       { win: 'ms-winsoundevent:Notification.Default',  mac: 'Glass',
                linux: ['/usr/share/sounds/freedesktop/stereo/complete.oga', 'complete'] },
  permission: { win: 'ms-winsoundevent:Notification.Reminder', mac: 'Sosumi',
                linux: ['/usr/share/sounds/freedesktop/stereo/dialog-warning.oga', 'dialog-warning'] },
};

function readStdin() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

function stampFile(sessionId) {
  const safe = String(sessionId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(os.tmpdir(), `claude-notify-${safe}.txt`);
}

function run(cmd, args) {
  try {
    spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true })
      .on('error', () => {})
      .unref();
  } catch { /* player not installed */ }
}

function notifyWindows(title, body, kind) {
  const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const audio = SOUND ? `<audio src="${SOUNDS[kind].win}"/>` : '<audio silent="true"/>';
  const toast = `<toast><visual><binding template="ToastGeneric"><text>${xml(title)}</text><text>${xml(body)}</text></binding></visual>${audio}</toast>`;
  const ps = [
    '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null',
    '[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null',
    '$x = New-Object Windows.Data.Xml.Dom.XmlDocument',
    `$x.LoadXml('${toast.replace(/'/g, "''")}')`,
    "$app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'",
    '[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($x))',
  ].join('; ');
  run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps]);
}

function notifyMac(title, body, kind) {
  const q = (s) => JSON.stringify(s);
  const sound = SOUND ? ` sound name ${q(SOUNDS[kind].mac)}` : '';
  run('osascript', ['-e', `display notification ${q(body)} with title ${q(title)}${sound}`]);
}

function notifyLinux(title, body, kind) {
  run('notify-send', ['-u', kind === 'permission' ? 'critical' : 'normal', title, body]);
  if (!SOUND) return;
  const [file, eventId] = SOUNDS[kind].linux;
  if (fs.existsSync(file)) run('paplay', [file]);
  else run('canberra-gtk-play', ['-i', eventId]);
}

function notify(title, body, kind) {
  if (process.platform === 'win32') notifyWindows(title, body, kind);
  else if (process.platform === 'darwin') notifyMac(title, body, kind);
  else notifyLinux(title, body, kind);
}

// Only permission prompts: "idle, waiting for input" is already covered by the Stop notice.
function isPermissionPrompt(input) {
  if (input.notification_type) return input.notification_type === 'permission_prompt';
  return /permission/i.test(input.message || '');
}

function detail(message) {
  // "Claude needs your permission to use Bash" -> "Bash"
  const m = /permission to use (.+)$/i.exec(message || '');
  return m ? m[1].trim() : (message || '').trim();
}

try {
  const input = readStdin();
  const folder = path.basename(input.cwd || process.cwd());
  const file = stampFile(input.session_id);

  if (mode === 'start') {
    fs.writeFileSync(file, String(Date.now()));
  } else if (mode === 'stop') {
    const started = Number(fs.readFileSync(file, 'utf8'));
    fs.unlinkSync(file);
    const secs = Math.round((Date.now() - started) / 1000);
    if (started && secs >= MIN) {
      const time = secs >= 60 ? `${Math.floor(secs / 60)} min ${secs % 60} s` : `${secs} s`;
      notify('Claude Code finished', `${folder} · ${time}`, 'done');
    }
  } else if (mode === 'permission') {
    if (isPermissionPrompt(input)) {
      const what = detail(input.message);
      notify('Claude needs your permission', what ? `${folder} · ${what}` : folder, 'permission');
    }
  } else if (mode === 'test') {
    notify('Claude Code finished', 'test · 1 min 5 s', 'done');
    setTimeout(() => notify('Claude needs your permission', 'test · Bash', 'permission'), 3000);
    return;
  }
} catch { /* no start stamp or unwritable tmp: stay silent */ }
process.exit(0);
