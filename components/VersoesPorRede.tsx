"use client";

// A legenda em cada rede: os contadores (contados como cada rede conta, lib/limites.ts), a versão de uma rede quando
// a legenda principal não cabe nela e as versões curtas do BOSS AI («Encurtar para o X»).
// A base faz as mesmas contas e recusa enviar ao cliente ou marcar como pronto com uma rede acima do limite
// (migração 20270406090000_social_legendas_por_rede.sql do appbossao).
import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { legendaPara, limite, NOME_DA_REDE, REDES, tamanho, temSinaisProibidos, temVersao, type LegendasRede } from "@/lib/limites";
import type { Formato, Rede } from "@/lib/tipos";
import { Erro, useAccao } from "@/components/comum";

/** O que conta para os limites: a legenda principal, as versões por rede, as redes escolhidas e o formato. */
export interface TextoDoPost {
  legenda: string;
  legendas_rede: LegendasRede;
  redes: Rede[];
  formato: Formato;
}

/** O identificador da caixa da versão de uma rede (para lhe levar o foco). */
export const idVersao = (r: Rede) => `p-versao-${r}`;

/** A rede passa o limite (ou, no YouTube, leva < ou >) com o texto que lá sai. */
function passa(t: TextoDoPost, r: Rede, temVideo: boolean): boolean {
  const texto = legendaPara(t, r);
  return tamanho(texto, r) > limite(r, t.formato, temVideo) || temSinaisProibidos(texto, r);
}

/** A legenda principal não cabe na rede (é isso que pede a versão). */
export function principalNaoCabe(t: TextoDoPost, r: Rede, temVideo: boolean): boolean {
  return tamanho(t.legenda, r) > limite(r, t.formato, temVideo) || temSinaisProibidos(t.legenda, r);
}

/** Os contadores de cada rede escolhida (o Facebook, com 5000, nunca passa e não aparece). */
export function ContadoresRedes({ t, temVideo }: { t: TextoDoPost; temVideo: boolean }) {
  const redes = REDES.filter((r) => t.redes.includes(r) && r !== "facebook");
  if (redes.length === 0) return <span>{t.legenda.length} caracteres</span>;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Caracteres em cada rede">
      {redes.map((r) => {
        const fora = passa(t, r, temVideo);
        return (
          <li key={r} className={`pill tabular-nums ${fora ? "bg-danger-soft text-danger" : "bg-divider text-muted"}`}
            title={temVersao(t, r) ? `Conta a versão para o ${NOME_DA_REDE[r]}` : undefined}>
            {NOME_DA_REDE[r]} {tamanho(legendaPara(t, r), r)}/{limite(r, t.formato, temVideo)}
            {temVersao(t, r) ? " · versão" : ""}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A caixa «Versão para o X», uma por rede que precisa dela (a principal não cabe), que já a tem ou que a pessoa abriu.
 * Trancado (à espera do cliente, pronto): só para ler.
 */
export function VersaoDaRede({ t, rede, temVideo, trancado, podeEncurtar, onMudar, onTirar, onEncurtar }: {
  t: TextoDoPost; rede: Rede; temVideo: boolean; trancado: boolean; podeEncurtar: boolean;
  onMudar: (texto: string) => void; onTirar: () => void; onEncurtar: () => void;
}) {
  const nome = NOME_DA_REDE[rede];
  const max = limite(rede, t.formato, temVideo);
  const versao = t.legendas_rede[rede] ?? "";
  const n = tamanho(versao, rede);
  const principal = tamanho(t.legenda, rede);
  const sinais = rede === "youtube" && temSinaisProibidos(versao || t.legenda, rede);
  const ajuda = sinais && principal <= max
    ? `O YouTube não aceita os sinais < e >. Escreva aqui a versão que sai no YouTube, sem eles. As outras redes ficam com a legenda principal.`
    : principal > max
      ? `A legenda tem ${principal} caracteres e o ${nome} aceita ${max}. Escreva aqui a versão que sai no ${nome}. As outras redes ficam com a legenda principal.`
      : `Escreva aqui a versão que sai no ${nome}. As outras redes ficam com a legenda principal.`;
  return (
    <div className="rounded-xl border border-line bg-bg p-3.5">
      <label className="text-sm font-semibold" htmlFor={idVersao(rede)}>Versão para o {nome}</label>
      {!trancado && <p className="mt-0.5 text-[13px] text-muted">{ajuda}</p>}
      <textarea id={idVersao(rede)} className="field mt-2 min-h-24" value={versao} maxLength={5000} disabled={trancado}
        onChange={(e) => onMudar(e.target.value)} placeholder={`A legenda curta para o ${nome}.`} />
      <p className={`mt-1.5 text-xs tabular-nums ${versao && n > max ? "font-semibold text-danger" : "text-muted"}`}>{n}/{max}</p>
      {!trancado && ((podeEncurtar && t.legenda.trim()) || versao) && (
        <div className="mt-2 flex flex-wrap gap-2">
          {podeEncurtar && t.legenda.trim() && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onEncurtar}><Sparkles size={15} aria-hidden />Encurtar para o {nome}</button>
          )}
          {versao && <button type="button" className="btn btn-ghost btn-sm" onClick={onTirar}>Tirar a versão do {nome}</button>}
        </div>
      )}
      {versao && n > max && <p className="mt-1.5 text-sm font-medium text-danger" role="status">A versão para o {nome} ainda tem {n} de {max} caracteres.</p>}
      {versao && sinais && n <= max && <p className="mt-1.5 text-sm font-medium text-danger" role="status">Tire os sinais &lt; e &gt; da versão para o YouTube.</p>}
    </div>
  );
}

/** As versões curtas do BOSS AI para uma rede: todas cabem no limite (o BOSS AI deita fora as que passam). */
export function Encurtar({ marca, rede, t, titulo, temVideo, onUsar }: {
  marca: string; rede: Rede; t: TextoDoPost; titulo: string; temVideo: boolean; onUsar: (texto: string) => void;
}) {
  const nome = NOME_DA_REDE[rede];
  const max = limite(rede, t.formato, temVideo);
  const [versoes, setVersoes] = useState<string[] | null>(null);
  const { ocupado, erro, fazer } = useAccao();
  const pedir = () => fazer(async () => {
    const r = await api.iaEncurtar({ marca, rede, legenda: t.legenda, titulo: titulo.trim() || null, formato: t.formato, video: temVideo });
    setVersoes(r.legendas);
  });
  // Pede logo ao abrir: quem carregou em «Encurtar para o X» já disse o que queria.
  const pedido = useRef(false);
  useEffect(() => {
    if (pedido.current) return;
    pedido.current = true;
    void pedir();
  });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        O BOSS AI reescreve a legenda para caber nos {max} caracteres do {nome}, com o tom do cliente. Escolha uma e mude o que quiser.
      </p>
      <Erro texto={erro} />
      {ocupado && !versoes && <p className="text-[15px] text-muted" role="status">A encurtar…</p>}
      {versoes?.map((v, i) => (
        <div key={i} className="rounded-xl border border-line p-3.5">
          <p className="text-[15px] whitespace-pre-wrap">{v}</p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs tabular-nums text-muted">{tamanho(v, rede)}/{max}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onUsar(v)}>Usar esta</button>
          </div>
        </div>
      ))}
      {(versoes || erro) && (
        <button type="button" className="btn btn-ghost w-full" disabled={ocupado} onClick={pedir}>
          <Sparkles size={16} aria-hidden />{ocupado ? "A encurtar…" : "Pedir outras"}
        </button>
      )}
    </div>
  );
}
