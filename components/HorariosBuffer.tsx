"use client";
import { api } from "@/lib/api";
import { paraCampoData, quando } from "@/lib/formato";
import { NOME_DA_REDE } from "@/lib/limites";
import type { HorariosBuffer as THorarios, Rede } from "@/lib/tipos";
import { useCarga } from "@/components/comum";

/** Um horário do Buffer para a data do post, já no formato do campo «datetime-local». */
export interface OpcaoBuffer { rotulo: string; valor: string; rede: string }

/**
 * Os horários do Buffer para a data do post: «Próximo espaço livre» (o primeiro horário do canal sem nada na fila,
 * como o «Adicionar à fila» do Buffer) e «Próximo horário» (o primeiro que vem, como o «Partilhar a seguir»).
 * Só preenchem a data: quem envia continua a ser o BOSS, à hora marcada. `activo` falso não pede nada ao servidor.
 */
export function useHorariosBuffer(post: string, activo: boolean) {
  const { dados, erro } = useCarga<THorarios | null>(() => (activo ? api.horariosBuffer(post) : Promise.resolve(null)), [post, activo]);
  const multi = !!dados && dados.canais.length > 1;
  const rede = (r: string) => NOME_DA_REDE[r as Rede] ?? r;
  const opcoes: OpcaoBuffer[] = [];
  const juntar = (rotulo: string, p: THorarios["livre"]) => {
    if (!p) return;
    const valor = paraCampoData(p.quando);
    if (opcoes.some((o) => o.valor === valor)) return;
    opcoes.push({ rotulo: `${rotulo} · ${quando(p.quando)}${multi ? ` (${rede(p.rede)})` : ""}`, valor, rede: p.rede });
  };
  juntar("Próximo espaço livre", dados?.livre ?? null);
  juntar("Próximo horário", dados?.proximo ?? null);
  const pausados = dados?.canais.filter((c) => c.pausado).map((c) => rede(c.rede)) ?? [];
  let aviso: string | null = null;
  if (erro) aviso = "Não foi possível ler os horários do Buffer agora.";
  else if (dados?.erro) aviso = `O Buffer respondeu com erro: ${dados.erro}`;
  else if (dados && dados.canais.length === 0) aviso = "As redes deste post não estão no Buffer, por isso não há horários do Buffer.";
  else if (dados && dados.canais.length > 0 && opcoes.length === 0) {
    aviso = pausados.length === dados.canais.length ? "A fila do Buffer está em pausa." : "Sem horários no Buffer nos próximos 14 dias.";
  } else if (pausados.length > 0) aviso = `Em pausa no Buffer: ${pausados.join(", ")}.`;
  return { opcoes, livre: opcoes[0]?.rotulo.startsWith("Próximo espaço livre") ? opcoes[0] : null, aviso, comBuffer: !!dados && dados.canais.length > 0 };
}
