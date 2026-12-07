// src/features/sales-control/actions/update-cv-header.ts
// Guarda la cabecera de una versión y vuelve a congelar el snapshot del cliente (§2.1). En el borrador la edita su
// comercial con los TC; en cualquier estado, gerentes y Administración (§2.3, decisión 2026-11-03), y Administración
// ajusta además el TC con su marca de quién y cuándo (decisión 2026-12-02).
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import {
  canAdjustCvFx,
  canEditCvDraftContent,
  canEditCvHeaderAnyState,
} from "@/server/authz/cv-permissions";
import { prisma, runInTransaction } from "@/server/db";
import { adjustCvFx } from "@/server/sales-control/adjust-cv-fx";
import { lockVersion } from "@/server/sales-control/approvers";
import { loadCvAccess } from "@/server/sales-control/cv-access";
import { saveCvHeader } from "@/server/sales-control/save-cv-header";
import { getSessionUser } from "@/server/session";
import { toCustomerSnapshot } from "../customer-snapshot";
import {
  type CvHeaderInput,
  cvHeaderSchema,
  toHeaderContacts,
} from "../schemas/cv-header-schema";

const orNull = (value: string) => (value === "" ? null : value);
const dateOrNull = (value: string) => (value === "" ? null : new Date(value));

export async function updateCvHeader(
  input: CvHeaderInput,
): Promise<ActionResult<null>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  const parsed = cvHeaderSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const data = parsed.data;
  const version = await prisma.cvVersion.findUnique({
    where: { id: data.versionId },
    select: { cvId: true, cv: { select: { customer: true } } },
  });
  if (!version) return actionError("NOT_FOUND", "El CV ya no existe.");
  const access = await loadCvAccess(version.cvId, data.versionId);
  if (!access) return actionError("NOT_FOUND", "El CV ya no existe.");

  try {
    return await runInTransaction(async (tx) => {
      await lockVersion(tx, data.versionId);
      const current = await tx.cvVersion.findUniqueOrThrow({
        where: { id: data.versionId },
        select: { status: true, costFxRate: true, saleFxRate: true },
      });
      const isDraft = current.status === "BORRADOR";
      const canAdjustFx = current.status !== "ANULADA" && canAdjustCvFx(user);
      const fullDraft =
        isDraft && canEditCvDraftContent(user, access) && !canAdjustFx;
      if (!fullDraft && !canEditCvHeaderAnyState(user, access))
        return actionError(
          isDraft ? "FORBIDDEN" : "INVALID_STATE",
          isDraft
            ? "Solo el comercial del CV, sus gerentes o Administración pueden editarlo."
            : "Solo el borrador se edita. Para cambiarlo, crea una versión nueva.",
        );
      // REGLA: el TC lo cambia quien edita el borrador completo o, con su marca, Administración (§2.3).
      const fxChanged =
        !current.costFxRate.equals(data.costFxRate) ||
        !current.saleFxRate.equals(data.saleFxRate);
      if (fxChanged && !fullDraft && !canAdjustFx)
        return actionError(
          "VALIDATION",
          "El TC de costo y el de venta los cambia el comercial en el borrador o Administración.",
        );
      const endCustomer = data.endCustomerId
        ? await tx.customer.findUnique({ where: { id: data.endCustomerId } })
        : null;
      await saveCvHeader(tx, {
        versionId: data.versionId,
        cvId: version.cvId,
        isDraft,
        people: {
          sellerIds: data.sellerIds,
          presalesIds: data.presalesIds,
          postsalesIds: data.postsalesIds,
        },
        fx: fullDraft
          ? { costFxRate: data.costFxRate, saleFxRate: data.saleFxRate }
          : null,
        actorId: user.id,
        header: {
          title: data.title,
          issuedOn: new Date(data.issuedOn),
          mainTechnologyId: data.mainTechnologyId,
          serviceTypeId: data.serviceTypeId,
          isNewTechnology: data.isNewTechnology,
          endCustomerId: endCustomer?.id ?? null,
          customerSnapshot: toCustomerSnapshot({
            customer: version.cv.customer,
            endCustomer,
            ...toHeaderContacts(data),
          }),
          customerPoNumber: orNull(data.customerPoNumber),
          customerPoDate: dateOrNull(data.customerPoDate),
          paymentTerms: orNull(data.paymentTerms),
          isForeignPayment: data.isForeignPayment,
          deliveryOn: dateOrNull(data.deliveryOn),
          notes: orNull(data.notes),
        },
      });
      if (fxChanged && canAdjustFx)
        await adjustCvFx(tx, {
          versionId: data.versionId,
          cvId: version.cvId,
          costFxRate: data.costFxRate,
          saleFxRate: data.saleFxRate,
          actorId: user.id,
        });
      return actionOk(null);
    });
  } catch (error) {
    return toActionError(error, "updateCvHeader");
  }
}
