// Tipos do BOSS Social, como vêm das funções do esquema `social` (migrações 20270221… a 20270224… do appbossao).
import type { Acima } from "./limites";

export type Papel = "gestor" | "criador";
export type Rede = "instagram" | "facebook" | "tiktok" | "linkedin" | "youtube" | "x" | "threads" | "pinterest" | "google";
export type Estado = "ideia" | "preparar" | "aprovacao" | "pronto" | "publicado";
export type Formato = "imagem" | "carrossel" | "video" | "reel" | "story" | "texto";

export interface Eu {
  user_id: string;
  nome: string | null;
  company_id: string | null;
  empresa: string | null;
  gere_empresa: boolean;
  /** O BOSS Social está ligado nesta empresa (activo ou suspenso pelo plano). */
  activo: boolean;
  modulo: "activo" | "suspenso" | "desligado";
  ja_configurado: boolean;
  demonstracao: boolean;
  /** Porque é que o plano não deixa ligar o módulo (nulo quando deixa). */
  bloqueio: string | null;
  papel: Papel | null;
  agencia: { nome: string } | null;
  redes: Rede[];
}

export interface MembroEquipa {
  user_id: string;
  nome: string | null;
  email: string | null;
  gere_empresa: boolean;
  papel: Papel | null;
  activo: boolean;
}

export interface MarcaResumo {
  id: string;
  nome: string;
  logo: string | null;
  cor: string | null;
  redes: Rede[];
  aprovacao: boolean;
  activo: boolean;
}

export interface Marca extends MarcaResumo {
  cores: string[];
  letras: string | null;
  sobre: string | null;
  tom: string | null;
  publico: string | null;
  evitar: string | null;
  hashtags: string | null;
  contacto_nome: string | null;
  contacto_telefone: string | null;
  contacto_email: string | null;
  cliente: { id: string; nome: string } | null;
  criado_em: string;
  posts: Record<Estado, number>;
}

export interface ClienteBoss {
  id: string;
  nome: string;
  nif: string | null;
}

export interface Capa {
  caminho: string;
  tipo: "imagem" | "video";
  /** O endereço que a base dá (ficheiros no R2); vazio nos ficheiros antigos, que vivem no armazenamento do Supabase. */
  url?: string | null;
}

/** Uma rede escolhida em que a legenda (ou a versão dessa rede) não cabe (`social._acima`). */
export type { Acima };

export interface PostResumo {
  id: string;
  marca_id: string;
  marca: { nome: string; logo: string | null; cor: string | null } | null;
  titulo: string;
  legenda: string | null;
  /** A versão da legenda de cada rede que a tem ({"x": "…"}); as outras redes usam a principal. */
  legendas_rede?: Partial<Record<Rede, string>>;
  /** As redes escolhidas em que a legenda não cabe: com alguma, o post não vai ao cliente nem fica pronto. */
  acima?: Acima[];
  formato: Formato;
  redes: Rede[];
  data: string | null;
  estado: Estado;
  /** O que o cliente (ou a agência) pediu para mudar, enquanto o post não voltar a ser enviado ou dado como pronto. */
  alteracao: string | null;
  /** Quem pediu a alteração: o cliente (no link) ou a agência («Pedir alterações»). */
  alteracao_de?: "cliente" | "agencia" | null;
  pedido_em: string | null;
  aprovado_em: string | null;
  aprovado_por: string | null;
  publicado_em: string | null;
  responsavel: { id: string; nome: string | null } | null;
  capa: Capa | null;
  ficheiros: number;
  actualizado_em: string;
  /** O estado de cada rede (só na lista do quadro e do calendário, `social.posts`; o post completo traz o detalhe). */
  publicacoes?: PublicacaoCurta[];
}

/** Uma rede do post, como vem na lista do quadro: sem link, erro nem canal. */
export type PublicacaoCurta = Pick<Publicacao, "id" | "rede" | "modo" | "estado" | "publicada_em">;

export interface Ficheiro {
  id: string;
  caminho: string;
  tipo: "imagem" | "video";
  mime: string;
  tamanho: number;
  largura: number | null;
  altura: number | null;
  duracao: number | null;
  /** Onde vive: no R2 (os novos) ou no armazenamento do Supabase (os antigos). */
  armazem?: "r2" | "supabase";
  url?: string | null;
}

export type EstadoPublicacao = "agendada" | "a_enviar" | "a_confirmar" | "publicada" | "falhou";

export interface Publicacao {
  id: string;
  rede: Rede;
  modo: "manual" | "auto";
  estado: EstadoPublicacao;
  para: string | null;
  link: string | null;
  erro: string | null;
  publicada_em: string | null;
  canal: { nome: string; avatar: string | null; tipo: "buffer" | "meta" } | null;
  /** Os números desta rede, lidos no Buffer uma vez por dia (nulo enquanto não há). */
  numeros?: NumerosPublicacao | null;
}

/** Os números de um post numa rede, como o Buffer os dá (`reach`, `views`, `reactions`, `comments`, `shares`, `saves`…). */
export interface NumerosPublicacao {
  alcance: number;
  /** Percentagem (0 a 100), nula quando a rede não dá com que a calcular. */
  envolvimento: number | null;
  numeros: Record<string, number>;
  numeros_em: string | null;
}

/** A soma dos números de vários posts (`social._metricas_totais`). */
export interface Totais {
  posts: number;
  alcance: number;
  visualizacoes: number;
  gostos: number;
  comentarios: number;
  partilhas: number;
  guardados: number;
  seguidores: number;
  cliques: number;
  /** A média do envolvimento dos posts, em percentagem. */
  envolvimento: number | null;
}

/** Um post de uma rede com os números (feito no BOSS ou fora dele, na aplicação da rede). */
export interface PostComNumeros {
  id: string;
  rede: Rede;
  publicado_em: string;
  formato: Formato;
  /** Segundos, nos vídeos. */
  duracao: number | null;
  texto: string;
  capa: string | null;
  link: string | null;
  numeros: Record<string, number>;
  alcance: number;
  envolvimento: number | null;
  numeros_em: string | null;
  /** O post do BOSS que o publicou, quando foi publicado pelo BOSS. */
  post: { id: string; titulo: string } | null;
}

/** Os resultados de um cliente num período (`social.resultados`). */
export interface Resultados {
  marca: MarcaResumo;
  dias: number;
  de: string;
  ate: string;
  /** Os canais do Buffer do cliente, com a última leitura dos números e o erro dela. */
  canais: { rede: Rede; nome: string; avatar: string | null; lido_em: string | null; erro: string | null }[];
  totais: Totais;
  /** O mesmo número de dias antes, para comparar. */
  antes: Totais;
  por_rede: Partial<Record<Rede, Totais>>;
  posts: PostComNumeros[];
}

export interface Historico {
  quando: string;
  quem: string | null;
  quem_tipo: "agencia" | "cliente" | "sistema";
  tipo: string;
  texto: string | null;
}

export interface Post extends PostResumo {
  notas: string | null;
  origem: string | null;
  criado_em: string;
  criado_por: string | null;
  marca_completa: (MarcaResumo & { hashtags: string | null }) | null;
  lista_ficheiros: Ficheiro[];
  publicacoes: Publicacao[];
  /** As redes do post que se publicam sozinhas (a marca tem canal ligado). */
  redes_ligadas: Rede[];
  historico: Historico[];
}

export interface LinkAprovacao {
  codigo: string;
  criado_em: string;
  visto_em: string | null;
  a_espera: number;
  contacto_nome: string | null;
  contacto_telefone: string | null;
  contacto_email: string | null;
}

/** O que aconteceu ao enviar vários posts ao cliente de uma vez. */
export interface LoteEnviado {
  enviados: string[];
  /** Os que ficaram onde estavam (um post vazio, por exemplo), com a razão. */
  falhados: { id: string; titulo: string; motivo: string }[];
  link: LinkAprovacao;
}

export interface Novidade {
  quando: string;
  tipo: "aprovado" | "alteracao" | string;
  quem: string | null;
  texto: string | null;
  post_id: string;
  titulo: string;
  marca: string;
  estado: Estado;
}

export interface Canal {
  id: string;
  rede: Rede;
  nome: string;
  avatar: string | null;
  activo: boolean;
  marca_id: string | null;
  marca: string | null;
}

export interface Ligacao {
  id: string;
  tipo: "buffer" | "meta";
  nome: string;
  estado: "activa" | "erro";
  erro: string | null;
  expira_em: string | null;
  criado_em: string;
  verificado_em: string;
  canais: Canal[];
}

export interface Painel {
  contagem: Record<Exclude<Estado, "publicado">, number>;
  marcas: number;
  publicar: { publicacao: string; rede: Rede; para: string; post: PostResumo }[];
  falhadas: { publicacao: string; rede: Rede; erro: string | null; post: PostResumo }[];
  alteracoes: PostResumo[];
  a_espera: PostResumo[];
  ligacoes_em_erro: number;
  novidades: Novidade[];
}

// --- o que o cliente vê no link de aprovação (sem conta)

export interface PostCliente {
  id: string;
  legenda: string | null;
  /** A versão da legenda das redes escolhidas que a têm. */
  legendas_rede?: Partial<Record<Rede, string>>;
  formato: Formato;
  redes: Rede[];
  data: string | null;
  estado: Estado;
  alteracao: string | null;
  pedido_em: string | null;
  aprovado_em: string | null;
  aprovado_por: string | null;
  publicado_em: string | null;
  ficheiros: { caminho: string; tipo: "imagem" | "video"; largura: number | null; altura: number | null; url?: string | null }[];
}

export interface Aprovacao {
  agencia: string | null;
  marca: { nome: string; logo: string | null; cor: string | null };
  /** Falso quando o plano da agência terminou: o cliente vê, mas não decide. */
  pode_decidir: boolean;
  para_aprovar: PostCliente[];
  em_alteracao: PostCliente[];
  aprovados: PostCliente[];
}

/** O relatório do mês de um cliente: o que saiu, com os links, para a agência mostrar o trabalho. */
export interface RelatorioMes {
  mes: string;
  agencia: string;
  marca: { id: string; nome: string; logo: string | null; cor: string | null; redes: Rede[]; aprovacao: boolean; activo: boolean };
  publicados: {
    id: string;
    legenda: string | null;
    formato: Formato;
    redes: Rede[];
    publicado_em: string;
    aprovado_por: string | null;
    capa: Capa | null;
    ficheiros: number;
    links: { rede: Rede; link: string }[];
    /** Quantas pessoas viram o post, somando as redes (nulo sem números). */
    alcance?: number | null;
  }[];
  por_rede: Partial<Record<Rede, number>>;
  aprovados: number;
  alteracoes: number;
  a_espera: number;
  mes_seguinte: number;
  /** Os números do mês, do Buffer (nulo quando o cliente não tem canais do Buffer). */
  resultados?: { totais: Totais; antes: Totais; por_rede: Partial<Record<Rede, Totais>>; melhores: PostComNumeros[] } | null;
}

/** O horário do Buffer para a data do post (acção «horarios» da função `social-publicar`). */
export interface PropostaHorario { quando: string; rede: string; nome: string }
/** Outro post do cliente que passa para a hora do seguinte. */
export interface Empurrado { id: string; titulo: string; de: string; para: string }
export interface HorariosBuffer {
  canais: { rede: string; nome: string; pausado: boolean; fila: number }[];
  proximo: PropostaHorario | null;
  livre: PropostaHorario | null;
  /** Os posts que mudam de hora se este ficar em primeiro (grava-os `social.fila_primeiro`). */
  empurra?: Empurrado[];
  erro?: string;
}
