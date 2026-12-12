// src/features/sla/components/customer-sla-report-form.tsx
// «Informe mensual» de la pestaña SLA del cliente: elige el mes y descarga su Excel con los tickets resueltos y su
// cumplimiento, para la reunión con el cliente (AGENTS.md §2.7, decisión 2026-12-12).
import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = { customerId: string; defaultMonth: string };

export function CustomerSlaReportForm({ customerId, defaultMonth }: Props) {
  return (
    <form
      method="get"
      action={`/api/customers/${customerId}/sla-report.xlsx`}
      className="kr-solid flex flex-wrap items-end gap-3 rounded-xl p-4"
    >
      <div className="grid flex-1 gap-1">
        <label htmlFor="sla-informe-mes" className="text-sm font-medium">
          Informe mensual
        </label>
        <p className="text-xs text-muted-foreground">
          Los tickets resueltos en el mes con su primera respuesta, su
          resolución, el motivo de cada incumplimiento y el tiempo en espera del
          cliente. Sin montos.
        </p>
      </div>
      <Input
        id="sla-informe-mes"
        type="month"
        name="mes"
        required
        defaultValue={defaultMonth}
        max={defaultMonth}
        className="w-44"
      />
      <Button type="submit" variant="outline">
        <DownloadIcon aria-hidden="true" />
        Excel
      </Button>
    </form>
  );
}
