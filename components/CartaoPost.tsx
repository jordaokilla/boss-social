"use client";
import Link from "next/link";
import { CalendarDays, MessageSquareWarning } from "lucide-react";
import { quando } from "@/lib/formato";
import type { PostResumo } from "@/lib/tipos";
import { EstadoPill, Logo, Miniatura, Redes } from "./comum";

/** Um post numa lista ou numa coluna do quadro. Toca-se para abrir. */
export function CartaoPost({ post, comEstado = false, comMarca = true, comRedes = true, extra }: { post: PostResumo; comEstado?: boolean; comMarca?: boolean; comRedes?: boolean; extra?: React.ReactNode }) {
  return (
    <Link href={`/post?p=${post.id}`} className="card block overflow-hidden transition hover:border-muted">
      <div className="flex gap-3 p-3">
        {post.capa
          ? <Miniatura capa={post.capa} className="h-16 w-16 shrink-0 rounded-lg" />
          : <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-divider text-[11px] font-semibold text-muted">Sem imagem</span>}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] leading-snug font-semibold">{post.titulo}</p>
          {comMarca && post.marca && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <Logo marca={post.marca} lado={16} />
              <span className="truncate">{post.marca.nome}</span>
            </p>
          )}
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1 whitespace-nowrap"><CalendarDays size={13} aria-hidden />{quando(post.data)}</span>
            {comEstado && <EstadoPill estado={post.estado} />}
          </p>
        </div>
      </div>
      {post.alteracao && post.estado === "preparar" && (
        <p className="flex gap-2 border-t border-line bg-accent-soft px-3 py-2 text-xs font-medium text-accent-text">
          <MessageSquareWarning size={14} className="mt-0.5 shrink-0" aria-hidden />
          <span className="line-clamp-2">O cliente pediu: {post.alteracao}</span>
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2">
        {comRedes && <Redes redes={post.redes} />}
        {extra}
      </div>
    </Link>
  );
}
