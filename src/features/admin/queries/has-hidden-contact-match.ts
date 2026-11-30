// src/features/admin/queries/has-hidden-contact-match.ts
// ¿El contacto que se va a crear ya existe fuera de lo que ve quien lo crea? Solo responde sí o no (decisión
// 2026-11-30): el aviso anónimo evita duplicar la persona sin mostrar su nombre ni su cliente.
// REGLA: busca lo que scopeContactQuery deja fuera (regla 7) y no devuelve datos del contacto.
import { findContactMatches } from "@/domain/customers/contact-matching";
import {
  normalizeEmail,
  normalizePhone,
} from "@/domain/customers/contact-normalize";
import { canManageContacts } from "@/server/authz/contact-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeContactQuery } from "@/server/authz/scope-contact-query";
import { prisma } from "@/server/db";
import { contactIdsByPhone } from "./contact-ids-by-phone";

const TAKE = 20;

export async function hasHiddenContactMatch(
  user: SessionUser,
  input: { email: string | null; phone: string | null },
): Promise<boolean> {
  if (canManageContacts(user)) return false;
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  const or = [
    ...(email
      ? [{ email: { equals: email, mode: "insensitive" as const } }]
      : []),
    ...(phone ? [{ id: { in: await contactIdsByPhone(phone) } }] : []),
  ];
  if (or.length === 0) return false;
  const rows = await prisma.customerContact.findMany({
    where: { AND: [{ OR: or }, { NOT: scopeContactQuery(user) }] },
    take: TAKE,
    select: { id: true, personId: true, name: true, email: true, phone: true },
  });
  // POR QUÉ: sin nombre, solo cuentan el correo o el teléfono exactos; un nombre parecido revelaría quién existe.
  const candidates = rows.map((r) => ({
    contactId: r.id,
    personId: r.personId,
    name: r.name,
    email: r.email,
    phone: r.phone,
    company: { kind: "CLIENTE" as const, id: "", name: "" },
    position: null,
    isActive: true,
  }));
  return findContactMatches({ name: "", email, phone }, candidates).length > 0;
}
