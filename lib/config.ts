// Base a que a aplicação se liga. Por omissão é a BASE DE TESTES (réplica mínima do BOSS).
// Em produção, estas duas variáveis apontam para o projecto Supabase do BOSS, onde o login é o do BOSS.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://zryznrmlesjlgufqykye.supabase.co";

export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_kxatOvwVp-Noxn-D5WRjWA_-b5OXNrX";

const BOSS_URL = "https://dobrnawzvftlquhyonkn.supabase.co";

/** Onde a empresa muda de plano ou renova a subscrição. */
export const PLANOS_DO_BOSS = "https://app.boss.ao/plans";

/** O Painel do BOSS: o botão «BOSS» do cabeçalho volta para lá. */
export const PAINEL_DO_BOSS = "https://app.boss.ao/dashboard";

/** A aplicação está ligada à base de testes, e não à do BOSS. */
export const BASE_DE_TESTES = SUPABASE_URL !== BOSS_URL;

/**
 * Progressier (notificações push e instalação da aplicação). Vazio = a aplicação usa o manifesto e o service worker
 * próprios (`/manifest.webmanifest`, `/progressier.js`). Com o código da aplicação do BOSS Social no painel do
 * Progressier (variável NEXT_PUBLIC_PROGRESSIER_ID na Vercel), o manifesto e o script passam a ser os dele — só pode
 * haver um manifesto — e o service worker importa o dele. Cada módulo tem a sua aplicação no Progressier.
 */
export const PROGRESSIER_ID = process.env.NEXT_PUBLIC_PROGRESSIER_ID?.trim() || null;
export const PROGRESSIER = PROGRESSIER_ID
  ? {
      manifesto: `https://progressier.app/${PROGRESSIER_ID}/progressier.json`,
      script: `https://progressier.app/${PROGRESSIER_ID}/script.js`,
      sw: `https://progressier.app/${PROGRESSIER_ID}/sw.js`,
    }
  : null;

/**
 * Serviço de ficheiros do BOSS Social (Cloudflare Worker com o balde R2; pasta infra/social-media do repositório do
 * BOSS). Na base de testes, o Worker de testes; em produção, media.boss.ao. Enquanto a base não tiver o R2 ligado
 * (`social.armazens`), a aplicação continua a carregar para o armazenamento do Supabase.
 */
export const SERVICO_FICHEIROS = (
  process.env.NEXT_PUBLIC_SOCIAL_MEDIA_URL?.trim() ||
  (BASE_DE_TESTES ? "https://boss-social-media-testes.jordao-silva-neto.workers.dev" : "https://media.boss.ao")
).replace(/\/+$/, "");

/** O endereço de um ficheiro de um post: o que a base dá (R2) ou, nos antigos, o do armazenamento «social». */
export const enderecoFicheiro = (f: { caminho: string; url?: string | null }) =>
  f.url && /^https:\/\//.test(f.url) ? f.url : ficheiroPublico(f.caminho);

/** O endereço público de um ficheiro do armazenamento «social» (imagens e vídeos dos posts, logótipos das marcas). */
export const ficheiroPublico = (caminho: string) =>
  `${SUPABASE_URL}/storage/v1/object/public/social/${caminho.split("/").map(encodeURIComponent).join("/")}`;
