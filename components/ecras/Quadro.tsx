"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, CheckCheck, ChevronLeft, ChevronRight, Hourglass, Lightbulb, Pencil, Plus, type LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import { COLUNAS, ESTADO, MESES, diaCurto, diaDe, hojeEmLuanda, somaDias } from "@/lib/formato";
import type { Estado, Marca, PostResumo } from "@/lib/tipos";
import { CartaoPost } from "@/components/CartaoPost";
import { EnviarAoCliente } from "@/components/EnviarAoCliente";
import { ErroDeCarga, useCarga } from "@/components/comum";
import { Carregar, Moldura } from "@/components/Moldura";
import { NovoPost } from "@/components/NovoPost";

export function Quadro() {
  return <Moldura>{() => <Conteudo />}</Moldura>;
}

const VAZIO: Record<Estado, string> = {
  ideia: "Sem ideias guardadas.",
  preparar: "Nada a preparar.",
  aprovacao: "Nenhum post à espera do cliente.",
  pronto: "Nenhum post pronto a publicar.",
  publicado: "Ainda nada publicado nos últimos 30 dias.",
};

function Conteudo() {
  const [vista, setVista] = useState<"quadro" | "calendario">("quadro");
  const [coluna, setColuna] = useState<Estado>("preparar");
  const [marca, setMarca] = useState("");
  const [novo, setNovo] = useState<{ data: string | null } | null>(null);
  // O mês em que o calendário abre (por exemplo, depois de guardar o plano do mês seguinte).
  const [mesInicial, setMesInicial] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = q.get("c") as Estado | null;
    const m = q.get("m");
    const v = q.get("v");
    const mes = q.get("mes");
    setTimeout(() => {
      if (c && c in ESTADO) setColuna(c);
      if (m) setMarca(m);
      if (v === "calendario") setVista("calendario");
      if (mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) setMesInicial(mes);
    }, 0);
  }, []);
  const { dados: marcas } = useCarga(() => api.marcas(), []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="h-title">Posts</h1>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setNovo({ data: null })}><Plus size={16} aria-hidden />Novo post</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Vista" className="grid grid-cols-2 gap-1 rounded-xl bg-divider p-1">
          {([["quadro", "Quadro"], ["calendario", "Calendário"]] as const).map(([v, nome]) => (
            <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)}
              className={`min-h-11 rounded-lg px-3.5 text-sm font-semibold sm:min-h-9 ${vista === v ? "bg-surface text-ink shadow-sm" : "text-muted"}`}>{nome}</button>
          ))}
        </div>
        {marcas && marcas.length > 1 && (
          <select aria-label="Cliente" className="field min-h-11 w-auto max-w-[60vw] py-1.5 text-sm" value={marca} onChange={(e) => setMarca(e.target.value)}>
            <option value="">Todos os clientes</option>
            {marcas.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        )}
      </div>
      {vista === "quadro"
        ? <Colunas marca={marca} cliente={marcas?.find((x) => x.id === marca) ?? null} coluna={coluna} onColuna={setColuna} />
        : <Calendario key={mesInicial ?? "hoje"} marca={marca} mesInicial={mesInicial} onNovo={(data) => setNovo({ data })} />}
      <NovoPost aberta={!!novo} onFechar={() => setNovo(null)} marca={marca || null} data={novo?.data ?? null} />
    </div>
  );
}

function Colunas({ marca, cliente, coluna, onColuna }: { marca: string; /** O cliente escolhido no filtro (nulo com «Todos os clientes»). */ cliente: Marca | null; coluna: Estado; onColuna: (c: Estado) => void }) {
  const { dados, erro, recarregar } = useCarga(() => api.posts({ marca: marca || null }), [marca]);
  const por = useMemo(() => {
    const m: Record<Estado, PostResumo[]> = { ideia: [], preparar: [], aprovacao: [], pronto: [], publicado: [] };
    for (const p of dados ?? []) m[p.estado].push(p);
    m.publicado.sort((a, b) => (b.publicado_em ?? "").localeCompare(a.publicado_em ?? ""));
    return m;
  }, [dados]);
  if (erro && !dados) return <ErroDeCarga erro={erro} onTentar={recarregar} />;
  if (!dados) return <Carregar />;
  const publicados = coluna === "publicado";
  const lista = (c: Estado) => (
    por[c].length
      ? <div className="space-y-2.5">{por[c].map((p) => <CartaoPost key={p.id} post={p} comMarca={!marca} />)}</div>
      : <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-sm text-muted">{VAZIO[c]}</p>
  );
  return (
    <>
      {cliente && <EnviarAoCliente marca={cliente} posts={dados} onFeito={recarregar} />}
      {/* No telemóvel vê-se uma coluna de cada vez; no computador, as quatro lado a lado. */}
      <div role="tablist" aria-label="Estado" className="flex gap-1.5 overflow-x-auto pb-1">
        <button type="button" role="tab" aria-selected={!publicados} onClick={() => onColuna("preparar")} className={`tab hidden lg:inline-flex ${!publicados ? "tab-on" : ""}`}>Em curso</button>
        {[...COLUNAS, "publicado" as Estado].map((c) => {
          const emCurso = c !== "publicado";
          const activo = coluna === c;
          return (
            <button key={c} type="button" role="tab" aria-selected={activo} onClick={() => onColuna(c)}
              className={`tab ${activo ? "tab-on" : ""} ${emCurso ? "lg:hidden" : ""}`}>
              {ESTADO[c]} <span className="ml-1.5 tabular-nums opacity-70">{por[c].length}</span>
            </button>
          );
        })}
      </div>
      {publicados ? (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{por.publicado.length ? por.publicado.map((p) => <CartaoPost key={p.id} post={p} comMarca={!marca} />) : <p className="text-sm text-muted">{VAZIO.publicado}</p>}</div>
      ) : (
        <>
          <div className="lg:hidden">{lista(coluna)}</div>
          <div className="hidden gap-3 lg:grid lg:grid-cols-4">
            {COLUNAS.map((c) => (
              <section key={c} aria-label={ESTADO[c]} className="min-w-0 rounded-2xl bg-divider/60 p-2.5">
                <h2 className="mb-2.5 flex items-center justify-between px-1 font-display text-sm font-bold">
                  {ESTADO[c]} <span className="tabular-nums text-muted">{por[c].length}</span>
                </h2>
                {lista(c)}
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}

// No calendário o estado lê-se pelo ícone e pelo contorno, não só pela cor.
const COR: Record<Estado, string> = {
  ideia: "border border-dashed border-muted/60 bg-surface text-muted",
  preparar: "border border-line bg-divider text-ink",
  aprovacao: "border border-accent/50 bg-accent-soft text-accent-text",
  pronto: "border border-success/50 bg-success-soft text-success",
  publicado: "border border-strong bg-strong text-on-strong",
};
const ICONE: Record<Estado, LucideIcon> = { ideia: Lightbulb, preparar: Pencil, aprovacao: Hourglass, pronto: Check, publicado: CheckCheck };

function Calendario({ marca, mesInicial, onNovo }: { marca: string; mesInicial: string | null; onNovo: (data: string) => void }) {
  const hoje = hojeEmLuanda();
  const [mes, setMes] = useState(mesInicial ?? hoje.slice(0, 7));
  const [ano, m] = mes.split("-").map(Number);
  const primeiro = `${mes}-01`;
  const dias = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  const ultimo = `${mes}-${String(dias).padStart(2, "0")}`;
  const { dados, erro, recarregar } = useCarga(() => api.posts({ marca: marca || null, de: primeiro, ate: ultimo }), [marca, mes]);
  const mudar = (n: number) => {
    const d = new Date(Date.UTC(ano, m - 1 + n, 1));
    setMes(d.toISOString().slice(0, 7));
  };
  const porDia = useMemo(() => {
    const r = new Map<string, PostResumo[]>();
    for (const p of dados ?? []) if (p.data) r.set(diaDe(p.data), [...(r.get(diaDe(p.data)) ?? []), p]);
    return r;
  }, [dados]);
  // A semana começa à segunda-feira.
  const antes = (new Date(`${primeiro}T12:00:00Z`).getUTCDay() + 6) % 7;
  const celulas = Array.from({ length: antes + dias }, (_, i) => (i < antes ? null : somaDias(primeiro, i - antes)));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => mudar(-1)} aria-label="Mês anterior"><ChevronLeft size={18} aria-hidden /></button>
        <h2 className="font-display text-base font-bold">{MESES[m - 1]} de {ano}</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => mudar(1)} aria-label="Mês seguinte"><ChevronRight size={18} aria-hidden /></button>
      </div>
      {erro && !dados ? <ErroDeCarga erro={erro} onTentar={recarregar} /> : !dados ? <Carregar /> : (
        <>
          {/* Telemóvel: o mês em pequeno, para criar um post num dia, e depois os dias com posts, em lista. */}
          <div className="md:hidden">
            <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[11px] font-semibold text-muted" aria-hidden>
              {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <span key={d}>{d}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {celulas.map((dia, i) => {
                if (!dia) return <span key={`v${i}`} />;
                const n = porDia.get(dia)?.length ?? 0;
                return (
                  <button key={dia} type="button" disabled={dia < hoje} onClick={() => onNovo(`${dia}T11:00:00.000Z`)}
                    aria-label={`Novo post a ${diaCurto(dia)}${n ? ` (já tem ${n})` : ""}`}
                    className={`relative flex h-11 items-center justify-center rounded-lg text-sm font-semibold tabular-nums disabled:text-muted/60 ${dia === hoje ? "bg-accent text-on-accent" : dia > hoje ? "border border-line bg-surface" : ""}`}>
                    {Number(dia.slice(8))}
                    {n > 0 && <span aria-hidden className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-current" />}
                  </button>
                );
              })}
            </div>
            <p className="hint">Toque num dia para criar um post nesse dia. O ponto marca os dias que já têm posts.</p>
          </div>
          <div className="space-y-3 md:hidden">
            {[...porDia.keys()].sort().map((dia) => (
              <section key={dia} className="space-y-2">
                <h3 className={`text-sm font-bold ${dia === hoje ? "text-accent-text" : ""}`}>{dia === hoje ? "Hoje · " : ""}{diaCurto(dia)}</h3>
                {porDia.get(dia)!.map((p) => <CartaoPost key={p.id} post={p} comEstado comMarca={!marca} />)}
              </section>
            ))}
            {porDia.size === 0 && <p className="card p-5 text-center text-[15px] text-muted">Nenhum post com data neste mês.</p>}
          </div>
          {/* Computador: a grelha do mês. */}
          <div className="hidden md:block">
            <div className="grid grid-cols-7 gap-px text-center text-xs font-semibold text-muted">
              {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <div key={d} className="pb-1.5">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-line bg-line">
              {celulas.map((dia, i) => (
                <div key={dia ?? `v${i}`} className={`group min-h-28 p-1.5 ${dia ? "bg-surface" : "bg-divider/50"}`}>
                  {dia && (
                    <>
                      <div className="mb-1 flex items-center justify-between">
                        <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums ${dia === hoje ? "bg-accent text-on-accent" : "text-muted"}`}>{Number(dia.slice(8))}</span>
                        <button type="button" onClick={() => onNovo(`${dia}T11:00:00.000Z`)} aria-label={`Novo post a ${diaCurto(dia)}`}
                          className="rounded-md p-1 text-muted opacity-0 transition group-hover:opacity-100 hover:bg-divider focus-visible:opacity-100"><Plus size={14} aria-hidden /></button>
                      </div>
                      <div className="space-y-1">
                        {(porDia.get(dia) ?? []).map((p) => {
                          const Icone = ICONE[p.estado];
                          return (
                            <Link key={p.id} href={`/post?p=${p.id}`} title={`${p.marca?.nome ?? ""} · ${ESTADO[p.estado]}`}
                              className={`flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] leading-tight font-semibold ${COR[p.estado]}`}>
                              <Icone size={12} className="shrink-0" aria-hidden />
                              <span className="truncate">{p.titulo}</span>
                              <span className="sr-only"> · {ESTADO[p.estado]}</span>
                              <span aria-hidden className="ml-auto h-2 w-2 shrink-0 rounded-full ring-1 ring-surface" style={{ background: p.marca?.cor ?? "currentColor" }} />
                            </Link>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
              {(Object.keys(ESTADO) as Estado[]).map((e) => {
                const Icone = ICONE[e];
                return <span key={e} className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${COR[e]}`}><Icone size={12} aria-hidden />{ESTADO[e]}</span>;
              })}
            </div>
            <p className="hint">O ponto de cor é o cliente. Os posts sem data não aparecem aqui: estão no quadro.</p>
          </div>
        </>
      )}
    </div>
  );
}
