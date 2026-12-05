"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import { REDE } from "@/lib/formato";
import type { Eu, Rede } from "@/lib/tipos";
import { Folha } from "@/components/Folha";
import { Erro, ErroDeCarga, Logo, useAccao, useCarga } from "@/components/comum";
import { Carregar, Moldura } from "@/components/Moldura";

export function Marcas() {
  return <Moldura>{(eu) => <Conteudo eu={eu} />}</Moldura>;
}

function Conteudo({ eu }: { eu: Eu }) {
  const [arquivadas, setArquivadas] = useState(false);
  const { dados, erro, recarregar } = useCarga(() => api.marcas(arquivadas), [arquivadas]);
  const [novo, setNovo] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("novo") === "1") setTimeout(() => setNovo(true), 0);
  }, []);
  if (erro && !dados) return <ErroDeCarga erro={erro} onTentar={recarregar} />;
  if (!dados) return <Carregar />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="h-title">Clientes</h1>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setNovo(true)}><Plus size={16} aria-hidden />Novo cliente</button>
      </div>
      {dados.length === 0 ? (
        <div className="card space-y-3 p-6 text-center">
          <h2 className="h-title">Ainda não tem clientes</h2>
          <p className="mx-auto max-w-md text-[15px] text-muted">Cada cliente tem a sua marca (cores, tom, público), os seus posts e o seu link de aprovação.</p>
          <button type="button" className="btn btn-primary mx-auto" onClick={() => setNovo(true)}>Criar o primeiro cliente</button>
        </div>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {dados.map((m) => (
            <li key={m.id}>
              <Link href={`/marca?m=${m.id}`} className={`card flex h-full items-start gap-3 p-4 transition hover:border-muted ${m.activo ? "" : "opacity-60"}`}>
                <Logo marca={m} lado={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[15px] font-bold">{m.nome}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {m.activo
                      ? [m.posts.preparar + m.posts.ideia > 0 && `${m.posts.preparar + m.posts.ideia} em curso`, m.posts.aprovacao > 0 && `${m.posts.aprovacao} à espera do cliente`, m.posts.pronto > 0 && `${m.posts.pronto} ${m.posts.pronto === 1 ? "pronto" : "prontos"}`]
                          .filter(Boolean).join(" · ") || "Sem posts em curso"
                      : "Arquivado"}
                  </p>
                  <p className="mt-1.5 text-xs text-muted">{m.redes.map((r) => REDE[r]).join(", ") || "Sem redes"}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {eu.papel === "gestor" && (
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-muted">
          <input type="checkbox" className="h-5 w-5" checked={arquivadas} onChange={(e) => setArquivadas(e.target.checked)} />Mostrar também os arquivados
        </label>
      )}
      <Folha aberta={novo} titulo="Novo cliente" onFechar={() => setNovo(false)}>{novo && <Novo eu={eu} />}</Folha>
    </div>
  );
}

export function EscolherRedes({ todas, valor, onMudar }: { todas: Rede[]; valor: Rede[]; onMudar: (r: Rede[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {todas.map((r) => {
        const on = valor.includes(r);
        return (
          <button key={r} type="button" role="checkbox" aria-checked={on} onClick={() => onMudar(on ? valor.filter((x) => x !== r) : todas.filter((x) => x === r || valor.includes(x)))}
            className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${on ? "border-strong bg-strong text-on-strong" : "border-line bg-surface text-muted"}`}>
            {REDE[r]}
          </button>
        );
      })}
    </div>
  );
}

function Novo({ eu }: { eu: Eu }) {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [redes, setRedes] = useState<Rede[]>(["instagram", "facebook"]);
  const [aprovacao, setAprovacao] = useState(true);
  const { ocupado, erro, fazer } = useAccao();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void fazer(async () => { const m = await api.marcaGuardar({ nome: nome.trim(), redes, aprovacao }); router.push(`/marca?m=${m.id}&novo=1`); }); }}>
      <div>
        <label className="field-label" htmlFor="m-nome">Nome do cliente</label>
        <input id="m-nome" className="field" value={nome} maxLength={120} required autoFocus placeholder="Por exemplo: Pastelaria Doce Lar" onChange={(e) => setNome(e.target.value)} />
      </div>
      <div>
        <p className="field-label">Em que redes publica</p>
        <EscolherRedes todas={eu.redes} valor={redes} onMudar={setRedes} />
      </div>
      <label className="flex items-start gap-3 rounded-xl border border-line p-3.5">
        <input type="checkbox" className="mt-0.5 h-5 w-5" checked={aprovacao} onChange={(e) => setAprovacao(e.target.checked)} />
        <span>
          <span className="block text-[15px] font-semibold">O cliente aprova os posts antes de saírem</span>
          <span className="block text-sm text-muted">Recebe um link e aprova ou pede alterações, sem conta nem palavra-passe.</span>
        </span>
      </label>
      <Erro texto={erro} />
      <button type="submit" className="btn btn-primary w-full" disabled={ocupado || !nome.trim()}>{ocupado ? "A criar…" : "Criar cliente"}</button>
      <p className="text-xs text-muted">A seguir pode pôr o logótipo, as cores, o tom e o público: é o que o BOSS AI usa para escrever as legendas.</p>
    </form>
  );
}
