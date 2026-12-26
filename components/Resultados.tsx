"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CircleAlert, ExternalLink, Lightbulb, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { FORMATO, REDE, quando } from "@/lib/formato";
import { MINIMO_LICOES, duracaoTexto, licoes, numero, ordenar, pct, variacao, type Ordem } from "@/lib/resultados";
import type { Marca, PostComNumeros, Rede, Resultados as TResultados, Totais } from "@/lib/tipos";
import { ErroDeCarga, useCarga } from "@/components/comum";
import { Carregar } from "@/components/Moldura";

/**
 * O separador «Resultados» do cliente: os números dos posts (lidos no Buffer uma vez por dia), comparados com o período
 * antes, e o que eles ensinam. Os posts feitos fora do BOSS (na aplicação da rede) também contam.
 */
export function Resultados({ marca, onRedes, onIdeias }: { marca: Marca; onRedes: () => void; onIdeias: () => void }) {
  const [dias, setDias] = useState<30 | 90>(30);
  const { dados, erro, recarregar } = useCarga(() => api.resultados(marca.id, dias), [marca.id, dias]);
  if (erro && !dados) return <ErroDeCarga erro={erro} onTentar={recarregar} />;
  if (!dados) return <Carregar />;
  if (dados.canais.length === 0) return <SemBuffer marca={marca} onRedes={onRedes} />;
  return <Conteudo r={dados} dias={dias} onDias={setDias} onIdeias={marca.activo ? onIdeias : null} />;
}

function SemBuffer({ marca, onRedes }: { marca: Marca; onRedes: () => void }) {
  return (
    <div className="card space-y-3 p-5">
      <h2 className="font-display text-base font-bold">Os números vêm do Buffer</h2>
      <p className="text-[15px] text-muted">
        Para ver o alcance, o envolvimento e o que resulta melhor nos posts de {marca.nome}, escolha os canais do Buffer deste cliente
        no separador «Redes». Os números chegam uma vez por dia, incluindo os dos posts feitos fora do BOSS.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={onRedes}>Escolher os canais</button>
        <Link href="/ligar" className="btn btn-ghost btn-sm">Ligar o Buffer</Link>
      </div>
    </div>
  );
}

function Conteudo({ r, dias, onDias, onIdeias }: { r: TResultados; dias: 30 | 90; onDias: (d: 30 | 90) => void; onIdeias: (() => void) | null }) {
  const erros = [...new Set(r.canais.map((c) => c.erro).filter(Boolean))] as string[];
  const lidos = r.canais.map((c) => c.lido_em).filter(Boolean) as string[];
  const ultima = lidos.sort().at(-1) ?? null;
  const ls = useMemo(() => licoes(r.posts), [r.posts]);
  const comEnv = r.posts.filter((p) => p.envolvimento != null && p.formato !== "story").length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Período" className="flex gap-1.5">
          {([30, 90] as const).map((d) => (
            <button key={d} type="button" role="radio" aria-checked={dias === d} onClick={() => onDias(d)} className={`tab ${dias === d ? "tab-on" : ""}`}>
              Últimos {d} dias
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">{ultima ? `Números lidos ${quando(ultima)}` : "À espera da primeira leitura"}</p>
      </div>

      {erros.map((e) => (
        <p key={e} className="flex gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-medium text-danger">
          <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />{e}
        </p>
      ))}
      {!ultima && erros.length === 0 && (
        <p className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-text">
          Os canais estão escolhidos. Os números chegam na próxima leitura do Buffer, que se faz uma vez por dia.
        </p>
      )}

      {r.totais.posts + r.antes.posts === 0 ? <Posts posts={[]} /> : <ComNumeros r={r} dias={dias} onIdeias={onIdeias} ls={ls} comEnv={comEnv} />}
    </div>
  );
}

function ComNumeros({ r, dias, onIdeias, ls, comEnv }: { r: TResultados; dias: number; onIdeias: (() => void) | null; ls: ReturnType<typeof licoes>; comEnv: number }) {
  return (
    <>
      <Totais r={r} />
      <PorRede r={r} />

      <section className="card space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-1.5 font-display text-base font-bold"><Lightbulb size={17} aria-hidden />O que está a resultar</h2>
            <p className="text-sm text-muted">Comparações entre os posts deste período, pela mediana do envolvimento.</p>
          </div>
        </div>
        {ls.length > 0 ? (
          <ul className="space-y-2.5">
            {ls.map((l) => (
              <li key={l.id} className="rounded-xl border border-line px-3.5 py-3">
                <p className="text-[15px] font-semibold">{l.titulo}</p>
                <p className="mt-0.5 text-sm text-muted">{l.texto}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-sm text-muted">
            {comEnv < MINIMO_LICOES
              ? `São precisos pelo menos ${MINIMO_LICOES} posts com números para comparar${dias === 30 ? ". Experimente os últimos 90 dias." : "."}`
              : "Neste período, nenhuma diferença é grande o bastante para tirar uma conclusão."}
          </p>
        )}
        {onIdeias && (
          <button type="button" className="btn btn-ghost btn-sm w-full sm:w-auto" onClick={onIdeias}>
            <Sparkles size={15} aria-hidden />Ideias do BOSS AI com base nos melhores posts
          </button>
        )}
      </section>

      <Posts posts={r.posts} />
    </>
  );
}

function Variacao({ agora, antes, dias }: { agora: number | null; antes: number | null; dias: number }) {
  const v = variacao(agora, antes);
  if (v == null) return <p className="text-xs text-muted">Sem comparação</p>;
  const sobe = v >= 0;
  return (
    <p className={`flex items-center gap-0.5 text-xs font-semibold ${sobe ? "text-success" : "text-danger"}`} title={`Comparado com os ${dias} dias antes`}>
      {sobe ? <ArrowUpRight size={13} aria-hidden /> : <ArrowDownRight size={13} aria-hidden />}
      {sobe ? "+" : ""}{v}%<span className="sr-only"> face aos {dias} dias antes</span>
    </p>
  );
}

function Totais({ r }: { r: TResultados }) {
  const t = r.totais;
  const a = r.antes;
  const cartoes: [string, string, number | null, number | null][] = [
    ["Pessoas alcançadas", numero(t.alcance), t.alcance, a.alcance],
    ["Envolvimento médio", pct(t.envolvimento), t.envolvimento, a.envolvimento],
    ["Comentários", numero(t.comentarios), t.comentarios, a.comentarios],
    ["Guardados e partilhas", numero(t.guardados + t.partilhas), t.guardados + t.partilhas, a.guardados + a.partilhas],
  ];
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {cartoes.map(([rotulo, valor, agora, antes]) => (
          <div key={rotulo} className="card p-3">
            <p className="font-display text-2xl font-bold tabular-nums">{valor}</p>
            <p className="text-xs font-semibold text-muted">{rotulo}</p>
            <Variacao agora={agora} antes={antes} dias={r.dias} />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">
        {t.posts === 1 ? "1 post" : `${t.posts} posts`} nos últimos {r.dias} dias, comparados com os {r.dias} dias antes ({a.posts === 1 ? "1 post" : `${a.posts} posts`}).
      </p>
    </div>
  );
}

function PorRede({ r }: { r: TResultados }) {
  const redes = (Object.entries(r.por_rede) as [Rede, Totais][]).filter(([, t]) => t.posts > 0).sort((a, b) => b[1].alcance - a[1].alcance);
  if (redes.length < 2) return null;
  return (
    <section className="card p-4">
      <h2 className="mb-2 font-display text-base font-bold">Por rede</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="pb-1.5 font-semibold">Rede</th>
            <th className="pb-1.5 pl-3 text-right font-semibold">Posts</th>
            <th className="pb-1.5 pl-3 text-right font-semibold">Alcance</th>
            <th className="pb-1.5 pl-3 text-right font-semibold">Envolvimento</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {redes.map(([k, t]) => (
            <tr key={k}>
              <td className="py-2 font-semibold">{REDE[k]}</td>
              <td className="py-2 pl-3 text-right tabular-nums">{t.posts}</td>
              <td className="py-2 pl-3 text-right tabular-nums">{numero(t.alcance)}</td>
              <td className="py-2 pl-3 text-right tabular-nums">{pct(t.envolvimento)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const ORDENS: [Ordem, string][] = [["envolvimento", "Mais envolvimento"], ["alcance", "Mais vistos"], ["recentes", "Mais recentes"]];

function Posts({ posts }: { posts: PostComNumeros[] }) {
  const [ordem, setOrdem] = useState<Ordem>("envolvimento");
  const [todos, setTodos] = useState(false);
  const lista = useMemo(() => ordenar(posts, ordem), [posts, ordem]);
  if (!posts.length) return <p className="card p-5 text-center text-[15px] text-muted">Ainda sem posts com números neste período.</p>;
  const visiveis = todos ? lista : lista.slice(0, 10);
  return (
    <section className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold">Os posts <span className="ml-1 font-sans text-sm font-semibold tabular-nums text-muted">{posts.length}</span></h2>
        <div role="radiogroup" aria-label="Ordenar os posts" className="flex flex-wrap gap-1.5">
          {ORDENS.map(([v, nome]) => (
            <button key={v} type="button" role="radio" aria-checked={ordem === v} onClick={() => setOrdem(v)} className={`tab ${ordem === v ? "tab-on" : ""}`}>{nome}</button>
          ))}
        </div>
      </div>
      <ol className="card divide-y divide-line">
        {visiveis.map((p) => <LinhaPost key={p.id} p={p} />)}
      </ol>
      {lista.length > visiveis.length && (
        <button type="button" className="btn btn-ghost btn-sm w-full" onClick={() => setTodos(true)}>Ver todos ({lista.length})</button>
      )}
    </section>
  );
}

function LinhaPost({ p }: { p: PostComNumeros }) {
  const n = p.numeros;
  const extra: [string, number | undefined][] = [
    ["comentários", n.comments], ["guardados", n.saves], ["partilhas", (n.shares ?? 0) + (n.reposts ?? 0) || undefined], ["gostos", n.reactions],
  ];
  const primeira = p.texto.split("\n").map((x) => x.trim()).find(Boolean) ?? "";
  return (
    <li className="flex gap-3 p-3.5">
      {p.capa
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={p.capa} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-16 w-16 shrink-0 rounded-lg bg-divider object-cover" />
        : <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-divider text-[11px] font-semibold text-muted">{FORMATO[p.formato]}</span>}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-muted">
          {REDE[p.rede]} · {quando(p.publicado_em)} · {FORMATO[p.formato]}{p.duracao ? ` de ${duracaoTexto(p.duracao)}` : ""}
        </p>
        <p className="mt-0.5 line-clamp-2 text-[15px] leading-snug">{primeira || <span className="text-muted">Sem legenda.</span>}</p>
        <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-sm">
          <span><b className="tabular-nums">{numero(p.alcance)}</b> <span className="text-muted">pessoas</span></span>
          {p.envolvimento != null && <span><b className="tabular-nums">{pct(p.envolvimento)}</b> <span className="text-muted">envolvimento</span></span>}
          {extra.filter(([, v]) => v).map(([nome, v]) => <span key={nome}><b className="tabular-nums">{numero(v)}</b> <span className="text-muted">{nome}</span></span>)}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-3 text-sm">
          {p.link && <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-accent-text underline-offset-2 hover:underline">Ver no {REDE[p.rede]}<ExternalLink size={13} aria-hidden /></a>}
          {p.post && <Link href={`/post?p=${p.post.id}`} className="font-semibold text-accent-text underline-offset-2 hover:underline">Abrir no BOSS</Link>}
        </p>
      </div>
    </li>
  );
}
