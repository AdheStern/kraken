// src/worker/job-registry.ts
// Registro de jobs del worker (patrón Registry, AGENTS.md §9): agregar un job no toca el motor que los corre.
import { approvalsReminderJob } from "./handlers/approvals-reminder";
import { assetsSyncDevicesJob } from "./handlers/assets-sync-devices";
import { assetsWarrantyNotifyJob } from "./handlers/assets-warranty-notify";
import { bagsCheckThresholdsJob } from "./handlers/bags-check-thresholds";
import { bagsExpireJob } from "./handlers/bags-expire";
import { fxFetchOfficialJob } from "./handlers/fx-fetch-official";
import { mailDispatchJob } from "./handlers/mail-dispatch";
import { pushDispatchJob } from "./handlers/push-dispatch";
import { renewalsNotifyJob } from "./handlers/renewals-notify";
import { securityWatchJob } from "./handlers/security-watch";
import { slaEvaluateJob } from "./handlers/sla-evaluate";
import { ticketsConformityOverdueJob } from "./handlers/tickets-conformity-overdue";
import { timersStaleJob } from "./handlers/timers-stale";

export type JobDefinition = {
  name: string;
  // Cron en America/La_Paz; sin cron, el job solo corre cuando alguien lo encola.
  cron?: string;
  run: () => Promise<unknown>;
};

export const JOBS: readonly JobDefinition[] = [
  bagsExpireJob,
  mailDispatchJob,
  fxFetchOfficialJob,
  timersStaleJob,
  slaEvaluateJob,
  bagsCheckThresholdsJob,
  securityWatchJob,
  approvalsReminderJob,
  renewalsNotifyJob,
  assetsSyncDevicesJob,
  assetsWarrantyNotifyJob,
  ticketsConformityOverdueJob,
  pushDispatchJob,
];
