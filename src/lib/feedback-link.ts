import { isStandalone } from "@/lib/pwa/install";

/** Número de WhatsApp con código de país; solo dígitos, como lo pide wa.me. */
const PHONE = (process.env.NEXT_PUBLIC_FEEDBACK_WHATSAPP ?? "").replace(/\D/g, "");

/** Sin número configurado no se ofrece enviar comentarios. */
export const feedbackEnabled = PHONE.length >= 8;

function deviceName(userAgent: string): string {
  if (/iphone|ipad|ipod/i.test(userAgent)) return "iPhone o iPad";
  if (/android/i.test(userAgent)) return "Android";
  return "Computadora";
}

/** Enlace a WhatsApp con el mensaje empezado. Solo en cliente. */
export function feedbackUrl(): string {
  const details = [
    `Prime ${process.env.NEXT_PUBLIC_APP_VERSION}`,
    deviceName(navigator.userAgent),
    isStandalone() ? "app instalada" : "navegador",
  ].join(" · ");
  const text = `Hola, estoy usando Prime y quería contarte esto:\n\n\n(${details})`;
  return `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
}
