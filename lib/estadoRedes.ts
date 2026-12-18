// O estado de cada rede de um post, para o cartão do quadro (`publicacoes` de `social.posts`).
import { REDE } from "./formato";
import type { PostResumo, PublicacaoCurta, Rede } from "./tipos";

/** Como está uma rede: saiu, falhou, falta publicar à mão, vai sozinha (agendada) ou está a ser enviada. */
export type EstadoRede = "publicado" | "falhou" | "mao" | "agendado" | "a_enviar";

export function estadoDaRede(y: PublicacaoCurta): EstadoRede {
  if (y.estado === "publicada") return "publicado";
  if (y.estado === "falhou") return "falhou";
  if (y.estado === "a_enviar" || y.estado === "a_confirmar") return "a_enviar";
  return y.modo === "manual" ? "mao" : "agendado";
}

/** As redes do post com o seu estado (nulo quando o post ainda não tem publicações: não está pronto). */
export function redesDoPost(post: PostResumo): { rede: Rede; estado: EstadoRede | null; publicacao: PublicacaoCurta | null }[] {
  const por = new Map((post.publicacoes ?? []).map((y) => [y.rede, y]));
  return post.redes.map((rede) => {
    const y = por.get(rede) ?? null;
    return { rede, estado: y ? estadoDaRede(y) : null, publicacao: y };
  });
}

/** As redes à mão ainda por publicar (as que «Já publiquei no …» pode marcar). */
export function porPublicarAMao(post: PostResumo): PublicacaoCurta[] {
  return (post.publicacoes ?? []).filter((y) => y.modo === "manual" && y.estado === "agendada");
}

/**
 * O post já saiu (pelo menos numa rede) e nenhuma rede automática está por enviar: no quadro fica em «Publicado»,
 * mesmo com uma rede que falhou ou uma rede à mão por fazer (a base mantém-no «pronto», para se poder tentar outra vez).
 */
export function jaSaiu(post: PostResumo): boolean {
  if (post.estado === "publicado") return true;
  if (post.estado !== "pronto") return false;
  const ys = post.publicacoes ?? [];
  return ys.some((y) => y.estado === "publicada")
    && !ys.some((y) => y.modo === "auto" && (y.estado === "agendada" || y.estado === "a_enviar" || y.estado === "a_confirmar"));
}

/** Quando saiu: a data do post publicado, ou a da última rede que saiu. */
export function saiuEm(post: PostResumo): string {
  if (post.publicado_em) return post.publicado_em;
  return (post.publicacoes ?? []).reduce((m, y) => (y.publicada_em && y.publicada_em > m ? y.publicada_em : m), "");
}

const juntar = (nomes: string[]) => (nomes.length <= 1 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`);

/**
 * Uma frase curta quando o post saiu só em parte: «Publicado em 4 de 6 redes · Facebook falhou · X por publicar à mão».
 * Nula quando nada saiu ainda ou quando saiu em todas.
 */
export function resumoDasRedes(post: PostResumo): string | null {
  const redes = redesDoPost(post).filter((r) => r.estado);
  const feitas = redes.filter((r) => r.estado === "publicado").length;
  if (!feitas || feitas === redes.length) return null;
  const nomes = (e: EstadoRede) => juntar(redes.filter((r) => r.estado === e).map((r) => REDE[r.rede]));
  const partes = [`Publicado em ${feitas} de ${redes.length} ${redes.length === 1 ? "rede" : "redes"}`];
  const n = (e: EstadoRede) => redes.filter((r) => r.estado === e).length;
  if (n("falhou")) partes.push(`${nomes("falhou")} ${n("falhou") === 1 ? "falhou" : "falharam"}`);
  if (n("mao")) partes.push(`${nomes("mao")} por publicar à mão`);
  if (n("a_enviar")) partes.push(`${nomes("a_enviar")} a enviar`);
  if (n("agendado")) partes.push(`${nomes("agendado")} ${n("agendado") === 1 ? "agendado" : "agendados"}`);
  return partes.join(" · ");
}
