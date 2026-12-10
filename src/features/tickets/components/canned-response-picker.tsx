// src/features/tickets/components/canned-response-picker.tsx
// Menú «Respuesta predefinida» del comentario: entrega el texto ya completado por el servidor y su visibilidad por
// defecto; quien comenta lo edita antes de enviar (AGENTS.md §2.6, decisión 2026-12-10).
"use client";

import { MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CannedResponseOption } from "../queries/list-ticket-canned-responses";

type Props = {
  options: CannedResponseOption[];
  onPick: (option: CannedResponseOption) => void;
};

export function CannedResponsePicker({ options, onPick }: Props) {
  if (options.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
          />
        }
      >
        <MessageSquareText aria-hidden="true" />
        Respuesta predefinida
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-[min(24rem,calc(100vw-2rem))]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            Reemplaza el texto del comentario; puedes editarlo antes de enviar.
          </DropdownMenuLabel>
          {options.map((option) => (
            <DropdownMenuItem
              key={option.id}
              onClick={() => onPick(option)}
              className="items-start py-2"
            >
              <span className="grid min-w-0 gap-0.5">
                <span className="font-medium">
                  {option.name}
                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                    {option.areaCode} ·{" "}
                    {option.isPublic ? "al cliente" : "interna"}
                  </span>
                </span>
                <span className="line-clamp-2 text-xs text-muted-foreground">
                  {option.text}
                </span>
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
