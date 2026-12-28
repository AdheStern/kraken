// src/features/admin/components/use-contact-form.ts
// Estado del formulario del puesto de contacto: textos, vínculos y las listas de correos y teléfonos, con lo que se
// envía al guardar y el reinicio para agregar otro.
"use client";

import { useState } from "react";
import { fromContactPointDrafts } from "../contact-point-drafts";
import type { CustomerContactView } from "../types";
import { contactFormDefaults } from "./contact-form-defaults";
import type { ContactForm } from "./use-contact-save";

export function useContactForm(contact?: CustomerContactView) {
  const defaults = contactFormDefaults(contact);
  const [text, setText] = useState(defaults.text);
  const [links, setLinks] = useState(defaults.links);
  const [emails, setEmails] = useState(defaults.emails);
  const [phones, setPhones] = useState(defaults.phones);
  const form: ContactForm = {
    ...text,
    ...links,
    emails: fromContactPointDrafts(emails),
    phones: fromContactPointDrafts(phones),
  };

  function reset() {
    setText(defaults.text);
    setLinks(defaults.links);
    setEmails(defaults.emails);
    setPhones(defaults.phones);
  }

  return {
    text,
    setText,
    links,
    setLinks,
    emails,
    setEmails,
    phones,
    setPhones,
    form,
    reset,
  };
}
