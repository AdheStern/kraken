// src/features/admin/components/customer-tabs.tsx
// Pestañas de la ficha del cliente bajo sus datos: contactos, sucursales, SLA y, a quien lista CV, equipos y licencias,
// con la barra animada de los demás módulos (decisión 2026-11-07). Recibe cada panel ya armado; ?pestana= abre una.
"use client";

import { type ReactNode, useState } from "react";
import { GooeyNav } from "@/components/ui/gooey-nav";
import { Tabs, TabsContent } from "@/components/ui/tabs";

type Props = {
  initial: string;
  branches: ReactNode;
  contacts: ReactNode;
  sla: ReactNode;
  counts: { branches: number; contacts: number };
  equipment?: { panel: ReactNode; count: number };
};

export function CustomerTabs({
  initial,
  branches,
  contacts,
  sla,
  counts,
  equipment,
}: Props) {
  const [tab, setTab] = useState(initial);
  return (
    <Tabs
      value={tab}
      onValueChange={(value) => setTab(String(value))}
      className="gap-4"
    >
      <GooeyNav
        mode="tabs"
        label="Pestañas del cliente"
        active={tab}
        items={[
          {
            key: "contactos",
            label: <Label text="Contactos" count={counts.contacts} />,
          },
          {
            key: "sucursales",
            label: <Label text="Sucursales" count={counts.branches} />,
          },
          { key: "sla", label: "SLA" },
          ...(equipment
            ? [
                {
                  key: "equipos",
                  label: (
                    <Label text="Equipos y licencias" count={equipment.count} />
                  ),
                },
              ]
            : []),
        ]}
      />
      <TabsContent value="contactos">{contacts}</TabsContent>
      <TabsContent value="sucursales">{branches}</TabsContent>
      <TabsContent value="sla">{sla}</TabsContent>
      {equipment && (
        <TabsContent value="equipos">{equipment.panel}</TabsContent>
      )}
    </Tabs>
  );
}

function Label({ text, count }: { text: string; count: number }) {
  return (
    <>
      {text} <span className="text-xs tabular-nums opacity-70">{count}</span>
    </>
  );
}
