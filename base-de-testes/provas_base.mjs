// Provas da base do BOSS Social (módulo, equipa, marcas, posts, ficheiros, aprovação por link e publicação à mão),
// feitas pela API como a aplicação.
// Uso: URL=https://<projecto>.supabase.co CHAVE=<chave publicável> SENHA=<senha dos utilizadores de teste> node provas_base.mjs
// Corre contra a base de testes depois de 01_dados_agencia.sql. Pode repetir-se. Nunca contra a base do BOSS.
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
    carregar: async (caminho, bytes, mime) => ler(await fetch(`${URL}/storage/v1/object/social/${caminho}`, { method: "POST", headers: { apikey: CHAVE, Authorization: `Bearer ${token ?? CHAVE}`, "Content-Type": mime }, body: bytes })),
    apagarFicheiro: async (caminho) => ler(await fetch(`${URL}/storage/v1/object/social/${caminho}`, { method: "DELETE", headers: { apikey: CHAVE, Authorization: `Bearer ${token ?? CHAVE}` } })),
  };
}
// PNG de 1×1
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

const dona = cliente(await entrar("dona@social.teste"));
const criador = cliente(await entrar("criador@social.teste"));
const semacesso = cliente(await entrar("semacesso@social.teste"));
const outra = cliente(await entrar("dona@escola.teste"));
const publico = cliente(null);
const corrida = String(Date.now()).slice(-6);
let r;

// --- de fora não se entra
ok(!!(await publico.rpc("eu")).erro, "sem login, o BOSS Social não responde");
for (const [fn, args] of [["_exige", { p_papeis: ["gestor"] }], ["_papel", {}], ["_empresa", {}], ["_ao_ficar_pronto", { p_post: "c8fce3d7-4be4-4cd1-ae92-7044711f619d" }],
  ["_publicacoes_devidas", {}], ["_segredo_ler", { p_id: "c8fce3d7-4be4-4cd1-ae92-7044711f619d" }], ["_ligacao_guardar", { p_user: dona.id, p: {} }], ["_link", { p_codigo: "x".repeat(32) }]]) {
  ok(!!(await publico.rpc(fn, args)).erro && !!(await dona.rpc(fn, args)).erro, `as funções internas não se chamam de fora (${fn})`);
}

// --- ligar o módulo
ok(!!(await criador.rpc("activar")).erro, "quem não é dono nem gestor não liga o BOSS Social");
r = await dona.rpc("activar", { p_nome: "Kwanza Digital" });
ok(!r.erro && r.d?.activo === true && r.d?.papel === "gestor", "a dona liga o BOSS Social e é gestora", js(r));
r = await dona.rpc("activar");
ok(!r.erro && r.d?.agencia?.nome === "Kwanza Digital", "ligar de novo não duplica nem muda o nome", js(r));
r = await semacesso.rpc("eu");
ok(!r.erro && r.d?.papel === null && r.d?.activo === true, "quem não tem papel entra mas não tem papel", js(r));
ok(!!(await semacesso.rpc("marcas")).erro, "quem não tem papel não vê as marcas");
r = await outra.rpc("eu");
ok(!r.erro && r.d?.activo === false, "outra empresa não vê esta agência", js(r));

// --- as tabelas não se tocam directamente
for (const t of ["definicoes", "equipa", "marcas", "posts", "ficheiros", "historico", "links", "ligacoes", "canais", "publicacoes"]) {
  r = await dona.ver(t);
  ok(!!r.erro || (Array.isArray(r.d) && r.d.length === 0), `a tabela ${t} não se lê directamente`, js(r));
}

// --- equipa
r = await dona.rpc("equipa_lista");
const pCriador = r.d?.find((p) => p.email === "criador@social.teste");
ok(!r.erro && r.d?.length === 3 && pCriador, "a gestora vê a equipa da empresa", js(r));
ok(!!(await criador.rpc("equipa_definir", { p_user: criador.id, p_papel: "gestor" })).erro, "quem não tem papel não se promove");
r = await dona.rpc("equipa_definir", { p_user: criador.id, p_papel: "criador" });
ok(!r.erro && r.d?.find((p) => p.user_id === criador.id)?.papel === "criador", "a gestora dá o papel de criador", js(r));
ok(!!(await dona.rpc("equipa_definir", { p_user: dona.id, p_papel: "criador" })).erro, "a dona é sempre gestora");
ok(!!(await dona.rpc("equipa_definir", { p_user: outra.id, p_papel: "criador" })).erro, "não se dá papel a quem é de outra empresa");
ok(!!(await criador.rpc("definicoes_guardar", { p: { nome: "Outra" } })).erro, "o criador não muda as definições");

// --- marcas
r = await dona.rpc("clientes_boss");
const cliBoss = r.d?.find((c) => c.nome.startsWith("Pastelaria"));
ok(!r.erro && cliBoss, "vêem-se os clientes do BOSS para ligar à marca", js(r));
ok(!!(await criador.rpc("marca_guardar", { p: { nome: "" } })).erro, "uma marca precisa de nome");
ok(!!(await criador.rpc("marca_guardar", { p: { nome: "X", cores: ["vermelho"] } })).erro, "as cores escrevem-se em hexadecimal");
ok(!!(await criador.rpc("marca_guardar", { p: { nome: "X", redes: ["orkut"] } })).erro, "uma rede desconhecida é recusada");
r = await criador.rpc("marca_guardar", { p: { nome: `Pastelaria Doce Lar ${corrida}`, cores: ["#f5a623", "#111111"], tom: "Caloroso e familiar.", publico: "Famílias de Luanda.",
  evitar: "Nunca falar de preços dos concorrentes.", hashtags: "#docelar #luanda", redes: ["instagram", "facebook"], contacto_nome: "Dona Marta", contacto_telefone: "923 111 222", client_id: cliBoss?.id } });
const marca = r.d;
ok(!r.erro && marca?.id && marca.cor === "#F5A623" && marca.aprovacao === true && marca.cliente?.id === cliBoss?.id && marca.redes?.length === 2, "o criador cria a marca com o branding", js(r));
r = await criador.rpc("marca_guardar", { p: { id: marca.id, sobre: "Pastelaria de bairro desde 1998." } });
ok(!r.erro && r.d?.sobre?.startsWith("Pastelaria") && r.d?.tom === "Caloroso e familiar.", "guardar só muda o que vem", js(r));
ok(!!(await outra.rpc("marca", { p_marca: marca.id })).erro, "outra empresa não abre a marca");
r = await dona.rpc("marca_guardar", { p: { nome: `Ginásio Forte ${corrida}`, aprovacao: false, redes: ["instagram"] } });
const marcaLivre = r.d;
ok(!r.erro && marcaLivre?.aprovacao === false, "uma marca pode dispensar a aprovação", js(r));
ok(!!(await criador.rpc("marca_arquivar", { p_marca: marca.id })).erro, "o criador não arquiva marcas");

// --- posts
ok(!!(await criador.rpc("post_guardar", { p: { titulo: "Sem marca" } })).erro, "um post precisa de marca");
ok(!!(await criador.rpc("post_guardar", { p: { marca_id: marca.id, titulo: "" } })).erro, "um post precisa da ideia");
r = await criador.rpc("post_guardar", { p: { marca_id: marca.id, titulo: "Bolo de aniversário da semana" } });
let post = r.d;
ok(!r.erro && post?.estado === "ideia" && post.redes?.length === 2 && post.formato === "imagem", "o criador guarda uma ideia (com as redes da marca)", js(r));
ok(!!(await criador.rpc("post_mover", { p_post: post.id, p_estado: "aprovacao" })).erro, "uma ideia não vai directa para o cliente");
r = await criador.rpc("post_mover", { p_post: post.id, p_estado: "preparar" });
ok(!r.erro && r.d?.estado === "preparar", "a ideia passa a «a preparar»", js(r));
ok(!!(await criador.rpc("post_mover", { p_post: post.id, p_estado: "aprovacao" })).erro, "um post vazio não se envia ao cliente");
const amanha = new Date(Date.now() + 26 * 3600e3).toISOString();
r = await criador.rpc("post_guardar", { p: { id: post.id, legenda: "Hoje há bolo de chocolate 🎂 #docelar", data: amanha } });
ok(!r.erro && r.d?.legenda?.startsWith("Hoje") && r.d?.data, "guarda-se a legenda e a data", js(r));

// --- ficheiros
const emp = (await dona.rpc("eu")).d.company_id;
const cam1 = `${emp}/${post.id}/img-${corrida}.png`;
r = await semacesso.carregar(cam1, PNG, "image/png");
ok(!!r.erro, "quem não tem papel não carrega ficheiros", js(r));
r = await outra.carregar(cam1, PNG, "image/png");
ok(!!r.erro, "outra empresa não carrega ficheiros para esta pasta", js(r));
r = await criador.carregar(cam1, PNG, "image/png");
ok(!r.erro, "o criador carrega a imagem para a pasta do post", js(r));
r = await fetch(`${URL}/storage/v1/object/public/social/${cam1}`);
ok(r.ok, "a imagem vê-se pelo endereço público (para o cliente e para as redes)", String(r.status));
ok(!!(await criador.rpc("ficheiro_registar", { p_post: post.id, p: { caminho: `${emp}/outro/img.png`, mime: "image/png", tamanho: 70 } })).erro, "só se regista um ficheiro da pasta do post");
ok(!!(await criador.rpc("ficheiro_registar", { p_post: post.id, p: { caminho: cam1, mime: "application/pdf", tamanho: 70 } })).erro, "só imagens e vídeos");
r = await criador.rpc("ficheiro_registar", { p_post: post.id, p: { caminho: cam1, mime: "image/png", tamanho: 70, largura: 1, altura: 1 } });
ok(!r.erro && r.d?.lista_ficheiros?.length === 1 && r.d?.capa?.caminho === cam1, "regista-se o ficheiro no post", js(r));
ok(!!(await criador.rpc("ficheiro_registar", { p_post: post.id, p: { caminho: cam1, mime: "image/png", tamanho: 70 } })).erro, "o mesmo ficheiro não entra duas vezes");
const cam2 = `${emp}/${post.id}/img2-${corrida}.png`;
await criador.carregar(cam2, PNG, "image/png");
r = await criador.rpc("ficheiro_registar", { p_post: post.id, p: { caminho: cam2, mime: "image/png", tamanho: 70 } });
ok(!r.erro && r.d?.lista_ficheiros?.length === 2 && r.d?.formato === "carrossel", "com duas imagens passa a carrossel", js(r));
const [f1, f2] = r.d.lista_ficheiros;
r = await criador.rpc("ficheiros_ordenar", { p_post: post.id, p_ordem: [f2.id, f1.id] });
ok(!r.erro && r.d?.lista_ficheiros?.[0]?.id === f2.id, "muda-se a ordem do carrossel", js(r));

// --- quadro
r = await criador.rpc("posts", { p: { marca: marca.id } });
ok(!r.erro && r.d?.some((x) => x.id === post.id), "o quadro mostra o post da marca", js(r));
r = await criador.rpc("posts", { p: { de: amanha.slice(0, 10), ate: amanha.slice(0, 10) } });
ok(!r.erro && r.d?.some((x) => x.id === post.id), "o calendário mostra o post no dia", js(r));

// --- aprovação por link
r = await criador.rpc("marca_link", { p_marca: marca.id });
const codigo = r.d?.codigo;
ok(!r.erro && codigo?.length === 32, "a marca tem o seu link de aprovação", js(r));
r = await criador.rpc("marca_link", { p_marca: marca.id });
ok(r.d?.codigo === codigo, "o link é sempre o mesmo");
ok(!!(await criador.rpc("marca_link", { p_marca: marca.id, p_novo: true })).erro, "o criador não troca o link");
ok(!!(await publico.rpc("aprovacao", { p_codigo: "A".repeat(32) })).erro, "um código errado não abre nada");
r = await publico.rpc("aprovacao", { p_codigo: codigo });
ok(!r.erro && r.d?.marca?.nome === marca.nome && r.d?.para_aprovar?.length === 0, "o cliente abre o link sem conta (ainda sem posts)", js(r));
r = await criador.rpc("post_mover", { p_post: post.id, p_estado: "aprovacao" });
ok(!r.erro && r.d?.estado === "aprovacao" && r.d?.pedido_em, "pede-se a aprovação do cliente", js(r));
ok(!!(await criador.rpc("post_guardar", { p: { id: post.id, legenda: "Outra legenda" } })).erro, "à espera do cliente, a legenda não muda");
ok(!!(await criador.rpc("ficheiro_apagar", { p_ficheiro: f1.id })).erro, "à espera do cliente, os ficheiros não mudam");
ok(!!(await criador.rpc("post_mover", { p_post: post.id, p_estado: "pronto" })).erro, "o criador não aprova pelo cliente");
r = await publico.rpc("aprovacao", { p_codigo: codigo });
const visto = r.d?.para_aprovar?.[0];
ok(!r.erro && visto?.id === post.id && visto.ficheiros?.length === 2 && visto.titulo === undefined && visto.notas === undefined, "o cliente vê o post (sem o título nem as notas da agência)", js(r));
ok(!!(await publico.rpc("aprovacao_decidir", { p_codigo: codigo, p_post: post.id, p_decisao: "alterar" })).erro, "pedir alteração exige dizer o quê");
r = await publico.rpc("aprovacao_decidir", { p_codigo: codigo, p_post: post.id, p_decisao: "alterar", p_comentario: "Troquem a fotografia, por favor.", p_nome: "Marta" });
ok(!r.erro && r.d?.para_aprovar?.length === 0 && r.d?.em_alteracao?.length === 1, "o cliente pede uma alteração", js(r));
r = await criador.rpc("post", { p_post: post.id });
ok(r.d?.estado === "preparar" && r.d?.alteracao?.startsWith("Troquem") && r.d?.historico?.[0]?.quem === "Marta" && r.d?.historico?.[0]?.quem_tipo === "cliente", "o post volta à agência com o pedido do cliente", js(r));
r = await criador.rpc("novidades");
ok(!r.erro && r.d?.[0]?.post_id === post.id && r.d?.[0]?.tipo === "alteracao", "a agência vê a resposta do cliente nas novidades", js(r));
await criador.rpc("post_mover", { p_post: post.id, p_estado: "aprovacao" });
r = await criador.rpc("post", { p_post: post.id });
ok(r.d?.estado === "aprovacao" && r.d?.alteracao === null, "pede-se a aprovação outra vez");
// segundo post, para o «aprovar tudo»
r = await criador.rpc("post_guardar", { p: { marca_id: marca.id, titulo: "Promoção de sábado", legenda: "Sábado há 2 por 1.", estado: "preparar", redes: ["instagram"] } });
const post2 = r.d;
await criador.rpc("post_mover", { p_post: post2.id, p_estado: "aprovacao" });
ok(!!(await publico.rpc("aprovacao_decidir", { p_codigo: codigo, p_post: marcaLivre.id, p_decisao: "aprovar" })).erro, "o link só decide posts da sua marca");
r = await publico.rpc("aprovacao_decidir", { p_codigo: codigo, p_post: post.id, p_decisao: "aprovar", p_nome: "Marta" });
ok(!r.erro && r.d?.para_aprovar?.length === 1 && r.d?.aprovados?.some((x) => x.id === post.id), "o cliente aprova um post", js(r));
ok(!!(await publico.rpc("aprovacao_decidir", { p_codigo: codigo, p_post: post.id, p_decisao: "aprovar" })).erro, "não se decide duas vezes");
r = await publico.rpc("aprovacao_tudo", { p_codigo: codigo });
ok(!r.erro && r.d?.para_aprovar?.length === 0, "o cliente aprova todos de uma vez", js(r));
r = await criador.rpc("post", { p_post: post2.id });
ok(r.d?.estado === "pronto" && r.d?.aprovado_por === "Dona Marta", "sem nome escrito, fica o contacto da marca", js(r));

// --- publicação à mão (sem contas ligadas)
r = await criador.rpc("post", { p_post: post.id });
post = r.d;
ok(post?.estado === "pronto" && post.aprovado_por === "Marta" && post.publicacoes?.length === 2 && post.publicacoes.every((y) => y.modo === "manual" && y.estado === "agendada"), "o post pronto tem uma publicação à mão por rede", js(post?.publicacoes));
ok(!!(await criador.rpc("publicar_agora", { p_post: post.id })).erro, "sem redes ligadas não há «publicar agora»");
r = await criador.rpc("post_guardar", { p: { id: post.id, redes: ["instagram"] } });
ok(!r.erro && r.d?.publicacoes?.length === 1, "tirar uma rede cancela a publicação dessa rede", js(r.d?.publicacoes));
r = await criador.rpc("post_guardar", { p: { id: post.id, redes: ["instagram", "facebook"] } });
ok(!r.erro && r.d?.publicacoes?.length === 2, "voltar a pôr a rede cria a publicação outra vez", js(r.d?.publicacoes));
r = await dona.rpc("painel");
ok(!r.erro && r.d?.contagem?.pronto >= 2 && Array.isArray(r.d?.publicar), "o painel conta os posts prontos", js(r.d?.contagem));
const pubs = post.publicacoes;
ok(!!(await criador.rpc("publicacao_feita", { p_publicacao: pubs[0].id, p_link: "javascript:alert(1)" })).erro, "o link da publicação tem de ser https");
r = await criador.rpc("publicacao_feita", { p_publicacao: (await criador.rpc("post", { p_post: post.id })).d.publicacoes[0].id, p_link: "https://www.instagram.com/p/abc123/" });
ok(!r.erro && r.d?.estado === "pronto" && r.d?.publicacoes?.filter((y) => y.estado === "publicada").length === 1, "marca-se uma rede como publicada", js(r));
r = await criador.rpc("publicacao_feita", { p_publicacao: r.d.publicacoes.find((y) => y.estado !== "publicada").id });
ok(!r.erro && r.d?.estado === "publicado" && r.d?.publicado_em, "com todas as redes publicadas, o post fica publicado", js(r));
ok(!!(await criador.rpc("post_guardar", { p: { id: post.id, legenda: "x" } })).erro, "um post publicado não se altera");
ok(!!(await criador.rpc("post_apagar", { p_post: post.id })).erro, "o criador não apaga um post publicado");

// --- marca sem aprovação, reabrir e publicar à mão de uma vez
r = await criador.rpc("post_guardar", { p: { marca_id: marcaLivre.id, titulo: "Treino da semana", legenda: "Segunda é dia de pernas.", estado: "preparar" } });
const post3 = r.d;
ok(!!(await criador.rpc("post_mover", { p_post: post3.id, p_estado: "aprovacao" })).erro, "numa marca sem aprovação não se pede aprovação");
r = await criador.rpc("post_mover", { p_post: post3.id, p_estado: "pronto" });
ok(!r.erro && r.d?.estado === "pronto" && r.d?.aprovado_por === null && r.d?.publicacoes?.length === 1, "numa marca sem aprovação o post passa logo a pronto", js(r));
r = await criador.rpc("post_mover", { p_post: post3.id, p_estado: "preparar", p_texto: "Falta o logótipo." });
ok(!r.erro && r.d?.estado === "preparar" && r.d?.publicacoes?.length === 0, "reabrir cancela as publicações", js(r));
await criador.rpc("post_mover", { p_post: post3.id, p_estado: "pronto" });
r = await criador.rpc("post_mover", { p_post: post3.id, p_estado: "publicado" });
ok(!r.erro && r.d?.estado === "publicado" && r.d?.publicacoes?.every((y) => y.estado === "publicada"), "«publicado à mão» fecha todas as redes", js(r));
ok(!!(await criador.rpc("post_mover", { p_post: post3.id, p_estado: "pronto" })).erro, "só um gestor desfaz a publicação");
r = await dona.rpc("post_mover", { p_post: post3.id, p_estado: "pronto" });
ok(!r.erro && r.d?.estado === "pronto", "a gestora desfaz um «publicado» por engano", js(r));

// --- a gestora aprova por outro meio; troca o link
r = await criador.rpc("post_guardar", { p: { marca_id: marca.id, titulo: "Horário de Natal", legenda: "Aberto até às 22h.", estado: "preparar" } });
const post4 = r.d;
await criador.rpc("post_mover", { p_post: post4.id, p_estado: "aprovacao" });
r = await dona.rpc("post_mover", { p_post: post4.id, p_estado: "pronto", p_texto: "Aprovou por telefone." });
ok(!r.erro && r.d?.estado === "pronto" && r.d?.aprovado_por?.includes("(agência)") && r.d?.historico?.[0]?.texto === "Aprovou por telefone.", "a gestora dá o post como aprovado por outro meio", js(r));
r = await dona.rpc("marca_link", { p_marca: marca.id, p_novo: true });
ok(!r.erro && r.d?.codigo !== codigo, "a gestora troca o link", js(r));
ok(!!(await publico.rpc("aprovacao", { p_codigo: codigo })).erro, "o link antigo deixa de funcionar");

// --- apagar e arquivar
r = await criador.rpc("post_apagar", { p_post: post4.id });
ok(!r.erro && r.d?.apagado === true, "apaga-se um post por publicar", js(r));
r = await dona.rpc("post_apagar", { p_post: post.id });
ok(!r.erro && r.d?.caminhos?.length === 2, "a gestora apaga um post publicado e recebe os caminhos dos ficheiros", js(r));
let apagados = 0;
for (const c of r.d?.caminhos ?? []) if (!(await dona.apagarFicheiro(c)).erro) apagados++;
// (o endereço público pode ficar uns minutos em cache; pergunta-se ao armazenamento sem cache)
r = await fetch(`${URL}/storage/v1/object/public/social/${cam1}?v=${Date.now()}`, { cache: "no-store" });
ok(apagados === 2 && !r.ok, "os ficheiros apagados deixam de se ver", `${apagados} apagados, estado ${r.status}`);
r = await dona.rpc("marca_arquivar", { p_marca: marcaLivre.id });
ok(!r.erro && r.d?.activo === false, "a gestora arquiva uma marca", js(r));
r = await dona.rpc("marcas");
ok(!r.d?.some((m) => m.id === marcaLivre.id) && r.d?.some((m) => m.id === marca.id), "a marca arquivada sai da lista");
ok(!!(await criador.rpc("post_guardar", { p: { marca_id: marcaLivre.id, titulo: "x" } })).erro, "não se criam posts numa marca arquivada");

// limpeza desta corrida
await dona.rpc("post_apagar", { p_post: post2.id });
await dona.rpc("post_apagar", { p_post: post3.id });
await dona.rpc("marca_arquivar", { p_marca: marca.id });

console.log(`\n${passou} passaram, ${falhou} falharam`);
process.exit(falhou ? 1 : 0);
