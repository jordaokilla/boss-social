"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { mensagem } from "@/lib/api";

export type EstadoGuardar = "" | "a guardar" | "guardado" | "erro";

/**
 * Guarda sozinho o que a pessoa escreve, pouco depois de parar de escrever, e antes de sair do ecrã. Compara com o que
 * foi guardado da última vez (e não com o que a base devolve, que pode vir arrumado de outra maneira), para nunca
 * guardar em círculo nem apagar o que a pessoa está a escrever.
 *
 * `valor` deve vir já arrumado (textos sem espaços nas pontas, listas pela mesma ordem). `guardar` recebe o valor novo e
 * o que estava guardado antes, e `vivo` diz se o ecrã ainda está aberto (ao sair, guarda-se sem mexer no ecrã).
 */
export function useGuardarSozinho<T>(valor: T, inicial: T, guardar: (novo: T, antes: T, vivo: boolean) => Promise<void>, pode: boolean, espera = 1200) {
  const [base, setBase] = useState(() => JSON.stringify(inicial));
  const [estado, setEstado] = useState<EstadoGuardar>("");
  const [erro, setErro] = useState<string | null>(null);
  const texto = JSON.stringify(valor);
  const valorRef = useRef(texto);
  const baseRef = useRef(base);
  const guardarRef = useRef(guardar);
  const podeRef = useRef(pode);
  const emCurso = useRef<Promise<void> | null>(null);
  const vivo = useRef(true);
  useEffect(() => {
    valorRef.current = texto;
    guardarRef.current = guardar;
    podeRef.current = pode;
  });

  /** Guarda já o que houver por guardar (e espera pelo que estiver a meio). */
  const agora = useCallback(async () => {
    while (emCurso.current) {
      try { await emCurso.current; } catch { /* a falha já ficou à vista */ }
    }
    const novo = valorRef.current;
    if (novo === baseRef.current || !podeRef.current) return;
    const antes = JSON.parse(baseRef.current) as T;
    if (vivo.current) setEstado("a guardar");
    const pedido = guardarRef.current(JSON.parse(novo) as T, antes, vivo.current);
    emCurso.current = pedido;
    try {
      await pedido;
      baseRef.current = novo;
      if (vivo.current) {
        setBase(novo);
        setEstado("guardado");
        setErro(null);
      }
    } catch (err) {
      if (vivo.current) {
        setEstado("erro");
        setErro(mensagem(err));
      }
      throw err;
    } finally {
      emCurso.current = null;
    }
  }, []);

  const sujo = texto !== base;
  useEffect(() => {
    if (!sujo || !pode) return;
    const t = setTimeout(() => { void agora().catch(() => {}); }, espera);
    return () => clearTimeout(t);
  }, [texto, sujo, pode, agora, espera]);

  // Fechar o separador ou recarregar com alterações por guardar: o navegador pergunta antes.
  const pendente = sujo || estado === "a guardar";
  useEffect(() => {
    if (!pendente) return;
    const aoSair = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aoSair);
    return () => window.removeEventListener("beforeunload", aoSair);
  }, [pendente]);

  // Sair do ecrã dentro da aplicação (voltar, outro separador): guarda o que faltar.
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
      void agora().catch(() => {});
    };
  }, [agora]);

  return { sujo, estado: sujo && estado === "guardado" ? "" : estado, erro, agora };
}

/** «A guardar…», «Guardado» ou a falha, ao lado do título do ecrã. */
export function SinalGuardar({ estado, sujo }: { estado: EstadoGuardar; sujo: boolean }) {
  if (estado === "a guardar") return <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted" role="status"><LoaderCircle size={13} className="animate-spin" aria-hidden />A guardar…</span>;
  if (estado === "erro") return <span className="inline-flex items-center gap-1 text-xs font-semibold text-danger" role="status"><CircleAlert size={13} aria-hidden />Não guardado</span>;
  if (sujo) return <span className="text-xs font-semibold text-muted" role="status">Por guardar…</span>;
  if (estado === "guardado") return <span className="inline-flex items-center gap-1 text-xs font-semibold text-success" role="status"><Check size={13} aria-hidden />Guardado</span>;
  return null;
}

/** A falha ao guardar, presa ao fundo do ecrã, com «Tentar de novo». */
export function FalhaGuardar({ erro, onTentar }: { erro: string | null; onTentar: () => void }) {
  if (!erro) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 backdrop-blur" role="alert">
      <div className="container-x flex max-w-3xl flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
        <p className="flex min-w-0 flex-1 gap-1.5 text-sm font-medium text-danger"><CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden /><span>Não foi possível guardar: {erro}</span></p>
        <button type="button" className="btn btn-primary btn-sm" onClick={onTentar}>Tentar de novo</button>
      </div>
    </div>
  );
}
