// Dados de exemplo para ver os ecrãs (base de testes). Arquiva o que as provas deixaram e cria três clientes com posts
// em todos os estados. Uso: SENHA=<senha de teste> node dados_de_exemplo.mjs  (as imagens saem de imagens.py)
import { readFileSync } from "node:fs";
const URL_DB = "https://zryznrmlesjlgufqykye.supabase.co", CHAVE = "sb_publishable_kxatOvwVp-Noxn-D5WRjWA_-b5OXNrX";
const SENHA = process.env.SENHA;
async function token(email) {
  const r = await fetch(`${URL_DB}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: CHAVE, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: SENHA }) });
  const j = await r.json();
  if (!j.access_token) throw new Error("sem sessão: " + JSON.stringify(j).slice(0, 200));
  return j.access_token;
}
async function rpc(t, fn, args = {}) {
  const r = await fetch(`${URL_DB}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: CHAVE, ...(t ? { Authorization: `Bearer ${t}` } : {}), "Content-Type": "application/json", "Content-Profile": "social" }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${fn}: ${JSON.stringify(j).slice(0, 300)}`);
  return j;
}
async function carregar(t, caminho, bytes, mime) {
  const r = await fetch(`${URL_DB}/storage/v1/object/social/${caminho}`, { method: "POST", headers: { apikey: CHAVE, Authorization: `Bearer ${t}`, "Content-Type": mime, "x-upsert": "true" }, body: bytes });
  if (!r.ok) throw new Error(`carregar ${caminho}: ${r.status} ${await r.text()}`);
}
const t = await token("dona@social.teste");
const eu = await rpc(t, "eu");
const emp = eu.company_id;
for (const m of await rpc(t, "marcas", { p_arquivadas: false })) await rpc(t, "marca_arquivar", { p_marca: m.id, p_arquivar: true });

const dia = (n, hora) => { const d = new Date(Date.now() + n * 864e5); return `${new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Luanda" }).format(d)}T${hora}:00+01:00`; };
async function logo(nome) { const c = `${emp}/marcas/${Date.now()}-${nome}.png`; await carregar(t, c, readFileSync(new URL(`./imagens/${nome}.png`, import.meta.url)), "image/png"); return c; }
async function marca(p, l) { return rpc(t, "marca_guardar", { p: { ...p, logo: await logo(l) } }); }
async function post(m, p, imgs = []) {
  const x = await rpc(t, "post_guardar", { p: { marca_id: m.id, estado: "preparar", ...p } });
  for (const [i, [nome, w, h]] of imgs.entries()) {
    const bytes = readFileSync(new URL(`./imagens/${nome}.jpg`, import.meta.url)), c = `${emp}/${x.id}/${i + 1}-${nome}.jpg`;
    await carregar(t, c, bytes, "image/jpeg");
    await rpc(t, "ficheiro_registar", { p_post: x.id, p: { caminho: c, mime: "image/jpeg", tamanho: bytes.length, largura: w, altura: h } });
  }
  return x;
}
const mover = (x, estado, texto = null) => rpc(t, "post_mover", { p_post: x.id, p_estado: estado, p_texto: texto });

const doce = await marca({ nome: "Pastelaria Doce Lar", cores: ["#C2410C", "#F59E0B", "#FFF7ED"], letras: "Poppins nos títulos, Inter no texto",
  sobre: "Pastelaria de bairro na Maianga, em Luanda, desde 1998. Pão quente todos os dias, bolos de aniversário por encomenda e pastéis de nata.",
  tom: "Caloroso e familiar. Trata por «você». Poucos emojis.", publico: "Famílias de Luanda, 25 a 50 anos, que encomendam bolos para festas.",
  evitar: "Não comparar preços com outras pastelarias.", hashtags: "#docelar #pastelarialuanda #bolosluanda", redes: ["instagram", "facebook"], aprovacao: true,
  contacto_nome: "Marta Paulo", contacto_telefone: "923 456 789", contacto_email: "marta@docelar.teste" }, "logo-docelar");
const forte = await marca({ nome: "Ginásio Forte", cores: ["#1D4ED8", "#111827"], sobre: "Ginásio no Talatona com musculação, aulas de grupo e treino acompanhado.",
  tom: "Directo e motivador. Trata por «tu».", publico: "Jovens adultos do Talatona, 20 a 40 anos.", hashtags: "#ginasioforte #treinoluanda",
  redes: ["instagram", "tiktok"], aprovacao: false }, "logo-forte");
const sorriso = await marca({ nome: "Clínica Sorriso", cores: ["#0F766E", "#CCFBF1"], sobre: "Clínica dentária no Kilamba. Consultas de rotina, ortodontia e branqueamento.",
  tom: "Sereno e claro. Explica sem palavras difíceis.", publico: "Famílias do Kilamba.", hashtags: "#clinicasorriso", redes: ["instagram", "facebook", "google"], aprovacao: true,
  contacto_nome: "Dr. Nelson Kiala", contacto_telefone: "912 300 400" }, "logo-sorriso");

const link = await rpc(t, "marca_link", { p_marca: doce.id, p_novo: false });
const pub = (fn, args) => rpc(null, fn, { p_codigo: link.codigo, ...args });

let x = await post(doce, { titulo: "Bolo de aniversário da semana", formato: "carrossel", redes: ["instagram", "facebook"], data: dia(1, "10:00"),
  legenda: "Esta semana o bolo de aniversário é de chocolate com ginguba. 🎂\n\nEncomende até quinta-feira e entregamos em toda a Luanda.\n\nLigue 923 456 789.\n\n#docelar #bolosluanda" },
  [["bolo-1", 1080, 1350], ["bolo-2", 1080, 1350], ["bolo-3", 1080, 1350]]);
await mover(x, "aprovacao");
x = await post(doce, { titulo: "Sábado: leve 2, pague 1", formato: "imagem", redes: ["instagram", "facebook"], data: dia(2, "09:00"),
  legenda: "Este sábado, nos pastéis de nata, leva dois e paga um. Só até acabar a fornada da manhã.\n\n#docelar #pastelarialuanda" }, [["sabado", 1080, 1080]]);
await mover(x, "aprovacao");
x = await post(doce, { titulo: "Bolo-rei por encomenda", formato: "imagem", redes: ["instagram"], data: dia(6, "12:00"),
  legenda: "O bolo-rei da Doce Lar já está por encomenda, a 9 500 Kz. Garanta o seu até dia 20." }, [["natal", 1080, 1350]]);
await mover(x, "aprovacao");
await pub("aprovacao_decidir", { p_post: x.id, p_decisao: "alterar", p_comentario: "Tirem o preço da legenda, por favor. E a data limite é dia 18, não 20.", p_nome: "Marta Paulo" });
x = await post(doce, { titulo: "Pão quente às 6h", formato: "imagem", redes: ["instagram", "facebook"], data: dia(0, "18:00"),
  legenda: "Todos os dias, às 6 da manhã, há pão quente na Doce Lar. Bom dia, Luanda.\n\n#docelar" }, [["pao", 1080, 1080]]);
await mover(x, "aprovacao");
await pub("aprovacao_decidir", { p_post: x.id, p_decisao: "aprovar", p_nome: "Marta Paulo" });
x = await post(doce, { titulo: "Obrigado pelos 5 000 seguidores", formato: "texto", redes: ["facebook"], data: dia(-2, "17:00"),
  legenda: "Somos 5 000 nesta casa. Obrigado por nos escolherem todos os dias." });
await mover(x, "aprovacao");
await pub("aprovacao_decidir", { p_post: x.id, p_decisao: "aprovar", p_nome: "Marta Paulo" });
x = await rpc(t, "post", { p_post: x.id });
for (const p of x.publicacoes) await rpc(t, "publicacao_feita", { p_publicacao: p.id, p_link: "https://www.facebook.com/docelar/posts/123456" });
await rpc(t, "post_guardar", { p: { marca_id: doce.id, titulo: "Bastidores: como fazemos o pão", formato: "reel", redes: ["instagram"], notas: "Filmar na quinta de manhã com o mestre António.", estado: "ideia" } });

x = await post(forte, { titulo: "Segunda é dia de pernas", formato: "imagem", redes: ["instagram", "tiktok"], data: dia(3, "07:00"),
  legenda: "Segunda é dia de pernas. Traz água e vontade.\n\n#ginasioforte #treinoluanda" }, [["treino", 1080, 1350]]);
await mover(x, "pronto");
await post(forte, { titulo: "Janeiro sem inscrição", formato: "imagem", redes: ["instagram"], data: dia(20, "09:00"), legenda: null }, [["janeiro", 1080, 1350]]);
await rpc(t, "post_guardar", { p: { marca_id: forte.id, titulo: "Desafio 30 dias de treino", formato: "video", redes: ["tiktok"], estado: "ideia" } });

x = await post(sorriso, { titulo: "Limpeza dentária de 6 em 6 meses", formato: "imagem", redes: ["instagram", "facebook", "google"], data: dia(4, "11:00"),
  legenda: "Uma limpeza dentária de seis em seis meses evita problemas maiores. Marque a sua consulta pelo 912 300 400.\n\n#clinicasorriso" }, [["sorriso", 1080, 1080]]);
await mover(x, "aprovacao");

console.log(JSON.stringify({ doce: doce.id, forte: forte.id, sorriso: sorriso.id, codigo: link.codigo }));
