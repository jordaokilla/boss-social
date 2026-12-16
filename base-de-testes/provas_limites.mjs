// Provas da legenda por rede e do limite de cada rede (migração 20270406090000_social_legendas_por_rede.sql do
// appbossao), pela API como a aplicação: o post não vai ao cliente nem fica pronto com uma rede em que a legenda não
// cabe (o X conta como o X conta: link 23, emoji 2); a versão de cada rede guarda-se, chega ao link do cliente e tranca
// com a legenda.
// Uso: URL=https://<projecto>.supabase.co CHAVE=<chave publicável> SENHA=<senha dos utilizadores de teste> node provas_limites.mjs
// Corre contra a base de testes depois de 01_dados_agencia.sql. Pode repetir-se. Nunca contra a base do BOSS.
// No fim escreve os identificadores desta corrida e arquiva as marcas que criou (com MANTER=1 ficam, para conferir
// com a chave de serviço `social.legenda_para`, que é o que segue para cada rede ao publicar).
const URL = process.env.URL, CHAVE = process.env.CHAVE, SENHA = process.env.SENHA;
if (!URL || !CHAVE || !SENHA) { console.error("Faltam URL, CHAVE ou SENHA."); process.exit(2); }

let passou = 0, falhou = 0;
const ok = (cond, nome, extra = "") => { cond ? passou++ : falhou++; console.log(`${cond ? "✓" : "✗"} ${nome}${cond ? "" : "  → " + extra}`); };
const js = (x) => (JSON.stringify(x) ?? "undefined").slice(0, 400);

async function entrar(email) {
  const r = await fetch(`${URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: CHAVE, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: SENHA }) });
  const j = await r.json();
  if (!j.access_token) throw new Error(`login ${email}: ${JSON.stringify(j)}`);
  return { token: j.access_token, id: j.user.id };
}
function cliente(sessao) {
  const token = sessao?.token;
  const h = { apikey: CHAVE, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const ler = async (r) => { const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch { d = t; } return r.ok ? { d } : { erro: d?.message ?? String(t), estado: r.status }; };
  return {
    id: sessao?.id, token,
    rpc: async (fn, args = {}) => ler(await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...h, "Content-Profile": "social" }, body: JSON.stringify(args) })),
  };
}

const dona = cliente(await entrar("dona@social.teste"));
const criador = cliente(await entrar("criador@social.teste"));
const publico = cliente(null);
const corrida = String(Date.now()).slice(-6);
let r;

// As frases da base (as mesmas do ecrã, lib/limites.ts).
const PASSA_X = "A legenda passa os 280 caracteres do X. Escreva a versão para o X ou tire o X das redes.";
const DUAS = "A legenda não cabe no X (280) nem no Threads (500). Escreva uma versão para cada uma ou tire-as das redes.";
const TRANCADA = "Para mudar a legenda ou o formato, traga primeiro o post de volta a «A preparar».";

await dona.rpc("activar", { p_nome: "Kwanza Digital" });
r = await criador.rpc("marca_guardar", { p: { nome: `Limites ${corrida}`, redes: ["instagram", "facebook", "x", "threads"], contacto_nome: "Marta", contacto_telefone: "923000111" } });
const marca = r.d;
ok(!r.erro && !!marca?.id, "o criador cria a marca das provas (com o X e o Threads)", js(r));
r = await dona.rpc("marca_guardar", { p: { nome: `Limites sem aprovação ${corrida}`, aprovacao: false, redes: ["instagram", "facebook", "x"] } });
const marcaLivre = r.d;
ok(!r.erro && !!marcaLivre?.id, "a dona cria uma marca que não pede aprovação", js(r));

const novo = async (m, p) => (await criador.rpc("post_guardar", { p: { marca_id: m.id, estado: "preparar", ...p } }));
const longa = "Hoje há bolo de chocolate na pastelaria. ".repeat(10).trim(); // 409 letras

// 1. Com o X e uma legenda de 400 e tal letras, o post não vai ao cliente.
r = await novo(marca, { titulo: "Legenda longa", legenda: longa, redes: ["instagram", "x"] });
const p1 = r.d;
ok(!r.erro && p1?.acima?.length === 1 && p1.acima[0].rede === "x" && p1.acima[0].limite === 280 && p1.acima[0].tamanho === longa.length,
  "o post diz que a legenda passa no X (acima: x, 409 de 280)", js(p1?.acima));
r = await criador.rpc("post_mover", { p_post: p1.id, p_estado: "aprovacao" });
ok(r.erro === PASSA_X, "enviar ao cliente recusa com «A legenda passa os 280 caracteres do X…»", js(r));
r = await criador.rpc("post", { p_post: p1.id });
ok(r.d?.estado === "preparar", "o post continua a preparar", js(r.d?.estado));

// 2. Com a versão do X (200 letras), segue; o link do cliente traz a versão.
const curta = "Hoje há bolo de chocolate. ".repeat(8).trim().slice(0, 200);
r = await criador.rpc("post_guardar", { p: { id: p1.id, legendas_rede: { x: curta } } });
ok(!r.erro && r.d?.legendas_rede?.x === curta && r.d?.acima?.length === 0, "com a versão do X guardada, já nada passa", js(r.d?.acima ?? r));
r = await criador.rpc("post_mover", { p_post: p1.id, p_estado: "aprovacao" });
ok(!r.erro && r.d?.estado === "aprovacao", "e o post segue para o cliente", js(r));
r = await criador.rpc("post_guardar", { p: { id: p1.id, legendas_rede: { x: "Outra coisa." } } });
ok(r.erro === TRANCADA, "à espera do cliente, a versão tranca com a legenda", js(r));
r = await criador.rpc("marca_link", { p_marca: marca.id });
const codigo = r.d?.codigo;
r = await publico.rpc("aprovacao", { p_codigo: codigo });
const visto = r.d?.para_aprovar?.find((x) => x.id === p1.id);
ok(!r.erro && visto?.legendas_rede?.x === curta && visto?.legenda === longa, "o link do cliente mostra a legenda e a versão do X", js(visto ?? r));

// 3. Em lote: um bom e um sem versão.
const bom = (await novo(marca, { titulo: "Curto", legenda: "Sábado há 2 por 1.", redes: ["instagram", "x"] })).d;
const semVersao = (await novo(marca, { titulo: "Longo sem versão", legenda: longa, redes: ["x"] })).d;
r = await criador.rpc("posts_pedir_aprovacao", { p_marca: marca.id, p_posts: [bom.id, semVersao.id] });
ok(!r.erro && r.d?.enviados?.length === 1 && r.d.enviados[0] === bom.id, "em lote, o bom segue", js(r));
ok(r.d?.falhados?.length === 1 && r.d.falhados[0].id === semVersao.id && r.d.falhados[0].motivo === PASSA_X,
  "e o sem versão fica, com o motivo da base", js(r.d?.falhados));
r = await criador.rpc("posts", { p: { marca: marca.id } });
const naLista = r.d?.find?.((x) => x.id === semVersao.id);
ok(naLista?.acima?.[0]?.rede === "x", "a lista dos posts traz o que passa (para o ecrã «Enviar ao cliente»)", js(naLista?.acima));

// Duas redes ao mesmo tempo: uma frase só.
const duas = (await novo(marca, { titulo: "Duas redes", legenda: "a".repeat(600), redes: ["x", "threads"] })).d;
r = await criador.rpc("post_mover", { p_post: duas.id, p_estado: "aprovacao" });
ok(r.erro === DUAS, "com o X e o Threads acima, a frase junta as duas", js(r));

// O X conta como o X: um link conta 23 e um emoji 2.
const comLink = `${"a".repeat(250)} https://exemplo.ao/um/caminho/muito/longo/para/passar`;
const pl = (await novo(marca, { titulo: "Com link", legenda: comLink, redes: ["x"] })).d;
ok(comLink.length > 280 && pl?.acima?.length === 0, `um link conta 23 (${comLink.length} letras no texto, 274 no X): cabe`, js(pl?.acima));
const pe = (await novo(marca, { titulo: "Emojis", legenda: "😀".repeat(140), redes: ["x"] })).d;
ok(pe?.acima?.length === 0, "140 emojis contam 280 no X: cabe", js(pe?.acima));
r = await criador.rpc("post_guardar", { p: { id: pe.id, legenda: "😀".repeat(141) } });
ok(r.d?.acima?.[0]?.tamanho === 282, "141 emojis contam 282: passa", js(r.d?.acima ?? r));

// 4. Marca sem aprovação: «Está pronto» recusa nas mesmas condições.
const livre = (await novo(marcaLivre, { titulo: "Pronto longo", legenda: longa, redes: ["instagram", "x"] })).d;
r = await criador.rpc("post_mover", { p_post: livre.id, p_estado: "pronto" });
ok(r.erro === PASSA_X, "numa marca sem aprovação, «Está pronto» recusa com a mesma frase", js(r));

// 5. Post pronto sem o X: juntar o X com a legenda longa recusa; mudar a data, sem mexer nas redes, segue.
r = await criador.rpc("post_guardar", { p: { id: livre.id, redes: ["instagram"] } });
r = await criador.rpc("post_mover", { p_post: livre.id, p_estado: "pronto" });
ok(!r.erro && r.d?.estado === "pronto", "sem o X, o post fica pronto", js(r));
r = await criador.rpc("post_guardar", { p: { id: livre.id, redes: ["instagram", "x"] } });
ok(r.erro === PASSA_X, "pronto, juntar o X com a legenda longa recusa", js(r));
r = await criador.rpc("post_guardar", { p: { id: livre.id, redes: ["instagram"], data: new Date(Date.now() + 5 * 86400e3).toISOString() } });
ok(!r.erro && r.d?.estado === "pronto", "mudar a data (e mandar as mesmas redes) segue", js(r));

// 6. Dados inválidos.
r = await criador.rpc("post_guardar", { p: { id: bom.id, legendas_rede: { orkut: "Olá" } } });
ok(r.erro === "Rede inválida.", "uma rede que não existe recusa («Rede inválida.»)", js(r));
const outro = (await novo(marca, { titulo: "Versão grande", legenda: "Olá.", redes: ["x"] })).d;
r = await criador.rpc("post_guardar", { p: { id: outro.id, legendas_rede: { x: "a".repeat(5001) } } });
ok(r.erro === "Cada versão da legenda vai até 5000 letras.", "uma versão de 5001 letras recusa", js(r));
r = await criador.rpc("post_guardar", { p: { id: outro.id, legendas_rede: ["x"] } });
ok(!!r.erro, "as versões vêm num objecto (uma lista recusa)", js(r));
r = await criador.rpc("post_guardar", { p: { id: outro.id, legendas_rede: { x: "   ", threads: null } } });
ok(!r.erro && JSON.stringify(r.d?.legendas_rede) === "{}", "uma versão em branco ou nula não se guarda", js(r.d?.legendas_rede ?? r));

// Tirar a versão: volta a valer a principal.
r = await criador.rpc("post_guardar", { p: { id: outro.id, legendas_rede: { x: "Curta." } } });
r = await criador.rpc("post_guardar", { p: { id: outro.id, legendas_rede: {} } });
ok(!r.erro && !r.d?.legendas_rede?.x, "mandar o objecto sem o X tira a versão do X", js(r.d?.legendas_rede ?? r));

console.log(`\n${passou} passaram, ${falhou} falharam`);
// Para conferir o que segue para cada rede ao publicar (só com a chave de serviço), corra com MANTER=1 e depois:
//   select social.legenda_para(p, 'x') = left(social.legenda_para(p, 'x'), 200) as x_curta, social.legenda_para(p, 'instagram') = p.legenda as instagram_principal
//     from social.posts p where id = '<com_versao>';
console.log(JSON.stringify({ corrida, marca: marca.id, marca_livre: marcaLivre.id, com_versao: p1.id, sem_versao: semVersao.id, livre: livre.id }));
if (!process.env.MANTER) {
  await dona.rpc("marca_arquivar", { p_marca: marca.id });
  await dona.rpc("marca_arquivar", { p_marca: marcaLivre.id });
}
process.exit(falhou ? 1 : 0);
