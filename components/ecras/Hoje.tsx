"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight, CircleAlert, Clock, MessageCircle, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { COLUNAS, REDE, estadoContado, haQuanto, jaPassou, quando } from "@/lib/formato";
import type { Eu, LinkAprovacao, PostResumo, Rede } from "@/lib/tipos";
import { CartaoPost } from "@/components/CartaoPost";
import { Folha } from "@/components/Folha";
import { Erro, ErroDeCarga, Logo, useAccao, useCarga } from "@/components/comum";
import { Carregar, Moldura } from "@/components/Moldura";
import { NovoPost } from "@/components/NovoPost";
import { PartilharLink } from "@/components/PartilharLink";

export function Hoje() {
  return <Moldura>{(eu) => <Conteudo eu={eu} />}</Moldura>;
}

function Seccao({ titulo, texto, children }: { titulo: string; texto?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <div>
        <h2 className="font-display text-base font-bold">{titulo}</h2>
        {texto && <p className="text-sm text-muted">{texto}</p>}
      </div>
      {children}
    </section>
  );
}

/** As redes e a hora de um post por publicar. No telemóvel muda de linha, em vez de sair do cartão. */
function Prazo({ redes, texto, atraso = false }: { redes: Rede[]; texto: string; atraso?: boolean }) {
  const Icone = atraso ? CircleAlert : Clock;
  return (
    <span className={`inline-flex max-w-full items-start gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${atraso ? "bg-danger-soft text-danger" : "bg-success-soft text-success"}`}>
      <Icone size={13} className="mt-0.5 shrink-0" aria-hidden />
      <span className="min-w-0">{redes.map((r) => REDE[r]).join(" e ")}{texto ? <> · {texto}</> : null}</span>
    </span>
  );
}

function Conteudo({ eu }: { eu: Eu }) {
  const { dados, erro, recarregar } = useCarga(() => api.painel(), []);
  const [novo, setNovo] = useState(false);
  const [lembrete, setLembrete] = useState<{ marca: string; link: LinkAprovacao } | null>(null);
  const lembrar = useAccao();
  if (erro && !dados) return <ErroDeCarga erro={erro} onTentar={recarregar} />;
  if (!dados) return <Carregar />;
  const vazio = dados.marcas === 0;
  const nada = !dados.publicar.length && !dados.falhadas.length && !dados.alteracoes.length && !dados.a_espera.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h1 className="h-title">Hoje</h1>
        {!vazio && <button type="button" className="btn btn-primary btn-sm" onClick={() => setNovo(true)}><Plus size={16} aria-hidden />Novo post</button>}
      </div>

      {vazio ? (
        <div className="card space-y-3 p-6 text-center">
          <h2 className="h-title">Comece pelo seu primeiro cliente</h2>
          <p className="mx-auto max-w-md text-[15px] text-muted">
            Crie o cliente (a marca), prepare os posts, envie o link para ele aprovar e publique nas redes. São quatro passos.
          </p>
          <Link href="/marcas?novo=1" className="btn btn-primary mx-auto">Criar o primeiro cliente</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {COLUNAS.map((c) => {
            const n = dados.contagem[c as keyof typeof dados.contagem] ?? 0;
            return (
              <Link key={c} href={`/quadro?c=${c}`} className="card flex items-end justify-between gap-2 p-3.5 transition hover:border-muted">
                <span>
                  <span className="block font-display text-2xl font-bold tabular-nums">{n}</span>
                  <span className="block text-sm text-muted">{estadoContado(c, n)}</span>
                </span>
                <ChevronRight size={16} className="mb-0.5 shrink-0 text-muted" aria-hidden />
              </Link>
            );
          })}
        </div>
      )}

      {dados.ligacoes_em_erro > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger" role="status">
          <p className="flex min-w-0 flex-1 basis-64 items-start gap-2.5">
            <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span>Uma conta ligada deixou de funcionar. {eu.papel === "gestor" ? "Ligue-a outra vez em Gestão." : "Peça a um gestor para a ligar outra vez."} Até lá, as redes dessa conta publicam-se à mão.</span>
          </p>
          {eu.papel === "gestor" && <Link href="/gestao" className="btn btn-ghost btn-sm w-full sm:w-auto">Abrir Gestão</Link>}
        </div>
      )}

      {dados.falhadas.length > 0 && (
        <Seccao titulo="Não foi possível publicar" texto="Abra o post para ver a razão e tentar outra vez, ou publique à mão.">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {porPost(dados.falhadas.map((f) => ({ ...f, para: "" }))).map((g) => (
              <CartaoPost key={g.post.id} post={g.post} comRedes={false}
                extra={<Prazo redes={g.redes} texto="falhou" atraso />} />
            ))}
          </div>
        </Seccao>
      )}

      {dados.publicar.length > 0 && (
        <Seccao titulo="Para publicar à mão" texto="Já aprovados e na hora. Abra o post para copiar a legenda e descarregar os ficheiros.">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {porPost(dados.publicar).map((g) => (
              <CartaoPost key={g.post.id} post={g.post} comRedes={false}
                extra={jaPassou(g.para)
                  ? <Prazo redes={g.redes} texto={`em atraso desde ${quando(g.para)}`} atraso />
                  : <Prazo redes={g.redes} texto={quando(g.para)} />} />
            ))}
          </div>
        </Seccao>
      )}

      {/* Os pedidos da agência («Pedir alterações») e os do cliente vêm na mesma lista; cada um no seu título. */}
      {[{ titulo: "Para refazer", posts: dados.alteracoes.filter((p) => p.alteracao_de === "agencia") },
        { titulo: "O cliente pediu alterações", posts: dados.alteracoes.filter((p) => p.alteracao_de !== "agencia") }]
        .filter((g) => g.posts.length > 0).map((g) => (
          <Seccao key={g.titulo} titulo={g.titulo}>
            <div className="grid gap-2.5 sm:grid-cols-2">{g.posts.map((p) => <CartaoPost key={p.id} post={p} />)}</div>
          </Seccao>
        ))}

      {dados.a_espera.length > 0 && (
        <Seccao titulo="À espera do cliente há mais de dois dias" texto="Vale a pena lembrá-lo: o botão abre o seu WhatsApp ou o seu e-mail com a mensagem já escrita.">
          <Erro texto={lembrar.erro} />
          <div className="space-y-4">
            {porMarca(dados.a_espera).map((g) => (
              <div key={g.id} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <p className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                    <Logo marca={g.marca} lado={24} />
                    <span className="truncate">{g.marca?.nome}</span>
                    <span className="shrink-0 font-medium text-muted">· {g.posts.length === 1 ? "1 post" : `${g.posts.length} posts`}</span>
                  </p>
                  <button type="button" className="btn btn-ghost btn-sm shrink-0" disabled={lembrar.ocupado}
                    onClick={() => lembrar.fazer(async () => setLembrete({ marca: g.marca?.nome ?? "a marca", link: await api.marcaLink(g.id) }))}>
                    <MessageCircle size={15} aria-hidden />Lembrar o cliente
                  </button>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">{g.posts.map((p) => <CartaoPost key={p.id} post={p} comMarca={false} />)}</div>
              </div>
            ))}
          </div>
        </Seccao>
      )}

      {!vazio && nada && (
        <div className="card p-5 text-center text-[15px] text-muted">Nada à sua espera por agora. Os posts na hora de publicar e as respostas dos clientes aparecem aqui.</div>
      )}

      {dados.novidades.length > 0 && (
        <Seccao titulo="O que os clientes responderam" texto="Nos últimos sete dias.">
          <ul className="card divide-y divide-line">
            {dados.novidades.slice(0, 12).map((n, i) => (
              <li key={`${n.post_id}-${i}`}>
                <Link href={`/post?p=${n.post_id}`} className="block px-4 py-3 hover:bg-divider/50">
                  <p className="text-[15px]">
                    <strong>{n.quem ?? "O cliente"}</strong> {n.tipo === "aprovado" ? "aprovou" : "pediu uma alteração em"} «{n.titulo}»
                  </p>
                  {n.tipo !== "aprovado" && n.texto && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{n.texto}</p>}
                  <p className="mt-0.5 text-xs text-muted">{n.marca} · {haQuanto(n.quando)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Seccao>
      )}

      <NovoPost aberta={novo} onFechar={() => setNovo(false)} />
      <Folha aberta={!!lembrete} titulo={lembrete ? `Lembrar ${lembrete.marca}` : ""} onFechar={() => setLembrete(null)}>
        {lembrete && <PartilharLink link={lembrete.link} marca={lembrete.marca} lembrete />}
      </Folha>
    </div>
  );
}

/** Os posts à espera, juntos por cliente: lembra-se o cliente uma vez, por todos. */
function porMarca(lista: PostResumo[]): { id: string; marca: PostResumo["marca"]; posts: PostResumo[] }[] {
  const grupos = new Map<string, { id: string; marca: PostResumo["marca"]; posts: PostResumo[] }>();
  for (const p of lista) {
    const g = grupos.get(p.marca_id);
    if (g) g.posts.push(p);
    else grupos.set(p.marca_id, { id: p.marca_id, marca: p.marca, posts: [p] });
  }
  return [...grupos.values()];
}

/** Um post que sai em várias redes aparece uma só vez, com as redes juntas. */
function porPost<T extends { rede: Rede; para: string; post: PostResumo }>(lista: T[]): { post: PostResumo; redes: Rede[]; para: string }[] {
  const grupos = new Map<string, { post: PostResumo; redes: Rede[]; para: string }>();
  for (const x of lista) {
    const g = grupos.get(x.post.id);
    if (g) g.redes.push(x.rede);
    else grupos.set(x.post.id, { post: x.post, redes: [x.rede], para: x.para });
  }
  return [...grupos.values()];
}
