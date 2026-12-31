"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CheckCheck, ChevronLeft, ChevronRight, MessageSquare } from "lucide-react";
import { ErroDeRede, cliente, mensagem } from "@/lib/api";
import { enderecoFicheiro } from "@/lib/config";
import { FORMATO, REDE, diaDe, jaPassou, quando } from "@/lib/formato";
import { NOME_DA_REDE, REDES, legendaPara, temVersao } from "@/lib/limites";
import type { Aprovacao, PostCliente } from "@/lib/tipos";
import { Folha } from "@/components/Folha";
import { Erro, Logo } from "@/components/comum";
import { BotaoTema } from "@/components/Tema";

const GUARDA_NOME = "boss-social-nome";

/** A página do cliente: abre com o link, sem conta nem senha. Vê os posts, aprova ou pede alterações. */
export function Aprovar() {
  const [codigo, setCodigo] = useState<string | null>(null);
  const [dados, setDados] = useState<Aprovacao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [deRede, setDeRede] = useState(false);
  const [nome, setNome] = useState("");
  const [tudo, setTudo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erroAccao, setErroAccao] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const c = new URLSearchParams(window.location.search).get("c");
    if (!c) return setErro("Este link não é válido. Peça um novo à sua agência.");
    setCodigo(c);
    try {
      setDados(await cliente.aprovacao(c));
      setErro(null);
    } catch (err) {
      setDeRede(err instanceof ErroDeRede);
      setErro(mensagem(err));
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      try { setNome(localStorage.getItem(GUARDA_NOME) ?? ""); } catch { /* sem armazenamento */ }
      void carregar();
    }, 0);
    return () => clearTimeout(t);
  }, [carregar]);
  const guardaNome = (v: string) => {
    setNome(v);
    try { localStorage.setItem(GUARDA_NOME, v); } catch { /* sem armazenamento */ }
  };

  if (erro && !dados) {
    return (
      <>
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
            <p className="font-display text-base font-bold">BOSS Social</p>
            <BotaoTema />
          </div>
        </header>
        <main className="flex min-h-[70vh] items-center justify-center px-4">
          <div className="card w-full max-w-sm p-6 text-center" role="alert">
            <h1 className="h-title">{deRede ? "Não foi possível abrir" : "Este link já não funciona"}</h1>
            <p className="mt-2 text-[15px] text-muted">{deRede ? erro : "O link pode ter sido trocado ou estar incompleto. Peça um novo à sua agência: é ela que lho envia."}</p>
            {deRede && <button type="button" className="btn btn-primary mt-5 w-full" onClick={carregar}>Tentar de novo</button>}
          </div>
        </main>
      </>
    );
  }
  if (!dados || !codigo) return <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted" role="status">A carregar…</div>;

  const espera = dados.para_aprovar;
  const decidir = async (f: () => Promise<Aprovacao>) => {
    setOcupado(true);
    setErroAccao(null);
    try {
      setDados(await f());
      return true;
    } catch (err) {
      setErroAccao(mensagem(err));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Logo marca={dados.marca} lado={44} />
            <div className="min-w-0">
              <p className="truncate font-display text-base leading-tight font-bold">{dados.marca.nome}</p>
              {dados.agencia && <p className="truncate text-xs text-muted">Posts preparados por {dados.agencia}</p>}
            </div>
          </div>
          <BotaoTema />
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-5">
        {!dados.pode_decidir && (
          <p className="rounded-xl bg-divider px-4 py-3 text-sm text-muted" role="status">De momento só pode ver os posts. Para aprovar ou pedir alterações, fale com a sua agência.</p>
        )}

        <section className="space-y-3">
          <div>
            <h1 className="h-title">{espera.length === 0 ? "Está tudo visto" : espera.length === 1 ? "1 post para aprovar" : `${espera.length} posts para aprovar`}</h1>
            <p className="mt-1 text-[15px] text-muted">
              {espera.length === 0
                ? "Não há posts à sua espera. Quando houver, aparecem neste mesmo link."
                : "Veja cada post e aprove, ou diga o que quer mudar. Só é publicado depois de o aprovar."}
            </p>
          </div>

          {dados.pode_decidir && espera.length > 0 && (
            <div>
              <label className="field-label" htmlFor="a-nome">O seu nome (opcional)</label>
              <input id="a-nome" className="field" value={nome} maxLength={120} autoComplete="name" placeholder="Para a agência saber quem aprovou" onChange={(e) => guardaNome(e.target.value)} />
            </div>
          )}

          <Erro texto={erroAccao} />

          {espera.map((p, i) => (
            <Cartao key={p.id} post={p} numero={espera.length > 1 ? i + 1 : null} total={espera.length} podeDecidir={dados.pode_decidir} ocupado={ocupado}
              onAprovar={() => decidir(() => cliente.decidir(codigo, p.id, "aprovar", null, nome.trim() || null))}
              onAlterar={(texto) => decidir(() => cliente.decidir(codigo, p.id, "alterar", texto, nome.trim() || null))} />
          ))}

          {dados.pode_decidir && espera.length > 1 && (
            <button type="button" className="btn btn-strong w-full" disabled={ocupado} onClick={() => setTudo(true)}>
              <CheckCheck size={17} aria-hidden />Aprovar os {espera.length} posts
            </button>
          )}
        </section>

        {dados.em_alteracao.length > 0 && (
          <section className="space-y-3">
            <div>
              <h2 className="font-display text-base font-bold">Pediu alterações</h2>
              <p className="text-sm text-muted">A agência está a tratar. Quando estiverem prontos, voltam a aparecer aqui em cima para aprovar.</p>
            </div>
            {dados.em_alteracao.map((p) => <Cartao key={p.id} post={p} />)}
          </section>
        )}

        {dados.aprovados.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-base font-bold">Já aprovados</h2>
            {dados.aprovados.map((p) => <Cartao key={p.id} post={p} />)}
          </section>
        )}
      </main>

      <footer className="px-4 pt-2 pb-6 text-center text-xs text-muted">Feito com BOSS Social</footer>

      <Folha aberta={tudo} titulo={`Aprovar os ${espera.length} posts?`} onFechar={() => setTudo(false)}>
        <p className="text-[15px] text-muted">Ficam todos prontos para publicar nas datas indicadas. Se quiser mudar algum, feche e peça a alteração nesse post.</p>
        {/* Se falhar, a folha fica aberta e o erro vê-se aqui (por trás da folha não se via). */}
        <div className="mt-3"><Erro texto={erroAccao} /></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn btn-primary" disabled={ocupado} onClick={async () => { if (await decidir(() => cliente.aprovarTudo(codigo, nome.trim() || null))) setTudo(false); }}>
            {ocupado ? "A aprovar…" : "Aprovar todos"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setTudo(false)}>Cancelar</button>
        </div>
      </Folha>
    </>
  );
}

export function Cartao({ post, numero = null, total = 0, podeDecidir = false, ocupado = false, onAprovar, onAlterar }: {
  post: PostCliente;
  numero?: number | null;
  total?: number;
  podeDecidir?: boolean;
  ocupado?: boolean;
  onAprovar?: () => Promise<boolean>;
  onAlterar?: (texto: string) => Promise<boolean>;
}) {
  const [pedir, setPedir] = useState(false);
  const [texto, setTexto] = useState("");
  const espera = post.estado === "aprovacao";
  const estado =
    post.estado === "publicado" ? `Publicado${post.publicado_em ? ` ${quando(post.publicado_em)}` : ""}`
    : post.estado === "pronto" ? `Aprovado${post.aprovado_por ? ` por ${post.aprovado_por}` : ""}${post.aprovado_em ? ` · ${quando(post.aprovado_em)}` : ""}`
    : null;
  return (
    <article className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-3.5 pb-3">
        <p className="text-sm font-semibold">
          {numero ? `Post ${numero} de ${total} · ` : ""}{FORMATO[post.formato]}
          <span className="font-normal text-muted"> · {post.redes.map((r) => REDE[r]).join(", ") || "Sem redes"}</span>
        </p>
        {post.estado !== "publicado" && <p className="text-sm text-muted">{post.data ? (jaPassou(post.data) ? (post.estado === "aprovacao" ? "Sai logo que aprovar" : `Marcado para ${quando(post.data)}`) : `Sai ${quando(post.data)}`) : "Sem data marcada"}</p>}
      </div>

      <Ficheiros post={post} />

      <div className="space-y-3 p-4">
        {post.legenda
          ? <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{post.legenda}</p>
          : <p className="text-sm text-muted">Este post não tem legenda.</p>}

        {/* A versão curta das redes que a têm (o X aceita 280 caracteres): o cliente aprova tudo de uma vez. */}
        {REDES.filter((r) => post.redes.includes(r) && temVersao(post, r)).map((r) => (
          <div key={r} className="rounded-xl bg-divider px-3.5 py-3">
            <p className="text-sm font-semibold text-muted">No {NOME_DA_REDE[r]} sai assim:</p>
            <p className="mt-1 text-[15px] leading-relaxed whitespace-pre-wrap">{legendaPara(post, r)}</p>
          </div>
        ))}

        {post.alteracao && (
          <div className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-text">
            <p className="font-semibold">O que pediu para mudar{post.pedido_em ? ` (${diaDe(post.pedido_em).split("-").reverse().slice(0, 2).join("/")})` : ""}</p>
            <p className="mt-0.5 whitespace-pre-wrap">{post.alteracao}</p>
          </div>
        )}

        {estado && <p className={`pill ${post.estado === "publicado" ? "bg-strong text-on-strong" : "bg-success-soft text-success"}`}>{estado}</p>}

        {espera && podeDecidir && onAprovar && onAlterar && (
          pedir ? (
            <form className="space-y-2.5" onSubmit={async (e) => { e.preventDefault(); if (await onAlterar(texto.trim())) { setPedir(false); setTexto(""); } }}>
              <label className="field-label" htmlFor={`alt-${post.id}`}>O que quer mudar neste post?</label>
              <textarea id={`alt-${post.id}`} className="field min-h-24" value={texto} maxLength={2000} required autoFocus placeholder="Por exemplo: trocar a segunda fotografia e tirar o preço da legenda." onChange={(e) => setTexto(e.target.value)} />
              <div className="grid gap-2 sm:grid-cols-2">
                <button type="submit" className="btn btn-primary" disabled={ocupado || texto.trim().length < 3}>{ocupado ? "A enviar…" : "Enviar pedido"}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setPedir(false)}>Cancelar</button>
              </div>
            </form>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" className="btn btn-primary" disabled={ocupado} onClick={() => void onAprovar()}><Check size={17} aria-hidden />Aprovar</button>
              <button type="button" className="btn btn-ghost" disabled={ocupado} onClick={() => setPedir(true)}><MessageSquare size={16} aria-hidden />Pedir alteração</button>
            </div>
          )
        )}
      </div>
    </article>
  );
}

/** As imagens e os vídeos do post: um só ocupa a largura; vários passam-se com o dedo, como um carrossel. */
function Ficheiros({ post }: { post: PostCliente }) {
  const [actual, setActual] = useState(0);
  const faixa = useRef<HTMLDivElement>(null);
  const f = post.ficheiros;
  if (f.length === 0) return null;
  const um = (x: PostCliente["ficheiros"][number], i: number) => {
    const url = enderecoFicheiro(x);
    const proporcao = x.largura && x.altura ? `${x.largura} / ${x.altura}` : x.tipo === "video" ? "9 / 16" : "1 / 1";
    return (
      <div key={x.caminho} className="flex w-full shrink-0 snap-center items-center justify-center bg-divider">
        {x.tipo === "video"
          ? <video src={`${url}#t=0.1`} controls playsInline preload="metadata" className="max-h-[70vh] w-full" style={{ aspectRatio: proporcao }} aria-label={`Vídeo ${i + 1} de ${f.length}`} />
          // eslint-disable-next-line @next/next/no-img-element
          : <img src={url} alt={`Imagem ${i + 1} de ${f.length}`} loading={i === 0 ? "eager" : "lazy"} className="max-h-[70vh] w-full object-contain" style={{ aspectRatio: proporcao }} />}
      </div>
    );
  };
  if (f.length === 1) return um(f[0], 0);
  const ir = (i: number) => {
    const el = faixa.current;
    if (el) el.scrollTo({ left: Math.max(0, Math.min(f.length - 1, i)) * el.clientWidth, behavior: "smooth" });
  };
  const seta = "absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white disabled:hidden";
  return (
    <div>
      <div className="relative">
        <div ref={faixa} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]" tabIndex={0} aria-label={`${f.length} imagens ou vídeos: deslize para ver todos`}
          onScroll={(e) => setActual(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
          {f.map(um)}
        </div>
        <button type="button" className={`${seta} left-2`} disabled={actual === 0} onClick={() => ir(actual - 1)} aria-label="Ver o anterior"><ChevronLeft size={22} aria-hidden /></button>
        <button type="button" className={`${seta} right-2`} disabled={actual >= f.length - 1} onClick={() => ir(actual + 1)} aria-label="Ver o seguinte"><ChevronRight size={22} aria-hidden /></button>
      </div>
      <div className="flex items-center justify-center gap-1.5 pt-2.5" aria-hidden>
        {f.map((x, i) => <span key={x.caminho} className={`h-2 rounded-full transition-all ${i === actual ? "w-5 bg-accent" : "w-2 bg-line"}`} />)}
      </div>
      <p className="pt-1.5 text-center text-xs font-semibold text-muted" aria-live="polite">{Math.min(actual + 1, f.length)} de {f.length} · deslize ou use as setas para ver todos</p>
    </div>
  );
}
