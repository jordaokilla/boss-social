"use client";
import Link from "next/link";
import { CalendarDays, MessageSquareWarning, TextCursorInput, UserRound } from "lucide-react";
import { quando } from "@/lib/formato";
import { NOME_DA_REDE } from "@/lib/limites";
import type { PostResumo } from "@/lib/tipos";
import { EstadoPill, Logo, Miniatura } from "./comum";
import { EstadoRedes } from "./EstadoRedes";

/**
 * Um post numa lista ou numa coluna do quadro. Toca-se em qualquer sítio para abrir; os botões do rodapé (`extra`,
 * `accao`) ficam por cima do link e fazem a sua coisa sem abrir o post. `arrastar` torna o cartão arrastável (computador).
 */
export function CartaoPost({ post, comEstado = false, comMarca = true, comRedes = true, extra, accao, arrastar, aArrastar = false }: {
  post: PostResumo;
  comEstado?: boolean;
  comMarca?: boolean;
  comRedes?: boolean;
  extra?: React.ReactNode;
  /** O passo seguinte, num botão a toda a largura no fundo do cartão. */
  accao?: React.ReactNode;
  arrastar?: { onDragStart: (e: React.DragEvent) => void; onDragEnd: () => void };
  aArrastar?: boolean;
}) {
  const quem = post.responsavel?.nome?.split(" ")[0] ?? null;
  // As redes em que a legenda não cabe e que travam o post (o X publicado à mão só avisa, no editor).
  const faltam = post.estado === "publicado" ? [] : (post.acima ?? []).filter((a) => !a.manual).map((a) => `o ${NOME_DA_REDE[a.rede]}`);
  const faltamTexto = faltam.length <= 1 ? faltam.join("") : `${faltam.slice(0, -1).join(", ")} e ${faltam[faltam.length - 1]}`;
  return (
    <article draggable={!!arrastar} onDragStart={arrastar?.onDragStart} onDragEnd={arrastar?.onDragEnd}
      className={`card relative overflow-hidden transition hover:border-muted ${arrastar ? "cursor-grab active:cursor-grabbing" : ""} ${aArrastar ? "opacity-40" : ""}`}>
      <div className="flex gap-3 p-3">
        {post.capa
          ? <Miniatura capa={post.capa} className="h-16 w-16 shrink-0 rounded-lg" />
          : <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-divider text-[11px] font-semibold text-muted">Sem imagem</span>}
        <div className="min-w-0 flex-1">
          {/* O link cobre o cartão todo (::after), para se tocar em qualquer sítio. */}
          <Link href={`/post?p=${post.id}`} draggable={false} className="line-clamp-2 text-[15px] leading-snug font-semibold after:absolute after:inset-0 after:content-[''] focus-visible:outline-none after:focus-visible:rounded-2xl after:focus-visible:ring-2 after:focus-visible:ring-accent">
            {post.titulo}
          </Link>
          {comMarca && post.marca && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <Logo marca={post.marca} lado={16} />
              <span className="truncate">{post.marca.nome}</span>
            </p>
          )}
          <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1 whitespace-nowrap"><CalendarDays size={13} aria-hidden />{quando(post.data)}</span>
            {quem && <span className="inline-flex items-center gap-1 whitespace-nowrap" title={`Quem trata: ${post.responsavel!.nome}`}><UserRound size={13} aria-hidden /><span className="sr-only">Quem trata: </span>{quem}</span>}
            {comEstado && <EstadoPill estado={post.estado} />}
          </p>
        </div>
      </div>
      {post.alteracao && (post.estado === "preparar" || post.estado === "ideia") && (
        <p className="flex gap-2 border-t border-line bg-accent-soft px-3 py-2 text-xs font-medium text-accent-text">
          <MessageSquareWarning size={14} className="mt-0.5 shrink-0" aria-hidden />
          <span className="line-clamp-2">{post.alteracao_de === "agencia" ? "Para refazer" : "O cliente pediu"}: {post.alteracao}</span>
        </p>
      )}
      {faltam.length > 0 && (
        <p className="flex gap-2 border-t border-line bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
          <TextCursorInput size={14} className="mt-0.5 shrink-0" aria-hidden />
          <span className="line-clamp-2">{faltam.length === 1 ? `Falta a versão para ${faltamTexto}` : `Faltam as versões para ${faltamTexto}`}</span>
        </p>
      )}
      {(comRedes || extra) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2">
          {comRedes && <EstadoRedes post={post} />}
          {extra && <span className="relative z-[1]">{extra}</span>}
        </div>
      )}
      {accao && <div className="relative z-[1] border-t border-line p-2">{accao}</div>}
    </article>
  );
}
