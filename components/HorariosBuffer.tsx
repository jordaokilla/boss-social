"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { paraCampoData, quando } from "@/lib/formato";
import { NOME_DA_REDE } from "@/lib/limites";
import type { HorariosBuffer as THorarios, Rede } from "@/lib/tipos";
import { useCarga } from "@/components/comum";

const chip = (activo: boolean) =>
  `min-h-11 rounded-full border px-3.5 text-left text-[13px] font-semibold transition-colors ${activo ? "border-accent bg-accent-soft text-accent-text" : "border-line text-muted hover:border-accent hover:text-ink"}`;

/**
 * O horário do Buffer no campo da data: «Próximo espaço livre» (o primeiro horário do canal sem nada na fila, como o
 * «Adicionar à fila» do Buffer), «Próximo horário» (o primeiro que vem, como o «Partilhar a seguir») e, num post pronto,
 * «Publicar agora». Os dois primeiros só preenchem a data: quem envia continua a ser o BOSS, à hora marcada.
 */
export function HorariosBuffer({ post, valor, onMudar, publicarAgora }: {
  post: string;
  valor: string;
  onMudar: (v: string) => void;
  /** Só num post pronto com redes que se publicam sozinhas. */
  publicarAgora?: () => void;
}) {
  const { dados, erro } = useCarga<THorarios>(() => api.horariosBuffer(post), [post]);
  const carregando = !dados && !erro;
  const [confirmar, setConfirmar] = useState(false);
  const comCanais = !!dados && dados.canais.length > 0;
  if (!publicarAgora && !carregando && !comCanais && !erro) return null;

  const rede = (r: string) => NOME_DA_REDE[r as Rede] ?? r;
  const opcoes = [
    dados?.livre && { rotulo: "Próximo espaço livre", p: dados.livre },
    dados?.proximo && dados.proximo.quando !== dados.livre?.quando && { rotulo: "Próximo horário", p: dados.proximo },
  ].filter(Boolean) as { rotulo: string; p: NonNullable<THorarios["livre"]> }[];
  const pausados = dados?.canais.filter((c) => c.pausado) ?? [];

  return (
    <div className="mt-3 rounded-xl border border-line p-3">
      <p className="text-[13px] font-semibold text-ink">Horário do Buffer</p>
      {carregando && <p className="hint mt-1">A ler os horários do Buffer…</p>}
      {erro && <p className="hint mt-1">Não foi possível ler o Buffer agora. Use as outras datas.</p>}
      {dados?.erro && !erro && <p className="hint mt-1">O Buffer respondeu com erro: {dados.erro}</p>}
      {(opcoes.length > 0 || publicarAgora) && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Escolher a data pelo horário do Buffer">
          {publicarAgora && !confirmar && (
            <button type="button" className={chip(false)} onClick={() => setConfirmar(true)}>Publicar agora</button>
          )}
          {opcoes.map((o) => {
            const v = paraCampoData(o.p.quando);
            return (
              <button key={o.rotulo} type="button" aria-pressed={valor === v} className={chip(valor === v)} onClick={() => onMudar(v)}>
                {o.rotulo} · {quando(o.p.quando)}
                {dados && dados.canais.length > 1 && <span className="font-normal"> ({rede(o.p.rede)})</span>}
              </button>
            );
          })}
        </div>
      )}
      {publicarAgora && confirmar && (
        <div className="mt-2 rounded-lg bg-accent-soft p-3">
          <p className="text-[14px] text-ink">Publicar já nas redes ligadas? Depois de sair, não se desfaz.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => { setConfirmar(false); publicarAgora(); }}>Sim, publicar agora</button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmar(false)}>Não</button>
          </div>
        </div>
      )}
      {comCanais && opcoes.length === 0 && !dados?.erro && (
        <p className="hint mt-1">{pausados.length === dados!.canais.length ? "A fila do Buffer está em pausa." : "Sem horários no Buffer nos próximos 14 dias."}</p>
      )}
      {comCanais && opcoes.length > 0 && (
        <p className="hint mt-1">
          Só marca a data; o BOSS envia a essa hora. «Espaço livre» salta os horários que já têm post na fila do Buffer ou outro post deste cliente.
          {pausados.length > 0 && ` Em pausa no Buffer: ${pausados.map((c) => rede(c.rede)).join(", ")}.`}
        </p>
      )}
    </div>
  );
}
