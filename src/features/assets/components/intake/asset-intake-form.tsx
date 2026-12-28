// src/features/assets/components/intake/asset-intake-form.tsx
// Ingreso de activos como en la caja (AGENTS.md §2.12, decisión 2026-12-28): los datos del modelo se llenan una vez
// y cada serial leído, con lector o cámara, es un equipo. Se registran todos o ninguno.
"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/forms/form-field";
import { useMarkCreated } from "@/components/forms/fresh-after-create";
import { PosScanner } from "@/components/scan/pos-scanner";
import { PosWorkspace } from "@/components/scan/pos-workspace";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/ui/option-select";
import { findAssetBySerial } from "../../actions/find-asset-by-serial";
import { registerAssetIntake } from "../../actions/register-asset-intake";
import type { AssetFormOptions } from "../../types";
import {
  addIntakeSerial,
  EMPTY_LOT,
  type IntakeLot,
  removeIntakeSerial,
  toIntakeInput,
} from "./asset-intake";
import { IntakeDone } from "./intake-done";
import { IntakeLotFields } from "./intake-lot-fields";
import { IntakeLotsPanel } from "./intake-lots-panel";

const newLot = (): IntakeLot => ({ ...EMPTY_LOT, key: crypto.randomUUID() });

export function AssetIntakeForm({ options }: { options: AssetFormOptions }) {
  const markCreated = useMarkCreated();
  const [cityId, setCityId] = useState(options.cities[0]?.id ?? "");
  const [lots, setLots] = useState(() => [newLot()]);
  const [activeKey, setActiveKey] = useState(lots[0].key);
  const [taken, setTaken] = useState<Record<string, string>>({});
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<
    { tag: string; serial: string }[] | null
  >(null);
  const active = lots.find((l) => l.key === activeKey) ?? lots[0];
  const serials = lots.flatMap((l) => l.serials);
  const isBlocked = serials.some((s) => taken[s]);

  function scan(text: string) {
    const result = addIntakeSerial(lots, active.key, text);
    if (!result.ok) return result;
    setLots(result.lots);
    void checkTaken(result.serial);
    return { ok: true, message: result.message };
  }

  // POR QUÉ: avisa al momento, con la caja en la mano; si falla la consulta, el registro lo valida igual.
  async function checkTaken(serial: string) {
    const found = await findAssetBySerial(serial).catch(() => null);
    const tag = found?.ok ? found.data?.tag : null;
    if (tag) setTaken((t) => ({ ...t, [serial]: tag }));
  }

  function addLot() {
    const lot = newLot();
    setLots([...lots, lot]);
    setActiveKey(lot.key);
  }

  async function submit() {
    setIsPending(true);
    setError(null);
    const result = await registerAssetIntake(toIntakeInput(cityId, lots));
    setIsPending(false);
    if (!result.ok) return setError(result.error.message);
    markCreated();
    setCreated(result.data.created);
  }

  function restart() {
    const lot = newLot();
    setLots([lot]);
    setActiveKey(lot.key);
    setTaken({});
    setCreated(null);
  }

  if (created) return <IntakeDone created={created} onRestart={restart} />;
  const count = serials.length === 1 ? "1 equipo" : `${serials.length} equipos`;
  return (
    <PosWorkspace
      title="Ingreso"
      summary={count}
      products={
        <>
          <FormField label="Ciudad del almacén" required htmlFor="intake-city">
            <OptionSelect
              id="intake-city"
              value={cityId || null}
              options={options.cities}
              onValueChange={(v) => setCityId(v ?? "")}
            />
          </FormField>
          <IntakeLotFields
            key={active.key}
            lot={active}
            options={options}
            onChange={(patch) =>
              setLots(
                lots.map((l) =>
                  l.key === active.key ? { ...l, ...patch } : l,
                ),
              )
            }
          />
          <PosScanner
            onScan={scan}
            label="Escanear el serial"
            placeholder="Escanea el serial de cada equipo"
          />
        </>
      }
      panel={
        <>
          <IntakeLotsPanel
            lots={lots}
            activeKey={active.key}
            options={options}
            taken={taken}
            onActivate={setActiveKey}
            onAddLot={addLot}
            onRemoveSerial={(s) => setLots(removeIntakeSerial(lots, s))}
          />
          {isBlocked && (
            <p className="text-sm text-destructive" role="alert">
              Quita los seriales que ya están registrados.
            </p>
          )}
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <Button
            type="button"
            className="h-14 text-base"
            disabled={isPending || serials.length === 0 || isBlocked}
            onClick={submit}
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Registrar {count}
          </Button>
        </>
      }
    />
  );
}
