"use client";
import { api } from "@/lib/api";
import { NOME_DA_REDE } from "@/lib/limites";
import { useEffect, useState } from "react";
import type { Empurrado, HorariosBuffer as THorarios, Rede } from "@/lib/tipos";
import { useCarga } from "@/components/comum";

const NINGUEM: Empurrado[] = [];

/**
 * Os horários do Buffer dos canais do post: «Próximo espaço livre» (o primeiro horário sem nada na fila, como o
 * «Adicionar à fila» do Buffer) e «Primeiro da fila» (à frente dos outros posts do cliente, que passam cada um
 * para a hora do seguinte: `empurra`). Só servem para escolher a hora: quem envia continua a ser o BOSS, à hora marcada. `activo` falso não pede nada.
 */
export function useHorariosBuffer(post: string, activo: boolean) {
  const { dados, erro, recarregar } = useCarga<THorarios | null>(() => (activo ? api.horariosBuffer(post) : Promise.resolve(null)), [post, activo]);
  const rede = (r: string) => NOME_DA_REDE[r as Rede] ?? r;
  const pausados = dados?.canais.filter((c) => c.pausado).map((c) => rede(c.rede)) ?? [];
  let aviso: string | null = null;
  if (erro) aviso = "Não foi possível ler os horários do Buffer agora.";
  else if (dados?.erro) aviso = `O Buffer respondeu com erro: ${dados.erro}`;
  else if (dados && dados.canais.length === 0) aviso = "As redes deste post não estão no Buffer.";
  else if (dados && !dados.livre && !dados.proximo) {
    aviso = pausados.length === dados.canais.length ? "A fila do Buffer está em pausa." : "Sem horários no Buffer nos próximos 14 dias.";
  } else if (pausados.length > 0) aviso = `Em pausa no Buffer: ${pausados.join(", ")}.`;
  // Com a página aberta, um horário pode passar: de minuto a minuto o ecrã revê-se e, se um horário estiver a menos
  // de 2 minutos, pede os horários outra vez (assim nunca se agenda para uma hora que já passou).
  const [, setTique] = useState(0);
  useEffect(() => {
    if (!activo) return;
    const t = setInterval(() => {
      setTique((n) => n + 1);
      const perto = [dados?.livre?.quando, dados?.proximo?.quando].some((q) => q && new Date(q).getTime() < Date.now() + 2 * 60_000);
      if (perto) void recarregar();
    }, 60_000);
    return () => clearInterval(t);
  }, [activo, dados, recarregar]);
  return {
    recarregar,
    livre: dados?.livre?.quando ?? null,
    fila: dados?.proximo?.quando ?? null,
    empurra: dados?.empurra ?? NINGUEM,
    carregando: activo && !dados && !erro,
    aviso,
  };
}
