// Provas da publicação automática do BOSS Social, pela API e pela função `social-publicar`, como a aplicação.
// Uso: URL=https://<projecto>.supabase.co CHAVE=<chave publicável> SENHA=<senha dos utilizadores de teste> node provas_publicacao.mjs
// Antes: 01_dados_agencia.sql, provas_base.mjs (liga o módulo) e 02_ligacao_de_teste.sql (uma ligação ao Buffer com uma
// chave falsa: o Buffer verdadeiro recusa-a, e é isso que aqui se prova). Nunca contra a base do BOSS.
const URL = process.env.URL, CHAVE = process.env.CHAVE, SENHA = process.env.SENHA;
if (!URL || !CHAVE || !SENHA) { console.error("Faltam URL, CHAVE ou SENHA."); process.exit(2); }

let passou = 0, falhou = 0;
const ok = (cond, nome, extra = "") => { cond ? passou++ : falhou++; console.log(`${cond ? "✓" : "✗"} ${nome}${cond ? "" : "  → " + extra}`); };
const js = (x) => (JSON.stringify(x) ?? "undefined").slice(0, 500);

async function entrar(email) {
  const r = await fetch(`${URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: CHAVE, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: SENHA }) });
  const j = await r.json();
  if (!j.access_token) throw new Error(`login ${email}: ${JSON.stringify(j)}`);
  return { token: j.access_token, id: j.user.id };
}
function cliente(sessao) {
  const token = sessao?.token;
  const h = { apikey: CHAVE, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const ler = async (r) => { const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch { d = t; } return r.ok ? { d } : { erro: d?.message ?? d?.error ?? String(t), estado: r.status, d }; };
  return {
    id: sessao?.id,
    rpc: async (fn, args = {}) => ler(await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...h, "Content-Profile": "social" }, body: JSON.stringify(args) })),
    funcao: async (corpo, mais = {}) => ler(await fetch(`${URL}/functions/v1/social-publicar`, { method: "POST", headers: { ...h, ...mais }, body: JSON.stringify(corpo) })),
  };
}

const dona = cliente(await entrar("dona@social.teste"));
const criador = cliente(await entrar("criador@social.teste"));
const semacesso = cliente(await entrar("semacesso@social.teste"));
const outra = cliente(await entrar("dona@escola.teste"));
const publico = cliente(null);
const corrida = String(Date.now()).slice(-6);
let r;

// --- a função: quem entra
ok((await publico.funcao({ accao: "capacidades" })).estado === 401, "sem sessão, a função não responde");
ok((await publico.funcao({ accao: "fila" })).estado === 403, "a fila só corre com o segredo da tarefa");
ok((await publico.funcao({ accao: "fila" }, { "x-cron-secret": "errado" })).estado === 403, "um segredo errado não corre a fila");
ok((await semacesso.funcao({ accao: "capacidades" })).estado === 403, "quem não tem papel não usa a função");
ok((await outra.funcao({ accao: "capacidades" })).estado === 403, "outra empresa (sem BOSS Social) não usa a função");
r = await criador.funcao({ accao: "capacidades" });
ok(!r.erro && typeof r.d?.meta === "boolean", "a função diz se a ligação directa está disponível", js(r));
ok((await criador.funcao({ accao: "nada" })).estado === 400, "um pedido desconhecido é recusado");

// --- ligar contas: só gestores, e a chave tem de servir
ok((await criador.funcao({ accao: "ligar_buffer", chave: "chave-falsa-000000000000" })).estado === 403, "o criador não liga contas");
ok((await criador.funcao({ accao: "meta_inicio" })).estado === 403, "o criador não liga o Facebook");
r = await dona.funcao({ accao: "ligar_buffer", chave: "curta" });
ok(r.estado === 400, "uma chave que não parece chave nem chega ao Buffer", js(r));
r = await dona.funcao({ accao: "ligar_buffer", chave: `chave-falsa-${corrida}-000000000000` });
ok(r.estado === 400 && /recusou a chave/.test(r.erro ?? ""), "o Buffer verdadeiro recusa uma chave falsa, e diz-se porquê", js(r));
r = await dona.funcao({ accao: "meta_fim", code: "x", state: "a.b.c.d" });
ok(r.estado === 400 || r.estado === 503, "um regresso do Facebook sem pedido válido é recusado", js(r));

// --- a ligação de teste e os canais
r = await dona.rpc("ligacoes");
const lig = r.d?.find((l) => l.nome === "Buffer · conta de teste");
ok(!r.erro && lig && lig.canais?.length === 2 && !JSON.stringify(r.d).includes("chave-falsa"), "vê-se a ligação e os canais, nunca a chave", js(r));
const canalIg = lig?.canais.find((c) => c.rede === "instagram"), canalFb = lig?.canais.find((c) => c.rede === "facebook");
r = await dona.rpc("marca_guardar", { p: { nome: `Doce Lar ${corrida}`, aprovacao: false, redes: ["instagram", "facebook", "tiktok"] } });
const marca = r.d;
r = await dona.rpc("marca_guardar", { p: { nome: `Outra Marca ${corrida}`, aprovacao: false, redes: ["instagram"] } });
const marca2 = r.d;
ok(!!(await criador.rpc("canal_atribuir", { p_canal: canalIg.id, p_marca: marca.id })).erro, "o criador não atribui canais");
ok(!!(await outra.rpc("canal_atribuir", { p_canal: canalIg.id, p_marca: marca.id })).erro, "outra empresa não toca nos canais");
r = await dona.rpc("canal_atribuir", { p_canal: canalIg.id, p_marca: marca.id });
ok(!r.erro && r.d?.find((l) => l.id === lig.id)?.canais.find((c) => c.id === canalIg.id)?.marca_id === marca.id, "a gestora atribui o canal do Instagram à marca", js(r));
await dona.rpc("canal_atribuir", { p_canal: canalFb.id, p_marca: marca.id });
r = await dona.rpc("canal_atribuir", { p_canal: canalIg.id, p_marca: marca2.id });
ok(!r.erro && r.d?.find((l) => l.id === lig.id)?.canais.find((c) => c.id === canalIg.id)?.marca_id === marca2.id, "um canal muda de marca (só serve uma)", js(r));
await dona.rpc("canal_atribuir", { p_canal: canalIg.id, p_marca: marca.id });

// --- um post pronto: as redes ligadas saem sozinhas, as outras ficam à mão
r = await criador.rpc("post_guardar", { p: { marca_id: marca.id, titulo: "Bolo do dia", legenda: "Hoje há bolo de chocolate.", estado: "preparar", formato: "texto", redes: ["instagram", "facebook", "tiktok"] } });
const post = r.d;
r = await criador.rpc("post_mover", { p_post: post.id, p_estado: "pronto" });
const modo = (p, rede) => p?.publicacoes?.find((y) => y.rede === rede);
ok(!r.erro && modo(r.d, "instagram")?.modo === "auto" && modo(r.d, "facebook")?.modo === "auto" && modo(r.d, "tiktok")?.modo === "manual"
  && r.d.redes_ligadas?.length === 2 && modo(r.d, "instagram")?.canal?.nome === "Doce Lar (teste)", "pronto: Instagram e Facebook automáticos, TikTok à mão", js(r.d?.publicacoes));
ok((await outra.funcao({ accao: "post", post: post.id })).estado === 403, "outra empresa não manda publicar");
ok((await criador.funcao({ accao: "post", post: "nao-e-uuid" })).estado === 400, "um pedido mal feito é recusado");

// --- «Publicar agora»: a função envia de verdade; o Instagram sem imagem é recusado antes de sair, e o Buffer
//     verdadeiro recusa a chave falsa no Facebook: falham os dois, a ligação fica em erro e nada se perde.
r = await criador.funcao({ accao: "post", post: post.id });
const ig = modo(r.d?.post, "instagram"), fb = modo(r.d?.post, "facebook");
ok(!r.erro && ig?.estado === "falhou" && /precisa de uma imagem/.test(ig.erro ?? ""), "o Instagram sem imagem falha com a razão, sem sair nada", js(r));
ok(fb?.estado === "falhou" && /recusou a chave/.test(fb.erro ?? ""), "o Facebook falha porque o Buffer recusou a chave", js(fb));
ok(r.d?.post?.estado === "pronto" && modo(r.d.post, "tiktok")?.estado === "agendada", "o post continua pronto e o TikTok por publicar à mão");
ok(r.d?.post?.historico?.some((h) => h.tipo === "falhou" && h.quem_tipo === "sistema"), "a falha fica no histórico do post", js(r.d?.post?.historico?.slice(0, 3)));
r = await dona.rpc("ligacoes");
ok(r.d?.find((l) => l.id === lig.id)?.estado === "erro", "a ligação fica marcada em erro, à vista do gestor", js(r.d?.find((l) => l.id === lig.id)));
r = await dona.rpc("painel");
ok(r.d?.ligacoes_em_erro >= 1 && r.d?.falhadas?.some((x) => x.post?.id === post.id), "o painel mostra os envios falhados e a ligação em erro", js({ e: r.d?.ligacoes_em_erro, f: r.d?.falhadas?.length }));
r = await dona.funcao({ accao: "actualizar", ligacao: lig.id });
ok(r.estado === 400 && /recusou a chave/.test(r.erro ?? ""), "actualizar a ligação com a chave recusada diz o mesmo", js(r));
ok((await criador.funcao({ accao: "actualizar", ligacao: lig.id })).estado === 403, "o criador não actualiza ligações");

// --- com a ligação em erro, as redes passam a publicar-se à mão; e fecha-se o post à mão
r = await criador.rpc("post_guardar", { p: { id: post.id, redes: ["instagram", "facebook", "tiktok"] } });
ok(!r.erro && r.d?.publicacoes?.every((y) => y.modo === "manual" && y.estado === "agendada") && r.d.redes_ligadas?.length === 0, "com a ligação em erro, tudo volta a ser à mão", js(r.d?.publicacoes));
ok((await criador.funcao({ accao: "post", post: post.id })).estado === 400, "sem redes ligadas, «publicar agora» não se aplica");
r = await criador.funcao({ accao: "confirmar", post: post.id });
ok(!r.erro && r.d?.post?.id === post.id, "perguntar pelos envios de um post devolve o post", js(r));
r = await criador.rpc("post_mover", { p_post: post.id, p_estado: "publicado" });
ok(!r.erro && r.d?.estado === "publicado", "fecha-se o post à mão", js(r));

// limpeza desta corrida (a ligação de teste fica para a prova da fila, em 03_fila_de_teste.sql)
await dona.rpc("canal_atribuir", { p_canal: canalIg.id, p_marca: null });
await dona.rpc("canal_atribuir", { p_canal: canalFb.id, p_marca: null });
await dona.rpc("post_apagar", { p_post: post.id });
await dona.rpc("marca_arquivar", { p_marca: marca.id });
await dona.rpc("marca_arquivar", { p_marca: marca2.id });

console.log(`\n${passou} passaram, ${falhou} falharam`);
process.exit(falhou ? 1 : 0);
