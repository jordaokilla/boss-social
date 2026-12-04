"use client";
import Link from "next/link";
import { useState } from "react";
import { CircleAlert, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { COLUNAS, ESTADO, REDE, haQuanto, quando } from "@/lib/formato";
import type { Eu, PostResumo, Rede } from "@/lib/tipos";
import { CartaoPost } from "@/components/CartaoPost";
import { ErroDeCarga, useCarga } from "@/components/comum";
import { Carregar, Moldura } from "@/components/Moldura";
import { NovoPost } from "@/components/NovoPost";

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

function Conteudo({ eu }: { eu: Eu }) {
  const { dados, erro, recarregar } = useCarga(() => api.painel(), []);
  const [novo, setNovo] = useState(false);
  if (erro && !dados) return <ErroDeCarga erro={erro} onTentar={recarregar} />;
  if (!dados) return <Carregar />;
  const vazio = dados.marcas === 0;
  const nada = !dados.publicar.length && !dados.falhadas.length && !dados.alteracoes.length && !dados.a_espera.length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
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
          {COLUNAS.map((c) => (
            <Link key={c} href={`/quadro?c=${c}`} className="card p-3.5 transition hover:border-muted">
              <p className="font-display text-2xl font-bold tabular-nums">{dados.contagem[c as keyof typeof dados.contagem] ?? 0}</p>
              <p className="text-sm text-muted">{ESTADO[c]}</p>
            </Link>
          ))}
        </div>
      )}

      {dados.ligacoes_em_erro > 0 && (
        <Link href={eu.papel === "gestor" ? "/gestao" : "/hoje"} className="flex items-start gap-2.5 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />
          <span>Uma conta ligada deixou de funcionar. {eu.papel === "gestor" ? "Toque para a ligar outra vez em Gestão." : "Peça a um gestor para a ligar outra vez."} Até lá, as redes dessa conta publicam-se à mão.</span>
        </Link>
      )}

      {dados.falhadas.length > 0 && (
        <Seccao titulo="Não foi possível publicar" texto="Abra o post para ver a razão e tentar outra vez, ou publique à mão.">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {porPost(dados.falhadas.map((f) => ({ ...f, para: "" }))).map((g) => (
              <CartaoPost key={g.post.id} post={g.post} comRedes={false}
                extra={<span className="pill bg-danger-soft text-danger">{g.redes.map((r) => REDE[r]).join(" e ")}: falhou</span>} />
            ))}
          </div>
        </Seccao>
      )}

      {dados.publicar.length > 0 && (
        <Seccao titulo="Para publicar à mão" texto="Já aprovados e na hora. Abra o post para copiar a legenda e descarregar os ficheiros.">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {porPost(dados.publicar).map((g) => (
              <CartaoPost key={g.post.id} post={g.post} comRedes={false}
                extra={<span className="pill bg-success-soft text-success">{g.redes.map((r) => REDE[r]).join(" e ")} · {quando(g.para)}</span>} />
            ))}
          </div>
        </Seccao>
      )}

      {dados.alteracoes.length > 0 && (
        <Seccao titulo="O cliente pediu alterações">
          <div className="grid gap-2.5 sm:grid-cols-2">{dados.alteracoes.map((p) => <CartaoPost key={p.id} post={p} />)}</div>
        </Seccao>
      )}

      {dados.a_espera.length > 0 && (
        <Seccao titulo="À espera do cliente há mais de dois dias" texto="Vale a pena lembrá-lo: abra o post e envie o link outra vez.">
          <div className="grid gap-2.5 sm:grid-cols-2">{dados.a_espera.map((p) => <CartaoPost key={p.id} post={p} />)}</div>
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
    </div>
  );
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
