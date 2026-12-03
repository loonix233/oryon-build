import { execFile } from "node:child_process";

/**
 * Trae MetaTrader 5 al frente para vigilar las operaciones del bot.
 *
 * No intenta cambiar de pestaña: MT5 guarda su propio diseño y forzarlo por
 * coordenadas es frágil. Lo que sí hace es restaurar la ventana si está
 * minimizada o fuera de pantalla (el caso que dejaba la Caja de herramientas
 * oculta) y ponerla delante. La pestaña Trade se queda como la dejó el usuario.
 */
export function showMt5TradeMonitor(): void {
  if (process.platform !== "win32") return;

  const script = `
$ErrorActionPreference = "SilentlyContinue"
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class OryonMt5Monitor {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int n);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
  [DllImport("user32.dll")] public static extern IntPtr SetFocus(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr hWnd, int x, int y, int w, int h, bool repaint);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int nIndex);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
}
"@
[OryonMt5Monitor]::SetProcessDPIAware() | Out-Null
$p = Get-Process terminal64 | Select-Object -First 1
if (-not $p) { exit }
$h = $p.MainWindowHandle
if ($h -eq 0) { exit }
if ([OryonMt5Monitor]::IsIconic($h)) {
  [OryonMt5Monitor]::ShowWindow($h, 9) | Out-Null
  Start-Sleep -Milliseconds 500
}
$r = New-Object OryonMt5Monitor+RECT
[OryonMt5Monitor]::GetWindowRect($h, [ref]$r) | Out-Null
$screenW = [OryonMt5Monitor]::GetSystemMetrics(0)
$screenH = [OryonMt5Monitor]::GetSystemMetrics(1)
$width = $r.Right - $r.Left
$height = $r.Bottom - $r.Top
if ($width -gt $screenW -or $height -gt $screenH -or $r.Left -lt 0 -or $r.Top -lt 0) {
  $newW = [Math]::Min($width, $screenW - 16)
  $newH = [Math]::Min($height, $screenH - 48)
  [OryonMt5Monitor]::MoveWindow($h, 8, 8, $newW, $newH, $true) | Out-Null
}
[OryonMt5Monitor]::BringWindowToTop($h) | Out-Null
$fg = [OryonMt5Monitor]::GetForegroundWindow()
$fgPid = 0
$targetPid = 0
$fgThread = [OryonMt5Monitor]::GetWindowThreadProcessId($fg, [ref]$fgPid)
$targetThread = [OryonMt5Monitor]::GetWindowThreadProcessId($h, [ref]$targetPid)
[OryonMt5Monitor]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero)
[OryonMt5Monitor]::AttachThreadInput($fgThread, $targetThread, $true) | Out-Null
[OryonMt5Monitor]::SetForegroundWindow($h) | Out-Null
[OryonMt5Monitor]::SetFocus($h) | Out-Null
[OryonMt5Monitor]::AttachThreadInput($fgThread, $targetThread, $false) | Out-Null
[OryonMt5Monitor]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)
$shell = New-Object -ComObject WScript.Shell
$shell.AppActivate($p.Id) | Out-Null
`;

  const encoded = Buffer.from(script, "utf16le").toString("base64");
  execFile(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encoded],
    { windowsHide: true, timeout: 15_000 },
    () => {
      // Es una ayuda visual: si falla, el despliegue sigue funcionando.
    },
  );
}
