// BOSS Social · o tamanho da legenda em cada rede e o limite de cada uma.
//
// O MESMO ficheiro vive em dois sítios, com os mesmos casos de prova:
//   · appbossao: supabase/functions/_shared/social-limites.ts (envio automático e BOSS AI; vitest em
//     src/__tests__/social-limites.test.ts);
//   · boss-social: lib/limites.ts (o ecrã do post; node --test base-de-testes/limites.test.mjs).
// A base faz as mesmas contas em social._tamanho_rede, social._limite_rede e social._acima (migração
// 20270406090000_social_legendas_por_rede.sql). Mudar uma é mudar as três.
//
// Limites: o mais apertado entre a rede e o Buffer (notas em social_redes/limites_mapa.md, §4).
// Contagem do X (twitter-text, versão 3), conservadora: pode contar a mais, nunca a menos.
//   · depois de NFC, cada carácter conta 1 nos intervalos U+0000–U+10FF, U+2000–U+200D, U+2010–U+201F e
//     U+2032–U+2037 (o português com acentos conta 1 por letra) e 2 nos outros (emojis, CJK); U+200D, U+FE0E, U+FE0F
//     e os tons de pele (U+1F3FB–U+1F3FF) contam 0;
//   · palavra a palavra (separadas por espaços, tabulações e mudanças de linha), sem a pontuação das pontas: uma
//     palavra que começa por http://, https:// ou www. é um link e conta 23; um domínio sem protocolo (exemplo.ao,
//     loja.ao/precos) conta o maior entre o seu tamanho e 23.
// Outras redes: Instagram em UTF-16 com cada mudança de linha a contar 2 (como o Buffer); LinkedIn em UTF-16 com cada
// link a contar pelo menos 24; YouTube em bytes (UTF-8) e sem os sinais < e >; as outras em UTF-16.
//
// Lógica pura, sem dependências: corre no Deno, no Node e no navegador.

export type Rede = "instagram" | "facebook" | "tiktok" | "linkedin" | "youtube" | "x" | "threads" | "pinterest" | "google";

/** As redes pela ordem da base (social._redes()). */
export const REDES: readonly Rede[] = ["instagram", "facebook", "tiktok", "linkedin", "youtube", "x", "threads", "pinterest", "google"];

export const NOME_DA_REDE: Record<Rede, string> = {
  instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", linkedin: "LinkedIn", youtube: "YouTube",
  x: "X", threads: "Threads", pinterest: "Pinterest", google: "Google",
};

/** O limite de cada rede (o TikTok com fotos aceita 4000: ver `limite`). */
export const LIMITES: Record<Rede, number> = {
  instagram: 2196, facebook: 5000, tiktok: 2200, linkedin: 3000, youtube: 5000, x: 280, threads: 500, pinterest: 500, google: 1500,
};

/** O limite de uma rede para este post: o TikTok aceita 2200 num vídeo e 4000 em fotos. */
export function limite(rede: Rede, formato?: string | null, temVideo = false): number {
  if (rede === "tiktok") return temVideo || formato === "video" || formato === "reel" ? 2200 : 4000;
  return LIMITES[rede];
}

const ESPACO = /[ \t\n\r]/g;
const PALAVRAS = /[ \t\n\r]+/;
const ABRE = /^[({"'«“‘¿¡]+/;
const FECHA = /[.,;:!?)}"'»”’…]+$/;
const LINK = /^(https?:\/\/|www\.)/i;
const DOMINIO = /^[a-z0-9][a-z0-9_-]*(\.[a-z0-9_-]+)*\.[a-z]{2,}(\/[\s\S]*)?$/i;

/** O peso de um texto no X, carácter a carácter (os links contam-se em `tamanho`). */
export function pesoX(t: string): number {
  let n = 0;
  for (const ch of t) {
    const c = ch.codePointAt(0) ?? 0;
    if (c === 0x200d || c === 0xfe0e || c === 0xfe0f || (c >= 0x1f3fb && c <= 0x1f3ff)) continue;
    n += c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247) ? 1 : 2;
  }
  return n;
}

/** O tamanho de um texto como a rede o conta. */
export function tamanho(texto: string | null | undefined, rede: Rede): number {
  let t = texto ?? "";
  if (rede === "youtube") return new TextEncoder().encode(t).length;
  if (rede === "x") t = t.normalize("NFC");
  if (rede !== "x" && rede !== "linkedin") return t.length + (rede === "instagram" ? (t.match(/\n/g)?.length ?? 0) : 0);
  // X e LinkedIn: palavra a palavra, por causa dos links. Os espaços e as mudanças de linha contam 1.
  let n = t.length - t.replace(ESPACO, "").length;
  for (const w of t.split(PALAVRAS)) {
    if (!w) continue;
    const abre = w.match(ABRE)?.[0] ?? "";
    let meio = w.slice(abre.length);
    const fecha = meio.match(FECHA)?.[0] ?? "";
    meio = meio.slice(0, meio.length - fecha.length);
    if (rede === "x") {
      n += pesoX(abre) + pesoX(fecha) + (LINK.test(meio) ? 23 : DOMINIO.test(meio) ? Math.max(pesoX(meio), 23) : pesoX(meio));
    } else {
      n += w.length + (LINK.test(meio) ? Math.max(0, 24 - meio.length) : 0);
    }
  }
  return n;
}

/** O YouTube não aceita os sinais < e > (nem no título nem na descrição). */
export function temSinaisProibidos(texto: string | null | undefined, rede: Rede): boolean {
  return rede === "youtube" && /[<>]/.test(texto ?? "");
}

export type LegendasRede = Partial<Record<Rede, string>>;

const apara = (t: string) => t.replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, "");

/** A rede tem versão própria da legenda (com texto). */
export function temVersao(p: { legendas_rede?: LegendasRede | null }, rede: Rede): boolean {
  return apara(p.legendas_rede?.[rede] ?? "") !== "";
}

/** A legenda que sai numa rede: a versão dessa rede, se houver, ou a principal. */
export function legendaPara(p: { legenda?: string | null; legendas_rede?: LegendasRede | null }, rede: Rede): string {
  return apara(p.legendas_rede?.[rede] ?? "") || (p.legenda ?? "");
}

export interface Acima {
  rede: Rede;
  tamanho: number;
  limite: number;
  /** A rede tem versão própria (e é essa que passa). */
  versao: boolean;
  /** YouTube com < ou >. */
  sinais: boolean;
}

/** As redes escolhidas em que a legenda não cabe, pela ordem da base. */
export function redesAcima(
  p: { legenda?: string | null; legendas_rede?: LegendasRede | null; redes: readonly string[]; formato?: string | null },
  temVideo = false,
): Acima[] {
  const out: Acima[] = [];
  for (const rede of REDES) {
    if (!p.redes.includes(rede)) continue;
    const texto = legendaPara(p, rede);
    const t = tamanho(texto, rede);
    const l = limite(rede, p.formato, temVideo);
    const sinais = temSinaisProibidos(texto, rede);
    if (t > l || sinais) out.push({ rede, tamanho: t, limite: l, versao: temVersao(p, rede), sinais });
  }
  return out;
}

/** A frase que diz o que falta (nula quando tudo cabe): a mesma que a base dá ao recusar. */
export function mensagemAcima(a: readonly Acima[]): string | null {
  if (a.length === 0) return null;
  if (a.length === 1) {
    const e = a[0];
    const nome = NOME_DA_REDE[e.rede];
    if (e.sinais && e.tamanho <= e.limite) {
      return e.versao
        ? "O YouTube não aceita os sinais < e > na legenda. Tire-os da versão para o YouTube."
        : "O YouTube não aceita os sinais < e > na legenda. Tire-os ou escreva a versão para o YouTube.";
    }
    if (e.versao) return `A versão para o ${nome} tem ${e.tamanho} de ${e.limite} caracteres. Encurte-a ou tire o ${nome} das redes.`;
    return `A legenda passa os ${e.limite} caracteres do ${nome}. Escreva a versão para o ${nome} ou tire o ${nome} das redes.`;
  }
  const itens = a.map((e) => (e.sinais && e.tamanho <= e.limite ? `no ${NOME_DA_REDE[e.rede]} (sem < nem >)` : `no ${NOME_DA_REDE[e.rede]} (${e.limite})`));
  return `A legenda não cabe ${itens.slice(0, -1).join(", ")} nem ${itens[itens.length - 1]}. Escreva uma versão para cada uma ou tire-as das redes.`;
}
