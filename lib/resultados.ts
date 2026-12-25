// O que os números dos posts ensinam (separador «Resultados» do cliente). Só contas no navegador, com os posts que a
// função `social.resultados` devolve: nada sai daqui. As lições só aparecem com grupos de pelo menos MINIMO posts e
// com uma diferença que se veja (um grupo pelo menos 20 % acima do outro), para não tirar conclusões de dois posts.
import type { Formato, PostComNumeros } from "./tipos";

const LUANDA = "Africa/Luanda";
/** Posts que cada grupo precisa de ter para entrar numa comparação. */
export const MINIMO = 3;
/** Posts com envolvimento que são precisos para mostrar lições. */
export const MINIMO_LICOES = 8;
/** Quanto um grupo tem de ficar acima do outro (1,2 = 20 %) para valer uma lição. */
const DIFERENCA = 1.2;

export function mediana(xs: number[]): number | null {
  const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** A variação em percentagem de `antes` para `agora`; nula quando não há com que comparar. */
export function variacao(agora: number | null | undefined, antes: number | null | undefined): number | null {
  if (agora == null || antes == null || !Number.isFinite(agora) || !Number.isFinite(antes) || antes <= 0) return null;
  return Math.round(((agora - antes) / antes) * 100);
}

const nf = (max: number) => new Intl.NumberFormat("pt-PT", { maximumFractionDigits: max });

/** «950», «12,3 mil», «1,2 M». */
export function numero(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${nf(1).format(n / 1_000_000)} M`;
  if (a >= 10_000) return `${nf(1).format(n / 1000)} mil`;
  return nf(0).format(n);
}

/** «4,4%». */
export function pct(n: number | null | undefined): string {
  return n == null || !Number.isFinite(n) ? "—" : `${nf(1).format(n)}%`;
}

/** «45 s», «2 min», «2 min 5 s». */
export function duracaoTexto(s: number | null | undefined): string {
  if (s == null || !Number.isFinite(s)) return "";
  const t = Math.round(s);
  if (t < 60) return `${t} s`;
  const m = Math.floor(t / 60);
  const r = t % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}

export type Periodo = "madrugada" | "manha" | "tarde" | "noite";
const PERIODO: Record<Periodo, string> = { madrugada: "de madrugada (0h–6h)", manha: "de manhã (6h–12h)", tarde: "à tarde (12h–18h)", noite: "à noite (18h–24h)" };

/** A hora (0 a 23) de um instante em Luanda. */
export function horaEmLuanda(instante: string): number {
  const h = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: LUANDA }).format(new Date(instante));
  return Number(h) % 24;
}

export function periodoDoDia(instante: string): Periodo {
  const h = horaEmLuanda(instante);
  return h < 6 ? "madrugada" : h < 12 ? "manha" : h < 18 ? "tarde" : "noite";
}

const DIAS = ["ao domingo", "à segunda-feira", "à terça-feira", "à quarta-feira", "à quinta-feira", "à sexta-feira", "ao sábado"];
/** O dia da semana (0 = domingo) de um instante em Luanda. */
export function diaDaSemana(instante: string): number {
  const d = new Date(new Date(instante).getTime() + 60 * 60 * 1000); // Luanda é UTC+1, sem hora de Verão
  return d.getUTCDay();
}

const FORMATOS: Record<Formato, string> = {
  imagem: "as imagens", carrossel: "os carrosséis", video: "os vídeos", reel: "os reels", story: "as histórias", texto: "os posts só de texto",
};

export type Ordem = "envolvimento" | "alcance" | "recentes";

export function ordenar(posts: PostComNumeros[], ordem: Ordem): PostComNumeros[] {
  const v = [...posts];
  if (ordem === "recentes") return v.sort((a, b) => b.publicado_em.localeCompare(a.publicado_em));
  if (ordem === "alcance") return v.sort((a, b) => b.alcance - a.alcance);
  return v.sort((a, b) => (b.envolvimento ?? -1) - (a.envolvimento ?? -1) || b.alcance - a.alcance);
}

export interface Licao {
  id: "formato" | "duracao" | "hora" | "dia" | "legenda" | "comentarios";
  titulo: string;
  texto: string;
  /** Quanto o melhor grupo fica acima do pior (para ordenar as lições). */
  forca: number;
}

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

interface Grupo { nome: string; mediana: number; n: number }

/** Os grupos com MINIMO posts ou mais, do melhor para o pior (pela mediana do valor). */
function grupos(posts: PostComNumeros[], chave: (p: PostComNumeros) => string | null, valor: (p: PostComNumeros) => number | null): Grupo[] {
  const por = new Map<string, number[]>();
  for (const p of posts) {
    const k = chave(p);
    const v = valor(p);
    if (k == null || v == null || !Number.isFinite(v)) continue;
    por.set(k, [...(por.get(k) ?? []), v]);
  }
  return [...por.entries()]
    .filter(([, vs]) => vs.length >= MINIMO)
    .map(([nome, vs]) => ({ nome, mediana: mediana(vs) ?? 0, n: vs.length }))
    .sort((a, b) => b.mediana - a.mediana);
}

/** O melhor e o pior grupo, quando a diferença vale uma lição. */
function contraste(gs: Grupo[]): { melhor: Grupo; pior: Grupo; forca: number } | null {
  if (gs.length < 2) return null;
  const melhor = gs[0];
  const pior = gs[gs.length - 1];
  if (melhor.mediana <= 0) return null;
  const forca = pior.mediana > 0 ? melhor.mediana / pior.mediana : 10;
  return forca >= DIFERENCA ? { melhor, pior, forca } : null;
}

const env = (p: PostComNumeros) => p.envolvimento;
const posts_ = (n: number) => (n === 1 ? "1 post" : `${n} posts`);

/** As lições dos números: o que resultou melhor neste cliente, com quantos posts sustentam cada uma. */
export function licoes(posts: PostComNumeros[]): Licao[] {
  const comEnv = posts.filter((p) => p.envolvimento != null && p.formato !== "story");
  if (comEnv.length < MINIMO_LICOES) return [];
  const saida: Licao[] = [];

  const f = contraste(grupos(comEnv, (p) => p.formato, env));
  if (f) {
    saida.push({
      id: "formato", titulo: `Mais ${FORMATOS[f.melhor.nome as Formato].replace(/^(os|as) /, "")}`, forca: f.forca,
      texto: `${maiuscula(FORMATOS[f.melhor.nome as Formato])} tiveram ${pct(f.melhor.mediana)} de envolvimento (${posts_(f.melhor.n)}), contra ${pct(f.pior.mediana)} n${FORMATOS[f.pior.nome as Formato]}.`,
    });
  }

  const faixa = (s: number) => (s <= 30 ? "até 30 s" : s <= 60 ? "de 30 a 60 s" : "com mais de 60 s");
  const d = contraste(grupos(comEnv.filter((p) => p.duracao != null && p.duracao > 0), (p) => faixa(p.duracao!), env));
  if (d) {
    saida.push({
      id: "duracao", titulo: `Vídeos ${d.melhor.nome}`, forca: d.forca,
      texto: `Os vídeos ${d.melhor.nome} tiveram ${pct(d.melhor.mediana)} de envolvimento (${posts_(d.melhor.n)}), contra ${pct(d.pior.mediana)} nos vídeos ${d.pior.nome}.`,
    });
  }

  const h = contraste(grupos(comEnv, (p) => periodoDoDia(p.publicado_em), env));
  if (h) {
    saida.push({
      id: "hora", titulo: `Publicar ${PERIODO[h.melhor.nome as Periodo].replace(/ \(.*\)$/, "")}`, forca: h.forca,
      texto: `Os posts publicados ${PERIODO[h.melhor.nome as Periodo]} tiveram ${pct(h.melhor.mediana)} de envolvimento (${posts_(h.melhor.n)}), contra ${pct(h.pior.mediana)} ${PERIODO[h.pior.nome as Periodo]}. Hora de Luanda.`,
    });
  }

  const s = contraste(grupos(comEnv, (p) => String(diaDaSemana(p.publicado_em)), env));
  if (s) {
    saida.push({
      id: "dia", titulo: `Publicar ${DIAS[Number(s.melhor.nome)]}`, forca: s.forca,
      texto: `${maiuscula(DIAS[Number(s.melhor.nome)])}, os posts tiveram ${pct(s.melhor.mediana)} de envolvimento (${posts_(s.melhor.n)}); ${DIAS[Number(s.pior.nome)]}, ${pct(s.pior.mediana)}.`,
    });
  }

  const tam = (p: PostComNumeros) => { const n = p.texto.trim().length; return n <= 125 ? "curtas (até 125 letras)" : n <= 600 ? "médias" : "longas (mais de 600 letras)"; };
  const l = contraste(grupos(comEnv, tam, env));
  if (l) {
    saida.push({
      id: "legenda", titulo: `Legendas ${l.melhor.nome.replace(/ \(.*\)$/, "")}`, forca: l.forca,
      texto: `Os posts com legendas ${l.melhor.nome} tiveram ${pct(l.melhor.mediana)} de envolvimento (${posts_(l.melhor.n)}), contra ${pct(l.pior.mediana)} com legendas ${l.pior.nome}.`,
    });
  }

  // Pedir comentários («comente», «comenta», «deixe nos comentários»): compara os comentários, não o envolvimento.
  const pede = (p: PostComNumeros) => /\bcoment/i.test(p.texto);
  const com = posts.filter((p) => p.formato !== "story" && pede(p)).map((p) => p.numeros.comments ?? 0);
  const sem = posts.filter((p) => p.formato !== "story" && !pede(p)).map((p) => p.numeros.comments ?? 0);
  if (com.length >= MINIMO && sem.length >= MINIMO) {
    const mc = mediana(com) ?? 0;
    const ms = mediana(sem) ?? 0;
    if (mc <= ms) {
      saida.push({
        id: "comentarios", titulo: "O pedido de comentários não resulta", forca: ms > 0 ? (ms + 1) / (mc + 1) : 1.2,
        texto: `Os ${com.length} posts que pedem comentários tiveram em mediana ${nf(0).format(mc)} comentários, contra ${nf(0).format(ms)} nos outros. Experimente uma pergunta concreta, fácil de responder, em vez do pedido.`,
      });
    } else if (mc >= ms * DIFERENCA) {
      saida.push({
        id: "comentarios", titulo: "Pedir comentários resulta", forca: (mc + 1) / (ms + 1),
        texto: `Os ${com.length} posts que pedem comentários tiveram em mediana ${nf(0).format(mc)} comentários, contra ${nf(0).format(ms)} nos outros.`,
      });
    }
  }

  return saida.sort((a, b) => b.forca - a.forca);
}
