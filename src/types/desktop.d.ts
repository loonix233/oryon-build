interface OryonDesktopSettings {
  launchAtLogin: boolean;
  closeToTray: boolean;
  nativeNotifications: boolean;
  autoLogin: boolean;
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

interface OryonDesktopUpdateState {
  status:
    | "idle"
    | "checking"
    | "available"
    | "downloading"
    | "ready"
    | "current"
    | "error"
    | "unsupported";
  currentVersion: string;
  latestVersion: string | null;
  percent: number | null;
  error: string | null;
  checkedAt: number | null;
}

interface OryonDesktopUpdatesApi {
  getState(): Promise<OryonDesktopUpdateState>;
  check(): Promise<OryonDesktopUpdateState>;
  install(): Promise<boolean>;
  onStatus(
    callback: (state: OryonDesktopUpdateState) => void,
  ): () => void;
}

interface OryonDesktopMt5Status {
  installed: boolean;
  path: string;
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
  updates: OryonDesktopUpdatesApi;
  mt5?: {
    status(): Promise<OryonDesktopMt5Status>;
  };
}

interface Window {
  oryonDesktop?: OryonDesktopApi;
}
