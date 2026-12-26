"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Mail, MessageCircle, Printer } from "lucide-react";
import { api } from "@/lib/api";
import { FORMATO, MESES, REDE, hojeEmLuanda, telemovel } from "@/lib/formato";
import { numero, pct, variacao } from "@/lib/resultados";
import type { Marca, RelatorioMes, Rede, Totais } from "@/lib/tipos";
import { ErroDeCarga, Logo, Miniatura, useCarga } from "@/components/comum";
import { Carregar, Moldura } from "@/components/Moldura";
import { BotaoCopiar } from "@/components/PartilharLink";

export function Relatorio() {
  return <Moldura>{() => <Abrir />}</Moldura>;
}

/** O mês que faz sentido abrir: nos primeiros dez dias, o mês que acabou (é quando se envia o relatório). */
function mesPorOmissao(): string {
  const hoje = hojeEmLuanda();
  if (Number(hoje.slice(8)) > 10) return hoje.slice(0, 7);
  const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
}
const nomeDoMes = (mes: string) => `${MESES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`;
const somaMes = (mes: string, n: number) => {
  const d = new Date(`${mes}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};
const diaCurto = (instante: string) => new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", timeZone: "Africa/Luanda" }).format(new Date(instante));
/** A primeira linha da legenda, curta: o título é só da agência e não vai no relatório. */
const resumoDaLegenda = (legenda: string | null, n = 90) => {
  const l = (legenda ?? "").split("\n").map((x) => x.trim()).find(Boolean) ?? "";
  return l.length > n ? `${l.slice(0, n - 1).trimEnd()}…` : l;
};

function Abrir() {
  const [alvo, setAlvo] = useState<{ marca: string; mes: string } | null>(null);
  const [falta, setFalta] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const m = q.get("m");
    const mes = q.get("mes");
    setTimeout(() => {
      if (!m) return setFalta(true);
      setAlvo({ marca: m, mes: mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? mes : mesPorOmissao() });
    }, 0);
  }, []);
  if (falta) return <p className="card p-5 text-center text-[15px] text-muted">Abra o relatório a partir da ficha de um cliente.</p>;
  if (!alvo) return <Carregar />;
  return <Conteudo marca={alvo.marca} mes={alvo.mes} onMes={(mes) => {
    setAlvo({ ...alvo, mes });
    window.history.replaceState(null, "", `/relatorio?m=${alvo.marca}&mes=${mes}`);
  }} />;
}

function Conteudo({ marca, mes, onMes }: { marca: string; mes: string; onMes: (m: string) => void }) {
  const { dados, erro, recarregar } = useCarga(() => api.relatorioMes(marca, mes), [marca, mes]);
  const { dados: ficha } = useCarga(() => api.marca(marca), [marca]);
  const futuro = mes > hojeEmLuanda().slice(0, 7);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/marca?m=${marca}`} className="btn btn-ghost btn-sm"><ChevronLeft size={16} aria-hidden />Cliente</Link>
        <div className="flex items-center gap-1">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onMes(somaMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft size={18} aria-hidden /></button>
          <span className="min-w-[9.5rem] text-center text-sm font-bold">{nomeDoMes(mes)}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={futuro} onClick={() => onMes(somaMes(mes, 1))} aria-label="Mês seguinte"><ChevronRight size={18} aria-hidden /></button>
        </div>
      </div>
      {erro && !dados ? <ErroDeCarga erro={erro} onTentar={recarregar} /> : !dados ? <Carregar /> : (
        <>
          <Enviar relatorio={dados} ficha={ficha} />
          <OMes relatorio={dados} />
        </>
      )}
    </div>
  );
}

/** O texto curto para mandar ao cliente, com os links de cada post. */
function textoDoResumo(r: RelatorioMes, contacto: string | null): string {
  const ola = contacto ? `Olá, ${contacto.split(" ")[0]}.` : "Olá.";
  const redes = Object.entries(r.por_rede).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([k, n]) => `${REDE[k as Rede]} ${n}`).join(", ");
  const linhas = [
    `${ola} Este é o resumo de ${nomeDoMes(r.mes)} nas redes de ${r.marca.nome}.`,
    "",
    r.publicados.length === 1 ? `• 1 post publicado${redes ? ` (${redes})` : ""}` : `• ${r.publicados.length} posts publicados${redes ? ` (${redes})` : ""}`,
  ];
  if (r.marca.aprovacao && r.aprovados) linhas.push(`• ${r.aprovados} aprovados por si`);
  const t = r.resultados?.totais;
  if (t && t.posts > 0) {
    const v = variacao(t.alcance, r.resultados?.antes.alcance);
    const mesAntes = MESES[Number(somaMes(r.mes, -1).slice(5)) - 1];
    linhas.push(`• ${numero(t.alcance)} pessoas alcançadas${v != null ? ` (${v >= 0 ? "+" : ""}${v}% face a ${mesAntes})` : ""}`);
    if (t.envolvimento != null) linhas.push(`• ${pct(t.envolvimento)} de envolvimento médio`);
  }
  if (r.publicados.length) {
    linhas.push("", "Os posts:");
    r.publicados.forEach((p, i) => {
      const link = p.links[0]?.link;
      linhas.push(`${i + 1}. ${diaCurto(p.publicado_em)} · ${resumoDaLegenda(p.legenda, 60) || FORMATO[p.formato]}${link ? `\n   ${link}` : ""}`);
    });
  }
  if (r.mes_seguinte) linhas.push("", `Para ${MESES[Number(somaMes(r.mes, 1).slice(5)) - 1]} já temos ${r.mes_seguinte === 1 ? "1 post marcado" : `${r.mes_seguinte} posts marcados`}.`);
  if (r.a_espera && r.marca.aprovacao) linhas.push(`${r.a_espera === 1 ? "Há 1 post" : `Há ${r.a_espera} posts`} à espera da sua aprovação.`);
  linhas.push("", r.agencia);
  return linhas.join("\n");
}

/** Mandar ao cliente: é a pessoa da agência que envia, do seu WhatsApp ou e-mail. O BOSS não envia nada sozinho. */
function Enviar({ relatorio, ficha }: { relatorio: RelatorioMes; ficha: Marca | null }) {
  const texto = textoDoResumo(relatorio, ficha?.contacto_nome ?? null);
  const tel = telemovel(ficha?.contacto_telefone);
  const assunto = `Resumo de ${nomeDoMes(relatorio.mes)} · ${relatorio.marca.nome}`;
  return (
    <section className="card space-y-3 p-4 print:hidden">
      <div>
        <h2 className="font-display text-base font-bold">Enviar ao cliente</h2>
        <p className="text-sm text-muted">Mande o resumo com os links do seu WhatsApp ou e-mail, ou guarde o relatório em PDF.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <a className="btn btn-primary col-span-2" target="_blank" rel="noreferrer" href={`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(texto)}`}>
          <MessageCircle size={16} aria-hidden />{tel ? `WhatsApp para ${ficha?.contacto_nome?.split(" ")[0] ?? "o cliente"}` : "Enviar por WhatsApp"}
        </a>
        <a className="btn btn-ghost" href={`mailto:${ficha?.contacto_email ?? ""}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(texto)}`}><Mail size={16} aria-hidden />E-mail</a>
        <BotaoCopiar texto={() => texto} nome="Copiar texto" />
        <button type="button" className="btn btn-ghost col-span-2" onClick={() => window.print()}><Printer size={16} aria-hidden />Imprimir ou guardar em PDF</button>
      </div>
    </section>
  );
}

/** O relatório em si: é o que se vê no ecrã e o que sai na impressão ou no PDF. */
function OMes({ relatorio: r }: { relatorio: RelatorioMes }) {
  const redes = Object.entries(r.por_rede).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)) as [Rede, number][];
  const numeros: [string, number, string][] = [
    ["Posts publicados", r.publicados.length, ""],
    ...(r.marca.aprovacao ? [["Aprovados pelo cliente", r.aprovados, ""] as [string, number, string]] : []),
    ...(r.marca.aprovacao ? [["Alterações pedidas", r.alteracoes, ""] as [string, number, string]] : []),
    [`Já marcados para ${MESES[Number(somaMes(r.mes, 1).slice(5)) - 1]}`, r.mes_seguinte, ""],
  ];
  return (
    <article className="card space-y-5 p-4 sm:p-6 print:border-0 print:p-0 print:shadow-none">
      <header className="flex items-center gap-3">
        <Logo marca={r.marca} lado={48} />
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">Relatório do mês</p>
          <h1 className="h-title">{r.marca.nome} · {nomeDoMes(r.mes)}</h1>
          <p className="text-sm text-muted">Preparado por {r.agencia}</p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {numeros.map(([rotulo, n]) => (
          <div key={rotulo} className="rounded-xl border border-line p-3 break-inside-avoid">
            <p className="font-display text-2xl font-bold tabular-nums">{n}</p>
            <p className="text-xs font-semibold text-muted">{rotulo}</p>
          </div>
        ))}
      </div>

      {redes.length > 0 && (
        <div>
          <h2 className="mb-2 font-display text-sm font-bold">Por rede</h2>
          <div className="flex flex-wrap gap-1.5">
            {redes.map(([k, n]) => <span key={k} className="pill bg-divider text-ink">{REDE[k]} <span className="ml-1 tabular-nums">{n}</span></span>)}
          </div>
        </div>
      )}

      {r.resultados && r.resultados.totais.posts > 0 && <ResultadosDoMes r={r} />}

      <div>
        <h2 className="mb-2.5 font-display text-sm font-bold">O que saiu</h2>
        {r.publicados.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-sm text-muted">Nenhum post publicado neste mês.</p>
        ) : (
          <ol className="divide-y divide-line">
            {r.publicados.map((p) => (
              <li key={p.id} className="flex gap-3 py-3 break-inside-avoid first:pt-0">
                {p.capa
                  ? <Miniatura capa={p.capa} className="h-16 w-16 shrink-0 rounded-lg" />
                  : <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-divider text-[11px] font-semibold text-muted">{FORMATO[p.formato]}</span>}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-muted">
                    {diaCurto(p.publicado_em)} · {FORMATO[p.formato]}{p.ficheiros > 1 ? ` (${p.ficheiros})` : ""} · {p.redes.map((x) => REDE[x]).join(", ")}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[15px] leading-snug">{resumoDaLegenda(p.legenda, 200) || <span className="text-muted">Sem legenda.</span>}</p>
                  {p.alcance ? <p className="mt-0.5 text-sm"><b className="tabular-nums">{numero(p.alcance)}</b> <span className="text-muted">pessoas alcançadas</span></p> : null}
                  {p.links.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {p.links.map((l) => (
                        <a key={l.rede} href={l.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-accent-text underline-offset-2 hover:underline">
                          Ver no {REDE[l.rede]}<ExternalLink size={13} aria-hidden className="print:hidden" />
                          <span className="hidden text-xs font-normal break-all print:inline"> {l.link}</span>
                        </a>
                      ))}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
      {r.a_espera > 0 && r.marca.aprovacao && (
        <p className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm font-medium text-accent-text">
          {r.a_espera === 1 ? "Há 1 post à espera da aprovação do cliente." : `Há ${r.a_espera} posts à espera da aprovação do cliente.`}
        </p>
      )}
    </article>
  );
}

/** Os números do mês (do Buffer), comparados com o mês antes, e os posts que chegaram a mais pessoas. */
function ResultadosDoMes({ r }: { r: RelatorioMes }) {
  const res = r.resultados!;
  const mesAntes = MESES[Number(somaMes(r.mes, -1).slice(5)) - 1];
  const cartoes: [string, string, number | null, number | null][] = [
    ["Pessoas alcançadas", numero(res.totais.alcance), res.totais.alcance, res.antes.alcance],
    ["Envolvimento médio", pct(res.totais.envolvimento), res.totais.envolvimento, res.antes.envolvimento],
    ["Comentários", numero(res.totais.comentarios), res.totais.comentarios, res.antes.comentarios],
    ["Guardados e partilhas", numero(res.totais.guardados + res.totais.partilhas), res.totais.guardados + res.totais.partilhas, res.antes.guardados + res.antes.partilhas],
  ];
  const redes = (Object.entries(res.por_rede) as [Rede, Totais][]).filter(([, t]) => t.posts > 0).sort((a, b) => b[1].alcance - a[1].alcance);
  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-display text-sm font-bold">Resultados</h2>
        <p className="text-xs text-muted">Todos os posts das redes no mês, comparados com {mesAntes}.</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {cartoes.map(([rotulo, valor, agora, antes]) => {
          const v = variacao(agora, antes);
          return (
            <div key={rotulo} className="rounded-xl border border-line p-3 break-inside-avoid">
              <p className="font-display text-2xl font-bold tabular-nums">{valor}</p>
              <p className="text-xs font-semibold text-muted">{rotulo}</p>
              {v != null && <p className={`text-xs font-semibold ${v >= 0 ? "text-success" : "text-danger"}`}>{v >= 0 ? "+" : ""}{v}% face a {mesAntes}</p>}
            </div>
          );
        })}
      </div>
      {redes.length > 1 && (
        <p className="flex flex-wrap gap-1.5">
          {redes.map(([k, t]) => <span key={k} className="pill bg-divider text-ink">{REDE[k]} · {numero(t.alcance)} pessoas</span>)}
        </p>
      )}
      {res.melhores.length > 0 && (
        <div className="break-inside-avoid">
          <h3 className="mb-1.5 text-xs font-semibold text-muted">Os posts que chegaram a mais pessoas</h3>
          <ol className="space-y-1.5">
            {res.melhores.map((p, i) => (
              <li key={p.id} className="flex items-baseline gap-2 text-sm">
                <span className="font-display font-bold tabular-nums">{i + 1}.</span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1">{resumoDaLegenda(p.texto, 90) || FORMATO[p.formato]}</span>
                  <span className="text-xs text-muted">{REDE[p.rede]} · {diaCurto(p.publicado_em)} · {numero(p.alcance)} pessoas{p.envolvimento != null ? ` · ${pct(p.envolvimento)} de envolvimento` : ""}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
