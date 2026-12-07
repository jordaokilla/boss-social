import type { Estado, EstadoPublicacao, Formato, Papel, Rede } from "./tipos";

export const PAPEL: Record<Papel, string> = { gestor: "Gestor", criador: "Criador" };

export const ESTADO: Record<Estado, string> = {
  ideia: "Ideia",
  preparar: "A preparar",
  aprovacao: "À espera do cliente",
  pronto: "Pronto a publicar",
  publicado: "Publicado",
};

/** O nome do estado para uma contagem: «1 ideia», «2 ideias», «1 pronto a publicar», «3 prontos a publicar». */
export function estadoContado(estado: Estado, n: number): string {
  const um = n === 1;
  switch (estado) {
    case "ideia": return um ? "Ideia" : "Ideias";
    case "preparar": return "A preparar";
    case "aprovacao": return "À espera do cliente";
    case "pronto": return um ? "Pronto a publicar" : "Prontos a publicar";
    default: return um ? "Publicado" : "Publicados";
  }
}

/** As colunas do quadro, pela ordem do trabalho. */
export const COLUNAS: Estado[] = ["ideia", "preparar", "aprovacao", "pronto"];

export const FORMATO: Record<Formato, string> = {
  imagem: "Imagem",
  carrossel: "Carrossel",
  video: "Vídeo",
  reel: "Reel",
  story: "História",
  texto: "Só texto",
};

export const REDE: Record<Rede, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  x: "X",
  threads: "Threads",
  pinterest: "Pinterest",
  google: "Google",
};

export const ESTADO_PUBLICACAO: Record<EstadoPublicacao, string> = {
  agendada: "Por publicar",
  a_enviar: "A enviar…",
  a_confirmar: "A enviar…",
  publicada: "Publicada",
  falhou: "Falhou",
};

export const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

const LUANDA = "Africa/Luanda";

/** Hoje em Luanda, «AAAA-MM-DD». */
export function hojeEmLuanda(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: LUANDA }).format(new Date());
}

/** O dia («AAAA-MM-DD») de um instante, em Luanda. */
export function diaDe(instante: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: LUANDA }).format(new Date(instante));
}

/** Soma dias a uma data «AAAA-MM-DD». */
export function somaDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** «sex., 5 de dez.» */
export function diaCurto(dia: string): string {
  return new Intl.DateTimeFormat("pt-PT", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`));
}

/** «5 de dezembro, 18:30» (ou «hoje, 18:30», «amanhã, 9:00»), em Luanda. */
export function quando(instante: string | null | undefined): string {
  if (!instante) return "Sem data";
  const d = new Date(instante);
  const dia = diaDe(instante);
  const hoje = hojeEmLuanda();
  const hora = new Intl.DateTimeFormat("pt-PT", { hour: "numeric", minute: "2-digit", timeZone: LUANDA }).format(d);
  if (dia === hoje) return `hoje, ${hora}`;
  if (dia === somaDias(hoje, 1)) return `amanhã, ${hora}`;
  if (dia === somaDias(hoje, -1)) return `ontem, ${hora}`;
  const data = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", timeZone: LUANDA }).format(d);
  return `${data}, ${hora}`;
}

/** Verdadeiro quando o instante já ficou para trás. */
export function jaPassou(instante: string | null | undefined): boolean {
  return !!instante && new Date(instante).getTime() < Date.now();
}

/** «há 3 horas», «há 2 dias». */
export function haQuanto(instante: string): string {
  const min = Math.max(0, Math.round((Date.now() - new Date(instante).getTime()) / 60000));
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} ${h === 1 ? "hora" : "horas"}`;
  const dias = Math.round(h / 24);
  return `há ${dias} ${dias === 1 ? "dia" : "dias"}`;
}

/** O valor de um <input type="datetime-local"> (hora de Luanda) a partir de um instante. */
export function paraCampoData(instante: string | null | undefined): string {
  if (!instante) return "";
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: LUANDA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
    .formatToParts(new Date(instante));
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return `${v("year")}-${v("month")}-${v("day")}T${v("hour") === "24" ? "00" : v("hour")}:${v("minute")}`;
}

/** O instante de um <input type="datetime-local"> escrito na hora de Luanda (UTC+1, sem hora de Verão). */
export function doCampoData(valor: string): string | null {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(valor) ? new Date(`${valor.slice(0, 16)}:00+01:00`).toISOString() : null;
}

/** Telemóvel de Angola para o WhatsApp: «923 456 789» → «244923456789». */
export function telemovel(texto: string | null | undefined): string | null {
  const d = (texto ?? "").replace(/\D/g, "").replace(/^00/, "");
  if (/^9\d{8}$/.test(d)) return `244${d}`;
  if (/^2449\d{8}$/.test(d)) return d;
  return d.length >= 9 && d.length <= 15 ? d : null;
}

export function tamanho(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024))} MB`;
}
