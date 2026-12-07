// Provas de produtividade do BOSS Social (migração 20270303090000_social_produtividade.sql): enviar vários posts ao
// cliente de uma vez, guardar o plano do mês de uma vez e a fila dos avisos à equipa, pela API como a aplicação.
// Uso: URL=https://<projecto>.supabase.co CHAVE=<chave publicável> SENHA=<senha dos utilizadores de teste> node provas_produtividade.mjs
// Corre contra a base de testes depois de 01_dados_agencia.sql. Pode repetir-se. Nunca contra a base do BOSS.
// No fim escreve os identificadores desta corrida e arquiva as marcas que criou. A fila dos avisos não se lê pela API
// (só o servidor): para a conferir com a chave de serviço, corra com MANTER=1 (ver o fim deste ficheiro).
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
    ver: async (tabela, q = "select=*") => ler(await fetch(`${URL}/rest/v1/${tabela}?${q}`, { headers: { ...h, "Accept-Profile": "social" } })),
  };
}

const dona = cliente(await entrar("dona@social.teste"));
const criador = cliente(await entrar("criador@social.teste"));
const semacesso = cliente(await entrar("semacesso@social.teste"));
const outra = cliente(await entrar("dona@escola.teste"));
const publico = cliente(null);
const corrida = String(Date.now()).slice(-6);
let r;

await dona.rpc("activar", { p_nome: "Kwanza Digital" });
r = await criador.rpc("marca_guardar", { p: { nome: `Lote ${corrida}`, redes: ["instagram", "facebook"], contacto_nome: "Marta", contacto_telefone: "923000111" } });
const marca = r.d;
ok(!r.erro && !!marca?.id, "o criador cria a marca das provas", js(r));
r = await dona.rpc("marca_guardar", { p: { nome: `Sem aprovação ${corrida}`, aprovacao: false, redes: ["instagram"] } });
const marcaLivre = r.d;

// ------------------------------------------------------------------ enviar vários posts ao cliente
const novo = async (p) => (await criador.rpc("post_guardar", { p: { marca_id: marca.id, estado: "preparar", ...p } })).d;
const a = await novo({ titulo: "Bolo da semana", legenda: "Hoje há bolo de chocolate." });
const b = await novo({ titulo: "Promoção de sábado", legenda: "Sábado há 2 por 1." });
const vazio = await novo({ titulo: "Ainda sem nada" });
const c = await novo({ titulo: "Horário de Natal", legenda: "Aberto até às 22h." });
const ideia = (await criador.rpc("post_guardar", { p: { marca_id: marca.id, titulo: "Só uma ideia" } })).d;
ok([a, b, vazio, c, ideia].every((x) => !!x?.id), "há quatro posts a preparar (um vazio) e uma ideia");

ok(!!(await publico.rpc("posts_pedir_aprovacao", { p_marca: marca.id })).erro, "sem login não se enviam posts ao cliente");
ok(!!(await semacesso.rpc("posts_pedir_aprovacao", { p_marca: marca.id })).erro, "quem não tem papel não envia posts ao cliente");
ok(!!(await outra.rpc("posts_pedir_aprovacao", { p_marca: marca.id })).erro, "outra empresa não envia os posts desta agência");
ok(!!(await criador.rpc("posts_pedir_aprovacao", { p_marca: marcaLivre.id })).erro, "numa marca sem aprovação não há o que enviar ao cliente");

r = await criador.rpc("posts_pedir_aprovacao", { p_marca: marca.id, p_posts: [a.id, vazio.id, ideia.id] });
ok(!r.erro && js(r.d?.enviados) === js([a.id]), "dos escolhidos, segue o que está pronto a seguir", js(r));
ok(r.d?.falhados?.length === 1 && r.d.falhados[0].id === vazio.id && /vazio/i.test(r.d.falhados[0].motivo), "o post vazio fica onde está e a resposta diz porquê", js(r.d?.falhados));
ok(typeof r.d?.link?.codigo === "string" && r.d.link.codigo.length >= 20 && r.d.link.contacto_telefone === "923000111", "a resposta traz o link de aprovação e o contacto de quem aprova", js(r.d?.link));
const codigo = r.d?.link?.codigo;
r = await criador.rpc("post", { p_post: ideia.id });
ok(r.d?.estado === "ideia", "uma ideia não vai ao cliente, mesmo escolhida", js(r.d?.estado));
r = await criador.rpc("post", { p_post: vazio.id });
ok(r.d?.estado === "preparar", "o post vazio continua a preparar", js(r.d?.estado));

r = await criador.rpc("posts_pedir_aprovacao", { p_marca: marca.id });
ok(!r.erro && r.d?.enviados?.length === 2 && r.d.enviados.includes(b.id) && r.d.enviados.includes(c.id) && r.d.falhados?.length === 1, "sem escolher, seguem todos os que estão a preparar", js(r));
r = await criador.rpc("posts_pedir_aprovacao", { p_marca: marca.id });
ok(!r.erro && r.d?.enviados?.length === 0 && r.d?.link?.codigo === codigo, "repetir não envia nada de novo e o link é o mesmo", js(r));
r = await criador.rpc("post", { p_post: a.id });
ok(r.d?.estado === "aprovacao" && r.d?.historico?.some((h) => h.tipo === "pedido"), "cada post enviado fica à espera do cliente, com o registo no histórico", js(r.d?.estado));
r = await publico.rpc("aprovacao", { p_codigo: codigo });
ok(!r.erro && r.d?.para_aprovar?.length === 3, "o cliente vê os três posts no link", js(r.d?.para_aprovar?.length));

// ------------------------------------------------------------------ o plano do mês (vários posts de uma vez)
const dia = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10) + "T17:00:00.000Z";
ok(!!(await publico.rpc("posts_criar", { p_marca: marca.id, p_posts: [{ titulo: "x" }] })).erro, "sem login não se cria o plano");
ok(!!(await semacesso.rpc("posts_criar", { p_marca: marca.id, p_posts: [{ titulo: "x" }] })).erro, "quem não tem papel não cria o plano");
ok(!!(await outra.rpc("posts_criar", { p_marca: marca.id, p_posts: [{ titulo: "Ideia de fora" }] })).erro, "outra empresa não cria posts nesta agência");
ok(!!(await criador.rpc("posts_criar", { p_marca: marca.id, p_posts: [] })).erro, "um plano vazio é recusado");
ok(!!(await criador.rpc("posts_criar", { p_marca: marca.id, p_posts: Array.from({ length: 41 }, (_, i) => ({ titulo: `Ideia ${i}` })) })).erro, "mais de 40 de uma vez é recusado");
const antes = (await criador.rpc("posts", { p: { marca: marca.id } })).d?.length;
r = await criador.rpc("posts_criar", { p_marca: marca.id, p_posts: [{ titulo: "Boa", data: dia(3) }, { titulo: "" }, { titulo: "Também boa", data: dia(5) }] });
ok(!!r.erro, "uma ideia sem título recusa o plano inteiro", js(r));
ok((await criador.rpc("posts", { p: { marca: marca.id } })).d?.length === antes, "e nada fica a meio: ou entram todas ou nenhuma");
r = await criador.rpc("posts_criar", { p_marca: marca.id, p_posts: [
  { titulo: "Bastidores da cozinha", formato: "reel", notas: "Mostrar a massa a ser feita.", data: dia(3) },
  { titulo: "Receita da avó", formato: "carrossel", notas: "Cinco passos.", data: dia(5) },
  { titulo: "Cliente da semana", formato: "imagem", data: dia(7), id: a.id, responsavel_id: dona.id }] });
ok(!r.erro && r.d?.criados === 3, "três ideias entram de uma vez", js(r));
r = await criador.rpc("posts", { p: { marca: marca.id } });
const plano = (r.d ?? []).filter((p) => ["Bastidores da cozinha", "Receita da avó", "Cliente da semana"].includes(p.titulo));
ok(plano.length === 3 && plano.every((p) => p.estado === "ideia" && !!p.data && js([...p.redes].sort()) === js(["facebook", "instagram"])), "ficam como ideias, com a data e as redes do cliente", js(plano.map((p) => [p.estado, p.data, p.redes])));
ok(plano.find((p) => p.titulo === "Bastidores da cozinha")?.formato === "reel", "cada ideia guarda o seu formato", js(plano.map((p) => p.formato)));
r = await criador.rpc("post", { p_post: a.id });
ok(r.d?.titulo === "Bolo da semana", "um plano nunca escreve por cima de um post que já existe", js(r.d?.titulo));

// ------------------------------------------------------------------ os avisos à equipa (a fila é só do servidor)
for (const [fn, args] of [["avisos_reclamar", {}], ["aviso_resultado", { p_aviso: a.id, p_enviados: 1 }], ["_aviso_mensagem", { a: {} }], ["_aviso_destinatarios", { a: {} }]]) {
  ok(!!(await publico.rpc(fn, args)).erro && !!(await dona.rpc(fn, args)).erro, `os avisos não se chamam de fora (${fn})`);
}
ok(!!(await dona.ver("avisos")).erro && !!(await publico.ver("avisos")).erro, "a tabela dos avisos não se lê pela API");
// O cliente responde: pede uma alteração num post e aprova os outros dois de uma vez.
r = await publico.rpc("aprovacao_decidir", { p_codigo: codigo, p_post: a.id, p_decisao: "alterar", p_comentario: "Troquem a fotografia, por favor.", p_nome: "Marta" });
ok(!r.erro, "o cliente pede uma alteração (nasce um aviso)", js(r));
r = await publico.rpc("aprovacao_tudo", { p_codigo: codigo, p_nome: "Marta" });
ok(!r.erro, "o cliente aprova os outros dois de uma vez (nasce um só aviso)", js(r));

console.log(`\n${passou} passaram, ${falhou} falharam`);
// Para conferir a fila com a chave de serviço (os avisos não se lêem pela API), corra com MANTER=1 e depois:
//   select tipo, quantos, quem, texto, enviar_em > now() as a_espera, social._aviso_mensagem(a) from social.avisos a where marca_id = '<marca>';
// Deve haver um aviso de alteração, logo na hora de sair, e um só de aprovação, com quantos = 2, à espera 90 segundos.
console.log(JSON.stringify({ corrida, marca: marca.id, marca_livre: marcaLivre.id, alteracao: a.id, aprovados: [b.id, c.id], criador: criador.id, dona: dona.id }));
// limpeza desta corrida (uma marca arquivada já não dá avisos)
if (!process.env.MANTER) {
  await dona.rpc("marca_arquivar", { p_marca: marca.id });
  await dona.rpc("marca_arquivar", { p_marca: marcaLivre.id });
}
process.exit(falhou ? 1 : 0);
