"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Send } from "lucide-react";
import { api } from "@/lib/api";
import { quando } from "@/lib/formato";
import { NOME_DA_REDE, REDES } from "@/lib/limites";
import type { LoteEnviado, PostResumo, Rede } from "@/lib/tipos";
import { Folha } from "./Folha";
import { Erro, Miniatura, useAccao } from "./comum";
import { PartilharLink } from "./PartilharLink";

/** Um post sem legenda e sem ficheiros não tem nada para o cliente ver. */
const vazio = (p: PostResumo) => !p.legenda?.trim() && p.ficheiros === 0;
/**
 * Uma rede escolhida em que a legenda não cabe (falta a versão curta): a base recusa enviá-lo ao cliente. O X
 * publicado à mão (sem canal ligado) só avisa e não conta.
 */
const naoCabe = (p: PostResumo) => p.acima?.some((a) => !a.manual) ?? false;
/** Alterações pedidas pela agência por fazer: a base recusa enviá-lo até alguém dizer que já está refeito. */
const refazer = (p: PostResumo) => !!p.alteracao && p.alteracao_de === "agencia";
const seguem = (p: PostResumo) => !vazio(p) && !naoCabe(p) && !refazer(p);
/** «o X», «o X e o Threads», pela ordem das redes. */
function redesDe(posts: PostResumo[]): string {
  const redes = REDES.filter((r: Rede) => posts.some((p) => p.acima?.some((a) => a.rede === r && !a.manual))).map((r) => `o ${NOME_DA_REDE[r]}`);
  return redes.length <= 1 ? redes.join("") : `${redes.slice(0, -1).join(", ")} e ${redes[redes.length - 1]}`;
}

/**
 * Enviar ao cliente, de uma vez, os posts que estão «A preparar»: passam a «À espera do cliente» e abre-se o link
 * de aprovação, para a pessoa da agência o enviar do seu WhatsApp ou e-mail. O BOSS não envia nada ao cliente.
 */
export function EnviarAoCliente({ marca, posts, onFeito }: { marca: { id: string; nome: string; aprovacao: boolean; activo: boolean }; /** Os posts da marca (só contam os que estão «A preparar»). */ posts: PostResumo[]; onFeito: () => void }) {
  const [aberta, setAberta] = useState(false);
  const aPreparar = posts.filter((p) => p.estado === "preparar");
  const prontos = aPreparar.filter(seguem);
  if (!marca.aprovacao || !marca.activo) return null;
  // Depois de enviar, a lista fica vazia: a folha continua aberta, com o link.
  if (aPreparar.length === 0 && !aberta) return null;
  return (
    <>
      {aPreparar.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-2xl border border-line bg-surface px-4 py-3">
          <p className="min-w-0 flex-1 basis-52 text-[15px]">
            <strong>{aPreparar.length === 1 ? "1 post a preparar." : `${aPreparar.length} posts a preparar.`}</strong>{" "}
            <span className="text-muted">{prontos.length === 0 ? (aPreparar.some(refazer) ? "Há alterações pedidas por fazer: abra o post e confirme quando estiverem feitas." : aPreparar.some(naoCabe) ? "Falta a legenda, a imagem ou a versão curta de alguma rede para seguir para o cliente." : "Falta a legenda ou a imagem para seguir para o cliente.") : aPreparar.length === 1 ? "Quando estiver pronto, envie-o ao cliente." : "Envie os que estão prontos ao cliente, de uma vez."}</span>
          </p>
          {prontos.length > 0 && (
            <button type="button" className="btn btn-primary btn-sm w-full sm:w-auto" onClick={() => setAberta(true)}>
              <Send size={15} aria-hidden />{prontos.length === 1 ? "Enviar ao cliente" : `Enviar os ${prontos.length} ao cliente`}
            </button>
          )}
        </div>
      )}
      <Folha aberta={aberta} titulo="Enviar ao cliente" onFechar={() => { setAberta(false); onFeito(); }}>
        {aberta && <Passos marca={marca} posts={aPreparar} onEnviado={onFeito} />}
      </Folha>
    </>
  );
}

function Passos({ marca, posts, onEnviado }: { marca: { id: string; nome: string }; posts: PostResumo[]; onEnviado: () => void }) {
  // A lista com que a folha abriu: depois de enviar, os posts saem de «A preparar» e a lista de fora muda.
  const [lista] = useState(posts);
  const [escolhidos, setEscolhidos] = useState<string[]>(() => posts.filter(seguem).map((p) => p.id));
  // Os que não seguem por falta da versão curta de uma rede: ficam a preparar e o resumo diz o que falta.
  const curtos = lista.filter((p) => !vazio(p) && naoCabe(p));
  const [feito, setFeito] = useState<LoteEnviado | null>(null);
  const { ocupado, erro, fazer } = useAccao();

  if (feito) {
    const n = feito.enviados.length;
    return (
      <div className="space-y-4">
        {n > 0 ? (
          <p className="flex items-start gap-2.5 rounded-xl bg-success-soft px-4 py-3 text-[15px] font-medium text-success" role="status">
            <Check size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span>{n === 1 ? "1 post está" : `${n} posts estão`} à espera do cliente. Agora envie-lhe o link.</span>
          </p>
        ) : (
          <p className="rounded-xl bg-accent-soft px-4 py-3 text-[15px] text-accent-text" role="status">Nenhum post seguiu para o cliente.</p>
        )}
        {feito.falhados.length > 0 && (
          <div className="rounded-xl border border-line px-4 py-3 text-sm">
            <p className="font-semibold">{feito.falhados.length === 1 ? "Um post ficou" : `${feito.falhados.length} posts ficaram`} a preparar:</p>
            <ul className="mt-1.5 space-y-1.5 text-muted">
              {feito.falhados.map((f) => <li key={f.id}><span className="font-semibold text-ink">{f.titulo}</span> · {f.motivo}</li>)}
            </ul>
          </div>
        )}
        {curtos.length > 0 && (
          <div className="rounded-xl border border-line px-4 py-3 text-sm">
            <p className="font-semibold">
              {curtos.length === 1 ? "1 post não seguiu" : `${curtos.length} posts não seguiram`}: falta a versão para {redesDe(curtos)}. {curtos.length === 1 ? "Abra-o para a escrever." : "Abra-os para a escrever."}
            </p>
            <ul className="mt-1.5 space-y-1.5">
              {curtos.map((p) => <li key={p.id}><Link href={`/post?p=${p.id}`} className="font-semibold underline">{p.titulo}</Link></li>)}
            </ul>
          </div>
        )}
        {n > 0 && <PartilharLink link={feito.link} marca={marca.nome} />}
      </div>
    );
  }

  const troca = (id: string) => setEscolhidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]));
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      void fazer(async () => { setFeito(await api.postsPedirAprovacao(marca.id, escolhidos)); onEnviado(); });
    }}>
      <p className="text-sm text-muted">Os posts escolhidos passam a «À espera do cliente». A seguir aparece o link, para o enviar a {marca.nome} do seu WhatsApp ou e-mail.</p>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {lista.map((p) => {
          const semNada = vazio(p);
          const curto = !semNada && naoCabe(p);
          const porRefazer = !semNada && !curto && refazer(p);
          const fora = semNada || curto || porRefazer;
          return (
            <li key={p.id} className="flex items-center gap-2 pr-3.5">
              <label className={`flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 pl-3.5 ${fora ? "" : "cursor-pointer"}`}>
                <input type="checkbox" className={`h-5 w-5 shrink-0 ${fora ? "opacity-60" : ""}`} checked={escolhidos.includes(p.id)} disabled={fora || ocupado} onChange={() => troca(p.id)} />
                {p.capa
                  ? <Miniatura capa={p.capa} className={`h-11 w-11 shrink-0 rounded-lg ${fora ? "opacity-60" : ""}`} />
                  : <span aria-hidden className="h-11 w-11 shrink-0 rounded-lg bg-divider" />}
                <span className="min-w-0 flex-1">
                  <span className={`line-clamp-2 text-[15px] leading-snug font-semibold ${fora ? "text-muted" : ""}`}>{p.titulo}</span>
                  {porRefazer
                    ? <span className="block text-xs font-semibold text-accent-text">Alterações pedidas por fazer</span>
                    : curto
                    ? <span className="block text-xs font-semibold text-danger">Falta a versão para {redesDe([p])}</span>
                    : <span className="block text-xs text-muted">{semNada ? "Vazio: falta a legenda ou a imagem" : quando(p.data)}</span>}
                </span>
              </label>
              {(curto || porRefazer) && <Link href={`/post?p=${p.id}`} className="btn btn-ghost btn-sm shrink-0">Abrir</Link>}
            </li>
          );
        })}
      </ul>
      <Erro texto={erro} />
      <button type="submit" className="btn btn-primary w-full" disabled={ocupado || escolhidos.length === 0}>
        <Send size={16} aria-hidden />{ocupado ? "A enviar…" : escolhidos.length === 1 ? "Enviar 1 post ao cliente" : `Enviar ${escolhidos.length} posts ao cliente`}
      </button>
    </form>
  );
}
