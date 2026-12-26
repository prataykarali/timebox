import { NotificationOptions, sendLocalNotification } from './notifications.js';
import { StateStore } from './store.js';

export interface SchedulerTickSummary {
  checkinsFired: number;
  timeboxesNotified: number;
}

/**
 * Lightweight local background scheduler that checks file-backed state for due
 * check-ins and completed timeboxes, firing local desktop/terminal notifications.
 */
export class LocalScheduler {
  private timer: NodeJS.Timeout | null = null;
  private isTicking = false;

  constructor(
    private readonly store: StateStore,
    private readonly notificationOptions: NotificationOptions = {},
    private readonly intervalMs = 5000,
  ) {}

  public start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, this.intervalMs);
    this.timer.unref();
  }

  public stop(): void {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  public async tick(now: Date = new Date()): Promise<SchedulerTickSummary> {
    if (this.isTicking) {
      return { checkinsFired: 0, timeboxesNotified: 0 };
    }
    this.isTicking = true;
    try {
      const nowMs = now.getTime();
      const state = this.store.load();
      let dirty = false;
      let checkinsFired = 0;
      let timeboxesNotified = 0;

      for (const checkin of Object.values(state.checkins)) {
        if (checkin.status !== 'scheduled') continue;
        const triggerMs = Date.parse(checkin.trigger_at);
        if (Number.isNaN(triggerMs) || triggerMs > nowMs) continue;

        const delivery = await sendLocalNotification(
          {
            title: 'Timebox Check-In',
            body: checkin.message,
            channel: checkin.channel,
            deepLink: checkin.deep_link,
          },
          this.notificationOptions,
        );

        checkin.status = delivery.delivered ? 'sent' : 'failed';
        checkin.sent_at = now.toISOString();
        if (delivery.error && !delivery.delivered) {
          checkin.error = delivery.error;
        }
        checkinsFired += 1;
        dirty = true;
      }

      for (const session of Object.values(state.sessions)) {
        if (session.hard_stop_notified_at || session.paused || session.finished) continue;
        const endsMs = Date.parse(session.ends_at);
        if (Number.isNaN(endsMs) || endsMs > nowMs) continue;

        await sendLocalNotification(
          {
            title: `Timebox Hard Stop: ${session.title}`,
            body: `Your ${session.duration_minutes}m timebox is complete. Wrap up with a 3-bullet recap.`,
            channel: 'desktop',
          },
          this.notificationOptions,
        );

        session.hard_stop_notified_at = now.toISOString();
        timeboxesNotified += 1;
        dirty = true;
      }

      if (dirty) {
        this.store.save(state);
      }

      return { checkinsFired, timeboxesNotified };
    } finally {
      this.isTicking = false;
    }
  }
}
