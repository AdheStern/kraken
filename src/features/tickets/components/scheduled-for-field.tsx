// src/features/tickets/components/scheduled-for-field.tsx
// Fecha y hora de La Paz de un ticket programado, como "yyyy-MM-ddTHH:mm" o null si ambas están vacías
// (AGENTS.md §2.6). A medio llenar entrega un valor que su schema rechaza.
"use client";

import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { toBusinessDate } from "@/domain/calendar/business-date";

type Props = {
  id: string;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  invalid?: boolean;
};

export function ScheduledForField({ id, value, onChange, invalid }: Props) {
  const [date = "", time = ""] = (value ?? "").split("T");
  const change = (nextDate: string, nextTime: string) =>
    onChange(nextDate || nextTime ? `${nextDate}T${nextTime}` : null);
  return (
    <div className="grid grid-cols-[1fr_7rem] gap-2">
      <DatePicker
        id={id}
        value={date}
        onChange={(next) => change(next, time)}
        min={toBusinessDate(new Date())}
        clearable
        aria-invalid={invalid}
      />
      <Input
        id={`${id}-time`}
        type="time"
        step={60}
        aria-label="Hora programada"
        aria-invalid={invalid}
        value={time}
        onChange={(e) => change(date, e.target.value)}
        className="h-9 tabular-nums"
      />
    </div>
  );
}
