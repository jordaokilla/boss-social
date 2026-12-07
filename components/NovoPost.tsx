"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { doCampoData, paraCampoData } from "@/lib/formato";
import { Folha } from "./Folha";
import { Erro, useAccao, useCarga } from "./comum";
import { DatasRapidas } from "./DatasRapidas";
import { useSessao } from "@/lib/sessao";

/** Criar um post: escolhe-se o cliente e escreve-se a ideia em poucas palavras. O resto faz-se no ecrã do post. */
export function NovoPost({ aberta, onFechar, marca, data }: { aberta: boolean; onFechar: () => void; marca?: string | null; data?: string | null }) {
  return (
    <Folha aberta={aberta} titulo="Novo post" onFechar={onFechar}>
      {aberta && <Formulario marca={marca ?? null} data={data ?? null} />}
    </Folha>
  );
}

function Formulario({ marca, data }: { marca: string | null; data: string | null }) {
  const router = useRouter();
  const { dados: marcas, erro: erroDeCarga } = useCarga(() => api.marcas(), []);
  const [escolhida, setEscolhida] = useState<string>(marca ?? "");
  const [titulo, setTitulo] = useState("");
  const [quando, setQuando] = useState(paraCampoData(data));
  const sessao = useSessao();
  const eu = sessao.estado.fase === "pronto" ? sessao.estado.eu : null;
  const { ocupado, erro, fazer } = useAccao();
  if (erroDeCarga) return <Erro texto={erroDeCarga} />;
  if (!marcas) return <p className="text-sm text-muted">A carregar…</p>;
  if (marcas.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-[15px] text-muted">Primeiro crie o cliente para quem vai publicar.</p>
        <Link href="/marcas?novo=1" className="btn btn-primary w-full">Criar o primeiro cliente</Link>
      </div>
    );
  }
  const id = escolhida || (marcas.length === 1 ? marcas[0].id : "");
  const criar = (estado: "ideia" | "preparar") =>
    fazer(async () => {
      const dia = doCampoData(quando);
      const p = await api.postGuardar({ marca_id: id, titulo: titulo.trim(), estado, ...(dia ? { data: dia } : {}), ...(eu ? { responsavel_id: eu.user_id } : {}) });
      router.push(`/post?p=${p.id}`);
    });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void criar("preparar"); }}>
      <div>
        <label className="field-label" htmlFor="n-marca">Cliente</label>
        <select id="n-marca" className="field" value={id} onChange={(e) => setEscolhida(e.target.value)} required>
          <option value="" disabled>Escolha o cliente</option>
          {marcas.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="n-titulo">A ideia, em poucas palavras</label>
        <input id="n-titulo" className="field" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={160} required placeholder="Por exemplo: promoção de sábado" autoFocus />
        <p className="hint">Só a agência vê isto. A legenda escreve-se a seguir.</p>
      </div>
      <div>
        <label className="field-label" htmlFor="n-data">Quando se publica (opcional)</label>
        <input id="n-data" type="datetime-local" className="field" value={quando} onChange={(e) => setQuando(e.target.value)} />
        <DatasRapidas valor={quando} onMudar={setQuando} />
        <p className="hint">Hora de Luanda. Pode marcar depois.</p>
      </div>
      <Erro texto={erro} />
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="submit" className="btn btn-primary" disabled={ocupado || !id || !titulo.trim()}>{ocupado ? "A criar…" : "Criar e preparar"}</button>
        <button type="button" className="btn btn-ghost" disabled={ocupado || !id || !titulo.trim()} onClick={() => void criar("ideia")}>Guardar só a ideia</button>
      </div>
    </form>
  );
}
