"use client";
import { supabase } from "./supabase";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";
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

/** Carrega um ficheiro para a pasta do post e devolve o que a base regista. */
export async function carregarParaPost(empresa: string, post: string, f: File, progresso?: (p: number) => void): Promise<DadosFicheiro> {
  const motivo = recusa(f);
  if (motivo) throw new Error(motivo);
  if (f.type.startsWith("video/")) {
    const ext = f.type === "video/quicktime" ? "mov" : f.type === "video/webm" ? "webm" : "mp4";
    const caminho = `${empresa}/${post}/${aleatorio()}.${ext}`;
    const [medidas] = await Promise.all([lerVideo(f), enviar(caminho, f, f.type, progresso)]);
    return { caminho, mime: f.type, tamanho: f.size, ...medidas };
  }
  const p = await prepararImagem(f);
  if (p.blob.size > MAX_IMAGEM) throw new Error(`«${f.name}» passa os 10 MB.`);
  const caminho = `${empresa}/${post}/${aleatorio()}.${p.ext}`;
  await enviar(caminho, p.blob, p.mime, progresso);
  return { caminho, mime: p.mime, tamanho: p.blob.size, largura: p.largura, altura: p.altura };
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

/** Apaga do armazenamento os ficheiros de um post que foi apagado (a base já os esqueceu). */
export async function apagarDoArmazenamento(caminhos: string[]): Promise<void> {
  if (caminhos.length) await supabase().storage.from("social").remove(caminhos).catch(() => undefined);
}
