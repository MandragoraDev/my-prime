"use client";

import { useEffect } from "react";
import { ensureSeeded } from "@/lib/db/seed";

/**
 * Inicializa IndexedDB al arrancar: siembra el catálogo base y pide al navegador
 * almacenamiento persistente para que no borre datos aún no sincronizados.
 */
export function DbBootstrap() {
  useEffect(() => {
    ensureSeeded().catch((error: unknown) => {
      console.error("[db] No se pudo inicializar IndexedDB", error);
    });

    const storage = navigator.storage;
    if (storage?.persist) {
      void storage.persisted().then((persisted) => (persisted ? true : storage.persist()));
    }
  }, []);

  return null;
}
