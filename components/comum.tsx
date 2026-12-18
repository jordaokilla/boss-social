"use client";
import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";
import { mensagem } from "@/lib/api";
import { enderecoFicheiro, ficheiroPublico } from "@/lib/config";
import { ESTADO, REDE } from "@/lib/formato";
import type { Capa, Estado, Rede } from "@/lib/tipos";

/** Faixa de erro de uma acção. */
export function Erro({ texto }: { texto: string | null | undefined }) {
  return texto ? <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger" role="alert">{texto}</p> : null;
}

export function ErroDeCarga({ erro, onTentar }: { erro: string; onTentar: () => void }) {
  return (
    <div className="card p-5" role="alert">
      <p className="text-[15px]">{erro}</p>
      <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={onTentar}>Tentar de novo</button>
    </div>
  );
}

/**
 * Carrega dados de uma função e volta a carregar quando `deps` mudam, quando se pede e quando o ecrã volta a aparecer.
 *
 * Só a resposta do pedido mais recente conta: um pedido mais antigo que chegue depois (por exemplo, a carga sem filtro
 * do quadro, que parte antes de se ler `?m=` do endereço) é deitado fora. E os dados só se mostram enquanto `deps` são
 * os do pedido que os trouxe: ao mudar de cliente ou de mês, o ecrã mostra «a carregar» em vez dos dados de outro.
 */
export function useCarga<T>(carregar: () => Promise<T>, deps: unknown[]) {
  const chave = JSON.stringify(deps);
  const [carga, setCarga] = useState<{ chave: string; dados: T } | null>(null);
  const [erro, setErro] = useState<{ chave: string; texto: string } | null>(null);
  const funcao = useRef(carregar);
  const chaveActual = useRef(chave);
  const ultimo = useRef(0);
  useEffect(() => {
    funcao.current = carregar;
    chaveActual.current = chave;
  });
  const recarregar = useCallback(async () => {
    const numero = ++ultimo.current;
    const deQue = chaveActual.current;
    try {
      const dados = await funcao.current();
      if (numero !== ultimo.current) return;
      setCarga({ chave: deQue, dados });
      setErro(null);
    } catch (err) {
      if (numero !== ultimo.current) return;
      setErro({ chave: deQue, texto: mensagem(err) });
    }
    // `chave` muda quando os dados a pedir mudam (a marca, o post, o mês): volta a carregar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  /** Mudar os dados no ecrã (por exemplo, depois de mover um post), sem os trocar pelos de outro pedido. */
  const setDados = useCallback((mudar: SetStateAction<T | null>) => {
    setCarga((c) => {
      if (!c) return c;
      const novos = typeof mudar === "function" ? (mudar as (d: T | null) => T | null)(c.dados) : mudar;
      return novos === null ? null : { chave: c.chave, dados: novos };
    });
  }, []);
  const dados = carga && carga.chave === chave ? carga.dados : null;
  useEffect(() => {
    const t = setTimeout(recarregar, 0);
    const aoVoltar = () => document.visibilityState === "visible" && recarregar();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [recarregar]);
  return { dados, erro: erro && erro.chave === chave ? erro.texto : null, recarregar, setDados };
}

/** Botão de acção que mostra «a fazer…» e o erro por baixo. */
export function useAccao() {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const fazer = useCallback(async <T,>(f: () => Promise<T>): Promise<T | null> => {
    setOcupado(true);
    setErro(null);
    try {
      return await f();
    } catch (err) {
      setErro(mensagem(err));
      return null;
    } finally {
      setOcupado(false);
    }
  }, []);
  return { ocupado, erro, setErro, fazer };
}

/** Escolha entre opções em botões (papel, formato). */
export function Escolha<T extends string>({ valor, opcoes, onMudar, nome }: { valor: T | null; opcoes: { v: T; nome: string }[]; onMudar: (v: T) => void; nome: string }) {
  return (
    <div role="radiogroup" aria-label={nome} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(opcoes.length, 3)}, minmax(0, 1fr))` }}>
      {opcoes.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={valor === o.v}
          onClick={() => onMudar(o.v)}
          className={`flex min-h-12 items-center justify-center rounded-xl border px-2 text-center text-sm font-semibold ${valor === o.v ? "border-strong bg-strong text-on-strong" : "border-line bg-surface"}`}
        >
          {o.nome}
        </button>
      ))}
    </div>
  );
}

const COR_ESTADO: Record<Estado, string> = {
  ideia: "bg-divider text-muted",
  preparar: "bg-divider text-ink",
  aprovacao: "bg-accent-soft text-accent-text",
  pronto: "bg-success-soft text-success",
  publicado: "bg-strong text-on-strong",
};

export function EstadoPill({ estado }: { estado: Estado }) {
  return <span className={`pill ${COR_ESTADO[estado]}`}>{ESTADO[estado]}</span>;
}

/** As redes de um post, em etiquetas pequenas. */
export function Redes({ redes }: { redes: Rede[] }) {
  if (!redes.length) return <span className="text-xs text-muted">Sem redes</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {redes.map((r) => <span key={r} className="rounded-md bg-divider px-1.5 py-0.5 text-[11px] font-semibold text-muted">{REDE[r]}</span>)}
    </span>
  );
}

/** A inicial ou o logótipo de uma marca, com a cor dela. */
export function Logo({ marca, lado = 36 }: { marca: { nome: string; logo: string | null; cor: string | null } | null; lado?: number }) {
  const estilo = { width: lado, height: lado };
  if (marca?.logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={ficheiroPublico(marca.logo)} alt="" style={estilo} className="shrink-0 rounded-lg border border-line bg-surface object-contain" />;
  }
  return (
    <span aria-hidden style={{ ...estilo, background: marca?.cor ?? undefined, fontSize: lado * 0.42 }}
      className={`flex shrink-0 items-center justify-center rounded-lg font-display font-bold ${marca?.cor ? "text-white" : "bg-divider text-muted"}`}>
      {(marca?.nome ?? "?").trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** A primeira imagem (ou o vídeo) de um post, em miniatura quadrada. */
export function Miniatura({ capa, className = "" }: { capa: Capa | null; className?: string }) {
  if (!capa) return null;
  const url = enderecoFicheiro(capa);
  return capa.tipo === "video"
    ? <video src={`${url}#t=0.1`} muted playsInline preload="metadata" className={`bg-divider object-cover ${className}`} />
    // eslint-disable-next-line @next/next/no-img-element
    : <img src={url} alt="" loading="lazy" className={`bg-divider object-cover ${className}`} />;
}
