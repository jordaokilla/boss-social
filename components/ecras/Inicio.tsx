"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSessao } from "@/lib/sessao";
import { Carregar } from "@/components/Moldura";

/** A raiz leva cada pessoa ao seu ecrã: o dia da agência, a configuração ou a entrada. */
export function Inicio() {
  const { estado } = useSessao();
  const router = useRouter();
  const destino =
    estado.fase === "sem_sessao" ? "/entrar"
    : estado.fase === "pronto" ? (!estado.eu.activo && estado.eu.gere_empresa ? "/configurar" : "/hoje")
    : estado.fase === "erro" || estado.fase === "codigo" || estado.fase === "activar_factor" ? "/hoje"
    : null;
  useEffect(() => {
    if (destino) router.replace(destino);
  }, [destino, router]);
  return <Carregar />;
}
