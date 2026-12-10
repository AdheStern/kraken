// src/components/activity-heatmap/ranking-avatar-stack.tsx
// Las iniciales de los primeros del ranking, superpuestas, para el panel plegado del calendario de actividad.
import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar";
import type { RankingEntry } from "./types";

const STACKED = 3;

export function RankingAvatarStack({
  entries,
}: {
  entries: readonly RankingEntry[];
}) {
  return (
    <AvatarGroup aria-hidden="true">
      {entries.slice(0, STACKED).map((entry) => (
        <Avatar key={entry.id} size="sm">
          <AvatarFallback className="bg-primary/15 text-primary">
            {toInitials(entry.name)}
          </AvatarFallback>
        </Avatar>
      ))}
    </AvatarGroup>
  );
}

function toInitials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /\p{L}|\d/u.test(w));
  return words
    .slice(0, 2)
    .map((w) => w.match(/[\p{L}\d]/u)?.[0]?.toUpperCase() ?? "")
    .join("");
}
