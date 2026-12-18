"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { carregarParaPost } from "@/lib/ficheiros";
import { quando } from "@/lib/formato";
import { REDES, legendaPara, temVersao } from "@/lib/limites";
import { lerFicheiro, nomeDeSaida } from "@/lib/partilha";
import type { Eu, Post } from "@/lib/tipos";
import { Folha } from "./Folha";
import { Erro, useAccao, useCarga } from "./comum";

/** A mesma hora, uma semana depois (ou na primeira semana que ainda não passou). */
function semanaSeguinte(instante: string): string {
  const d = new Date(instante);
  do d.setUTCDate(d.getUTCDate() + 7); while (d.getTime() < Date.now());
  return d.toISOString();
}

/**
 * Duplicar um post: o mesmo conteúdo num post novo, «A preparar», para o mesmo cliente ou para outro. Serve para os
 * posts que se repetem todas as semanas e para levar a mesma ideia a outro cliente. O original não muda.
 */
export function DuplicarPost({ eu, post, antes, aberta, onFechar, onAbrir }: {
  eu: Eu;
  post: Post;
  /** Guarda o que estiver por guardar e devolve o post. */
  antes: () => Promise<Post>;
  aberta: boolean;
  onFechar: () => void;
  /** Abre o post novo. */
  onAbrir: (id: string) => void;
}) {
  return (
    <Folha aberta={aberta} titulo="Duplicar o post" onFechar={onFechar}>
      {aberta && <Formulario eu={eu} post={post} antes={antes} abrir={onAbrir} />}
    </Folha>
  );
}

function Formulario({ eu, post, antes, abrir }: { eu: Eu; post: Post; antes: () => Promise<Post>; abrir: (id: string) => void }) {
  const { dados: marcas, erro: erroDeCarga } = useCarga(() => api.marcas(), []);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [comFicheiros, setComFicheiros] = useState(true);
  const [naSemana, setNaSemana] = useState(!!post.data);
  const [passo, setPasso] = useState<{ i: number; n: number; p: number } | null>(null);
  const [feito, setFeito] = useState<{ id: string; falhados: number } | null>(null);
  const { ocupado, erro, fazer } = useAccao();
  if (erroDeCarga) return <Erro texto={erroDeCarga} />;
  if (!marcas) return <p className="text-sm text-muted">A carregar…</p>;
  const marca = escolhida ?? (marcas.some((m) => m.id === post.marca_id) ? post.marca_id : "");
  const n = post.lista_ficheiros.length;

  if (feito) {
    return (
      <div className="space-y-4">
        <p className="text-[15px]">
          O post foi duplicado, mas {feito.falhados === 1 ? "um ficheiro não passou" : `${feito.falhados} ficheiros não passaram`} para o novo. Carregue{feito.falhados === 1 ? "-o" : "-os"} outra vez no post novo.
        </p>
        <button type="button" className="btn btn-primary w-full" onClick={() => abrir(feito.id)}>Abrir o post novo</button>
      </div>
    );
  }

  const duplicar = () => fazer(async () => {
    const origem = await antes();
    const novo = await api.postGuardar({
      marca_id: marca,
      titulo: origem.titulo,
      legenda: origem.legenda,
      // A versão curta de cada rede (a do X, por exemplo), só das redes do post.
      legendas_rede: Object.fromEntries(REDES.filter((r) => origem.redes.includes(r) && temVersao(origem, r)).map((r) => [r, legendaPara(origem, r)])),
      formato: origem.formato,
      // Noutro cliente valem as redes dele.
      ...(marca === origem.marca_id ? { redes: origem.redes } : {}),
      notas: origem.notas,
      data: naSemana && origem.data ? semanaSeguinte(origem.data) : null,
      estado: "preparar",
      responsavel_id: origem.responsavel?.id ?? eu.user_id,
    });
    let falhados = 0;
    if (comFicheiros) {
      const lista = origem.lista_ficheiros;
      for (const [i, f] of lista.entries()) {
        setPasso({ i: i + 1, n: lista.length, p: 0 });
        try {
          const ficheiro = await lerFicheiro(f, nomeDeSaida(origem.titulo, f, i, lista.length));
          const r = await carregarParaPost(eu.company_id!, novo.id, ficheiro, (p) => setPasso({ i: i + 1, n: lista.length, p }));
          if (!r.junto) await api.ficheiroRegistar(novo.id, r.dados);
        } catch {
          falhados++;
        }
      }
    }
    if (falhados) setFeito({ id: novo.id, falhados });
    else abrir(novo.id);
  });

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void duplicar(); }}>
      <p className="text-sm text-muted">Cria um post novo, «A preparar», com a mesma ideia, a mesma legenda e as mesmas notas. Este post fica como está.</p>
      <div>
        <label className="field-label" htmlFor="d-marca">Para que cliente</label>
        <select id="d-marca" className="field" value={marca} disabled={ocupado} onChange={(e) => setEscolhida(e.target.value)} required>
          <option value="" disabled>Escolha o cliente</option>
          {marcas.map((m) => <option key={m.id} value={m.id}>{m.nome}{m.id === post.marca_id ? " (o mesmo)" : ""}</option>)}
        </select>
      </div>
      {n > 0 && (
        <label className="flex min-h-11 items-center gap-3 text-[15px]">
          <input type="checkbox" className="h-5 w-5 shrink-0" checked={comFicheiros} disabled={ocupado} onChange={(e) => setComFicheiros(e.target.checked)} />
          <span>Levar também {n === 1 ? (post.lista_ficheiros[0].tipo === "video" ? "o vídeo" : "a imagem") : `os ${n} ficheiros`}</span>
        </label>
      )}
      {post.data && (
        <label className="flex min-h-11 items-center gap-3 text-[15px]">
          <input type="checkbox" className="h-5 w-5 shrink-0" checked={naSemana} disabled={ocupado} onChange={(e) => setNaSemana(e.target.checked)} />
          <span>Marcar para a semana seguinte <span className="text-muted">({quando(semanaSeguinte(post.data))})</span></span>
        </label>
      )}
      {!post.data && <p className="hint">O post novo fica sem data: marque-a depois.</p>}
      {passo && (
        <div role="status" className="space-y-1.5">
          <p className="text-sm font-semibold text-muted">A copiar {passo.n > 1 ? `os ficheiros… ${passo.i} de ${passo.n}` : "o ficheiro…"}</p>
          <span className="block h-1.5 w-full overflow-hidden rounded-full bg-line">
            <span className="block h-full bg-accent transition-all" style={{ width: `${Math.round(((passo.i - 1 + passo.p) / passo.n) * 100)}%` }} />
          </span>
        </div>
      )}
      <Erro texto={erro} />
      <button type="submit" className="btn btn-primary w-full" disabled={ocupado || !marca}>{ocupado ? (passo ? "A copiar…" : "A duplicar…") : "Duplicar"}</button>
    </form>
  );
}
