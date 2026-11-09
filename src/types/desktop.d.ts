interface OryonDesktopSettings {
  launchAtLogin: boolean;
  closeToTray: boolean;
  nativeNotifications: boolean;
  crashReports: boolean;
  remoteCrashReports: boolean;
}

interface OryonDesktopNotification {
  title: string;
  body: string;
  silent?: boolean;
}

interface OryonDesktopRestoreResult {
  ok: boolean;
  cancelled?: boolean;
  relaunching?: boolean;
  error?: string;
}

interface OryonDesktopApi {
  platform: string;
  getSettings(): Promise<OryonDesktopSettings>;
  setSettings(
    patch: Partial<OryonDesktopSettings>,
  ): Promise<OryonDesktopSettings>;
  notify(input: OryonDesktopNotification): Promise<boolean>;
  restoreBackup(name: string): Promise<OryonDesktopRestoreResult>;
  openDataDir(): Promise<string>;
  openLogs(): Promise<string>;
  relaunch(): Promise<void>;
}

interface Window {
  oryonDesktop?: OryonDesktopApi;
}
