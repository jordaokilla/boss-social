// Provas do BOSS AI do BOSS Social: o que a função `social-ia` pode saber de uma marca (`social.ia_contexto`) e os
// pedidos de ideias e legendas, feitos como a aplicação.
// Uso: URL=https://<projecto>.supabase.co CHAVE=<chave publicável> SENHA=<senha de teste> node provas_ia.mjs
// Corre contra a base de testes depois de dados_de_exemplo.mjs. Nunca contra a base do BOSS.
// Se a base de testes não tiver a chave do BOSS AI, as provas que pedem texto ao modelo ficam por fazer (e diz-se).
const URL = process.env.URL, CHAVE = process.env.CHAVE, SENHA = process.env.SENHA;
if (!URL || !CHAVE || !SENHA) { console.error("Faltam URL, CHAVE ou SENHA."); process.exit(2); }

let passou = 0, falhou = 0, porFazer = 0;
const ok = (cond, nome, extra = "") => { cond ? passou++ : falhou++; console.log(`${cond ? "✓" : "✗"} ${nome}${cond ? "" : "  → " + extra}`); };
const js = (x) => (JSON.stringify(x) ?? "undefined").slice(0, 500);

async function entrar(email) {
  const r = await fetch(`${URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: CHAVE, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: SENHA }) });
  const j = await r.json();
  if (!j.access_token) throw new Error(`login ${email}: ${JSON.stringify(j)}`);
  return j.access_token;
}
function cliente(token) {
  const h = { apikey: CHAVE, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const ler = async (r) => { const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch { d = t; } return r.ok ? { d, estado: r.status } : { erro: d?.message ?? d?.error ?? String(t), estado: r.status }; };
  return {
    rpc: async (fn, args = {}) => ler(await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...h, "Content-Profile": "social" }, body: JSON.stringify(args) })),
    ia: async (corpo) => ler(await fetch(`${URL}/functions/v1/social-ia`, { method: "POST", headers: h, body: JSON.stringify(corpo) })),
  };
}

const dona = cliente(await entrar("dona@social.teste"));
const criador = cliente(await entrar("criador@social.teste"));
const semacesso = cliente(await entrar("semacesso@social.teste"));
const outra = cliente(await entrar("dona@escola.teste"));
const publico = cliente(null);
let r;

const marcas = (await dona.rpc("marcas", { p_arquivadas: true })).d ?? [];
const doce = marcas.find((m) => m.nome === "Pastelaria Doce Lar" && m.activo);
const arquivada = marcas.find((m) => !m.activo);
if (!doce || !arquivada) { console.error("Faltam os dados de exemplo: corra primeiro dados_de_exemplo.mjs."); process.exit(2); }

// --- o contexto: quem o pode pedir e o que leva
for (const [quem, c] of [["sem login", publico], ["sem papel na agência", semacesso], ["de outra empresa", outra]]) {
  ok(!!(await c.rpc("ia_contexto", { p_marca: doce.id })).erro, `${quem}, não se obtém o contexto de uma marca`);
}
ok(!!(await criador.rpc("ia_contexto", { p_marca: "c8fce3d7-4be4-4cd1-ae92-7044711f619d" })).erro, "uma marca que não existe é recusada");
ok(!!(await criador.rpc("ia_contexto", { p_marca: arquivada.id })).erro, "um cliente arquivado é recusado");
r = await criador.rpc("ia_contexto", { p_marca: doce.id });
ok(!r.erro && r.d?.marca?.nome === "Pastelaria Doce Lar" && !!r.d?.marca?.tom && Array.isArray(r.d?.marca?.redes), "o criador recebe a ficha da marca", js(r));
ok(Array.isArray(r.d?.recentes) && r.d.recentes.includes("Pão quente às 6h"), "leva os títulos dos últimos posts", js(r.d?.recentes));
const texto = JSON.stringify(r.d ?? {});
ok(!/Marta|923 ?456|docelar\.teste|contacto/i.test(texto), "não leva o nome, o telefone nem o e-mail de quem aprova", texto.slice(0, 300));
ok(!/Encomende até quinta|ficheiros|caminho|codigo/i.test(texto), "não leva legendas, ficheiros nem o código do link");

// --- o ecrã «Hoje»: um cliente arquivado sai das novidades
r = await dona.rpc("novidades", { p_dias: 60 });
ok(!r.erro && r.d.every((n) => n.marca === "Pastelaria Doce Lar" || marcas.some((m) => m.activo && m.nome === n.marca)), "as respostas de clientes arquivados não aparecem", js(r.d?.map((n) => n.marca)));

// --- a função
r = await publico.ia({ accao: "legendas", marca: doce.id, titulo: "Pão quente" });
ok(r.estado === 401, "sem login, a função não responde", js(r));
r = await criador.ia({ accao: "apagar_tudo", marca: doce.id });
ok(r.estado === 400, "um pedido desconhecido é recusado", js(r));
r = await criador.ia({ accao: "legendas", marca: "x", titulo: "Pão quente" });
ok(r.estado === 400, "sem cliente, é recusado", js(r));
r = await criador.ia({ accao: "legendas", marca: doce.id, titulo: "" });
ok(r.estado === 400 || r.estado === 503, "sem a ideia do post, não se pedem legendas", js(r));
r = await semacesso.ia({ accao: "ideias", marca: doce.id });
const semChave = r.estado === 503;
ok(r.estado === 403 || semChave, "quem não tem papel não pede nada ao BOSS AI", js(r));

if (semChave) {
  porFazer = 5;
  console.log("… a base de testes não tem a chave do BOSS AI: as provas com o modelo ficam por fazer.");
} else {
  const antes = (await dona.rpc("posts", { p: { marca: doce.id } })).d?.length;
  r = await criador.ia({ accao: "legendas", marca: arquivada.id, titulo: "Pão quente" });
  ok(r.estado === 403, "para um cliente arquivado não se escreve", js(r));
  r = await criador.ia({ accao: "legendas", marca: doce.id, titulo: "Pão quente todos os dias às 6h", formato: "imagem", redes: ["instagram", "facebook"], pedido: "curta" });
  ok(!r.erro && Array.isArray(r.d?.legendas) && r.d.legendas.length >= 1 && r.d.legendas.length <= 3 && r.d.legendas.every((l) => typeof l === "string" && l.length > 10 && l.length <= 2200),
    "o BOSS AI devolve até três legendas", js(r));
  if (!r.erro) console.log("   exemplo:", JSON.stringify(r.d.legendas[0]).slice(0, 300));
  ok(!r.erro && !r.d.legendas.some((l) => /Marta|923 ?456/.test(l)), "as legendas não trazem o contacto de quem aprova");
  r = await criador.ia({ accao: "ideias", marca: doce.id, pedido: "semana do Natal", quantas: 4 });
  ok(!r.erro && Array.isArray(r.d?.ideias) && r.d.ideias.length >= 1 && r.d.ideias.length <= 4 && r.d.ideias.every((i) => i.titulo && i.titulo.length <= 160 && ["imagem", "carrossel", "video", "reel", "story", "texto"].includes(i.formato)),
    "o BOSS AI devolve ideias com título e formato", js(r));
  if (!r.erro) console.log("   exemplo:", JSON.stringify(r.d.ideias[0]).slice(0, 300));
  ok(antes === (await dona.rpc("posts", { p: { marca: doce.id } })).d?.length, "pedir ideias e legendas não cria nem muda posts");
}

console.log(`\n${passou} passaram, ${falhou} falharam${porFazer ? `, ${porFazer} por fazer (sem chave do BOSS AI)` : ""}.`);
process.exit(falhou ? 1 : 0);
