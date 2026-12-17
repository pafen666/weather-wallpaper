'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const RUN_KEY = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const APP_RUN_NAME = 'WeatherWallpaper';

function powershellExe() {
  const root = process.env.SystemRoot || 'C:\\Windows';
  const candidate = path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return fs.existsSync(candidate) ? candidate : 'powershell.exe';
}

// 使用 EncodedCommand 传递脚本，彻底规避路径中文、空格与引号的转义问题。
async function runPs(script) {
  if (process.platform !== 'win32') throw new Error('壁纸设置仅支持 Windows 系统');
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  const { stdout } = await execFileAsync(
    powershellExe(),
    ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
    { windowsHide: true, timeout: 20000, maxBuffer: 2 * 1024 * 1024 }
  );
  return stdout.trim();
}

const STYLES = {
  fill: ['10', '0'],
  fit: ['6', '0'],
  stretch: ['2', '0'],
  center: ['0', '0'],
  tile: ['0', '1']
};

async function applyWallpaper(filePath, style = 'fill') {
  if (!filePath || !fs.existsSync(filePath)) throw new Error('壁纸文件不存在');
  const [wallpaperStyle, tileWallpaper] = STYLES[style] || STYLES.fill;
  const pathBase64 = Buffer.from(filePath, 'utf8').toString('base64');
  const script = [
    "$p = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" + pathBase64 + "'))",
    "$key = 'HKCU:\\Control Panel\\Desktop'",
    "Set-ItemProperty -Path $key -Name WallpaperStyle -Value '" + wallpaperStyle + "'",
    "Set-ItemProperty -Path $key -Name TileWallpaper -Value '" + tileWallpaper + "'",
    "Add-Type -TypeDefinition @'",
    'using System;',
    'using System.Runtime.InteropServices;',
    'public static class WeatherWallpaperApi {',
    '    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]',
    '    public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, string pvParam, uint fWinIni);',
    '}',
    "'@",
    '$ok = [WeatherWallpaperApi]::SystemParametersInfo(20, 0, $p, 3)',
    'if (-not $ok) { throw ("SPI_SETDESKWALLPAPER failed, code=" + [Runtime.InteropServices.Marshal]::GetLastWin32Error()) }',
    "Write-Output 'OK'"
  ].join('\n');
  await runPs(script);
}

async function readDesktopSettings() {
  const script = [
    "$d = Get-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop'",
    '$o = [ordered]@{ wallpaper = [string]$d.WallPaper; style = [string]$d.WallpaperStyle; tile = [string]$d.TileWallpaper }',
    '$o | ConvertTo-Json -Compress'
  ].join('\n');
  const output = await runPs(script);
  return JSON.parse(output);
}

async function setAutoStart(enabled, exePath, extraArgs = '--minimized') {
  const value = `"${exePath}" ${extraArgs}`.trim();
  const valueBase64 = Buffer.from(value, 'utf8').toString('base64');
  const flag = enabled ? '1' : '0';
  const script = [
    "$name = '" + APP_RUN_NAME + "'",
    "$path = '" + RUN_KEY + "'",
    "$v = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" + valueBase64 + "'))",
    "if ('" + flag + "' -eq '1') { New-ItemProperty -Path $path -Name $name -Value $v -PropertyType String -Force | Out-Null } else { Remove-ItemProperty -Path $path -Name $name -ErrorAction SilentlyContinue }",
    "Write-Output 'OK'"
  ].join('\n');
  await runPs(script);
}

async function getAutoStart() {
  const script = [
    "$path = '" + RUN_KEY + "'",
    "$v = (Get-ItemProperty -Path $path -Name '" + APP_RUN_NAME + "' -ErrorAction SilentlyContinue)." + APP_RUN_NAME,
    "if ($v) { Write-Output '1' } else { Write-Output '0' }"
  ].join('\n');
  return (await runPs(script)) === '1';
}

module.exports = { runPs, applyWallpaper, readDesktopSettings, setAutoStart, getAutoStart, STYLES };
