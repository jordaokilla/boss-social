"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { PROGRESSIER } from "@/lib/config";

/**
 * O script do Progressier (notificações e «instalar a aplicação») é só para a equipa da agência: a página do cliente (/a) não o carrega.
 */
export function ProgressierScript() {
  const caminho = usePathname();
  if (!PROGRESSIER || caminho === "/a") return null;
  return <Script src={PROGRESSIER.script} strategy="afterInteractive" />;
}
