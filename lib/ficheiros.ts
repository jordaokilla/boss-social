"use client";
import { supabase } from "./supabase";
import { SERVICO_FICHEIROS, SUPABASE_KEY, SUPABASE_URL } from "./config";
import type { DadosFicheiro } from "./api";

export const MAX_IMAGEM = 10 * 1024 * 1024;
export const MAX_VIDEO = 300 * 1024 * 1024;
export const ACEITA = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm";

const aleatorio = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 14);

/** Porque é que um ficheiro não serve (nulo quando serve). */
export function recusa(f: File): string | null {
  const video = f.type.startsWith("video/");
  if (!ACEITA.split(",").includes(f.type)) return `«${f.name}» não é uma imagem nem um vídeo que as redes aceitem (JPEG, PNG, WebP, GIF, MP4 ou MOV).`;
  if (video && f.size > MAX_VIDEO) return `«${f.name}» passa os 300 MB.`;
  if (!video && f.size > 40 * 1024 * 1024) return `«${f.name}» é uma imagem grande de mais.`;
  return null;
}

function lerImagem(f: Blob): Promise<HTMLImageElement> {
  return new Promise((ok, falha) => {
    const img = new Image();
    const url = URL.createObjectURL(f);
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error("Não foi possível abrir a imagem.")); };
    img.src = url;
  });
}

/**
 * As imagens seguem em JPEG com o lado maior até 2160 px: é o que o Instagram aceita na publicação directa e pesa
 * pouco na rede móvel. Os GIF seguem como estão (são animados).
 */
async function prepararImagem(f: File): Promise<{ blob: Blob; mime: string; ext: string; largura: number; altura: number }> {
  const img = await lerImagem(f);
  if (f.type === "image/gif") return { blob: f, mime: f.type, ext: "gif", largura: img.naturalWidth, altura: img.naturalHeight };
  const escala = Math.min(1, 2160 / Math.max(img.naturalWidth, img.naturalHeight));
  const largura = Math.round(img.naturalWidth * escala), altura = Math.round(img.naturalHeight * escala);
  if (f.type === "image/jpeg" && escala === 1 && f.size <= 8 * 1024 * 1024) return { blob: f, mime: f.type, ext: "jpg", largura, altura };
  const tela = document.createElement("canvas");
  tela.width = largura;
  tela.height = altura;
  const c = tela.getContext("2d")!;
  c.fillStyle = "#ffffff"; // o JPEG não tem transparência
  c.fillRect(0, 0, largura, altura);
  c.drawImage(img, 0, 0, largura, altura);
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.9));
  if (!blob) throw new Error("Não foi possível preparar a imagem.");
  return { blob, mime: "image/jpeg", ext: "jpg", largura, altura };
}

function lerVideo(f: File): Promise<{ largura: number | null; altura: number | null; duracao: number | null }> {
  return new Promise((ok) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(f);
    const fim = (r: { largura: number | null; altura: number | null; duracao: number | null }) => { URL.revokeObjectURL(url); ok(r); };
    v.preload = "metadata";
    v.onloadedmetadata = () => fim({ largura: v.videoWidth || null, altura: v.videoHeight || null, duracao: Number.isFinite(v.duration) ? Math.round(v.duration * 10) / 10 : null });
    v.onerror = () => fim({ largura: null, altura: null, duracao: null });
    setTimeout(() => fim({ largura: null, altura: null, duracao: null }), 8000);
    v.src = url;
  });
}

/** Envia para o armazenamento com a sessão de quem está a usar, a dizer o progresso (0 a 1). */
async function enviar(caminho: string, blob: Blob, mime: string, progresso?: (p: number) => void): Promise<void> {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("A sessão terminou. Entre de novo.");
  await new Promise<void>((ok, falha) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${SUPABASE_URL}/storage/v1/object/social/${caminho}`);
    x.setRequestHeader("apikey", SUPABASE_KEY);
    x.setRequestHeader("Authorization", `Bearer ${token}`);
    x.setRequestHeader("Content-Type", mime);
    x.setRequestHeader("Cache-Control", "max-age=31536000");
    x.upload.onprogress = (e) => e.lengthComputable && progresso?.(e.loaded / e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? ok() : falha(new Error(x.status === 413 ? "O ficheiro é grande de mais." : "Não foi possível carregar o ficheiro. Tente de novo.")));
    x.onerror = () => falha(new Error("Sem ligação ao servidor. Verifique a internet e tente de novo."));
    x.send(blob);
  });
}

/** O resultado de carregar: já junto ao post (R2) ou por registar na base (armazenamento antigo). */
export type Carregado = { junto: true } | { junto: false; dados: DadosFicheiro };

/** A base ainda não tem o R2 ligado: carrega-se para o armazenamento do Supabase, como antes. */
class SemR2 extends Error {}

async function sessao(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("A sessão terminou. Entre de novo.");
  return `Bearer ${token}`;
}

async function pedirServico<T>(caminho: string, corpo: unknown, cabecalhos: Record<string, string>): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${SERVICO_FICHEIROS}/${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", ...cabecalhos }, body: JSON.stringify(corpo) });
  } catch {
    throw new Error("Sem ligação ao servidor. Verifique a internet e tente de novo.");
  }
  const j = (await r.json().catch(() => null)) as (T & { erro?: string }) | null;
  if (!r.ok) {
    const erro = j?.erro ?? "Não foi possível carregar o ficheiro. Tente de novo.";
    if (/ainda não está ligado/.test(erro)) throw new SemR2(erro);
    throw new Error(erro);
  }
  return j as T;
}

/** Envia uma parte (PUT) a dizer o progresso dessa parte (0 a 1). Devolve a etiqueta que o R2 lhe deu. */
function enviarParte(url: string, bilhete: string, parte: Blob, progresso: (p: number) => void): Promise<string> {
  return new Promise((ok, falha) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("x-bilhete", bilhete);
    x.upload.onprogress = (e) => e.lengthComputable && progresso(e.loaded / e.total);
    x.onload = () => {
      let j: { etag?: string; erro?: string } | null = null;
      try { j = JSON.parse(x.responseText); } catch { /* sem corpo */ }
      if (x.status >= 200 && x.status < 300 && j?.etag) ok(j.etag);
      else falha(new Error(j?.erro ?? "Não foi possível carregar o ficheiro. Tente de novo."));
    };
    x.onerror = () => falha(new Error("Sem ligação ao servidor. Verifique a internet e tente de novo."));
    x.send(parte);
  });
}

/** Carrega para o R2 pelo serviço de ficheiros: iniciar, partes de 10 MB (duas de cada vez) e concluir. */
async function carregarParaR2(post: string, blob: Blob, mime: string, medidas: { largura?: number | null; altura?: number | null; duracao?: number | null },
                              progresso?: (p: number) => void): Promise<void> {
  const auth = await sessao();
  const ini = await pedirServico<{ id: string; bilhete: string; upload: string; tamanho_parte: number; partes: number }>(
    "carregar/iniciar", { post, mime, tamanho: blob.size, ...medidas }, { Authorization: auth });
  const enviado = new Array<number>(ini.partes).fill(0);
  const avisar = () => progresso?.(enviado.reduce((a, b) => a + b, 0) / blob.size);
  const etiquetas: { n: number; etag: string }[] = [];
  let seguinte = 0;
  const trabalhar = async () => {
    while (seguinte < ini.partes) {
      const i = seguinte++;
      const parte = blob.slice(i * ini.tamanho_parte, Math.min(blob.size, (i + 1) * ini.tamanho_parte));
      const url = `${SERVICO_FICHEIROS}/carregar/${ini.id}/${i + 1}?upload=${encodeURIComponent(ini.upload)}&mime=${encodeURIComponent(mime)}`;
      let etag: string | null = null;
      for (let tentativa = 1; !etag; tentativa++) {
        try {
          etag = await enviarParte(url, ini.bilhete, parte, (p) => { enviado[i] = p * parte.size; avisar(); });
        } catch (e) {
          if (tentativa >= 3) throw e;
          enviado[i] = 0;
        }
      }
      etiquetas.push({ n: i + 1, etag });
    }
  };
  await Promise.all([trabalhar(), trabalhar()]);
  etiquetas.sort((a, b) => a.n - b.n);
  const fim = await pedirServico<{ estado: string; erro?: string }>(`carregar/${ini.id}/concluir`,
    { upload: ini.upload, mime, partes: etiquetas, ...medidas }, { "x-bilhete": ini.bilhete });
  if (fim.estado !== "feito") throw new Error(fim.erro ?? "O ficheiro não foi juntado ao post.");
}

/**
 * Carrega um ficheiro para um post. Com o R2 ligado na base, o serviço de ficheiros junta-o ao post (`junto`);
 * senão, vai para o armazenamento antigo e devolve o que a base tem de registar.
 */
export async function carregarParaPost(empresa: string, post: string, f: File, progresso?: (p: number) => void): Promise<Carregado> {
  const motivo = recusa(f);
  if (motivo) throw new Error(motivo);
  if (f.type.startsWith("video/")) {
    const medidas = await lerVideo(f);
    if (f.type !== "video/webm") {
      try {
        await carregarParaR2(post, f, f.type, medidas, progresso);
        return { junto: true };
      } catch (e) {
        if (!(e instanceof SemR2)) throw e;
      }
    }
    const ext = f.type === "video/quicktime" ? "mov" : f.type === "video/webm" ? "webm" : "mp4";
    const caminho = `${empresa}/${post}/${aleatorio()}.${ext}`;
    await enviar(caminho, f, f.type, progresso);
    return { junto: false, dados: { caminho, mime: f.type, tamanho: f.size, ...medidas } };
  }
  const p = await prepararImagem(f);
  if (p.blob.size > MAX_IMAGEM) throw new Error(`«${f.name}» passa os 10 MB.`);
  if (p.ext !== "gif") {
    try {
      await carregarParaR2(post, p.blob, p.mime, { largura: p.largura, altura: p.altura }, progresso);
      return { junto: true };
    } catch (e) {
      if (!(e instanceof SemR2)) throw e;
    }
  }
  const caminho = `${empresa}/${post}/${aleatorio()}.${p.ext}`;
  await enviar(caminho, p.blob, p.mime, progresso);
  return { junto: false, dados: { caminho, mime: p.mime, tamanho: p.blob.size, largura: p.largura, altura: p.altura } };
}

/** O logótipo de uma marca: quadrado pequeno em JPEG ou PNG, na pasta da empresa. Devolve o caminho. */
export async function carregarLogo(empresa: string, f: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) throw new Error("O logótipo é uma imagem JPEG, PNG ou WebP.");
  const img = await lerImagem(f);
  const lado = Math.min(512, Math.max(img.naturalWidth, img.naturalHeight));
  const escala = lado / Math.max(img.naturalWidth, img.naturalHeight);
  const tela = document.createElement("canvas");
  tela.width = Math.round(img.naturalWidth * escala);
  tela.height = Math.round(img.naturalHeight * escala);
  tela.getContext("2d")!.drawImage(img, 0, 0, tela.width, tela.height);
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/png"));
  if (!blob) throw new Error("Não foi possível preparar o logótipo.");
  const caminho = `${empresa}/marcas/${aleatorio()}.png`;
  await enviar(caminho, blob, "image/png");
  return caminho;
}

/** Apaga do armazenamento os ficheiros que a base já esqueceu: os antigos no Supabase, os novos no R2 (o serviço só
 * apaga os que a base confirma, da agência de quem pede). Uma falha aqui não desfaz nada: o ficheiro fica órfão. */
export async function apagarDoArmazenamento(caminhos: string[], caminhosR2: string[] = []): Promise<void> {
  if (caminhos.length) await supabase().storage.from("social").remove(caminhos).catch(() => undefined);
  if (caminhosR2.length) {
    try {
      await pedirServico("apagar", { caminhos: caminhosR2 }, { Authorization: await sessao() });
    } catch {
      /* fica na lista do lixo da base */
    }
  }
}
