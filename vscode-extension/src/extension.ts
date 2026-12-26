import * as vscode from 'vscode';
import {
  formatCountdown,
  formatDurationHuman,
  formatOvertime,
  formatRecapText,
  formatStatusBarText,
  formatStatusBarTooltip,
  renderProgressBar,
} from './format';
import {
  evaluateSession,
  getCrossedMilestones,
  MILESTONE_THRESHOLDS,
  selectActiveSession,
} from './pacing';
import { SPRINT_PRESETS } from './presets';
import { StateFileWatcher, StateStore } from './store';
import { MilestoneThreshold, SprintSnapshot, StatusBarUrgency, TimeboxSession } from './types';

const CMD_START = 'timebox.startSprint';
const CMD_STATUS = 'timebox.showStatus';
const CMD_WRAP_UP = 'timebox.wrapUp';
const CMD_CANCEL = 'timebox.cancelSprint';

const ACTIVE_TICK_MS = 1000;
const IDLE_POLL_MS = 5000;

interface ExtensionSettings {
  showPhaseNotifications: boolean;
  statusBarAlignment: vscode.StatusBarAlignment;
  maxLabelLength: number;
  stateFilePath: string;
}

function readSettings(): ExtensionSettings {
  const cfg = vscode.workspace.getConfiguration('timebox');
  const alignSetting = cfg.get<string>('statusBarAlignment', 'right');
  const statusBarAlignment =
    alignSetting === 'left' ? vscode.StatusBarAlignment.Left : vscode.StatusBarAlignment.Right;

  return {
    showPhaseNotifications: cfg.get<boolean>('showPhaseNotifications', true),
    statusBarAlignment,
    maxLabelLength: cfg.get<number>('maxLabelLength', 28),
    stateFilePath: cfg.get<string>('stateFilePath', ''),
  };
}

function applyUrgencyTheme(
  item: vscode.StatusBarItem,
  urgency: StatusBarUrgency | undefined,
): void {
  switch (urgency) {
    case 'hard_stop':
      item.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
      item.color = new vscode.ThemeColor('statusBarItem.errorForeground');
      break;
    case 'urgent':
      item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
      item.color = new vscode.ThemeColor('statusBarItem.warningForeground');
      break;
    case 'warm':
      item.backgroundColor = undefined;
      item.color = new vscode.ThemeColor('editorWarning.foreground');
      break;
    case 'calm':
    default:
      item.backgroundColor = undefined;
      item.color = undefined;
      break;
  }
}

class TimeboxController implements vscode.Disposable {
  private settings: ExtensionSettings;
  private store: StateStore;
  private watcher: StateFileWatcher;
  private statusBarItem: vscode.StatusBarItem;
  private activeTimer: NodeJS.Timeout | null = null;
  private idleTimer: NodeJS.Timeout | null = null;
  private cachedSession: TimeboxSession | undefined;
  private notifiedMilestones = new Map<string, Set<MilestoneThreshold>>();
  private observedSessions = new Set<string>();
  private disposed = false;

  constructor() {
    this.settings = readSettings();
    this.store = new StateStore(this.settings.stateFilePath);
    this.statusBarItem = this.createStatusBarItem(this.settings.statusBarAlignment);
    this.watcher = new StateFileWatcher(this.store.filePath, () => {
      this.reloadFromDisk();
    });
    this.watcher.start();
    this.reloadFromDisk();
    this.startIdlePoll();
  }

  private createStatusBarItem(alignment: vscode.StatusBarAlignment): vscode.StatusBarItem {
    const item = vscode.window.createStatusBarItem(alignment, 100);
    item.name = 'Timebox Sprint Timer';
    item.show();
    return item;
  }

  public onConfigChanged(): void {
    const prev = this.settings;
    const next = readSettings();
    this.settings = next;

    if (prev.statusBarAlignment !== next.statusBarAlignment) {
      this.statusBarItem.dispose();
      this.statusBarItem = this.createStatusBarItem(next.statusBarAlignment);
    }

    if (prev.stateFilePath !== next.stateFilePath) {
      this.watcher.dispose();
      this.store = new StateStore(next.stateFilePath);
      this.watcher = new StateFileWatcher(this.store.filePath, () => {
        this.reloadFromDisk();
      });
      this.watcher.start();
    }

    this.reloadFromDisk();
  }

  public reloadFromDisk(): void {
    if (this.disposed) {
      return;
    }
    this.watcher.ensureWatching();

    const now = new Date();
    const sessions = this.store.listSessions();
    this.cachedSession = selectActiveSession(sessions, now);

    if (this.cachedSession) {
      this.seedExistingSessionMilestones(this.cachedSession, now);
      this.startActiveTick();
    } else {
      this.stopActiveTick();
    }

    this.render(now);
  }

  /**
   * When observing a session for the first time (e.g. VS Code opened mid-sprint),
   * seed already-passed 70%/90% thresholds so we don't spam stale alerts on startup.
   */
  private seedExistingSessionMilestones(session: TimeboxSession, now: Date): void {
    if (this.observedSessions.has(session.session_id)) {
      return;
    }
    this.observedSessions.add(session.session_id);

    const snapshot = evaluateSession(session, now);
    const notified = this.getNotifiedSet(session.session_id);
    for (const threshold of MILESTONE_THRESHOLDS) {
      if (threshold < 100 && snapshot.percentElapsed >= threshold) {
        notified.add(threshold);
      }
      if (threshold === 100 && session.hard_stop_notified_at) {
        notified.add(100);
      }
    }
  }

  private getNotifiedSet(sessionId: string): Set<MilestoneThreshold> {
    let set = this.notifiedMilestones.get(sessionId);
    if (!set) {
      set = new Set<MilestoneThreshold>();
      this.notifiedMilestones.set(sessionId, set);
    }
    return set;
  }

  private startActiveTick(): void {
    if (this.activeTimer || this.disposed) {
      return;
    }
    this.activeTimer = setInterval(() => {
      this.render(new Date());
    }, ACTIVE_TICK_MS);
  }

  private stopActiveTick(): void {
    if (!this.activeTimer) {
      return;
    }
    clearInterval(this.activeTimer);
    this.activeTimer = null;
  }

  private startIdlePoll(): void {
    if (this.idleTimer || this.disposed) {
      return;
    }
    this.idleTimer = setInterval(() => {
      if (this.disposed) {
        return;
      }
      // Re-attach watcher if ~/.timebox was just created by CLI/MCP, and refresh state.
      this.watcher.ensureWatching();
      this.reloadFromDisk();
    }, IDLE_POLL_MS);
  }

  private render(now: Date): void {
    if (this.disposed) {
      return;
    }

    if (!this.cachedSession) {
      this.statusBarItem.text = formatStatusBarText(undefined, this.settings.maxLabelLength);
      this.statusBarItem.command = CMD_START;
      const idleTooltip = new vscode.MarkdownString(formatStatusBarTooltip(undefined));
      this.statusBarItem.tooltip = idleTooltip;
      applyUrgencyTheme(this.statusBarItem, undefined);
      return;
    }

    const snapshot = evaluateSession(this.cachedSession, now);
    this.statusBarItem.text = formatStatusBarText(snapshot, this.settings.maxLabelLength);
    this.statusBarItem.command = CMD_STATUS;
    const activeTooltip = new vscode.MarkdownString(formatStatusBarTooltip(snapshot));
    this.statusBarItem.tooltip = activeTooltip;
    applyUrgencyTheme(this.statusBarItem, snapshot.urgency);

    this.maybeNotifyMilestones(snapshot);
  }

  private maybeNotifyMilestones(snapshot: SprintSnapshot): void {
    if (!this.settings.showPhaseNotifications) {
      return;
    }

    const sessionId = snapshot.session.session_id;
    const notified = this.getNotifiedSet(sessionId);
    const crossed = getCrossedMilestones(snapshot.percentElapsed, notified);
    if (crossed.length === 0) {
      return;
    }

    for (const threshold of crossed) {
      notified.add(threshold);
    }

    // Notify for the highest milestone crossed in this tick.
    const highest = crossed[crossed.length - 1];
    const title = snapshot.session.title;

    if (highest === 100) {
      void vscode.window
        .showWarningMessage(
          `Timebox Hard Stop (100%): "${title}" time is up. Wrap up with a 3-bullet recap.`,
          'Wrap Up & Copy Recap',
          'Show Status',
        )
        .then((choice) => {
          if (choice === 'Wrap Up & Copy Recap') {
            void this.wrapUpSprint(true);
          } else if (choice === 'Show Status') {
            void this.showStatus();
          }
        });
    } else if (highest === 90) {
      void vscode.window.showWarningMessage(
        `Timebox Finalization (90%): ${formatCountdown(snapshot.remainingSeconds)} left on "${title}". Run Deadline Negotiation and prepare your Honest Completion recap.`,
      );
    } else if (highest === 70) {
      void vscode.window.showInformationMessage(
        `Timebox Wrap-Up (70%): ${formatCountdown(snapshot.remainingSeconds)} left on "${title}". Freeze scope and verify against your Definition of Done.`,
      );
    }
  }

  public async startSprint(): Promise<void> {
    const picked = await vscode.window.showQuickPick(
      SPRINT_PRESETS.map((preset) => ({
        label: preset.label,
        description: preset.description,
        detail: preset.detail,
        preset,
      })),
      {
        title: 'Timebox: Start Sprint',
        placeHolder: 'Choose a sprint preset or custom duration',
        matchOnDescription: true,
        matchOnDetail: true,
      },
    );

    if (!picked) {
      return;
    }

    let durationMinutes = picked.preset.durationMinutes;
    if (durationMinutes === null) {
      const durationRaw = await vscode.window.showInputBox({
        title: 'Timebox: Custom Sprint Duration',
        prompt: 'Enter sprint duration in minutes (1–1440)',
        value: '25',
        validateInput: (val) => {
          const num = Number(val.trim());
          if (!Number.isFinite(num) || num <= 0 || num > 1440) {
            return 'Enter a valid number of minutes between 1 and 1440.';
          }
          return undefined;
        },
      });
      if (!durationRaw) {
        return;
      }
      durationMinutes = Number(durationRaw.trim());
    }

    const titleRaw = await vscode.window.showInputBox({
      title: 'Timebox: Sprint Name',
      prompt: 'What are you shipping in this sprint?',
      value: picked.preset.defaultTitle ?? '',
      placeHolder: 'e.g. Fix auth race condition, Review PR #42, Refactor API',
      validateInput: (val) => (val.trim().length === 0 ? 'Sprint name cannot be empty.' : undefined),
    });

    if (!titleRaw) {
      return;
    }

    const goalRaw = await vscode.window.showInputBox({
      title: 'Timebox: Optional Goal',
      prompt: 'Concrete outcome before the hard stop (press Enter to skip)',
      placeHolder: 'e.g. All unit tests green and PR ready for review',
    });

    if (goalRaw === undefined) {
      return;
    }

    const session = this.store.startSession({
      title: titleRaw.trim(),
      durationMinutes,
      ...(goalRaw.trim() ? { goal: goalRaw.trim() } : {}),
    });

    // Mark as observed with zero notified milestones so 70/90/100 fire normally.
    this.observedSessions.add(session.session_id);
    this.notifiedMilestones.set(session.session_id, new Set<MilestoneThreshold>());

    this.reloadFromDisk();
    void vscode.window.showInformationMessage(
      `Timebox started: "${session.title}" (${session.duration_minutes}m).`,
    );
  }

  public async showStatus(): Promise<void> {
    this.reloadFromDisk();

    if (!this.cachedSession) {
      const choice = await vscode.window.showInformationMessage(
        'Timebox: No active sprint.',
        'Start Sprint',
      );
      if (choice === 'Start Sprint') {
        await this.startSprint();
      }
      return;
    }

    const snapshot = evaluateSession(this.cachedSession, new Date());
    const progress = renderProgressBar(snapshot.percentElapsed, 14);
    const timeSummary = snapshot.isOvertime
      ? `00:00 left (overtime ${formatOvertime(snapshot.overtimeSeconds)})`
      : `${formatCountdown(snapshot.remainingSeconds)} left • ${formatDurationHuman(snapshot.elapsedSeconds)} elapsed`;

    interface ActionItem extends vscode.QuickPickItem {
      action: 'wrapUp' | 'copyRecap' | 'startNew' | 'cancel';
    }

    const items: ActionItem[] = [
      {
        label: '$(check) Wrap Up / Hard Stop',
        description: 'Complete sprint & show recap',
        detail: `${progress} • ${snapshot.phaseLabel} (${snapshot.phaseBand}) — ${timeSummary}`,
        action: 'wrapUp',
      },
      {
        label: '$(clippy) Copy 3-Bullet Recap Template',
        description: 'Copy Done / Open / Next summary to clipboard',
        action: 'copyRecap',
      },
      {
        label: '$(play) Start New Sprint',
        description: 'Begin a new timebox session',
        action: 'startNew',
      },
      {
        label: '$(close) Cancel / Reset Sprint',
        description: 'Discard the active sprint and return to idle',
        action: 'cancel',
      },
    ];

    const selected = await vscode.window.showQuickPick(items, {
      title: `Timebox: ${snapshot.session.title}${snapshot.session.goal ? ` — ${snapshot.session.goal}` : ''}`,
      placeHolder: `${snapshot.phaseLabel} (${snapshot.phaseBand}) • ${timeSummary}`,
    });

    if (!selected) {
      return;
    }

    switch (selected.action) {
      case 'wrapUp':
        await this.wrapUpSprint(false);
        break;
      case 'copyRecap':
        await vscode.env.clipboard.writeText(formatRecapText(snapshot));
        void vscode.window.showInformationMessage('Timebox recap copied to clipboard.');
        break;
      case 'startNew':
        await this.startSprint();
        break;
      case 'cancel':
        await this.cancelSprint();
        break;
    }
  }

  public async wrapUpSprint(autoCopyRecap = false): Promise<void> {
    this.reloadFromDisk();

    if (!this.cachedSession) {
      void vscode.window.showInformationMessage('Timebox: No active sprint to wrap up.');
      return;
    }

    const now = new Date();
    const snapshot = evaluateSession(this.cachedSession, now);
    const recap = formatRecapText(snapshot);

    this.store.completeSession(this.cachedSession.session_id, now);
    this.notifiedMilestones.delete(this.cachedSession.session_id);
    this.reloadFromDisk();

    if (autoCopyRecap) {
      await vscode.env.clipboard.writeText(recap);
      void vscode.window.showInformationMessage(
        `Timebox wrapped up: "${snapshot.session.title}" (${formatDurationHuman(snapshot.elapsedSeconds)} elapsed). Recap copied to clipboard.`,
      );
      return;
    }

    const action = await vscode.window.showInformationMessage(
      `Timebox wrapped up: "${snapshot.session.title}" (${formatDurationHuman(snapshot.elapsedSeconds)} / ${snapshot.session.duration_minutes}m).`,
      'Copy Recap',
      'Start Next Sprint',
    );

    if (action === 'Copy Recap') {
      await vscode.env.clipboard.writeText(recap);
      void vscode.window.showInformationMessage('Timebox recap copied to clipboard.');
    } else if (action === 'Start Next Sprint') {
      await this.startSprint();
    }
  }

  public async cancelSprint(): Promise<void> {
    this.reloadFromDisk();

    if (!this.cachedSession) {
      void vscode.window.showInformationMessage('Timebox: No active sprint to cancel.');
      return;
    }

    const title = this.cachedSession.title;
    this.store.cancelSession(this.cachedSession.session_id);
    this.notifiedMilestones.delete(this.cachedSession.session_id);
    this.observedSessions.delete(this.cachedSession.session_id);
    this.reloadFromDisk();

    void vscode.window.showInformationMessage(`Timebox sprint cancelled: "${title}".`);
  }

  public dispose(): void {
    this.disposed = true;
    this.stopActiveTick();
    if (this.idleTimer) {
      clearInterval(this.idleTimer);
      this.idleTimer = null;
    }
    this.watcher.dispose();
    this.statusBarItem.dispose();
  }
}

let activeController: TimeboxController | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const controller = new TimeboxController();
  activeController = controller;

  context.subscriptions.push(
    controller,
    vscode.commands.registerCommand(CMD_START, () => controller.startSprint()),
    vscode.commands.registerCommand(CMD_STATUS, () => controller.showStatus()),
    vscode.commands.registerCommand(CMD_WRAP_UP, () => controller.wrapUpSprint(false)),
    vscode.commands.registerCommand(CMD_CANCEL, () => controller.cancelSprint()),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('timebox')) {
        controller.onConfigChanged();
      }
    }),
  );
}

export function deactivate(): void {
  activeController?.dispose();
  activeController = undefined;
}
