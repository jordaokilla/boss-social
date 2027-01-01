"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, CircleAlert, Copy, ExternalLink, Eye, ImagePlus, MessageSquareWarning, Sparkles, Trash2 } from "lucide-react";
import { api, mensagem } from "@/lib/api";
import { enderecoFicheiro } from "@/lib/config";
import { ACEITA, apagarDoArmazenamento, carregarParaPost } from "@/lib/ficheiros";
import { ESTADO_PUBLICACAO, FORMATO, REDE, haQuanto, jaPassou, paraCampoData, quando } from "@/lib/formato";
import { NOME_DA_REDE, REDES, bloqueiam, legendaPara, mensagemAcima, redesAcima, temVersao, type LegendasRede } from "@/lib/limites";
import { numero, pct } from "@/lib/resultados";
import type { Eu, Formato, LinkAprovacao, MembroEquipa, NumerosPublicacao, Post as TPost, PostCliente, Publicacao, Rede } from "@/lib/tipos";
import { Folha } from "@/components/Folha";
import { Erro, ErroDeCarga, EstadoPill, Logo, useAccao, useCarga } from "@/components/comum";
import { useHorariosBuffer } from "@/components/HorariosBuffer";
import { EscolherQuando, Marcado, rotuloDoBotao, tarde, useEscolha, type Horarios } from "@/components/Publicar";
import { FalhaGuardar, SinalGuardar, useGuardarSozinho } from "@/components/GuardarSozinho";
import { Cartao } from "@/components/ecras/Aprovar";
import { Carregar, Moldura } from "@/components/Moldura";
import { ContadoresRedes, Encurtar, VersaoDaRede, idVersao, principalNaoCabe } from "@/components/VersoesPorRede";
import { DuplicarPost } from "@/components/DuplicarPost";
import { BotaoCopiar, PartilharLink } from "@/components/PartilharLink";
import { PublicarAMao } from "@/components/PublicarAMao";

export function Post() {
  return <Moldura>{(eu) => <Abrir eu={eu} />}</Moldura>;
}

function Abrir({ eu }: { eu: Eu }) {
  const router = useRouter();
  const [id, setId] = useState<string | null>(null);
  const [post, setPost] = useState<TPost | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(async (p: string) => {
    try {
      setPost(await api.post(p));
      setErro(null);
    } catch (err) {
      setErro(mensagem(err));
    }
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("p");
    setTimeout(() => {
      setId(p);
      if (p) void carregar(p);
      else setErro("Falta escolher o post.");
    }, 0);
  }, [carregar]);
  // Andar para trás ou para a frente entre dois posts (depois de duplicar): o ecrã é o mesmo, muda o post.
  useEffect(() => {
    const aoAndar = () => {
      const p = new URLSearchParams(window.location.search).get("p");
      if (!p) return;
      setId(p);
      setPost(null);
      void carregar(p);
    };
    window.addEventListener("popstate", aoAndar);
    return () => window.removeEventListener("popstate", aoAndar);
  }, [carregar]);
  /** Abre outro post neste mesmo ecrã (o post novo, depois de duplicar). */
  const abrir = (p: string) => {
    router.push(`/post?p=${p}`);
    setId(p);
    setPost(null);
    setErro(null);
    void carregar(p);
  };
  if (erro && !post) return <ErroDeCarga erro={erro} onTentar={() => id && carregar(id)} />;
  if (!post) return <Carregar />;
  return <Editor key={post.id} eu={eu} post={post} setPost={setPost} onAbrir={abrir} />;
}

interface Campos {
  titulo: string;
  legenda: string;
  /** A versão da legenda de cada rede que a tem (a do X, por exemplo); as outras redes usam a principal. */
  legendas_rede: LegendasRede;
  formato: Formato;
  redes: Rede[];
  data: string;
  notas: string;
  responsavel: string;
}
const camposDe = (p: TPost): Campos => ({
  titulo: p.titulo, legenda: p.legenda ?? "", legendas_rede: p.legendas_rede ?? {}, formato: p.formato, redes: p.redes,
  data: paraCampoData(p.data), notas: p.notas ?? "", responsavel: p.responsavel?.id ?? "",
});
/** Como a base guarda: sem espaços nas pontas do título e das notas, as redes por ordem e sem versões em branco. */
const arrumar = (c: Campos): Campos => ({
  ...c, titulo: c.titulo.trim(), notas: c.notas.trim(), redes: [...c.redes].sort(),
  legendas_rede: Object.fromEntries(REDES.filter((r) => temVersao(c, r)).map((r) => [r, c.legendas_rede[r]])),
});

function Editor({ eu, post, setPost, onAbrir }: { eu: Eu; post: TPost; setPost: (p: TPost) => void; onAbrir: (id: string) => void }) {
  const router = useRouter();
  const [c, setC] = useState<Campos>(camposDe(post));
  const { ocupado, erro, setErro, fazer } = useAccao();
  const [link, setLink] = useState<LinkAprovacao | null>(null);
  const [ia, setIa] = useState(false);
  const [feita, setFeita] = useState<Publicacao | null>(null);
  const [apagar, setApagar] = useState(false);
  const [duplicar, setDuplicar] = useState(false);
  const [pedirAlteracoes, setPedirAlteracoes] = useState(false);
  const [comoCliente, setComoCliente] = useState(false);
  // As versões por rede que a pessoa abriu (as que a legenda principal não cabe abrem sozinhas) e a do BOSS AI.
  const [abertas, setAbertas] = useState<Rede[]>([]);
  const [encurtar, setEncurtar] = useState<Rede | null>(null);
  const [tentou, setTentou] = useState(false);
  const { dados: equipa } = useCarga(() => api.equipa(), []);

  const gestor = eu.papel === "gestor";
  const suspenso = eu.modulo !== "activo";
  const fechado = post.estado === "publicado";
  // Os horários do Buffer servem para escolher quando publicar (no passo de publicar, em baixo).
  const comBuffer = !fechado && post.redes_ligadas.length > 0;
  const buffer = useHorariosBuffer(post.id, comBuffer);
  // À espera do cliente ou já aprovado, o que o cliente viu não muda sem voltar a «A preparar».
  const trancado = post.estado === "aprovacao" || post.estado === "pronto" || fechado;
  const pedeAprovacao = post.marca_completa?.aprovacao ?? true;
  // O que a pessoa escreve fica sempre no ecrã: o que a base devolve só actualiza o resto (estado, ficheiros, histórico).
  const aplicar = (p: TPost) => setPost(p);
  const ultimo = useRef(post);
  useEffect(() => { ultimo.current = post; }, [post]);
  // Os limites de cada rede contam com o que está no ecrã (o TikTok aceita menos num vídeo).
  const temVideo = post.lista_ficheiros.some((f) => f.tipo === "video");
  // O X sem canal ligado publica-se à mão: avisa, mas não trava o post (como social._bloqueiam na base).
  const acima = redesAcima(c, temVideo, post.redes_ligadas);
  const prendem = bloqueiam(acima);
  const xAMao = acima.some((a) => a.manual);
  // Depois de a pessoa tentar enviar com uma rede acima do limite, o aviso fica até tudo caber.
  const aviso = tentou ? mensagemAcima(prendem) : null;
  // Um post antigo já no cliente (ou pronto) com uma rede acima do limite: diz logo o caminho, que lá não se escreve.
  const avisoTrancado = trancado && !fechado && prendem.length > 0
    ? `${mensagemAcima(prendem)} Para a escrever, traga o post de volta a «A preparar».`
    : null;
  const versoes = REDES.filter((r) => c.redes.includes(r)
    && (trancado ? temVersao(c, r) : principalNaoCabe(c, r, temVideo) || temVersao(c, r) || abertas.includes(r)));
  const abrir = (r: Rede) => setAbertas((a) => (a.includes(r) ? a : [...a, r]));
  const mudarVersao = (r: Rede, texto: string) => setC({ ...c, legendas_rede: { ...c.legendas_rede, [r]: texto } });

  // Guarda sozinho, pouco depois de a pessoa parar de escrever, e ao sair do ecrã.
  const auto = useGuardarSozinho(arrumar(c), arrumar(camposDe(post)), async (novo, antes, vivo) => {
    const p = await api.postGuardar({
      id: post.id,
      ...(novo.titulo !== antes.titulo ? { titulo: novo.titulo } : {}),
      ...(novo.legenda !== antes.legenda ? { legenda: novo.legenda } : {}),
      ...(JSON.stringify(novo.legendas_rede) !== JSON.stringify(antes.legendas_rede) ? { legendas_rede: novo.legendas_rede } : {}),
      ...(novo.formato !== antes.formato ? { formato: novo.formato } : {}),
      ...(JSON.stringify(novo.redes) !== JSON.stringify(antes.redes) ? { redes: novo.redes } : {}),
      ...(novo.notas !== antes.notas ? { notas: novo.notas } : {}),
      ...(novo.responsavel !== antes.responsavel ? { responsavel_id: novo.responsavel || null } : {}),
    });
    ultimo.current = p;
    if (vivo) setPost(p);
  }, !fechado && !!c.titulo.trim());
  /** Guarda já o que faltar e devolve o post como ficou. */
  const guardar = async (): Promise<TPost> => {
    if (!c.titulo.trim()) throw new Error("Escreva a ideia do post em poucas palavras.");
    await auto.agora();
    return ultimo.current;
  };
  const mover = async (estado: TPost["estado"], texto?: string) => {
    // Com uma rede acima do limite, o post não vai ao cliente nem fica pronto (a base recusa o mesmo): mostra o que
    // falta e leva a pessoa à versão dessa rede.
    if ((estado === "aprovacao" || estado === "pronto") && (post.estado === "ideia" || post.estado === "preparar" || post.estado === "aprovacao") && prendem.length > 0) {
      setTentou(true);
      setErro(null);
      const r = prendem[0].rede;
      if (!trancado) {
        abrir(r);
        setTimeout(() => {
          const caixa = document.getElementById(idVersao(r));
          caixa?.scrollIntoView({ block: "center", behavior: "smooth" });
          caixa?.focus({ preventScroll: true });
        }, 0);
      }
      return undefined;
    }
    return fazer(async () => {
      await guardar();
      const p = await api.postMover(post.id, estado, texto);
      aplicar(p);
      return p;
    });
  };
  const abrirLink = () => fazer(async () => setLink(await api.marcaLink(post.marca_id)));
  /**
   * O botão do passo de publicar, numa só acção: grava a hora escolhida (se mudou), leva o post ao estado pedido e,
   * com «agora», manda-o já para as redes. A data só se grava aqui (nunca sozinha ao escrever).
   */
  const executar = async (o: { data?: string | null; fila?: boolean; ate: TPost["estado"]; agora?: boolean; texto?: string }) => {
    if ((o.ate === "aprovacao" || o.ate === "pronto") && post.estado !== "pronto" && prendem.length > 0) return mover(o.ate);
    return fazer(async () => {
      let p = await guardar();
      let mudou = false;
      try {
        if (o.data && !o.agora && jaPassou(o.data)) throw new Error("Essa hora já passou. Escolha outra.");
        const igual = (o.data ? paraCampoData(o.data) : "") === paraCampoData(p.data);
        // Num post pronto grava-se sempre: a base refaz as publicações (uma que falhou volta a ficar agendada).
        if (o.fila && o.data) { p = await api.filaPrimeiro(post.id, o.data, buffer.empurra); mudou = true; }
        else if (o.data !== undefined && (!igual || (p.estado === "pronto" && o.ate === "pronto"))) { p = await api.postGuardar({ id: post.id, data: o.data }); mudou = true; }
        if (p.estado === "ideia" && o.ate !== "ideia") { p = await api.postMover(post.id, "preparar"); mudou = true; }
        if (p.estado !== o.ate) { p = await api.postMover(post.id, o.ate, o.texto); mudou = true; }
        if (o.agora) { p = await api.publicarAgora(post.id); mudou = true; }
      } finally {
        // Mesmo que um passo falhe a meio, o ecrã fica com o que a base já tem.
        if (mudou) { ultimo.current = p; aplicar(p); }
        // A fila mudou (ou já não era a que se via): as horas propostas lêem-se outra vez.
        if (o.fila) void buffer.recarregar();
      }
      return p;
    });
  };

  // Enquanto uma rede estiver a preparar o envio (um vídeo, por exemplo), pergunta-se de vez em quando.
  const aEnviar = post.publicacoes.some((y) => y.estado === "a_enviar" || y.estado === "a_confirmar");
  // Uma pergunta de cada vez: a seguinte só se marca quando a anterior responde (nunca duas confirmações juntas).
  useEffect(() => {
    if (!aEnviar) return;
    let vivo = true;
    let t: ReturnType<typeof setTimeout>;
    const perguntar = async () => {
      try {
        const p = await api.confirmarEnvios(post.id);
        if (vivo) setPost(p);
      } catch { /* tenta na próxima volta */ }
      if (vivo) t = setTimeout(perguntar, 16000);
    };
    t = setTimeout(perguntar, 16000);
    return () => { vivo = false; clearTimeout(t); };
  }, [aEnviar, post.id, setPost]);

  const automaticas = post.publicacoes.filter((y) => y.modo === "auto" && (y.estado === "agendada" || y.estado === "falhou"));

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-24">
      <div className="flex items-center justify-between gap-3">
        <Link href="/quadro" className="btn btn-ghost btn-sm"><ChevronLeft size={16} aria-hidden />Posts</Link>
        <div className="flex min-w-0 items-center gap-2.5">
          <SinalGuardar estado={auto.estado} sujo={auto.sujo} />
          <EstadoPill estado={post.estado} />
        </div>
      </div>
      <Link href={`/marca?m=${post.marca_id}`} className="flex items-center gap-2.5">
        <Logo marca={post.marca} lado={32} />
        <span className="min-w-0 truncate font-display text-[15px] font-bold">{post.marca?.nome}</span>
      </Link>

      {post.alteracao && (post.estado === "preparar" || post.estado === "ideia") && (
        <div className="rounded-xl bg-accent-soft px-4 py-3 text-accent-text" role="status">
          <p className="text-sm font-bold">{post.alteracao_de === "agencia" ? "Pedido de alterações da agência" : "O cliente pediu uma alteração"}</p>
          <p className="mt-1 text-[15px] whitespace-pre-wrap">{post.alteracao}</p>
        </div>
      )}

      <section className="card space-y-4 p-4 sm:p-5">
        <div>
          <label className="field-label" htmlFor="p-titulo">A ideia</label>
          <input id="p-titulo" className="field" value={c.titulo} maxLength={160} disabled={fechado} onChange={(e) => setC({ ...c, titulo: e.target.value })} />
          <p className="hint">Só a agência vê. O cliente vê os ficheiros e a legenda.</p>
        </div>

        <Ficheiros eu={eu} post={post} aplicar={aplicar} trancado={trancado || suspenso} onErro={setErro} />

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-sm font-semibold" htmlFor="p-legenda">Legenda</label>
            {!trancado && !suspenso && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIa(true)}><Sparkles size={15} aria-hidden />BOSS AI</button>
            )}
          </div>
          <textarea id="p-legenda" className="field min-h-36" value={c.legenda} maxLength={5000} disabled={trancado} onChange={(e) => setC({ ...c, legenda: e.target.value })}
            placeholder="O texto que acompanha o post nas redes." />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <ContadoresRedes t={c} temVideo={temVideo} />
            {!trancado && post.marca_completa?.hashtags && !c.legenda.includes(post.marca_completa.hashtags) && (
              <button type="button" className="inline-flex min-h-11 items-center font-semibold underline sm:min-h-0" onClick={() => setC({ ...c, legenda: `${c.legenda.trimEnd()}${c.legenda.trim() ? "\n\n" : ""}${post.marca_completa!.hashtags}` })}>Juntar as hashtags do cliente</button>
            )}
          </div>
          {versoes.length > 0 && (
            <div className="mt-3 space-y-3">
              {versoes.map((r) => (
                <VersaoDaRede key={r} t={c} rede={r} temVideo={temVideo} trancado={trancado} podeEncurtar={!suspenso}
                  onMudar={(texto) => { mudarVersao(r, texto); abrir(r); }}
                  onTirar={() => { mudarVersao(r, ""); setAbertas((a) => a.filter((x) => x !== r)); }}
                  onEncurtar={() => setEncurtar(r)} />
              ))}
            </div>
          )}
          {xAMao && !trancado && (
            <p className="hint">O X deste cliente publica-se à mão: o post segue para o cliente na mesma, mas encurte a versão para o X antes de a publicar.</p>
          )}
          {!trancado && c.redes.some((r) => !versoes.includes(r)) && (
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-muted">
              <span>Escrever uma versão para</span>
              {REDES.filter((r) => c.redes.includes(r) && !versoes.includes(r)).map((r) => (
                <button key={r} type="button" className="inline-flex min-h-11 items-center font-semibold underline sm:min-h-0"
                  onClick={() => { abrir(r); setTimeout(() => document.getElementById(idVersao(r))?.focus(), 0); }}>
                  o {NOME_DA_REDE[r]}
                </button>
              ))}
            </p>
          )}
          {trancado && !fechado && <p className="hint">Para mudar a legenda ou os ficheiros, traga o post de volta a «A preparar».</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="p-formato">Formato</label>
            <select id="p-formato" className="field" value={c.formato} disabled={trancado} onChange={(e) => setC({ ...c, formato: e.target.value as Formato })}>
              {(Object.keys(FORMATO) as Formato[]).map((f) => <option key={f} value={f}>{FORMATO[f]}</option>)}
            </select>
          </div>
        </div>

        <fieldset disabled={fechado}>
          <legend className="field-label">Redes</legend>
          <div className="flex flex-wrap gap-2">
            {eu.redes.map((r) => {
              const on = c.redes.includes(r);
              return (
                <button key={r} type="button" role="checkbox" aria-checked={on}
                  onClick={() => setC({ ...c, redes: on ? c.redes.filter((x) => x !== r) : eu.redes.filter((x) => x === r || c.redes.includes(x)) })}
                  className={`min-h-11 rounded-lg border px-3 text-sm font-semibold disabled:opacity-60 ${on ? "border-strong bg-strong text-on-strong" : "border-line bg-surface text-muted"}`}>
                  {REDE[r]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label className="field-label" htmlFor="p-resp">Quem trata</label>
          <select id="p-resp" className="field" value={c.responsavel} disabled={fechado} onChange={(e) => setC({ ...c, responsavel: e.target.value })}>
            <option value="">Ninguém em especial</option>
            {post.responsavel && !(equipa ?? []).some((x) => x.user_id === post.responsavel!.id) && <option value={post.responsavel.id}>{post.responsavel.nome ?? "Outra pessoa"}</option>}
            {(equipa ?? []).filter((x) => x.activo && x.papel).map((x) => <option key={x.user_id} value={x.user_id}>{x.nome ?? x.email}{x.user_id === eu.user_id ? " (eu)" : ""}</option>)}
          </select>
          <p className="hint">Aparece no cartão do post e no filtro «Os meus posts».</p>
        </div>

        <div>
          <label className="field-label" htmlFor="p-notas">Notas da agência</label>
          <textarea id="p-notas" className="field min-h-20" value={c.notas} maxLength={2000} disabled={fechado} onChange={(e) => setC({ ...c, notas: e.target.value })} placeholder="Referências, o que falta, quem trata do quê. O cliente não vê." />
        </div>
      </section>

      <Erro texto={aviso ?? avisoTrancado} />
      <Erro texto={erro} />

      {/* O passo seguinte, conforme o estado */}
      {!suspenso && (
        <section className="card space-y-3 p-4 sm:p-5">
          {post.estado !== "publicado" && (
            <PassoPublicar key={`${post.estado}|${post.alteracao_de ?? ""}|${post.alteracao ?? ""}`} post={post} gestor={gestor} pedeAprovacao={pedeAprovacao} comBuffer={comBuffer} horarios={buffer}
              ocupado={ocupado} erro={erro} aEnviar={aEnviar} automaticas={automaticas.length > 0} falhou={automaticas.some((y) => y.estado === "falhou")}
              semContas={c.redes.length > 0 && post.redes_ligadas.length === 0}
              executar={executar} mover={mover} onAbrirLink={abrirLink} onComoCliente={() => setComoCliente(true)} onFeita={setFeita}
              onPedirAlteracoes={() => setPedirAlteracoes(true)}
              onRefeito={() => fazer(async () => { await guardar(); const p = await api.postRefeito(post.id); ultimo.current = p; aplicar(p); })} />
          )}
          {fechado && (
            <>
              <p className="text-[15px]">Publicado{post.publicado_em ? ` ${quando(post.publicado_em)}` : ""}.</p>
              <Publicacoes post={post} onFeita={setFeita} />
              {gestor && <button type="button" className="btn btn-ghost w-full" disabled={ocupado} onClick={() => mover("pronto")}>Foi engano: ainda não está publicado</button>}
            </>
          )}
        </section>
      )}

      <Historico post={post} aplicar={aplicar} />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {!suspenso && <button type="button" className="btn btn-ghost w-full sm:w-auto" onClick={() => setDuplicar(true)}><Copy size={16} aria-hidden />Duplicar o post</button>}
        {(gestor || !fechado) && (
          <button type="button" className="btn btn-danger w-full sm:w-auto" onClick={() => setApagar(true)}><Trash2 size={16} aria-hidden />Apagar o post</button>
        )}
      </div>

      {!c.titulo.trim() && !fechado && (
        <p className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 px-4 py-3 text-center text-sm font-medium text-danger backdrop-blur" role="alert">
          Escreva a ideia do post para se guardar.
        </p>
      )}
      {c.titulo.trim() && <FalhaGuardar erro={auto.erro} onTentar={() => void auto.agora().catch(() => {})} />}

      <Folha aberta={comoCliente} titulo="Como o cliente vê" onFechar={() => setComoCliente(false)}>
        {comoCliente && <ComoOClienteVe post={post} campos={c} agencia={eu.agencia?.nome ?? null} />}
      </Folha>

      <Folha aberta={!!link} titulo="Enviar ao cliente" onFechar={() => setLink(null)}>
        {link && <PartilharLink link={link} marca={post.marca?.nome ?? "a marca"} />}
      </Folha>

      <Folha aberta={ia} titulo="Legendas do BOSS AI" onFechar={() => setIa(false)}>
        {ia && <Legendas post={post} campos={c} onEscolher={(t, x) => {
          setC({ ...c, legenda: t, ...(x ? { legendas_rede: { ...c.legendas_rede, x } } : {}) });
          if (x) abrir("x");
          setIa(false);
        }} />}
      </Folha>

      <Folha aberta={!!encurtar} titulo={encurtar ? `Versões para o ${NOME_DA_REDE[encurtar]} do BOSS AI` : ""} onFechar={() => setEncurtar(null)}>
        {encurtar && (
          <Encurtar marca={post.marca_id} rede={encurtar} t={c} titulo={c.titulo} temVideo={temVideo}
            onUsar={(texto) => { mudarVersao(encurtar, texto); abrir(encurtar); setEncurtar(null); }} />
        )}
      </Folha>

      <Folha aberta={!!feita} titulo={feita ? `Publicado no ${REDE[feita.rede]}` : ""} onFechar={() => setFeita(null)}>
        {feita && <MarcarFeita publicacao={feita} onFeito={(p) => { aplicar(p); setFeita(null); }} />}
      </Folha>

      <Folha aberta={pedirAlteracoes} titulo="Pedir alterações" onFechar={() => setPedirAlteracoes(false)}>
        {pedirAlteracoes && (
          <PedirAlteracoes post={post} equipa={equipa ?? []} eu={eu} onFeito={(p) => {
            aplicar(p);
            ultimo.current = p;
            setC((x) => ({ ...x, responsavel: p.responsavel?.id ?? "" }));
            setPedirAlteracoes(false);
          }} />
        )}
      </Folha>

      <DuplicarPost eu={eu} post={post} antes={guardar} aberta={duplicar} onFechar={() => setDuplicar(false)} onAbrir={onAbrir} />

      <Folha aberta={apagar} titulo="Apagar o post?" onFechar={() => setApagar(false)}>
        <p className="text-[15px] text-muted">Apaga a ideia, a legenda, os ficheiros e o histórico. Não se pode desfazer.</p>
        <Erro texto={erro} />
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn btn-danger" disabled={ocupado} onClick={() => fazer(async () => {
            const r = await api.postApagar(post.id);
            await apagarDoArmazenamento(r.caminhos ?? [], r.caminhos_r2 ?? []);
            router.replace("/quadro");
          })}>{ocupado ? "A apagar…" : "Apagar"}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setApagar(false)}>Cancelar</button>
        </div>
      </Folha>
    </div>
  );
}

/**
 * O passo de publicar, num só sítio: escolhe-se quando (agora, próximo espaço livre, primeiro da fila ou outro dia e
 * hora) e carrega-se num só botão. Escolher uma opção não grava nada: só o botão grava. Quem envia é sempre o BOSS, à
 * hora marcada; nada fica agendado no próprio Buffer, para o post nunca sair duas vezes.
 */
function PassoPublicar({ post, gestor, pedeAprovacao, comBuffer, horarios, ocupado, erro, aEnviar, automaticas, falhou, semContas, executar, mover,
  onAbrirLink, onComoCliente, onFeita, onPedirAlteracoes, onRefeito }: {
  post: TPost; gestor: boolean; pedeAprovacao: boolean; comBuffer: boolean; horarios: Horarios & { recarregar: () => Promise<void> }; ocupado: boolean; erro: string | null;
  aEnviar: boolean; automaticas: boolean; falhou: boolean; semContas: boolean;
  executar: (o: { data?: string | null; fila?: boolean; ate: TPost["estado"]; agora?: boolean; texto?: string }) => Promise<TPost | null | undefined>;
  mover: (estado: TPost["estado"], texto?: string) => Promise<TPost | null | undefined>;
  onAbrirLink: () => void; onComoCliente: () => void; onFeita: (y: Publicacao) => void; onPedirAlteracoes: () => void; onRefeito: () => void;
}) {
  const [mais, setMais] = useState(false);
  // Com um pedido de alterações da agência por tratar, nada vai ao cliente nem sai (a base recusa) até alguém
  // carregar em «Já fiz as alterações».
  const pendente = !!post.alteracao && post.alteracao_de === "agencia" && (post.estado === "preparar" || post.estado === "ideia");
  const [jaAprovou, setJaAprovou] = useState(false);
  const [como, setComo] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [mudarHora, setMudarHora] = useState(false);
  const { estado } = post;
  const pronto = estado === "pronto";
  const aprovacao = estado === "aprovacao";
  // À espera do cliente só conta se a marca ainda pede aprovação: se a agência a desligou depois de enviar, o post
  // publica-se ou agenda-se como os outros (nada sai sozinho por isso: só pelo botão).
  const esperaCliente = aprovacao && pedeAprovacao;
  // O post precisa do cliente: a marca pede aprovação, ainda não está aprovado e o gestor não disse que já aprovou.
  const doCliente = pedeAprovacao && !pronto && !jaAprovou;
  const texto = pedeAprovacao && !pronto && jaAprovou ? `Aprovado pela agência (o cliente aprovou por outro meio): ${como.trim()}` : undefined;
  const faltaComo = pedeAprovacao && !pronto && jaAprovou && !como.trim();
  // Há redes que se publicam sozinhas? Num post pronto conta o que ficou decidido nas publicações; antes, os canais ligados.
  const sozinho = pronto ? automaticas : post.redes_ligadas.length > 0;
  const e = useEscolha(post.data, horarios, sozinho);
  const igualAoMarcado = !!post.data && !!e.instante && paraCampoData(e.instante) === paraCampoData(post.data);
  const marcado = pronto && automaticas && !falhou && !!post.data && !jaPassou(post.data);
  // «Primeiro da fila» com outros posts a empurrar: a hora deste e a dos outros gravam-se juntas.
  const fila = e.escolha === "fila" && horarios.empurra.length > 0;
  const passou = e.escolha !== "agora" && tarde(e.instante);
  const semHora = e.escolha !== "agora" && !e.instante;
  const ocupa = ocupado || aEnviar;
  const maoPorFazer = pronto && post.publicacoes.some((y) => y.modo === "manual" && y.estado !== "publicada");
  // «Agora» antes de o cliente aprovar: sai logo que aprove (a hora fica a de agora).
  const alvo = () => (e.escolha === "agora" ? new Date().toISOString() : e.instante);
  // O horário pode ter passado com a página aberta: confere outra vez antes de gravar.
  const aTempo = async () => {
    if (e.escolha === "agora" || !tarde(e.instante)) return true;
    await horarios.recarregar();
    return false;
  };

  let principal: React.ReactNode = null;
  if (aEnviar) {
    principal = <button type="button" className="btn btn-primary w-full" disabled>A enviar para as redes…</button>;
  } else if (estado === "ideia") {
    principal = <button type="button" className="btn btn-primary w-full" disabled={ocupa} onClick={() => mover("preparar")}>Começar a preparar</button>;
  } else if (esperaCliente && !jaAprovou) {
    principal = (
      <>
        <button type="button" className="btn btn-primary w-full" disabled={ocupa} onClick={onAbrirLink}>Ver o link para enviar ao cliente</button>
        {(!igualAoMarcado || fila) && !(e.escolha === "agora" && post.data && jaPassou(post.data)) && !passou && !semHora && (
          <button type="button" className="btn btn-ghost w-full" disabled={ocupa} onClick={async () => { if (await aTempo()) await executar({ data: alvo(), fila, ate: "aprovacao" }); }}>Guardar a nova hora</button>
        )}
      </>
    );
  } else if (doCliente) {
    principal = (
      <button type="button" className="btn btn-primary w-full" disabled={ocupa || passou || (sozinho && semHora)}
        onClick={async () => { if (await aTempo() && await executar({ data: sozinho || e.instante ? alvo() : undefined, fila, ate: "aprovacao" })) onAbrirLink(); }}>
        {ocupado ? "Um momento…" : "Enviar ao cliente para aprovar"}
      </button>
    );
  } else if (sozinho) {
    if (marcado && !mudarHora) {
      principal = (
        <>
          <Marcado data={post.data!} />
          <button type="button" className="btn btn-ghost w-full" disabled={ocupa} onClick={() => setMudarHora(true)}>Mudar a hora ou publicar já</button>
        </>
      );
    } else if (e.escolha === "agora" && confirmar) {
      principal = (
        <div className="rounded-xl bg-accent-soft p-3.5" role="alert">
          <p className="text-[15px] font-semibold">Publicar já em {post.redes.filter((r) => post.redes_ligadas.includes(r)).map((r) => REDE[r]).join(", ")}?</p>
          <p className="hint">Depois de sair, não se desfaz.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button type="button" className="btn btn-primary" disabled={ocupa || faltaComo}
              onClick={async () => { await executar({ data: pronto ? undefined : null, ate: "pronto", agora: true, texto }); setConfirmar(false); }}>
              {ocupado ? "A publicar…" : "Sim, publicar agora"}
            </button>
            <button type="button" className="btn btn-ghost" disabled={ocupa} onClick={() => setConfirmar(false)}>Não</button>
          </div>
        </div>
      );
    } else if (e.escolha === "agora") {
      // Sem data: a base não o põe na fila das 5 em 5 minutos, e o envio é só este (nunca duas vezes).
      principal = (
        <button type="button" className="btn btn-primary w-full" disabled={ocupa || faltaComo} onClick={() => setConfirmar(true)}>
          {falhou ? "Tentar publicar outra vez" : "Publicar agora"}
        </button>
      );
    } else {
      principal = (
        <button type="button" className="btn btn-primary w-full" disabled={ocupa || passou || semHora || faltaComo}
          onClick={async () => { if (await aTempo() && await executar({ data: e.instante, fila, ate: "pronto", texto })) setMudarHora(false); }}>
          {ocupado ? "Um momento…" : rotuloDoBotao(e.escolha, e.instante)}
        </button>
      );
    }
  } else if (!pronto) {
    principal = (
      <button type="button" className="btn btn-primary w-full" disabled={ocupa || passou || faltaComo}
        onClick={() => executar({ data: e.instante ?? undefined, ate: "pronto", texto })}>
        {ocupado ? "Um momento…" : "Pronto para publicar à mão"}
      </button>
    );
  }

  const mostraEscolha = !aEnviar && estado !== "ideia" && (sozinho ? !(marcado && !mudarHora) : !pronto);
  const comMais = estado !== "ideia" || pedeAprovacao;
  return (
    <>
      {estado === "ideia" && <p className="text-[15px] text-muted">Ainda é só uma ideia. Quando for para avançar, passe a preparar; depois escolhe a hora de publicar.</p>}
      {estado === "preparar" && post.alteracao === null && doCliente && (
        <p className="text-[15px] text-muted">Escolha quando publicar e envie ao cliente. Depois de aprovado, sai sozinho a essa hora.</p>
      )}
      {aprovacao && !pedeAprovacao && <p className="text-[15px] text-muted">Este cliente já não pede aprovação. Escolha quando publicar.</p>}
      {esperaCliente && !jaAprovou && <p className="text-[15px]">À espera do cliente{post.pedido_em ? ` ${haQuanto(post.pedido_em)}` : ""}. Depois de aprovado, sai sozinho à hora escolhida.</p>}
      {pronto && (
        <p className="text-[15px]">
          {post.aprovado_por ? <>Aprovado por <strong>{post.aprovado_por}</strong>{post.aprovado_em ? `, ${quando(post.aprovado_em)}` : ""}.</> : "Pronto a publicar."}
          {post.data && jaPassou(post.data) && !aEnviar && automaticas && !falhou ? <> <strong className="text-danger">Em atraso:</strong> devia ter saído {quando(post.data)}.</> : null}
        </p>
      )}
      {pronto && <Publicacoes post={post} onFeita={onFeita} />}

      {gestor && pedeAprovacao && !pronto && estado !== "ideia" && !aEnviar && (
        <div>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--color-accent)]" checked={jaAprovou} disabled={ocupa} onChange={(x) => setJaAprovou(x.target.checked)} />
            O cliente já aprovou por outro meio
          </label>
          {jaAprovou && (
            <div className="mt-1">
              <label className="field-label" htmlFor="p-como">Como foi que o cliente aprovou?</label>
              <input id="p-como" className="field" value={como} maxLength={250} placeholder="Por exemplo: aprovou por telefone." onChange={(x) => setComo(x.target.value)} />
              <p className="hint">Fica no histórico do post, com o seu nome.</p>
            </div>
          )}
        </div>
      )}
      {mostraEscolha && (
        <EscolherQuando escolha={e.escolha} onEscolha={(q) => { e.setEscolha(q); setConfirmar(false); }} outra={e.outra} onOutra={e.setOutra} horarios={horarios}
          comBuffer={comBuffer} comAgora={sozinho} rotuloAgora={doCliente ? "Logo que o cliente aprovar" : "Agora"} desactivado={ocupa}
          opcional={!sozinho} />
      )}
      {mostraEscolha && semContas && (
        <p className="hint">
          Sem horários do Buffer: {post.marca_completa?.nome ? `o cliente ${post.marca_completa.nome}` : "este cliente"} ainda não tem contas ligadas.{" "}
          {gestor ? <Link href="/gestao" className="font-semibold text-ink underline">Ligar as contas dele em Gestão</Link> : "Um gestor pode ligá-las em Gestão."}
        </p>
      )}
      {/* A lista dos que mudam de hora é comprida: o erro também aparece junto do botão. */}
      {fila && <Erro texto={erro} />}
      {pendente && !aEnviar && estado === "preparar" && (
        <div className="rounded-xl border border-accent bg-accent-soft p-3.5">
          <p className="text-[15px]">Há alterações pedidas por fazer. Quando estiverem feitas, confirme aqui para poder publicar.</p>
          <button type="button" className="btn btn-ghost mt-2.5 w-full bg-surface" disabled={ocupa} onClick={onRefeito}>Já fiz as alterações</button>
        </div>
      )}
      <div role="status" aria-live="polite" className="space-y-2">
        <fieldset disabled={pendente && estado === "preparar"} className="space-y-2">{principal}</fieldset>
        {mostraEscolha && passou && !aEnviar && <p className="hint">Essa hora já passou. Escolha outra.</p>}
        {faltaComo && <p className="hint">Escreva como foi que o cliente aprovou.</p>}
      </div>
      {pronto && !aEnviar && (!automaticas || maoPorFazer) && (
        <>
          <PublicarAMao post={post} comPartilha />
          {!automaticas && (
            <button type="button" className="btn btn-primary w-full" disabled={ocupa} onClick={() => mover("publicado")}>
              {post.publicacoes.length > 1 ? "Já publiquei em todas as redes" : "Já publiquei"}
            </button>
          )}
        </>
      )}

      {(estado === "preparar" || aprovacao || pronto) && !aEnviar && !(pendente && post.alteracao_de === "agencia") && (
        <button type="button" className="btn btn-ghost w-full" disabled={ocupa} onClick={onPedirAlteracoes}>
          <MessageSquareWarning size={16} aria-hidden />Pedir alterações
        </button>
      )}
      {comMais && (
        <button type="button" className="btn btn-quiet w-full" aria-expanded={mais} aria-controls="p-mais" onClick={() => setMais(!mais)}>{mais ? "Menos opções" : "Mais opções"}</button>
      )}
      {comMais && mais && (
        <div id="p-mais" className="space-y-2">
          {pronto && automaticas && !maoPorFazer && <PublicarAMao post={post} comPartilha={false} />}
          {pronto && automaticas && (
            <button type="button" className="btn btn-ghost w-full" disabled={ocupa} onClick={() => mover("publicado")}>Já publiquei tudo à mão</button>
          )}
          {estado !== "pronto" && pedeAprovacao && (
            <button type="button" className="btn btn-ghost w-full" onClick={onComoCliente}><Eye size={16} aria-hidden />Ver como o cliente vê</button>
          )}
          {estado === "preparar" && <button type="button" className="btn btn-ghost w-full" disabled={ocupa} onClick={() => mover("ideia")}>Voltar a ideia</button>}
          {aprovacao && <button type="button" className="btn btn-ghost w-full" disabled={ocupa} onClick={() => mover("preparar")}>Voltar a editar</button>}
          {pronto && <button type="button" className="btn btn-ghost w-full" disabled={ocupa} onClick={() => mover("preparar")}>{marcado ? "Cancelar o agendamento e voltar a editar" : "Voltar a editar"}</button>}
        </div>
      )}
    </>
  );
}

/**
 * A agência pede alterações a um post: o que deve mudar e quem refaz. O post volta a «A preparar» e não sai (nem vai ao
 * cliente) até alguém o dar por refeito. O pedido fica no histórico e o cliente não o vê.
 */
function PedirAlteracoes({ post, equipa, eu, onFeito }: { post: TPost; equipa: MembroEquipa[]; eu: Eu; onFeito: (p: TPost) => void }) {
  const [texto, setTexto] = useState("");
  const [quem, setQuem] = useState(post.responsavel?.id ?? "");
  const { ocupado, erro, fazer } = useAccao();
  const agendado = post.estado === "pronto" && post.publicacoes.some((y) => y.estado === "agendada" && y.modo === "auto");
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      void fazer(async () => onFeito(await api.postPedirAlteracao(post.id, texto.trim(), quem || null)));
    }}>
      <div>
        <label className="field-label" htmlFor="pa-texto">O que deve mudar?</label>
        <textarea id="pa-texto" className="field min-h-28" value={texto} maxLength={2000} autoFocus
          placeholder="Por exemplo: trocar a imagem por uma com a factura em destaque e encurtar a legenda." onChange={(e) => setTexto(e.target.value)} />
      </div>
      <div>
        <label className="field-label" htmlFor="pa-quem">Quem refaz</label>
        <select id="pa-quem" className="field" value={quem} onChange={(e) => setQuem(e.target.value)}>
          <option value="">Ninguém em especial</option>
          {post.responsavel && !equipa.some((x) => x.user_id === post.responsavel!.id) && <option value={post.responsavel.id}>{post.responsavel.nome ?? "Outra pessoa"}</option>}
          {equipa.filter((x) => x.activo && x.papel).map((x) => <option key={x.user_id} value={x.user_id}>{x.nome ?? x.email}{x.user_id === eu.user_id ? " (eu)" : ""}</option>)}
        </select>
        <p className="hint">O post aparece em «Para refazer». Para o assistente refazer, peça-lhe: «Refaz os posts para refazer».</p>
      </div>
      <p className="text-[15px] text-muted">
        {agendado ? "O agendamento é cancelado: o post não sai até alguém o dar por refeito." : "O post volta a «A preparar» e não sai até alguém o dar por refeito."} O cliente não vê este pedido.
      </p>
      <Erro texto={erro} />
      <button type="submit" className="btn btn-primary w-full" disabled={ocupado || texto.trim().length < 3}>{ocupado ? "Um momento…" : "Pedir alterações"}</button>
    </form>
  );
}

function Ficheiros({ eu, post, aplicar, trancado, onErro }: { eu: Eu; post: TPost; aplicar: (p: TPost) => void; trancado: boolean; onErro: (e: string | null) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  // Cada ficheiro a carregar tem a sua chave: dois ficheiros com o mesmo nome (por exemplo «image.jpg») não se confundem.
  const [aCarregar, setACarregar] = useState<{ chave: number; nome: string; p: number }[]>([]);
  const proxima = useRef(0);
  const [ocupado, setOcupado] = useState(false);
  const lista = post.lista_ficheiros;

  const carregar = async (ficheiros: File[]) => {
    onErro(null);
    setOcupado(true);
    try {
      for (const f of ficheiros) {
        const chave = ++proxima.current;
        setACarregar((a) => [...a, { chave, nome: f.name, p: 0 }]);
        try {
          const r = await carregarParaPost(eu.company_id!, post.id, f, (p) => setACarregar((a) => a.map((x) => (x.chave === chave ? { ...x, p } : x))));
          aplicar(r.junto ? await api.post(post.id) : await api.ficheiroRegistar(post.id, r.dados));
        } catch (err) {
          onErro(mensagem(err));
        } finally {
          setACarregar((a) => a.filter((x) => x.chave !== chave));
        }
      }
    } finally {
      setOcupado(false);
    }
  };
  const tirar = async (id: string, caminho: string) => {
    onErro(null);
    setOcupado(true);
    try {
      const r = await api.ficheiroApagar(id);
      aplicar(r);
      await (r.armazem_apagado === "r2" ? apagarDoArmazenamento([], [caminho]) : apagarDoArmazenamento([caminho]));
    } catch (err) {
      onErro(mensagem(err));
    } finally {
      setOcupado(false);
    }
  };
  const [porCima, setPorCima] = useState(false);
  const [arrasto, setArrasto] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const trocar = (i: number, j: number) => {
    const ordem = lista.map((f) => f.id);
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
    return ordenar(ordem);
  };
  /** Leva o ficheiro da posição «de» para a posição «para» (arrastado com o rato). */
  const levar = (de: number, para: number) => {
    if (de === para) return;
    const ordem = lista.map((f) => f.id);
    const [x] = ordem.splice(de, 1);
    ordem.splice(para, 0, x);
    return ordenar(ordem);
  };
  const ordenar = async (ordem: string[]) => {
    setOcupado(true);
    try {
      aplicar(await api.ficheirosOrdenar(post.id, ordem));
    } catch (err) {
      onErro(mensagem(err));
    } finally {
      setOcupado(false);
    }
  };

  const cabem = 20 - lista.length - aCarregar.length;
  // Ficheiros largados do computador (e não um ficheiro do próprio post a mudar de lugar).
  const vemDeFora = (e: React.DragEvent) => arrasto === null && e.dataTransfer.types.includes("Files");

  return (
    <div
      onDragOver={(e) => { if (trancado || !vemDeFora(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setPorCima(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPorCima(false); }}
      onDrop={(e) => {
        if (trancado || !vemDeFora(e)) return;
        e.preventDefault();
        setPorCima(false);
        const fs = Array.from(e.dataTransfer.files);
        if (fs.length > cabem) onErro(`Cabem mais ${Math.max(0, cabem)} ficheiros neste post.`);
        if (fs.length && cabem > 0) void carregar(fs.slice(0, cabem));
      }}
      className={`relative rounded-2xl transition-colors ${porCima ? "bg-accent-soft outline-2 outline-offset-4 outline-accent outline-dashed" : ""}`}
    >
      <p className="field-label">Imagens e vídeo</p>
      {porCima && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-accent-soft/90">
          <p className="inline-flex items-center gap-2 text-[15px] font-bold text-accent-text"><ImagePlus size={20} aria-hidden />Largue aqui para juntar ao post</p>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {lista.map((f, i) => {
          const url = enderecoFicheiro(f);
          const mexe = !trancado && !ocupado && lista.length > 1;
          return (
            <figure key={f.id}
              draggable={mexe}
              onDragStart={(e) => { setArrasto(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", f.id); }}
              onDragEnd={() => { setArrasto(null); setAlvo(null); }}
              onDragOver={(e) => { if (arrasto === null) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; setAlvo(i); }}
              onDrop={(e) => { if (arrasto === null) return; e.preventDefault(); const de = arrasto; setArrasto(null); setAlvo(null); void levar(de, i); }}
              title={mexe ? "Arraste para mudar a ordem" : undefined}
              className={`group relative aspect-square overflow-hidden rounded-xl border bg-divider ${mexe ? "cursor-grab active:cursor-grabbing" : ""} ${arrasto === i ? "opacity-40" : ""} ${alvo === i && arrasto !== i ? "border-accent ring-2 ring-accent" : "border-line"}`}>
              {f.tipo === "video"
                ? <video src={`${url}#t=0.1`} controls playsInline preload="metadata" className="h-full w-full object-cover" />
                // eslint-disable-next-line @next/next/no-img-element
                : <a href={url} target="_blank" rel="noreferrer" draggable={false}><img src={url} alt={`Ficheiro ${i + 1}`} draggable={false} loading="lazy" className="h-full w-full object-cover" /></a>}
              {lista.length > 1 && <span className="absolute top-1 left-1 rounded-md bg-black/65 px-1.5 text-[11px] font-bold text-white tabular-nums">{i + 1}</span>}
              {!trancado && (
                <figcaption className="absolute inset-x-1 bottom-1 flex justify-between gap-1">
                  <span className="flex gap-1">
                    {i > 0 && <button type="button" disabled={ocupado} onClick={() => trocar(i, i - 1)} aria-label="Mover para antes" className="rounded-md bg-black/65 p-1.5 text-white"><ArrowLeft size={14} aria-hidden /></button>}
                    {i < lista.length - 1 && <button type="button" disabled={ocupado} onClick={() => trocar(i, i + 1)} aria-label="Mover para depois" className="rounded-md bg-black/65 p-1.5 text-white"><ArrowRight size={14} aria-hidden /></button>}
                  </span>
                  <button type="button" disabled={ocupado} onClick={() => tirar(f.id, f.caminho)} aria-label="Tirar este ficheiro" className="rounded-md bg-black/65 p-1.5 text-white"><Trash2 size={14} aria-hidden /></button>
                </figcaption>
              )}
            </figure>
          );
        })}
        {aCarregar.map((a) => (
          <div key={a.chave} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border border-line bg-divider p-2 text-center" role="status">
            <span className="text-xs font-semibold text-muted">A carregar… {Math.round(a.p * 100)}%</span>
            <span className="h-1.5 w-full overflow-hidden rounded-full bg-line"><span className="block h-full bg-accent transition-all" style={{ width: `${Math.round(a.p * 100)}%` }} /></span>
          </div>
        ))}
        {!trancado && cabem > 0 && (
          <button type="button" disabled={ocupado} onClick={() => entrada.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line text-sm font-semibold text-muted hover:border-muted disabled:opacity-60">
            <ImagePlus size={22} aria-hidden />Carregar
          </button>
        )}
      </div>
      {lista.length === 0 && aCarregar.length === 0 && trancado && <p className="text-sm text-muted">Sem ficheiros.</p>}
      <input ref={entrada} type="file" accept={ACEITA} multiple hidden onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ""; if (fs.length) void carregar(fs); }} />
      {!trancado && (
        <p className="hint">
          Carregue o post já feito: imagens (JPEG, PNG) ou vídeo (MP4, MOV até 300 MB). Várias imagens fazem um carrossel.
          <span className="hidden lg:inline"> No computador, pode largar os ficheiros aqui e arrastar as imagens para mudar a ordem.</span>
        </p>
      )}
    </div>
  );
}

function Publicacoes({ post, onFeita }: { post: TPost; onFeita: (y: Publicacao) => void }) {
  if (!post.publicacoes.length) return null;
  return (
    <ul className="divide-y divide-line rounded-xl border border-line">
      {post.publicacoes.map((y) => (
        <li key={y.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold">{REDE[y.rede]}</p>
            <p className="text-xs text-muted">
              {y.estado === "publicada" ? `Saiu${y.publicada_em ? ` ${quando(y.publicada_em)}` : ""}`
                : y.modo === "auto" ? `Sai sozinha${y.canal ? ` por ${y.canal.nome}` : ""}${y.para && y.estado === "agendada" ? ` · ${quando(y.para)}` : ""}`
                : "Publica-se à mão"}
            </p>
            {y.numeros && <NumerosDaRede n={y.numeros} />}
            {y.estado === "falhou" && y.erro && <p className="mt-1 flex gap-1.5 text-sm font-medium text-danger"><CircleAlert size={15} className="mt-0.5 shrink-0" aria-hidden />{y.erro}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {y.modo === "manual" && y.estado !== "publicada" && temVersao(post, y.rede) && (
              <BotaoCopiar texto={() => legendaPara(post, y.rede)} nome="Copiar" className="btn btn-ghost btn-sm" />
            )}
            {y.estado === "publicada" && y.link && <a className="btn btn-ghost btn-sm" href={y.link} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden />Ver</a>}
            {y.estado === "publicada" && !y.link && <span className="pill bg-success-soft text-success">Publicada</span>}
            {(y.estado === "a_enviar" || y.estado === "a_confirmar") && <span className="pill bg-accent-soft text-accent-text" role="status">{ESTADO_PUBLICACAO[y.estado]}</span>}
            {(y.estado === "agendada" || y.estado === "falhou") && post.estado === "pronto" && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onFeita(y)}>Já publiquei</button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Os números desta rede (do Buffer, lidos uma vez por dia). */
function NumerosDaRede({ n }: { n: NumerosPublicacao }) {
  const partes: [number | null | undefined, string][] = [
    [n.alcance, "pessoas"], [n.numeros.comments, "comentários"], [n.numeros.saves, "guardados"], [n.numeros.shares, "partilhas"],
  ];
  return (
    <p className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-sm" title={n.numeros_em ? `Números de ${quando(n.numeros_em)}` : undefined}>
      {n.envolvimento != null && <span><b className="tabular-nums">{pct(n.envolvimento)}</b> <span className="text-muted">envolvimento</span></span>}
      {partes.filter(([v]) => v).map(([v, nome]) => <span key={nome}><b className="tabular-nums">{numero(v)}</b> <span className="text-muted">{nome}</span></span>)}
    </p>
  );
}

function MarcarFeita({ publicacao, onFeito }: { publicacao: Publicacao; onFeito: (p: TPost) => void }) {
  const [link, setLink] = useState("");
  const { ocupado, erro, fazer } = useAccao();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void fazer(async () => onFeito(await api.publicacaoFeita(publicacao.id, link.trim() || null))); }}>
      <div>
        <label className="field-label" htmlFor="f-link">Link da publicação (opcional)</label>
        <input id="f-link" className="field" type="url" inputMode="url" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
        <p className="hint">Fica guardado no post e o cliente pode abri-lo no link dele.</p>
      </div>
      <Erro texto={erro} />
      <button type="submit" className="btn btn-primary w-full" disabled={ocupado}>{ocupado ? "A guardar…" : "Marcar como publicada"}</button>
    </form>
  );
}

function Legendas({ post, campos, onEscolher }: { post: TPost; campos: Campos; onEscolher: (t: string, x: string | null) => void }) {
  const [pedido, setPedido] = useState("");
  const [legendas, setLegendas] = useState<{ texto: string; x: string | null }[] | null>(null);
  const { ocupado, erro, fazer } = useAccao();
  const pedir = () => fazer(async () => {
    const r = await api.iaLegendas({ marca: post.marca_id, titulo: campos.titulo, legenda: campos.legenda || null, formato: campos.formato, redes: campos.redes, pedido: pedido.trim() || null });
    setLegendas(r.legendas.map((texto, i) => ({ texto, x: r.x?.[i] ?? null })));
  });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">O BOSS AI escreve com o tom e o público que estão na ficha do cliente. Escolha uma e mude o que quiser: nada é enviado sem si.</p>
      <div>
        <label className="field-label" htmlFor="ia-pedido">Algum pedido? (opcional)</label>
        <input id="ia-pedido" className="field" value={pedido} maxLength={300} placeholder="Por exemplo: mais curta, com o preço de 2500 Kz" onChange={(e) => setPedido(e.target.value)} />
      </div>
      <Erro texto={erro} />
      <button type="button" className="btn btn-primary w-full" disabled={ocupado} onClick={pedir}>
        <Sparkles size={16} aria-hidden />{ocupado ? "A escrever…" : legendas ? "Escrever outras" : campos.legenda.trim() ? "Melhorar a minha legenda" : "Escrever legendas"}
      </button>
      {legendas?.map((l, i) => (
        <div key={i} className="rounded-xl border border-line p-3.5">
          <p className="text-[15px] whitespace-pre-wrap">{l.texto}</p>
          {l.x && (
            <div className="mt-3 border-t border-divider pt-3">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Versão para o X</p>
              <p className="mt-1 text-[15px] whitespace-pre-wrap">{l.x}</p>
            </div>
          )}
          <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={() => onEscolher(l.texto, l.x)}>{l.x ? "Usar esta e a do X" : "Usar esta"}</button>
        </div>
      ))}
    </div>
  );
}

const QUEM: Record<string, string> = { cliente: "cliente", sistema: "", agencia: "" };
const ACCAO: Record<string, string> = {
  criado: "criou o post",
  pedido: "enviou ao cliente para aprovar",
  retirado: "trouxe de volta para mudar",
  aprovado: "aprovou",
  alteracao: "pediu uma alteração",
  pronto: "marcou como pronto a publicar",
  reaberto: "reabriu o post",
  publicado: "publicou",
  falhou: "não conseguiu publicar",
  nota: "deixou uma nota",
};

function Historico({ post, aplicar }: { post: TPost; aplicar: (p: TPost) => void }) {
  const [nota, setNota] = useState("");
  const { ocupado, erro, fazer } = useAccao();
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="font-display text-base font-bold">Histórico</h2>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void fazer(async () => { aplicar(await api.postNota(post.id, nota.trim())); setNota(""); }); }}>
        <input aria-label="Escrever uma nota" className="field" value={nota} maxLength={2000} placeholder="Deixar uma nota à equipa" onChange={(e) => setNota(e.target.value)} />
        <button type="submit" className="btn btn-ghost shrink-0" disabled={ocupado || !nota.trim()}>Anotar</button>
      </form>
      <Erro texto={erro} />
      <ol className="mt-3 space-y-3">
        {post.historico.map((h, i) => (
          <li key={i} className="text-sm">
            <p>
              <strong>{h.quem ?? "BOSS"}</strong> {ACCAO[h.tipo] ?? ""}
              {QUEM[h.quem_tipo] ? <span className="ml-1.5 rounded bg-divider px-1.5 py-0.5 text-[11px] font-semibold text-muted">{QUEM[h.quem_tipo]}</span> : null}
              <span className="text-muted"> · {haQuanto(h.quando)}</span>
            </p>
            {h.texto && <p className="mt-0.5 whitespace-pre-wrap text-muted">{h.texto}</p>}
          </li>
        ))}
        {post.historico.length === 0 && <li className="text-sm text-muted">Ainda sem movimentos.</li>}
      </ol>
      {post.criado_por && <p className="mt-3 text-xs text-muted">Criado por {post.criado_por}, {quando(post.criado_em)}{post.origem && post.origem !== "app" ? ` · ${post.origem === "mcp" ? "por assistente (MCP)" : post.origem}` : ""}.</p>}
    </section>
  );
}

/** O post como o cliente o vai ver no link de aprovação, com o que está agora no ecrã (mesmo antes de guardar). */
function ComoOClienteVe({ post, campos, agencia }: { post: TPost; campos: Campos; agencia: string | null }) {
  const visto: PostCliente = {
    id: post.id,
    legenda: campos.legenda.trim() || null,
    legendas_rede: Object.fromEntries(REDES.filter((r) => campos.redes.includes(r) && temVersao(campos, r)).map((r) => [r, legendaPara(campos, r)])),
    formato: campos.formato,
    redes: campos.redes,
    data: post.data,
    estado: "aprovacao",
    alteracao: null,
    pedido_em: null,
    aprovado_em: null,
    aprovado_por: null,
    publicado_em: null,
    ficheiros: post.lista_ficheiros.map((f) => ({ caminho: f.caminho, tipo: f.tipo, largura: f.largura, altura: f.altura, url: f.url ?? null })),
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Logo marca={post.marca} lado={40} />
        <div className="min-w-0">
          <p className="truncate font-bold">{post.marca?.nome ?? "Cliente"}</p>
          {agencia && <p className="truncate text-sm text-muted">Enviado por {agencia}</p>}
        </div>
      </div>
      <Cartao post={visto} />
      <p className="hint">O cliente vê também os botões «Aprovar» e «Pedir alteração». O título e as notas da agência não lhe aparecem.</p>
    </div>
  );
}
