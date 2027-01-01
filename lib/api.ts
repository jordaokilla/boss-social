"use client";
import { supabase } from "./supabase";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";
import type {
  RelatorioMes,
  Aprovacao, ClienteBoss, Estado, Eu, Formato, Ligacao, LinkAprovacao, LoteEnviado, Marca, MembroEquipa, Novidade, Painel, Papel,
  Empurrado, HorariosBuffer, Post, PostResumo, Rede, Resultados,
} from "./tipos";

/** Mensagem para a pessoa: a da base (já em português) ou uma genérica quando a falha é de rede. */
export function mensagem(err: unknown): string {
  const m = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
  if (!m || /fetch|network|Failed to|Load failed/i.test(m)) return "Sem ligação ao servidor. Verifique a internet e tente de novo.";
  if (/JWT|token/i.test(m)) return "A sessão terminou. Entre de novo.";
  return m;
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase().schema("social").rpc(fn, args);
  if (error) throw new Error(mensagem(error));
  return data as T;
}

/** As funções de servidor do BOSS Social (ligar contas, publicar, BOSS AI), com a sessão de quem pede. */
async function funcao<T>(nome: "social-publicar" | "social-ia", corpo: Record<string, unknown>): Promise<T> {
  const { data: s } = await supabase().auth.getSession();
  let r: Response;
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/${nome}`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${s.session?.access_token ?? ""}`, "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
  } catch (err) {
    throw new Error(mensagem(err));
  }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? "Não foi possível concluir o pedido. Tente de novo.");
  return j as T;
}

export interface DadosMarca {
  id?: string | null;
  nome?: string;
  logo?: string | null;
  cores?: string[];
  letras?: string | null;
  sobre?: string | null;
  tom?: string | null;
  publico?: string | null;
  evitar?: string | null;
  hashtags?: string | null;
  redes?: Rede[];
  aprovacao?: boolean;
  contacto_nome?: string | null;
  contacto_telefone?: string | null;
  contacto_email?: string | null;
  client_id?: string | null;
}

export interface DadosPost {
  id?: string | null;
  marca_id?: string;
  titulo?: string;
  legenda?: string | null;
  /** As versões da legenda por rede (o objecto inteiro: uma rede que falta fica sem versão). */
  legendas_rede?: Partial<Record<Rede, string>>;
  formato?: Formato;
  redes?: Rede[];
  data?: string | null;
  notas?: string | null;
  responsavel_id?: string | null;
  /** Só ao criar: começa como ideia ou já a preparar. */
  estado?: "ideia" | "preparar";
}

export interface DadosFicheiro {
  caminho: string;
  mime: string;
  tamanho: number;
  largura?: number | null;
  altura?: number | null;
  duracao?: number | null;
}

export interface Ignorado {
  nome: string;
  motivo: string;
}

/** O que ligar o Buffer (ou voltar a ler uma ligação) devolve; `avisos` diz o que falta à chave (os ficheiros, por exemplo). */
export interface RespostaLigar { ligacoes: Ligacao[]; ignorados: Ignorado[]; avisos?: string[] }

/**
 * Todas as leituras e escritas passam por funções do esquema `social`, que conferem o papel de quem chama.
 * Nenhuma tabela se lê directamente.
 */
export const api = {
  // --- a agência
  eu: () => rpc<Eu | null>("eu"),
  activar: (nome: string) => rpc<Eu>("activar", { p_nome: nome }),
  definicoesGuardar: (p: { nome: string }) => rpc<Eu>("definicoes_guardar", { p }),
  painel: () => rpc<Painel>("painel"),
  novidades: (dias = 7) => rpc<Novidade[]>("novidades", { p_dias: dias }),

  // --- equipa
  equipa: () => rpc<MembroEquipa[]>("equipa_lista"),
  equipaDefinir: (user: string, papel: Papel | null) => rpc<MembroEquipa[]>("equipa_definir", { p_user: user, p_papel: papel }),

  // --- marcas (os clientes da agência)
  marcas: (arquivadas = false) => rpc<Marca[]>("marcas", { p_arquivadas: arquivadas }),
  marca: (id: string) => rpc<Marca>("marca", { p_marca: id }),
  marcaGuardar: (p: DadosMarca) => rpc<Marca>("marca_guardar", { p }),
  marcaArquivar: (id: string, arquivar = true) => rpc<Marca>("marca_arquivar", { p_marca: id, p_arquivar: arquivar }),
  clientesBoss: (busca?: string) => rpc<ClienteBoss[]>("clientes_boss", { p_busca: busca ?? null }),
  /** O relatório do mês («AAAA-MM») de um cliente. */
  relatorioMes: (marca: string, mes: string) => rpc<RelatorioMes>("relatorio_mes", { p_marca: marca, p_mes: mes }),
  /** Os números dos posts de um cliente (lidos no Buffer) nos últimos `dias`, comparados com os dias antes. */
  resultados: (marca: string, dias = 30) => rpc<Resultados>("resultados", { p_marca: marca, p_dias: dias }),
  marcaLink: (id: string, novo = false) => rpc<LinkAprovacao>("marca_link", { p_marca: id, p_novo: novo }),

  // --- posts
  posts: (p: { marca?: string | null; estado?: Estado | null; de?: string | null; ate?: string | null } = {}) => rpc<PostResumo[]>("posts", { p }),
  post: (id: string) => rpc<Post>("post", { p_post: id }),
  postGuardar: (p: DadosPost) => rpc<Post>("post_guardar", { p }),
  /** A agência pede alterações: o post volta a «A preparar» com o pedido e não sai até ser refeito. */
  postPedirAlteracao: (id: string, texto: string, responsavel: string | null) =>
    rpc<Post>("post_pedir_alteracao", { p_post: id, p_texto: texto, p_responsavel: responsavel }),
  /** «Já fiz as alterações»: apaga o pedido; só depois o post pode ir ao cliente ou ficar pronto. */
  postRefeito: (id: string) => rpc<Post>("post_refeito", { p_post: id }),
  postMover: (id: string, estado: Estado, texto?: string | null) => rpc<Post>("post_mover", { p_post: id, p_estado: estado, p_texto: texto ?? null }),
  postNota: (id: string, texto: string) => rpc<Post>("post_nota", { p_post: id, p_texto: texto }),
  /** Envia ao cliente os posts «A preparar» de uma marca (todos, ou os escolhidos) e devolve o link para lhe enviar. */
  postsPedirAprovacao: (marca: string, posts?: string[] | null) => rpc<LoteEnviado>("posts_pedir_aprovacao", { p_marca: marca, p_posts: posts ?? null }),
  /** Cria vários posts de uma vez, como ideias (o plano do mês). Ou entram todos ou nenhum. */
  postsCriar: (marca: string, posts: { titulo: string; formato?: Formato; notas?: string | null; data?: string | null }[]) =>
    rpc<{ criados: number }>("posts_criar", { p_marca: marca, p_posts: posts }),
  postApagar: (id: string) => rpc<{ apagado: boolean; caminhos: string[]; caminhos_r2?: string[] }>("post_apagar", { p_post: id }),
  ficheiroRegistar: (post: string, p: DadosFicheiro) => rpc<Post>("ficheiro_registar", { p_post: post, p }),
  ficheiroApagar: (id: string) => rpc<Post & { armazem_apagado?: "r2" | "supabase" }>("ficheiro_apagar", { p_ficheiro: id }),
  ficheirosOrdenar: (post: string, ordem: string[]) => rpc<Post>("ficheiros_ordenar", { p_post: post, p_ordem: ordem }),

  // --- publicação
  publicacaoFeita: (id: string, link?: string | null) => rpc<Post>("publicacao_feita", { p_publicacao: id, p_link: link ?? null }),
  /** «Publicar agora»: a função envia já as redes ligadas e devolve o post como ficou. */
  publicarAgora: async (post: string) => (await funcao<{ post: Post }>("social-publicar", { accao: "post", post })).post,
  /** Pergunta pelos envios que as redes ainda estão a preparar. */
  horariosBuffer: (post: string) => funcao<HorariosBuffer>("social-publicar", { accao: "horarios", post }),
  confirmarEnvios: async (post: string) => (await funcao<{ post: Post }>("social-publicar", { accao: "confirmar", post })).post,

  /** «Primeiro da fila»: dá a hora ao post e muda a dos que ele empurra, tudo de uma vez (ou nada, se a fila mudou). */
  filaPrimeiro: (post: string, quando: string, empurra: Empurrado[]) =>
    rpc<Post>("fila_primeiro", { p_post: post, p_quando: quando, p_mudancas: empurra.map(({ id, de, para }) => ({ id, de, para })) }),

  // --- contas ligadas
  ligacoes: () => rpc<Ligacao[]>("ligacoes"),
  canalAtribuir: (canal: string, marca: string | null) => rpc<Ligacao[]>("canal_atribuir", { p_canal: canal, p_marca: marca }),
  ligacaoApagar: (id: string) => rpc<Ligacao[]>("ligacao_apagar", { p_ligacao: id }),
  capacidades: () => funcao<{ meta: boolean }>("social-publicar", { accao: "capacidades" }),
  ligarBuffer: (chave: string) => funcao<RespostaLigar>("social-publicar", { accao: "ligar_buffer", chave }),
  ligacaoActualizar: (id: string) => funcao<RespostaLigar>("social-publicar", { accao: "actualizar", ligacao: id }),
  metaInicio: () => funcao<{ url: string }>("social-publicar", { accao: "meta_inicio" }),
  metaFim: (code: string, state: string) => funcao<{ ligacoes: Ligacao[]; ignorados: Ignorado[] }>("social-publicar", { accao: "meta_fim", code, state }),

  // --- BOSS AI
  iaLegendas: (p: { marca: string; titulo: string; legenda?: string | null; formato: Formato; redes: Rede[]; pedido?: string | null }) =>
    funcao<{ legendas: string[]; x?: (string | null)[] }>("social-ia", { accao: "legendas", ...p }),
  /** Até 3 versões da legenda que cabem no limite da rede (o BOSS AI nunca as corta a meio). */
  iaEncurtar: (p: { marca: string; rede: Rede; legenda: string; titulo?: string | null; formato: Formato; video?: boolean }) =>
    funcao<{ legendas: string[] }>("social-ia", { accao: "encurtar", ...p }),
  iaIdeias: (p: { marca: string; pedido?: string | null; quantas?: number }) =>
    funcao<{ ideias: { titulo: string; formato: Formato; nota: string | null }[] }>("social-ia", { accao: "ideias", ...p }),
};

/**
 * O link de aprovação do cliente: sem conta nem sessão (só a chave pública), mesmo que neste navegador esteja
 * alguém da agência com a conta aberta.
 */
/** Falha de ligação (sem internet, servidor em baixo): vale a pena tentar de novo. */
export class ErroDeRede extends Error {}

async function semConta<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", "Content-Profile": "social" },
      body: JSON.stringify(args),
    });
  } catch (err) {
    throw new ErroDeRede(mensagem(err));
  }
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    if (j?.message && !/JWT|schema|function/i.test(j.message)) throw new Error(j.message);
    throw new ErroDeRede("Não foi possível abrir. Tente de novo daqui a pouco.");
  }
  return j as T;
}

export const cliente = {
  aprovacao: (codigo: string) => semConta<Aprovacao>("aprovacao", { p_codigo: codigo }),
  decidir: (codigo: string, post: string, decisao: "aprovar" | "alterar", comentario?: string | null, nome?: string | null) =>
    semConta<Aprovacao>("aprovacao_decidir", { p_codigo: codigo, p_post: post, p_decisao: decisao, p_comentario: comentario ?? null, p_nome: nome ?? null }),
  aprovarTudo: (codigo: string, nome?: string | null) => semConta<Aprovacao>("aprovacao_tudo", { p_codigo: codigo, p_nome: nome ?? null }),
};
