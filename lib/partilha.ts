"use client";
// Os ficheiros de um post fora do BOSS: partilhar para a aplicação da rede (Instagram, Facebook…), descarregar todos
// com nome e copiar para outro post. Tudo se passa no aparelho de quem usa: o BOSS não publica por aqui nem envia nada
// a ninguém.
import { enderecoFicheiro } from "./config";
import type { Ficheiro } from "./tipos";

const EXTENSAO: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
};

/** Acima disto os ficheiros não se lêem para a memória do aparelho: abrem-se um a um, pelo endereço. */
export const MAX_EM_MEMORIA = 150 * 1024 * 1024;

/** «bolo-da-semana-2.jpg»: o nome com que um ficheiro sai do BOSS. */
export function nomeDeSaida(titulo: string, f: Pick<Ficheiro, "mime" | "caminho">, i: number, total: number): string {
  const base = titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "post";
  const ext = EXTENSAO[f.mime] ?? (/\.([a-z0-9]{2,4})$/i.exec(f.caminho)?.[1].toLowerCase() || "jpg");
  return `${base}${total > 1 ? `-${i + 1}` : ""}.${ext}`;
}

/**
 * Lê um ficheiro de um post para a memória do aparelho. Falha quando o serviço de ficheiros não deixa este endereço
 * ler (só `social.boss.ao` pode): quem chama mostra então os ficheiros um a um, para abrir e guardar.
 */
export async function lerFicheiro(f: Ficheiro, nome: string): Promise<File> {
  const r = await fetch(enderecoFicheiro(f));
  if (!r.ok) throw new Error("Não foi possível ler o ficheiro.");
  const b = await r.blob();
  return new File([b], nome, { type: f.mime || b.type });
}

/** Lê os ficheiros de um post, pela ordem, e vai dizendo quantos já leu. */
export async function lerFicheiros(titulo: string, lista: Ficheiro[], progresso?: (lidos: number) => void): Promise<File[]> {
  const out: File[] = [];
  for (const [i, f] of lista.entries()) {
    out.push(await lerFicheiro(f, nomeDeSaida(titulo, f, i, lista.length)));
    progresso?.(i + 1);
  }
  return out;
}

/** Este aparelho sabe partilhar ficheiros para outras aplicações (telemóveis e alguns computadores). */
export function partilhaFicheiros(): boolean {
  try {
    return typeof navigator.canShare === "function" && navigator.canShare({ files: [new File(["."], "a.jpg", { type: "image/jpeg" })] });
  } catch {
    return false;
  }
}

/** Guarda um ficheiro no aparelho (transferências), com o nome dele. */
export function guardarNoAparelho(f: File): void {
  const url = URL.createObjectURL(f);
  const a = document.createElement("a");
  a.href = url;
  a.download = f.name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
