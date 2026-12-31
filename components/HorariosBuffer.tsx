"use client";
import { api } from "@/lib/api";
import { NOME_DA_REDE } from "@/lib/limites";
import type { HorariosBuffer as THorarios, Rede } from "@/lib/tipos";
import { useCarga } from "@/components/comum";

/**
 * Os horários do Buffer dos canais do post: «Próximo espaço livre» (o primeiro horário sem nada na fila, como o
 * «Adicionar à fila» do Buffer) e «Primeiro da fila» (o primeiro horário que vem, como o «Partilhar a seguir»).
 * Só servem para escolher a hora: quem envia continua a ser o BOSS, à hora marcada. `activo` falso não pede nada.
 */
export function useHorariosBuffer(post: string, activo: boolean) {
  const { dados, erro } = useCarga<THorarios | null>(() => (activo ? api.horariosBuffer(post) : Promise.resolve(null)), [post, activo]);
  const rede = (r: string) => NOME_DA_REDE[r as Rede] ?? r;
  const pausados = dados?.canais.filter((c) => c.pausado).map((c) => rede(c.rede)) ?? [];
  let aviso: string | null = null;
  if (erro) aviso = "Não foi possível ler os horários do Buffer agora.";
  else if (dados?.erro) aviso = `O Buffer respondeu com erro: ${dados.erro}`;
  else if (dados && dados.canais.length === 0) aviso = "As redes deste post não estão no Buffer.";
  else if (dados && !dados.livre && !dados.proximo) {
    aviso = pausados.length === dados.canais.length ? "A fila do Buffer está em pausa." : "Sem horários no Buffer nos próximos 14 dias.";
  } else if (pausados.length > 0) aviso = `Em pausa no Buffer: ${pausados.join(", ")}.`;
  return {
    livre: dados?.livre?.quando ?? null,
    fila: dados?.proximo?.quando ?? null,
    carregando: activo && !dados && !erro,
    aviso,
  };
}
