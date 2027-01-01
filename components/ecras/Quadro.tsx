"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, CheckCheck, ChevronLeft, ChevronRight, Hand, Hourglass, Lightbulb, Pencil, Plus, Search, Send, UserRound, MessageSquareWarning, X, type LucideIcon } from "lucide-react";
import { api, mensagem } from "@/lib/api";
import { COLUNAS, ESTADO, MESES, REDE, diaCurto, diaDe, doCampoData, hojeEmLuanda, paraCampoData, somaDias } from "@/lib/formato";
import { jaSaiu, porPublicarAMao, saiuEm } from "@/lib/estadoRedes";
import type { Estado, Eu, LinkAprovacao, Marca, PostResumo, PublicacaoCurta } from "@/lib/tipos";
import { CartaoPost } from "@/components/CartaoPost";
import { EnviarAoCliente } from "@/components/EnviarAoCliente";
import { Folha } from "@/components/Folha";
import { Erro, ErroDeCarga, useCarga } from "@/components/comum";
import { Carregar, Moldura } from "@/components/Moldura";
import { NovoPost } from "@/components/NovoPost";
import { PartilharLink } from "@/components/PartilharLink";

export function Quadro() {
  return <Moldura>{(eu) => <Conteudo eu={eu} />}</Moldura>;
}

/** Texto sem acentos e em minúsculas, para a pesquisa achar «promocao» em «Promoção». */
const simples = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Para onde um post pode ir a partir de cada estado, arrastando ou com o botão do cartão (o mesmo que a base deixa).
 * «À espera do cliente» só passa a pronto pelo cliente, ou por um gestor no ecrã do post (com a nota de como aprovou).
 */
function podeIr(de: Estado, para: Estado, clienteAprova: boolean, refazer = false): boolean {
  // Com alterações pedidas pela agência por fazer, não vai ao cliente nem fica pronto: primeiro «Já fiz as alterações».
  if (refazer && (para === "aprovacao" || para === "pronto")) return false;
  if (de === "ideia") return para === "preparar";
  if (de === "preparar") return para === "ideia" || para === (clienteAprova ? "aprovacao" : "pronto");
  if (de === "aprovacao") return para === "preparar";
  if (de === "pronto") return para === "preparar";
  return false;
}

/** Tem alterações pedidas pela agência por fazer. */
const paraRefazer = (p: PostResumo) => !!p.alteracao && p.alteracao_de === "agencia";

/** Uma frase curta presa ao fundo do ecrã, que desaparece sozinha. */
function Aviso({ texto, perigo, accao, onFechar }: { texto: string; perigo: boolean; accao?: { rotulo: string; fazer: () => void }; onFechar: () => void }) {
  useEffect(() => {
    const t = setTimeout(onFechar, accao ? 9000 : 5000);
    return () => clearTimeout(t);
  }, [texto, accao, onFechar]);
  return (
    <div className="fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 sm:bottom-6" role={perigo ? "alert" : "status"}>
      <div className={`flex max-w-md items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-lg ${perigo ? "bg-danger text-white" : "bg-strong text-on-strong"}`}>
        <span>{texto}</span>
        {accao && <button type="button" className="shrink-0 underline underline-offset-2" onClick={accao.fazer}>{accao.rotulo}</button>}
        <button type="button" aria-label="Fechar o aviso" className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-80 hover:opacity-100" onClick={onFechar}><X size={15} aria-hidden /></button>
      </div>
    </div>
  );
}

const VAZIO: Record<Estado, string> = {
  ideia: "Sem ideias guardadas.",
  preparar: "Nada a preparar.",
  aprovacao: "Nenhum post à espera do cliente.",
  pronto: "Nenhum post pronto a publicar.",
  publicado: "Ainda nada publicado nos últimos 30 dias.",
};

function Conteudo({ eu }: { eu: Eu }) {
  const [vista, setVista] = useState<"quadro" | "calendario">("quadro");
  const [coluna, setColuna] = useState<Estado>("preparar");
  const [marca, setMarca] = useState("");
  const [novo, setNovo] = useState<{ data: string | null } | null>(null);
  // O mês em que o calendário abre (por exemplo, depois de guardar o plano do mês seguinte).
  const [mesInicial, setMesInicial] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = q.get("c") as Estado | null;
    const m = q.get("m");
    const v = q.get("v");
    const mes = q.get("mes");
    setTimeout(() => {
      if (c && c in ESTADO) setColuna(c);
      if (m) setMarca(m);
      if (v === "calendario") setVista("calendario");
      if (mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) setMesInicial(mes);
    }, 0);
  }, []);
  const { dados: marcas } = useCarga(() => api.marcas(), []);
  const [procura, setProcura] = useState("");
  const [meus, setMeus] = useState(false);
  const [refazer, setRefazer] = useState(false);
  const filtro = useMemo(() => {
    const q = simples(procura.trim());
    if (!q && !meus && !refazer) return null;
    return (p: PostResumo) =>
      (!meus || p.responsavel?.id === eu.user_id) &&
      (!refazer || (!!p.alteracao && (p.estado === "ideia" || p.estado === "preparar"))) &&
      (!q || simples(`${p.titulo} ${p.legenda ?? ""} ${p.marca?.nome ?? ""}`).includes(q));
  }, [procura, meus, refazer, eu.user_id]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="h-title">Posts</h1>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setNovo({ data: null })}><Plus size={16} aria-hidden />Novo post</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Vista" className="grid grid-cols-2 gap-1 rounded-xl bg-divider p-1">
          {([["quadro", "Quadro"], ["calendario", "Calendário"]] as const).map(([v, nome]) => (
            <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)}
              className={`min-h-11 rounded-lg px-3.5 text-sm font-semibold sm:min-h-9 ${vista === v ? "bg-surface text-ink shadow-sm" : "text-muted"}`}>{nome}</button>
          ))}
        </div>
        {marcas && marcas.length > 1 && (
          <select aria-label="Cliente" className="field min-h-11 w-auto max-w-[60vw] py-1.5 text-sm" value={marca} onChange={(e) => setMarca(e.target.value)}>
            <option value="">Todos os clientes</option>
            {marcas.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        )}
        <button type="button" aria-pressed={meus} onClick={() => setMeus(!meus)}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold sm:min-h-9 ${meus ? "border-accent bg-accent-soft text-accent-text" : "border-line bg-surface text-muted hover:text-ink"}`}>
          <UserRound size={15} aria-hidden />Os meus posts
        </button>
        <button type="button" aria-pressed={refazer} onClick={() => setRefazer(!refazer)}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold sm:min-h-9 ${refazer ? "border-accent bg-accent-soft text-accent-text" : "border-line bg-surface text-muted hover:text-ink"}`}>
          <MessageSquareWarning size={15} aria-hidden />Para refazer
        </button>
        <label className="relative w-full sm:ml-auto sm:w-64">
          <span className="sr-only">Procurar posts</span>
          <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input type="search" className="field min-h-11 py-1.5 pl-9 text-sm sm:min-h-9" placeholder="Procurar posts ou clientes" value={procura} onChange={(e) => setProcura(e.target.value)} />
        </label>
      </div>
      {vista === "quadro"
        ? <Colunas eu={eu} marca={marca} marcas={marcas ?? []} cliente={marcas?.find((x) => x.id === marca) ?? (marcas?.length === 1 ? marcas[0] : null)} coluna={coluna} onColuna={setColuna} filtro={filtro} />
        : <Calendario key={mesInicial ?? "hoje"} marca={marca} mesInicial={mesInicial} onNovo={(data) => setNovo({ data })} filtro={filtro} />}
      <NovoPost aberta={!!novo} onFechar={() => setNovo(null)} marca={marca || null} data={novo?.data ?? null} />
    </div>
  );
}

function Colunas({ eu, marca, marcas, cliente, coluna, onColuna, filtro }: {
  eu: Eu;
  marca: string;
  marcas: Marca[];
  /** O cliente escolhido no filtro, ou o único que a agência tem (nulo com «Todos os clientes»). */
  cliente: Marca | null;
  coluna: Estado;
  onColuna: (c: Estado) => void;
  filtro: ((p: PostResumo) => boolean) | null;
}) {
  const { dados, erro, recarregar, setDados } = useCarga(() => api.posts({ marca: marca || null }), [marca]);
  const por = useMemo(() => {
    const m: Record<Estado, PostResumo[]> = { ideia: [], preparar: [], aprovacao: [], pronto: [], publicado: [] };
    // O post que já saiu e não tem nenhuma rede automática por enviar vai para «Publicado», mesmo que na base continue
    // «pronto» (com uma rede que falhou ou uma rede à mão por fazer): o cartão mostra o que falta.
    for (const p of dados ?? []) if (!filtro || filtro(p)) m[jaSaiu(p) ? "publicado" : p.estado].push(p);
    m.publicado.sort((a, b) => saiuEm(b).localeCompare(saiuEm(a)));
    return m;
  }, [dados, filtro]);
  const [arrasto, setArrasto] = useState<PostResumo | null>(null);
  const [sobre, setSobre] = useState<Estado | null>(null);
  const [aMover, setAMover] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; perigo: boolean; accao?: { rotulo: string; fazer: () => void } } | null>(null);
  const [link, setLink] = useState<{ link: LinkAprovacao; marca: string } | null>(null);
  const [feita, setFeita] = useState<PublicacaoCurta | null>(null);
  const fecharAviso = useCallback(() => setAviso(null), []);
  const suspenso = eu.modulo !== "activo";
  const aprova = (p: PostResumo) => marcas.find((x) => x.id === p.marca_id)?.aprovacao ?? true;

  const verLink = async (p: PostResumo) => {
    try {
      setLink({ link: await api.marcaLink(p.marca_id), marca: p.marca?.nome ?? "a marca" });
      setAviso(null);
    } catch (err) {
      setAviso({ texto: mensagem(err), perigo: true });
    }
  };
  const mover = async (p: PostResumo, para: Estado) => {
    if (aMover) return;
    setAMover(p.id);
    // Muda já no ecrã; se a base recusar, volta atrás e diz porquê.
    setDados((d) => d && d.map((x) => (x.id === p.id ? { ...x, estado: para } : x)));
    try {
      const novo = await api.postMover(p.id, para);
      setDados((d) => d && d.map((x) => (x.id === p.id ? novo : x)));
      if (para === "aprovacao") setAviso({ texto: "Está à espera do cliente. Falta enviar-lhe o link.", perigo: false, accao: { rotulo: "Enviar o link", fazer: () => void verLink(novo) } });
      else setAviso({ texto: `Passou para «${ESTADO[para]}».`, perigo: false });
    } catch (err) {
      setDados((d) => d && d.map((x) => (x.id === p.id ? p : x)));
      setAviso({ texto: mensagem(err), perigo: true });
    } finally {
      setAMover(null);
    }
  };
  /** O botão do passo seguinte, no fundo do cartão: para avançar sem abrir o post. */
  const passo = (p: PostResumo) => {
    if (suspenso) return null;
    // Pronto (ou já publicado em parte) com redes à mão por fazer: marcar cada uma sem abrir o post.
    const aMao = p.estado === "pronto" ? porPublicarAMao(p) : [];
    if (aMao.length) return (
      <div className="grid gap-2">
        {aMao.map((y) => (
          <button key={y.id} type="button" className="btn btn-ghost btn-sm w-full" onClick={() => setFeita(y)}>
            <Hand size={15} aria-hidden className="shrink-0" />Já publiquei no {REDE[y.rede]}
          </button>
        ))}
      </div>
    );
    const ir = p.estado === "ideia" ? { para: "preparar" as Estado, rotulo: "Começar a preparar", Icone: ArrowRight }
      : p.estado === "preparar" && paraRefazer(p) ? null
      : p.estado === "preparar" ? (aprova(p) ? { para: "aprovacao" as Estado, rotulo: "Enviar ao cliente", Icone: Send } : { para: "pronto" as Estado, rotulo: "Marcar como pronto", Icone: Check })
      : null;
    if (!ir) return null;
    return (
      <button type="button" className="btn btn-ghost btn-sm w-full" disabled={aMover === p.id} onClick={() => void mover(p, ir.para)}>
        <ir.Icone size={15} aria-hidden />{aMover === p.id ? "A mudar…" : ir.rotulo}
      </button>
    );
  };

  if (erro && !dados) return <ErroDeCarga erro={erro} onTentar={recarregar} />;
  if (!dados) return <Carregar />;
  const publicados = coluna === "publicado";
  const cartao = (p: PostResumo, comArrastar: boolean) => (
    <CartaoPost key={p.id} post={p} comMarca={!marca} accao={passo(p)} aArrastar={arrasto?.id === p.id}
      arrastar={comArrastar && !suspenso ? {
        onDragStart: (e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", p.id); setArrasto(p); },
        onDragEnd: () => { setArrasto(null); setSobre(null); },
      } : undefined} />
  );
  const vazio = (c: Estado) => <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-sm text-muted">{filtro ? "Nenhum post com esta procura." : VAZIO[c]}</p>;
  const lista = (c: Estado, comArrastar = false) => (
    por[c].length ? <div className="space-y-2.5">{por[c].map((p) => cartao(p, comArrastar))}</div> : vazio(c)
  );
  return (
    <>
      {/* Com um só cliente não há filtro para escolher: o «Enviar ao cliente» aparece na mesma, com os posts dele. */}
      {cliente && <EnviarAoCliente marca={cliente} posts={dados.filter((p) => p.marca_id === cliente.id)} onFeito={recarregar} />}
      {/* No telemóvel vê-se uma coluna de cada vez; no computador, as quatro lado a lado. */}
      <div role="tablist" aria-label="Estado" className="flex gap-1.5 overflow-x-auto pb-1">
        <button type="button" role="tab" aria-selected={!publicados} onClick={() => onColuna("preparar")} className={`tab hidden lg:inline-flex ${!publicados ? "tab-on" : ""}`}>Em curso</button>
        {[...COLUNAS, "publicado" as Estado].map((c) => {
          const emCurso = c !== "publicado";
          const activo = coluna === c;
          return (
            <button key={c} type="button" role="tab" aria-selected={activo} onClick={() => onColuna(c)}
              className={`tab ${activo ? "tab-on" : ""} ${emCurso ? "lg:hidden" : ""}`}>
              {ESTADO[c]} <span className="ml-1.5 tabular-nums opacity-70">{por[c].length}</span>
            </button>
          );
        })}
      </div>
      {publicados ? (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{por.publicado.length ? por.publicado.map((p) => <CartaoPost key={p.id} post={p} comMarca={!marca} accao={passo(p)} />) : <p className="text-sm text-muted">{filtro ? "Nenhum post com esta procura." : VAZIO.publicado}</p>}</div>
      ) : (
        <>
          <div className="lg:hidden">{lista(coluna)}</div>
          <div className="hidden gap-3 lg:grid lg:grid-cols-4">
            {COLUNAS.map((c) => {
              const pode = !!arrasto && arrasto.estado !== c && podeIr(arrasto.estado, c, aprova(arrasto), paraRefazer(arrasto));
              return (
                <section key={c} aria-label={ESTADO[c]}
                  onDragOver={(e) => { if (!pode) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; setSobre(c); }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSobre(null); }}
                  onDrop={(e) => { if (!pode || !arrasto) return; e.preventDefault(); const p = arrasto; setArrasto(null); setSobre(null); void mover(p, c); }}
                  className={`min-w-0 rounded-2xl p-2.5 transition ${sobre === c && pode ? "bg-accent-soft ring-2 ring-accent" : pode ? "bg-divider/60 ring-1 ring-accent/40" : "bg-divider/60"} ${arrasto && !pode && arrasto.estado !== c ? "opacity-50" : ""}`}>
                  <h2 className="mb-2.5 flex items-center justify-between px-1 font-display text-sm font-bold">
                    {ESTADO[c]} <span className="tabular-nums text-muted">{por[c].length}</span>
                  </h2>
                  {lista(c, true)}
                  {pode && <p className="mt-2.5 rounded-xl border-2 border-dashed border-accent/60 px-3 py-3 text-center text-xs font-semibold text-accent-text">Largue aqui para passar a «{ESTADO[c]}»</p>}
                </section>
              );
            })}
          </div>
          {!suspenso && <p className="hint hidden lg:block">Arraste um post para outra coluna para mudar o estado.</p>}
        </>
      )}
      {aviso && <Aviso texto={aviso.texto} perigo={aviso.perigo} accao={aviso.accao} onFechar={fecharAviso} />}
      <Folha aberta={!!link} titulo="Enviar ao cliente" onFechar={() => setLink(null)}>
        {link && <PartilharLink link={link.link} marca={link.marca} />}
      </Folha>
      <Folha aberta={!!feita} titulo={feita ? `Publicado no ${REDE[feita.rede]}` : ""} onFechar={() => setFeita(null)}>
        {feita && <MarcarFeita publicacao={feita} onFeito={(novo) => {
          setDados((d) => d && d.map((x) => (x.id === novo.id ? novo : x)));
          setFeita(null);
          setAviso({ texto: `Marcado como publicado no ${REDE[feita.rede]}.`, perigo: false });
        }} />}
      </Folha>
    </>
  );
}

/**
 * «Já publiquei no …» a partir do cartão: a mesma função do ecrã do post (`publicacao_feita`), com o link opcional.
 * Quando é a última rede por fazer, a base passa o post a «Publicado».
 */
function MarcarFeita({ publicacao, onFeito }: { publicacao: PublicacaoCurta; onFeito: (p: PostResumo) => void }) {
  const [link, setLink] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const enviar = async () => {
    setOcupado(true);
    setErro(null);
    try {
      onFeito(await api.publicacaoFeita(publicacao.id, link.trim() || null));
    } catch (err) {
      setErro(mensagem(err));
    } finally {
      setOcupado(false);
    }
  };
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
      <div>
        <label className="field-label" htmlFor="q-link">Link da publicação (opcional)</label>
        <input id="q-link" className="field" type="url" inputMode="url" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
        <p className="hint">Fica guardado no post e o cliente pode abri-lo no link dele.</p>
      </div>
      <Erro texto={erro} />
      <button type="submit" className="btn btn-primary w-full" disabled={ocupado}>{ocupado ? "A guardar…" : "Marcar como publicada"}</button>
    </form>
  );
}

// No calendário o estado lê-se pelo ícone e pelo contorno, não só pela cor.
const COR: Record<Estado, string> = {
  ideia: "border border-dashed border-muted/60 bg-surface text-muted",
  preparar: "border border-line bg-divider text-ink",
  aprovacao: "border border-accent/50 bg-accent-soft text-accent-text",
  pronto: "border border-success/50 bg-success-soft text-success",
  publicado: "border border-strong bg-strong text-on-strong",
};
const ICONE: Record<Estado, LucideIcon> = { ideia: Lightbulb, preparar: Pencil, aprovacao: Hourglass, pronto: Check, publicado: CheckCheck };

function Calendario({ marca, mesInicial, onNovo, filtro }: { marca: string; mesInicial: string | null; onNovo: (data: string) => void; filtro: ((p: PostResumo) => boolean) | null }) {
  const hoje = hojeEmLuanda();
  const [mes, setMes] = useState(mesInicial ?? hoje.slice(0, 7));
  const [ano, m] = mes.split("-").map(Number);
  const primeiro = `${mes}-01`;
  const dias = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  const ultimo = `${mes}-${String(dias).padStart(2, "0")}`;
  const { dados, erro, recarregar, setDados } = useCarga(() => api.posts({ marca: marca || null, de: primeiro, ate: ultimo }), [marca, mes]);
  const [arrasto, setArrasto] = useState<PostResumo | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; perigo: boolean } | null>(null);
  const fecharAviso = useCallback(() => setAviso(null), []);
  /** Muda o post para outro dia, à mesma hora (de Luanda). */
  const levar = async (p: PostResumo, dia: string) => {
    if (!p.data || diaDe(p.data) === dia) return;
    const data = doCampoData(`${dia}T${paraCampoData(p.data).slice(11, 16)}`);
    setDados((d) => d && d.map((x) => (x.id === p.id ? { ...x, data } : x)));
    try {
      const novo = await api.postGuardar({ id: p.id, data });
      setDados((d) => d && d.map((x) => (x.id === p.id ? novo : x)));
      setAviso({ texto: `Passou para ${diaCurto(dia)}.`, perigo: false });
    } catch (err) {
      setDados((d) => d && d.map((x) => (x.id === p.id ? p : x)));
      setAviso({ texto: mensagem(err), perigo: true });
    }
  };
  const mudar = (n: number) => {
    const d = new Date(Date.UTC(ano, m - 1 + n, 1));
    setMes(d.toISOString().slice(0, 7));
  };
  const porDia = useMemo(() => {
    const r = new Map<string, PostResumo[]>();
    for (const p of dados ?? []) if (p.data && (!filtro || filtro(p))) r.set(diaDe(p.data), [...(r.get(diaDe(p.data)) ?? []), p]);
    return r;
  }, [dados, filtro]);
  // A semana começa à segunda-feira.
  const antes = (new Date(`${primeiro}T12:00:00Z`).getUTCDay() + 6) % 7;
  const celulas = Array.from({ length: antes + dias }, (_, i) => (i < antes ? null : somaDias(primeiro, i - antes)));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => mudar(-1)} aria-label="Mês anterior"><ChevronLeft size={18} aria-hidden /></button>
        <h2 className="font-display text-base font-bold">{MESES[m - 1]} de {ano}</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => mudar(1)} aria-label="Mês seguinte"><ChevronRight size={18} aria-hidden /></button>
      </div>
      {erro && !dados ? <ErroDeCarga erro={erro} onTentar={recarregar} /> : !dados ? <Carregar /> : (
        <>
          {/* Telemóvel: o mês em pequeno, para criar um post num dia, e depois os dias com posts, em lista. */}
          <div className="md:hidden">
            <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[11px] font-semibold text-muted" aria-hidden>
              {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <span key={d}>{d}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {celulas.map((dia, i) => {
                if (!dia) return <span key={`v${i}`} />;
                const n = porDia.get(dia)?.length ?? 0;
                return (
                  <button key={dia} type="button" disabled={dia < hoje} onClick={() => onNovo(`${dia}T11:00:00.000Z`)}
                    aria-label={`Novo post a ${diaCurto(dia)}${n ? ` (já tem ${n})` : ""}`}
                    className={`relative flex h-11 items-center justify-center rounded-lg text-sm font-semibold tabular-nums disabled:text-muted/60 ${dia === hoje ? "bg-accent text-on-accent" : dia > hoje ? "border border-line bg-surface" : ""}`}>
                    {Number(dia.slice(8))}
                    {n > 0 && <span aria-hidden className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-current" />}
                  </button>
                );
              })}
            </div>
            <p className="hint">Toque num dia para criar um post nesse dia. O ponto marca os dias que já têm posts.</p>
          </div>
          <div className="space-y-3 md:hidden">
            {[...porDia.keys()].sort().map((dia) => (
              <section key={dia} className="space-y-2">
                <h3 className={`text-sm font-bold ${dia === hoje ? "text-accent-text" : ""}`}>{dia === hoje ? "Hoje · " : ""}{diaCurto(dia)}</h3>
                {porDia.get(dia)!.map((p) => <CartaoPost key={p.id} post={p} comEstado comMarca={!marca} />)}
              </section>
            ))}
            {porDia.size === 0 && <p className="card p-5 text-center text-[15px] text-muted">{filtro ? "Nenhum post com esta procura neste mês." : "Nenhum post com data neste mês."}</p>}
          </div>
          {/* Computador: a grelha do mês. */}
          <div className="hidden md:block">
            <div className="grid grid-cols-7 gap-px text-center text-xs font-semibold text-muted">
              {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <div key={d} className="pb-1.5">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-line bg-line">
              {celulas.map((dia, i) => {
                const pode = !!arrasto && !!dia && dia >= hoje && !!arrasto.data && diaDe(arrasto.data) !== dia;
                return (
                <div key={dia ?? `v${i}`}
                  onDragOver={(e) => { if (!pode) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; setSobre(dia); }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSobre(null); }}
                  onDrop={(e) => { if (!pode || !arrasto || !dia) return; e.preventDefault(); const p = arrasto; setArrasto(null); setSobre(null); void levar(p, dia); }}
                  className={`group min-h-28 p-1.5 transition ${!dia ? "bg-divider/50" : sobre === dia && pode ? "bg-accent-soft ring-2 ring-inset ring-accent" : arrasto && dia < hoje ? "bg-divider/40" : "bg-surface"}`}>
                  {dia && (
                    <>
                      <div className="mb-1 flex items-center justify-between">
                        <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums ${dia === hoje ? "bg-accent text-on-accent" : "text-muted"}`}>{Number(dia.slice(8))}</span>
                        <button type="button" onClick={() => onNovo(`${dia}T11:00:00.000Z`)} aria-label={`Novo post a ${diaCurto(dia)}`}
                          className="rounded-md p-1 text-muted opacity-0 transition group-hover:opacity-100 hover:bg-divider focus-visible:opacity-100"><Plus size={14} aria-hidden /></button>
                      </div>
                      <div className="space-y-1">
                        {(porDia.get(dia) ?? []).map((p) => {
                          const Icone = ICONE[p.estado];
                          const mexe = p.estado !== "publicado";
                          return (
                            <Link key={p.id} href={`/post?p=${p.id}`} title={`${p.marca?.nome ?? ""} · ${ESTADO[p.estado]}${mexe ? " · arraste para outro dia" : ""}`}
                              draggable={mexe}
                              onDragStart={(e) => { if (!mexe) return e.preventDefault(); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", p.id); setArrasto(p); }}
                              onDragEnd={() => { setArrasto(null); setSobre(null); }}
                              className={`flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] leading-tight font-semibold ${COR[p.estado]} ${mexe ? "cursor-grab active:cursor-grabbing" : ""} ${arrasto?.id === p.id ? "opacity-40" : ""}`}>
                              <Icone size={12} className="shrink-0" aria-hidden />
                              <span className="truncate">{p.titulo}</span>
                              <span className="sr-only"> · {ESTADO[p.estado]}</span>
                              <span aria-hidden className="ml-auto h-2 w-2 shrink-0 rounded-full ring-1 ring-surface" style={{ background: p.marca?.cor ?? "currentColor" }} />
                            </Link>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
              {(Object.keys(ESTADO) as Estado[]).map((e) => {
                const Icone = ICONE[e];
                return <span key={e} className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${COR[e]}`}><Icone size={12} aria-hidden />{ESTADO[e]}</span>;
              })}
            </div>
            <p className="hint">O ponto de cor é o cliente. Arraste um post para outro dia para mudar a data (fica à mesma hora). Os posts sem data não aparecem aqui: estão no quadro.</p>
          </div>
        </>
      )}
      {aviso && <Aviso texto={aviso.texto} perigo={aviso.perigo} onFechar={fecharAviso} />}
    </div>
  );
}
