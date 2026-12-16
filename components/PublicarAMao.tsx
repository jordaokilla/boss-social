"use client";
import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Share2 } from "lucide-react";
import { enderecoFicheiro } from "@/lib/config";
import { tamanho } from "@/lib/formato";
import { NOME_DA_REDE, REDES, legendaPara, temVersao } from "@/lib/limites";
import { MAX_EM_MEMORIA, guardarNoAparelho, lerFicheiros, nomeDeSaida, partilhaFicheiros } from "@/lib/partilha";
import type { Post } from "@/lib/tipos";
import { Folha } from "./Folha";
import { Erro } from "./comum";
import { BotaoCopiar } from "./PartilharLink";

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/**
 * Publicar à mão com menos passos: «Partilhar» abre a aplicação da rede (Instagram, Facebook, WhatsApp…) já com as
 * imagens ou o vídeo e deixa a legenda copiada; «Descarregar» guarda todos os ficheiros, com nome. É o aparelho da
 * pessoa que partilha: o BOSS não publica por aqui.
 */
export function PublicarAMao({ post, comPartilha }: { post: Post; /** Há pelo menos uma rede para publicar à mão. */ comPartilha: boolean }) {
  const lista = post.lista_ficheiros;
  // As redes com versão própria da legenda (a do X, por exemplo): cada uma tem o seu botão de copiar.
  const versoes = REDES.filter((r) => post.redes.includes(r) && temVersao(post, r));
  const total = lista.reduce((n, f) => n + (f.tamanho || 0), 0);
  const cabe = total <= MAX_EM_MEMORIA;
  const [partilha, setPartilha] = useState(false);
  const lidos = useRef<File[] | null>(null);
  const [aLer, setALer] = useState<number | null>(null);
  const [aFazer, setAFazer] = useState<"partilhar" | "descarregar" | null>(null);
  const [prontos, setProntos] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [umAUm, setUmAUm] = useState(false);

  useEffect(() => {
    // Só se sabe no aparelho: os telemóveis sabem partilhar ficheiros, muitos computadores não.
    const t = setTimeout(() => setPartilha(lista.length ? partilhaFicheiros() : typeof navigator.share === "function"), 0);
    return () => clearTimeout(t);
  }, [lista.length]);

  const ler = async (): Promise<File[]> => {
    if (lidos.current) return lidos.current;
    setALer(0);
    try {
      lidos.current = await lerFicheiros(post.titulo, lista, setALer);
      return lidos.current;
    } finally {
      setALer(null);
    }
  };

  const abrirPartilha = async (ficheiros: File[], copiada: boolean) => {
    try {
      await navigator.share({ ...(ficheiros.length ? { files: ficheiros } : {}), ...(post.legenda ? { text: post.legenda } : {}) });
      setProntos(false);
      setAviso(`${copiada ? "A legenda ficou copiada: se a rede não a trouxer, cole-a. " : ""}Depois de publicar, marque em baixo «Já publiquei».`);
    } catch (e) {
      const nome = e instanceof Error ? e.name : "";
      if (nome === "AbortError") return; // a pessoa fechou a partilha
      if (nome === "NotAllowedError") {
        // O aparelho pede um toque novo depois de os ficheiros estarem lidos.
        setProntos(true);
        setAviso("Os ficheiros estão prontos. Toque em «Abrir a partilha».");
        return;
      }
      setErro("Este aparelho não conseguiu abrir a partilha. Descarregue os ficheiros e publique a partir da galeria.");
    }
  };

  const partilhar = async () => {
    setErro(null);
    setAviso(null);
    setAFazer("partilhar");
    try {
      // O Instagram e o Facebook não aceitam o texto na partilha: a legenda segue na área de transferência.
      let copiada = false;
      if (post.legenda) {
        try { await navigator.clipboard.writeText(post.legenda); copiada = true; } catch { /* sem permissão: a pessoa copia no botão */ }
      }
      let ficheiros: File[];
      try {
        ficheiros = await ler();
      } catch {
        setUmAUm(true);
        return;
      }
      await abrirPartilha(ficheiros, copiada);
    } finally {
      setAFazer(null);
    }
  };

  const descarregar = async () => {
    setErro(null);
    setAviso(null);
    if (!cabe) return setUmAUm(true);
    setAFazer("descarregar");
    try {
      const ficheiros = await ler();
      for (const f of ficheiros) {
        guardarNoAparelho(f);
        await espera(400);
      }
      setAviso(ficheiros.length === 1 ? "O ficheiro foi para as transferências deste aparelho." : `Os ${ficheiros.length} ficheiros foram para as transferências deste aparelho.`);
    } catch {
      setUmAUm(true);
    } finally {
      setAFazer(null);
    }
  };

  const ocupado = aFazer !== null;
  const aPreparar = aLer !== null ? (lista.length > 1 ? `A preparar os ficheiros… ${aLer} de ${lista.length}` : "A preparar o ficheiro…") : null;
  const oQue = lista.length === 0 ? "a legenda" : lista.length === 1 ? (lista[0].tipo === "video" ? "o vídeo" : "a imagem") : `os ${lista.length} ficheiros`;
  return (
    <div className="space-y-2">
      {comPartilha && partilha && cabe && (
        <button type="button" className="btn btn-strong w-full" disabled={ocupado} onClick={partilhar}>
          <Share2 size={17} aria-hidden />
          {aFazer === "partilhar" ? aPreparar ?? "A abrir…" : prontos ? "Abrir a partilha" : "Partilhar para as redes"}
        </button>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <BotaoCopiar texto={() => post.legenda ?? ""} nome="Copiar a legenda" />
        {versoes.map((r) => <BotaoCopiar key={r} texto={() => legendaPara(post, r)} nome={`Copiar a legenda do ${NOME_DA_REDE[r]}`} />)}
        {lista.length > 0 && (
          <button type="button" className="btn btn-ghost" disabled={ocupado} onClick={descarregar}>
            <Download size={16} aria-hidden />
            {aFazer === "descarregar" ? aPreparar ?? "A descarregar…" : lista.length > 1 ? `Descarregar os ${lista.length} ficheiros` : "Descarregar o ficheiro"}
          </button>
        )}
      </div>
      {comPartilha && partilha && cabe && !aviso && (
        <p className="hint">«Partilhar» abre o Instagram, o Facebook ou outra aplicação deste aparelho já com {oQue}{lista.length > 0 && post.legenda ? " e deixa a legenda copiada, para colar" : ""}.{versoes.map((r) => ` Para o ${NOME_DA_REDE[r]}, use «Copiar a legenda do ${NOME_DA_REDE[r]}».`).join("")}</p>
      )}
      {aviso && <p className="rounded-xl bg-success-soft px-4 py-3 text-sm font-medium text-success" role="status">{aviso}</p>}
      <Erro texto={erro} />

      <Folha aberta={umAUm} titulo="Os ficheiros do post" onFechar={() => setUmAUm(false)}>
        <p className="text-[15px] text-muted">
          {cabe ? "Não foi possível descarregar tudo de uma vez neste aparelho." : "São ficheiros grandes."} Abra cada um e guarde-o no aparelho.
        </p>
        <ul className="mt-4 space-y-2">
          {lista.map((f, i) => (
            <li key={f.id}>
              <a className="btn btn-ghost w-full justify-between" href={enderecoFicheiro(f)} target="_blank" rel="noreferrer" download={nomeDeSaida(post.titulo, f, i, lista.length)}>
                <span className="min-w-0 truncate">{lista.length > 1 ? `${i + 1}. ` : ""}{f.tipo === "video" ? "Vídeo" : "Imagem"} <span className="font-sans text-sm font-medium text-muted">· {tamanho(f.tamanho)}</span></span>
                <ExternalLink size={16} className="shrink-0" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </Folha>
    </div>
  );
}
