"use client";
import { CircleAlert, Check, Clock, Hand, Send, type LucideIcon } from "lucide-react";
import { REDE } from "@/lib/formato";
import { type EstadoRede, redesDoPost, resumoDasRedes } from "@/lib/estadoRedes";
import type { PostResumo } from "@/lib/tipos";
import { Redes } from "./comum";

// Cada estado lê-se pelo ícone e pela palavra, não só pela cor.
const ESTILO: Record<EstadoRede, { Icone: LucideIcon; classe: string; texto: string; sufixo?: string }> = {
  publicado: { Icone: Check, classe: "bg-success-soft text-success", texto: "publicado" },
  falhou: { Icone: CircleAlert, classe: "bg-danger-soft text-danger", texto: "falhou" },
  mao: { Icone: Hand, classe: "border border-dashed border-accent/60 bg-accent-soft text-accent-text", texto: "por publicar à mão", sufixo: "à mão" },
  agendado: { Icone: Clock, classe: "bg-divider text-muted", texto: "agendado" },
  a_enviar: { Icone: Send, classe: "bg-accent-soft text-accent-text", texto: "a enviar" },
};

/**
 * As redes do post no cartão. Depois de pronto, cada rede mostra o seu estado (publicado, falhou, à mão, agendado) e,
 * quando saiu só em parte, uma frase curta diz o que falta. Antes de pronto, só os nomes.
 */
export function EstadoRedes({ post }: { post: PostResumo }) {
  const redes = redesDoPost(post);
  if (!redes.some((r) => r.estado)) return <Redes redes={post.redes} />;
  const resumo = resumoDasRedes(post);
  return (
    <div className="min-w-0 flex-1 space-y-1.5">
      <ul className="flex flex-wrap gap-1" aria-label="Estado em cada rede">
        {redes.map(({ rede, estado }) => {
          if (!estado) return <li key={rede} className="rounded-md bg-divider px-1.5 py-0.5 text-[11px] font-semibold text-muted">{REDE[rede]}</li>;
          const e = ESTILO[estado];
          return (
            <li key={rede} title={`${REDE[rede]}: ${e.texto}`} className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${e.classe}`}>
              <e.Icone size={12} strokeWidth={2.5} aria-hidden className="shrink-0" />
              {REDE[rede]}
              {e.sufixo && <span aria-hidden className="font-medium">· {e.sufixo}</span>}
              <span className="sr-only">: {e.texto}</span>
            </li>
          );
        })}
      </ul>
      {resumo && <p className="text-xs font-medium text-ink">{resumo}</p>}
    </div>
  );
}
