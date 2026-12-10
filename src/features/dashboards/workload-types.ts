// src/features/dashboards/workload-types.ts
// Tipos de presentación de las atenciones (del ingeniero y del equipo) y del calendario de la semana (AGENTS.md
// §6, decisión 2026-12-10). Solo conteos, minutos y tickets visibles: nunca montos (regla 12).
import type { ActivityDay } from "@/domain/dashboards/activity-calendar";
import type { RankedItem } from "@/domain/dashboards/daily-activity";

export type AttentionActivity = {
  weeks: ActivityDay[][];
  totalAttentions: number;
  totalMinutes: number;
  activeDays: number;
  busiestDay: { date: string; attentions: number; minutes: number } | null;
  topCustomers: RankedItem[];
};

// null: un ticket que el usuario no ve; se cuenta en la carga sin número, título ni enlace (regla 7).
export type WeekTicketChip = {
  key: string;
  ticket: { id: string; number: number; title: string } | null;
};

export type WeeklyLoadRow = {
  userId: string;
  name: string;
  days: { date: string; minutes: number; tickets: WeekTicketChip[] }[];
  weekMinutes: number;
  openOwnedTickets: number;
  openSubtasks: number;
};

export type WeeklyLoad = {
  weekStart: string;
  today: string;
  days: string[];
  previousWeek: string;
  nextWeek: string | null;
  rows: WeeklyLoadRow[];
};
