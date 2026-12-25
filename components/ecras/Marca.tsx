"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarRange, Check, FileBarChart, ChevronLeft, Plus, Sparkles, X } from "lucide-react";
import { api, mensagem, type DadosMarca } from "@/lib/api";
import { carregarLogo } from "@/lib/ficheiros";
import { FORMATO, REDE } from "@/lib/formato";
import type { Eu, Formato, Marca as TMarca, Rede } from "@/lib/tipos";
import { CartaoPost } from "@/components/CartaoPost";
import { EnviarAoCliente } from "@/components/EnviarAoCliente";
import { Folha } from "@/components/Folha";
import { Erro, ErroDeCarga, Logo, useAccao, useCarga } from "@/components/comum";
import { Carregar, Moldura } from "@/components/Moldura";
import { FalhaGuardar, SinalGuardar, useGuardarSozinho } from "@/components/GuardarSozinho";
import { NovoPost } from "@/components/NovoPost";
import { PartilharLink } from "@/components/PartilharLink";
import { PlanoDoMes } from "@/components/PlanoDoMes";
import { Resultados } from "@/components/Resultados";
import { EscolherRedes } from "./Marcas";

export function Marca() {
  return <Moldura>{(eu) => <Abrir eu={eu} />}</Moldura>;
}

type Separador = "posts" | "resultados" | "marca" | "aprovacao" | "redes";

function Abrir({ eu }: { eu: Eu }) {
  const [marca, setMarca] = useState<TMarca | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [sep, setSep] = useState<Separador>("posts");
  const [ideias, setIdeias] = useState(false);
  const carregar = useCallback(async () => {
    const q = new URLSearchParams(window.location.search);
    const m = q.get("m");
    if (!m) return setErro("Falta escolher o cliente.");
    try {
      setMarca(await api.marca(m));
      setErro(null);
      if (q.get("novo") === "1") setSep("marca");
      else if (q.get("s") === "resultados") setSep("resultados");
    } catch (err) {
      setErro(mensagem(err));
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(carregar, 0);
    return () => clearTimeout(t);
  }, [carregar]);
  if (erro && !marca) return <ErroDeCarga erro={erro} onTentar={carregar} />;
  if (!marca) return <Carregar />;
  const separadores: [Separador, string][] = [["posts", "Posts"], ["resultados", "Resultados"], ["marca", "Marca"], ["aprovacao", "Aprovação"], ["redes", "Redes"]];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/marcas" className="btn btn-ghost btn-sm"><ChevronLeft size={16} aria-hidden />Clientes</Link>
      <div className="flex items-center gap-3">
        <Logo marca={marca} lado={52} />
        <div className="min-w-0">
          <h1 className="h-title truncate">{marca.nome}</h1>
          <p className="text-sm text-muted">{marca.activo ? (marca.aprovacao ? "O cliente aprova os posts por link" : "Sem aprovação do cliente") : "Arquivado"}</p>
        </div>
      </div>
      <div role="tablist" aria-label="Secções do cliente" className="flex gap-1.5 overflow-x-auto pb-1">
        {separadores.map(([v, nome]) => (
          <button key={v} type="button" role="tab" aria-selected={sep === v} onClick={() => setSep(v)} className={`tab ${sep === v ? "tab-on" : ""}`}>{nome}</button>
        ))}
      </div>
      {sep === "posts" && <Posts marca={marca} />}
      {sep === "resultados" && <Resultados marca={marca} onRedes={() => setSep("redes")} onIdeias={() => setIdeias(true)} />}
      <Folha aberta={ideias} titulo="Ideias com o BOSS AI" onFechar={() => setIdeias(false)}>
        {ideias && <Ideias marca={marca} />}
      </Folha>
      {sep === "marca" && <Ficha key={marca.id} eu={eu} marca={marca} onGuardada={setMarca} />}
      {sep === "aprovacao" && <Aprovacao eu={eu} marca={marca} />}
      {sep === "redes" && <RedesDaMarca eu={eu} marca={marca} />}
    </div>
  );
}

function Posts({ marca }: { marca: TMarca }) {
  const { dados, erro, recarregar } = useCarga(() => api.posts({ marca: marca.id }), [marca.id]);
  const [novo, setNovo] = useState(false);
  const [ideias, setIdeias] = useState(false);
  const [plano, setPlano] = useState(false);
  if (erro && !dados) return <ErroDeCarga erro={erro} onTentar={recarregar} />;
  if (!dados) return <Carregar />;
  const emCurso = dados.filter((p) => p.estado !== "publicado");
  const publicados = dados.filter((p) => p.estado === "publicado").sort((a, b) => (b.publicado_em ?? "").localeCompare(a.publicado_em ?? ""));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {marca.activo && <button type="button" className="btn btn-primary btn-sm col-span-2" onClick={() => setNovo(true)}><Plus size={16} aria-hidden />Novo post</button>}
        {marca.activo && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPlano(true)}><CalendarRange size={15} aria-hidden />Planear o mês</button>}
        {marca.activo && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIdeias(true)}><Sparkles size={15} aria-hidden />Ideias do BOSS AI</button>}
        <Link href={`/quadro?m=${marca.id}`} className="btn btn-ghost btn-sm">Ver no quadro</Link>
        <Link href={`/quadro?m=${marca.id}&v=calendario`} className="btn btn-ghost btn-sm">Ver no calendário</Link>
        <Link href={`/relatorio?m=${marca.id}`} className="btn btn-ghost btn-sm col-span-2"><FileBarChart size={15} aria-hidden />Relatório do mês</Link>
      </div>
      <EnviarAoCliente marca={marca} posts={dados} onFeito={recarregar} />
      {dados.length === 0 && <p className="card p-5 text-center text-[15px] text-muted">Ainda sem posts para este cliente.</p>}
      {emCurso.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="font-display text-base font-bold">Em curso <span className="ml-1 font-sans text-sm font-semibold tabular-nums text-muted">{emCurso.length}</span></h2>
          <div className="grid gap-2.5 sm:grid-cols-2">{emCurso.map((p) => <CartaoPost key={p.id} post={p} comEstado comMarca={false} />)}</div>
        </section>
      )}
      {publicados.length > 0 && (
        <section className="space-y-2.5">
          <div>
            <h2 className="font-display text-base font-bold">Publicados <span className="ml-1 font-sans text-sm font-semibold tabular-nums text-muted">{publicados.length}</span></h2>
            <p className="text-sm text-muted">Nos últimos 30 dias.</p>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">{publicados.map((p) => <CartaoPost key={p.id} post={p} comMarca={false} />)}</div>
        </section>
      )}
      <NovoPost aberta={novo} onFechar={() => setNovo(false)} marca={marca.id} />
      <Folha aberta={ideias} titulo="Ideias com o BOSS AI" onFechar={() => { setIdeias(false); void recarregar(); }}>
        {ideias && <Ideias marca={marca} />}
      </Folha>
      <PlanoDoMes marca={marca} aberta={plano} onFechar={() => setPlano(false)} />
    </div>
  );
}

/** O BOSS AI propõe ideias com a ficha da marca; a pessoa guarda as que quiser no quadro, como ideias. */
function Ideias({ marca }: { marca: TMarca }) {
  const [pedido, setPedido] = useState("");
  const [lista, setLista] = useState<{ titulo: string; formato: Formato; nota: string | null }[] | null>(null);
  const [guardadas, setGuardadas] = useState<string[]>([]);
  const { ocupado, erro, fazer } = useAccao();
  const semFicha = !marca.sobre && !marca.tom && !marca.publico;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        O BOSS AI propõe ideias com o que está na ficha de {marca.nome} e, quando há números do Buffer, com o que resultou melhor nos posts dele. Guarde as que quiser: ficam no quadro como ideias, para preparar depois.
      </p>
      {semFicha && <p className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-text">A ficha deste cliente está vazia. Preencha o separador «Marca» para as ideias saírem com a voz dele.</p>}
      <div>
        <label className="field-label" htmlFor="ia-tema">Sobre o quê? (opcional)</label>
        <input id="ia-tema" className="field" value={pedido} maxLength={300} placeholder="Por exemplo: semana do Natal, novo horário" onChange={(e) => setPedido(e.target.value)} />
      </div>
      <Erro texto={erro} />
      <button type="button" className="btn btn-primary w-full" disabled={ocupado}
        onClick={() => fazer(async () => { setLista((await api.iaIdeias({ marca: marca.id, pedido: pedido.trim() || null, quantas: 5 })).ideias); setGuardadas([]); })}>
        <Sparkles size={16} aria-hidden />{ocupado && !lista ? "A pensar…" : lista ? "Propor outras" : "Propor ideias"}
      </button>
      {lista && (
        <ul className="space-y-2.5">
          {lista.map((i) => {
            const feita = guardadas.includes(i.titulo);
            return (
              <li key={i.titulo} className="rounded-xl border border-line p-3.5">
                <p className="text-[15px] font-semibold">{i.titulo}</p>
                <p className="mt-0.5 text-xs font-semibold text-muted">{FORMATO[i.formato]}</p>
                {i.nota && <p className="mt-1.5 text-sm text-muted">{i.nota}</p>}
                <button type="button" className="btn btn-ghost btn-sm mt-2.5" disabled={ocupado || feita}
                  onClick={() => fazer(async () => {
                    await api.postGuardar({ marca_id: marca.id, titulo: i.titulo, formato: i.formato, notas: i.nota, redes: marca.redes, estado: "ideia" });
                    setGuardadas((g) => [...g, i.titulo]);
                  })}>
                  {feita ? <><Check size={15} aria-hidden />Guardada</> : <><Plus size={15} aria-hidden />Guardar ideia</>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const HEX = /^#[0-9a-fA-F]{6}$/;

function Ficha({ eu, marca, onGuardada }: { eu: Eu; marca: TMarca; onGuardada: (m: TMarca) => void }) {
  const router = useRouter();
  const de = (m: TMarca) => ({
    nome: m.nome, logo: m.logo, cores: m.cores ?? [], letras: m.letras ?? "", sobre: m.sobre ?? "", tom: m.tom ?? "", publico: m.publico ?? "",
    evitar: m.evitar ?? "", hashtags: m.hashtags ?? "", redes: m.redes, aprovacao: m.aprovacao, contacto_nome: m.contacto_nome ?? "",
    contacto_telefone: m.contacto_telefone ?? "", contacto_email: m.contacto_email ?? "", client_id: m.cliente?.id ?? "",
  });
  const [c, setC] = useState(de(marca));
  const { ocupado, erro, setErro, fazer } = useAccao();
  const [arquivar, setArquivar] = useState(false);
  const ficheiro = useRef<HTMLInputElement>(null);
  const { dados: clientes } = useCarga(() => api.clientesBoss(), []);
  const muda = <K extends keyof typeof c>(k: K, v: (typeof c)[K]) => setC((antes) => ({ ...antes, [k]: v }));
  const arrumar = (x: typeof c): Omit<DadosMarca, "id"> => ({ ...x, cores: x.cores.filter((y) => HEX.test(y)), client_id: x.client_id || null });
  // Guarda sozinho, pouco depois de a pessoa parar de escrever, e ao sair da ficha.
  const auto = useGuardarSozinho(arrumar(c), arrumar(de(marca)), async (novo) => {
    onGuardada(await api.marcaGuardar({ id: marca.id, ...novo }));
  }, !!c.nome.trim());
  const texto = (k: "sobre" | "tom" | "publico" | "evitar", rotulo: string, exemplo: string, linhas = "min-h-20") => (
    <div>
      <label className="field-label" htmlFor={`f-${k}`}>{rotulo}</label>
      <textarea id={`f-${k}`} className={`field ${linhas}`} value={c[k]} maxLength={2000} placeholder={exemplo} onChange={(e) => muda(k, e.target.value)} />
    </div>
  );

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void auto.agora().catch(() => {}); }}>
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-sm text-muted">O que escrever aqui guarda-se sozinho.</p>
        <SinalGuardar estado={auto.estado} sujo={auto.sujo} />
      </div>
      <section className="card space-y-4 p-4 sm:p-5">
        <h2 className="font-display text-base font-bold">Identidade</h2>
        <div>
          <label className="field-label" htmlFor="f-nome">Nome</label>
          <input id="f-nome" className="field" value={c.nome} maxLength={120} required onChange={(e) => muda("nome", e.target.value)} />
          {!c.nome.trim() && <p className="mt-1 text-sm font-medium text-danger">Escreva o nome do cliente para se guardar.</p>}
        </div>
        <div>
          <p className="field-label">Logótipo</p>
          <div className="flex items-center gap-3">
            <Logo marca={{ nome: c.nome, logo: c.logo, cor: c.cores[0] ?? null }} lado={56} />
            <button type="button" className="btn btn-ghost btn-sm" disabled={ocupado} onClick={() => ficheiro.current?.click()}>{c.logo ? "Trocar" : "Carregar logótipo"}</button>
            {c.logo && <button type="button" className="btn btn-ghost btn-sm" onClick={() => muda("logo", null)}>Tirar</button>}
            <input ref={ficheiro} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try { muda("logo", await carregarLogo(eu.company_id!, f)); } catch (err) { setErro(mensagem(err)); }
            }} />
          </div>
        </div>
        <div>
          <p className="field-label">Cores da marca</p>
          <div className="flex flex-wrap items-center gap-2">
            {c.cores.map((cor, i) => (
              <span key={i} className="flex items-center gap-1 rounded-xl border border-line p-1.5">
                <input type="color" aria-label={`Cor ${i + 1}`} className="h-9 w-10 cursor-pointer rounded-md border-0 bg-transparent p-0" value={HEX.test(cor) ? cor : "#000000"}
                  onChange={(e) => muda("cores", c.cores.map((x, j) => (j === i ? e.target.value.toUpperCase() : x)))} />
                <span className="w-[4.6rem] font-mono text-xs uppercase">{cor}</span>
                <button type="button" aria-label={`Tirar a cor ${i + 1}`} className="flex h-11 w-11 items-center justify-center rounded-md text-muted hover:bg-divider hover:text-ink sm:h-9 sm:w-9" onClick={() => muda("cores", c.cores.filter((_, j) => j !== i))}><X size={15} aria-hidden /></button>
              </span>
            ))}
            {c.cores.length < 6 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => muda("cores", [...c.cores, "#F5A623"])}><Plus size={15} aria-hidden />Cor</button>}
          </div>
          <p className="hint">A primeira é a cor principal: aparece no calendário e no link do cliente.</p>
        </div>
        <div>
          <label className="field-label" htmlFor="f-letras">Tipos de letra</label>
          <input id="f-letras" className="field" value={c.letras} maxLength={200} placeholder="Por exemplo: Montserrat nos títulos, Open Sans no texto" onChange={(e) => muda("letras", e.target.value)} />
        </div>
      </section>

      <section className="card space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="font-display text-base font-bold">Como a marca fala</h2>
          <p className="text-sm text-muted">É com isto que o BOSS AI escreve as ideias e as legendas deste cliente.</p>
        </div>
        {texto("sobre", "Sobre o negócio", "O que vende, onde, há quanto tempo, o que o distingue.", "min-h-36")}
        {texto("tom", "Tom de voz", "Por exemplo: caloroso e familiar, trata por «você», usa poucos emojis.")}
        {texto("publico", "Para quem fala", "Por exemplo: famílias de Luanda, 25 a 45 anos.")}
        {texto("evitar", "O que nunca dizer", "Por exemplo: não falar de preços dos concorrentes.")}
        <div>
          <label className="field-label" htmlFor="f-hashtags">Hashtags de sempre</label>
          <textarea id="f-hashtags" className="field min-h-20" value={c.hashtags} maxLength={500} placeholder="#docelar #luanda" onChange={(e) => muda("hashtags", e.target.value)} />
        </div>
      </section>

      <section className="card space-y-4 p-4 sm:p-5">
        <h2 className="font-display text-base font-bold">Redes e aprovação</h2>
        <EscolherRedes todas={eu.redes} valor={c.redes} onMudar={(r: Rede[]) => muda("redes", r)} />
        <label className="flex items-start gap-3 rounded-xl border border-line p-3.5">
          <input type="checkbox" className="mt-0.5 h-5 w-5" checked={c.aprovacao} onChange={(e) => muda("aprovacao", e.target.checked)} />
          <span>
            <span className="block text-[15px] font-semibold">O cliente aprova os posts antes de saírem</span>
            <span className="block text-sm text-muted">Sem isto, a agência marca os posts como prontos sem esperar pelo cliente.</span>
          </span>
        </label>
      </section>

      <section className="card space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="font-display text-base font-bold">Quem aprova</h2>
          <p className="text-sm text-muted">A pessoa do cliente a quem envia o link. O telefone abre o WhatsApp já com a mensagem.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="f-cn">Nome</label>
            <input id="f-cn" className="field" value={c.contacto_nome} maxLength={120} onChange={(e) => muda("contacto_nome", e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="f-ct">Telefone (WhatsApp)</label>
            <input id="f-ct" className="field" type="tel" inputMode="tel" value={c.contacto_telefone} maxLength={30} placeholder="923 456 789" onChange={(e) => muda("contacto_telefone", e.target.value)} />
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="f-ce">E-mail</label>
          <input id="f-ce" className="field" type="email" value={c.contacto_email} maxLength={160} onChange={(e) => muda("contacto_email", e.target.value)} />
        </div>
        {clientes && clientes.length > 0 && (
          <div>
            <label className="field-label" htmlFor="f-cli">Cliente no BOSS (para facturar)</label>
            <select id="f-cli" className="field" value={c.client_id} onChange={(e) => muda("client_id", e.target.value)}>
              <option value="">Sem ligação</option>
              {marca.cliente && !clientes.some((x) => x.id === marca.cliente!.id) && <option value={marca.cliente.id}>{marca.cliente.nome}</option>}
              {clientes.map((x) => <option key={x.id} value={x.id}>{x.nome}{x.nif ? ` · ${x.nif}` : ""}</option>)}
            </select>
            <p className="hint">Opcional. Liga este cliente à ficha que já tem na facturação do BOSS.</p>
          </div>
        )}
      </section>

      <Erro texto={erro} />
      <FalhaGuardar erro={auto.erro} onTentar={() => void auto.agora().catch(() => {})} />
      <div className="flex flex-wrap items-center gap-3">
        <SinalGuardar estado={auto.estado} sujo={auto.sujo} />
        {eu.papel === "gestor" && (
          <button type="button" className="btn btn-ghost ml-auto" onClick={() => (marca.activo ? setArquivar(true) : void fazer(async () => onGuardada(await api.marcaArquivar(marca.id, false))))}>
            {marca.activo ? "Arquivar cliente" : "Tirar do arquivo"}
          </button>
        )}
      </div>

      <Folha aberta={arquivar} titulo="Arquivar este cliente?" onFechar={() => setArquivar(false)}>
        <p className="text-[15px] text-muted">O cliente e os posts deixam de aparecer nas listas e o link de aprovação deixa de mostrar posts novos. Nada se apaga: pode tirá-lo do arquivo quando quiser.</p>
        <div className="mt-3"><Erro texto={erro} /></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn btn-danger" disabled={ocupado} onClick={() => fazer(async () => { await api.marcaArquivar(marca.id, true); router.replace("/marcas"); })}>Arquivar</button>
          <button type="button" className="btn btn-ghost" onClick={() => setArquivar(false)}>Cancelar</button>
        </div>
      </Folha>
    </form>
  );
}

function Aprovacao({ eu, marca }: { eu: Eu; marca: TMarca }) {
  const { dados: link, erro, recarregar, setDados } = useCarga(() => api.marcaLink(marca.id), [marca.id]);
  const [trocar, setTrocar] = useState(false);
  const accao = useAccao();
  if (erro && !link) return <ErroDeCarga erro={erro} onTentar={recarregar} />;
  if (!link) return <Carregar />;
  return (
    <div className="space-y-4">
      <section className="card space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="font-display text-base font-bold">{marca.aprovacao ? "Link de aprovação" : "Link para o cliente ver"}</h2>
          <p className="text-sm text-muted">
            {marca.aprovacao
              ? link.a_espera > 0 ? `${link.a_espera} ${link.a_espera === 1 ? "post está" : "posts estão"} à espera deste cliente.` : "Neste momento não há posts à espera deste cliente."
              : "Este cliente não aprova os posts: o link serve só para ele ver o que está pronto e o que já saiu. Para passar a aprovar, ligue «O cliente aprova os posts» no separador «Marca»."}
          </p>
        </div>
        <PartilharLink link={link} marca={marca.nome} aprova={marca.aprovacao} />
      </section>
      {eu.papel === "gestor" && (
        <section className="card space-y-2 p-4 sm:p-5">
          <h2 className="font-display text-base font-bold">Trocar o link</h2>
          <p className="text-sm text-muted">Se o link foi parar a quem não devia, troque-o: o antigo deixa de funcionar e envia o novo ao cliente.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTrocar(true)}>Trocar o link</button>
        </section>
      )}
      <Folha aberta={trocar} titulo="Trocar o link deste cliente?" onFechar={() => setTrocar(false)}>
        <p className="text-[15px] text-muted">O link antigo deixa de abrir. Tem de enviar o novo ao cliente.</p>
        <Erro texto={accao.erro} />
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn btn-danger" disabled={accao.ocupado} onClick={() => accao.fazer(async () => { setDados(await api.marcaLink(marca.id, true)); setTrocar(false); })}>Trocar</button>
          <button type="button" className="btn btn-ghost" onClick={() => setTrocar(false)}>Cancelar</button>
        </div>
      </Folha>
    </div>
  );
}

function RedesDaMarca({ eu, marca }: { eu: Eu; marca: TMarca }) {
  const { dados: ligacoes, erro, recarregar, setDados } = useCarga(() => api.ligacoes(), []);
  const accao = useAccao();
  if (erro && !ligacoes) return <ErroDeCarga erro={erro} onTentar={recarregar} />;
  if (!ligacoes) return <Carregar />;
  const gestor = eu.papel === "gestor";
  const canais = ligacoes.flatMap((l) => l.canais.filter((c) => c.activo).map((c) => ({ ...c, conta: l.nome, emErro: l.estado === "erro" })));
  return (
    <section className="card space-y-3 p-4 sm:p-5">
      <div>
        <h2 className="font-display text-base font-bold">Como se publica em cada rede</h2>
        <p className="text-sm text-muted">Com uma conta ligada, o post aprovado sai sozinho na hora marcada. Sem conta, publica-se à mão e marca-se como publicado.</p>
      </div>
      {marca.redes.length === 0 && <p className="text-sm text-muted">Este cliente ainda não tem redes. Escolha-as no separador «Marca».</p>}
      <ul className="divide-y divide-line rounded-xl border border-line">
        {marca.redes.map((r) => {
          const desta = canais.filter((c) => c.rede === r);
          const actual = desta.find((c) => c.marca_id === marca.id);
          return (
            <li key={r} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 py-3">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold">{REDE[r]}</p>
                <p className="text-xs text-muted">{actual ? `Sai sozinha por ${actual.nome}${actual.emErro ? " (a conta está em erro: publica-se à mão)" : ""}` : "Publica-se à mão"}</p>
              </div>
              {gestor && desta.length > 0 && (
                <select aria-label={`Conta do ${REDE[r]}`} className="field min-h-11 w-full py-1.5 text-sm sm:w-72" disabled={accao.ocupado} value={actual?.id ?? ""}
                  onChange={(e) => accao.fazer(async () => {
                    const escolhido = e.target.value;
                    setDados(escolhido ? await api.canalAtribuir(escolhido, marca.id) : actual ? await api.canalAtribuir(actual.id, null) : ligacoes);
                  })}>
                  <option value="">À mão</option>
                  {desta.map((c) => <option key={c.id} value={c.id}>{c.nome}{c.marca && c.marca_id !== marca.id ? ` (está em ${c.marca})` : ""}</option>)}
                </select>
              )}
            </li>
          );
        })}
      </ul>
      <Erro texto={accao.erro} />
      {canais.length === 0 && (
        <p className="text-sm text-muted">
          Ainda não há contas ligadas.{" "}
          {gestor ? <Link href="/gestao" className="font-semibold text-ink underline">Ligar o Buffer ou o Facebook e Instagram</Link> : "Um gestor pode ligá-las em Gestão."}
        </p>
      )}
    </section>
  );
}
