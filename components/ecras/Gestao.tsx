"use client";
import { useEffect, useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { api, mensagem, type Ignorado, type RespostaLigar } from "@/lib/api";
import { PAPEL, REDE, haQuanto } from "@/lib/formato";
import { useSessao } from "@/lib/sessao";
import type { Eu, Ligacao, Papel } from "@/lib/tipos";
import { CampoSenha } from "@/components/CampoSenha";
import { Folha } from "@/components/Folha";
import { Erro, ErroDeCarga, useAccao, useCarga } from "@/components/comum";
import { Carregar, Moldura } from "@/components/Moldura";

export function Gestao() {
  return <Moldura papeis={["gestor"]}>{(eu) => <Conteudo eu={eu} />}</Moldura>;
}

function Conteudo({ eu }: { eu: Eu }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="h-title">Gestão</h1>
      <Contas />
      <Equipa eu={eu} />
      <Agencia eu={eu} />
    </div>
  );
}

function Agencia({ eu }: { eu: Eu }) {
  const { recarregar } = useSessao();
  const [nome, setNome] = useState(eu.agencia?.nome ?? "");
  const [guardado, setGuardado] = useState(false);
  const { ocupado, erro, fazer } = useAccao();
  const sujo = nome.trim() !== (eu.agencia?.nome ?? "");
  return (
    <form className="card space-y-3 p-4 sm:p-5" onSubmit={(e) => {
      e.preventDefault();
      void fazer(async () => { await api.definicoesGuardar({ nome: nome.trim() }); await recarregar(); setGuardado(true); });
    }}>
      <h2 className="font-display text-base font-bold">A agência</h2>
      <div>
        <label className="field-label" htmlFor="g-nome">Nome</label>
        <input id="g-nome" className="field" value={nome} maxLength={120} required onChange={(e) => { setNome(e.target.value); setGuardado(false); }} />
        <p className="hint">É o nome que os seus clientes vêem no link de aprovação.</p>
      </div>
      <Erro texto={erro} />
      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary btn-sm" disabled={ocupado || !sujo || !nome.trim()}>{ocupado ? "A guardar…" : "Guardar"}</button>
        {guardado && !sujo && <span className="text-sm font-semibold text-success" role="status">Guardado.</span>}
      </div>
    </form>
  );
}

function Equipa({ eu }: { eu: Eu }) {
  const { dados, erro, recarregar, setDados } = useCarga(() => api.equipa(), []);
  const accao = useAccao();
  return (
    <section className="card space-y-3 p-4 sm:p-5">
      <div>
        <h2 className="font-display text-base font-bold">Equipa</h2>
        <p className="text-sm text-muted">
          O gestor vê tudo, liga as contas e decide quem entra. O criador trata dos posts e dos clientes. As pessoas são as da empresa no BOSS: para convidar alguém novo, faça-o no BOSS.
        </p>
      </div>
      {erro && !dados ? <ErroDeCarga erro={erro} onTentar={recarregar} /> : !dados ? <Carregar /> : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {dados.map((m) => (
            <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 py-3">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold">{m.nome ?? m.email ?? "Sem nome"}{m.user_id === eu.user_id ? " (você)" : ""}</p>
                {m.email && <p className="truncate text-xs text-muted">{m.email}</p>}
              </div>
              {m.gere_empresa ? (
                <span className="pill bg-divider text-ink">Gestor · gere a empresa</span>
              ) : (
                <select aria-label={`Papel de ${m.nome ?? m.email ?? "esta pessoa"}`} className="field min-h-11 w-auto py-1.5 text-sm" disabled={accao.ocupado} value={m.papel ?? ""}
                  onChange={(e) => accao.fazer(async () => setDados(await api.equipaDefinir(m.user_id, (e.target.value || null) as Papel | null)))}>
                  <option value="">Sem acesso</option>
                  <option value="criador">{PAPEL.criador}</option>
                  <option value="gestor">{PAPEL.gestor}</option>
                </select>
              )}
            </li>
          ))}
        </ul>
      )}
      <Erro texto={accao.erro} />
    </section>
  );
}

function Contas() {
  const { dados, erro, recarregar, setDados } = useCarga(() => api.ligacoes(), []);
  const [meta, setMeta] = useState(false);
  const [buffer, setBuffer] = useState(false);
  const [ignorados, setIgnorados] = useState<Ignorado[]>([]);
  // O que a função diz da ligação (por exemplo, uma chave do Buffer sem as permissões dos ficheiros).
  const [avisos, setAvisos] = useState<string[]>([]);
  const [apagar, setApagar] = useState<Ligacao | null>(null);
  const accao = useAccao();
  useEffect(() => {
    let vivo = true;
    api.capacidades().then((c) => vivo && setMeta(c.meta)).catch(() => {});
    // O regresso do Facebook deixa aqui as contas que ficaram de fora.
    try {
      const g = sessionStorage.getItem("social-ignorados");
      if (g) { sessionStorage.removeItem("social-ignorados"); setTimeout(() => vivo && setIgnorados(JSON.parse(g) as Ignorado[]), 0); }
    } catch { /* sem armazenamento: não há nada para mostrar */ }
    return () => { vivo = false; };
  }, []);
  const recebe = (r: RespostaLigar) => { setDados(r.ligacoes); setIgnorados(r.ignorados); setAvisos(r.avisos ?? []); };

  return (
    <section className="card space-y-4 p-4 sm:p-5">
      <div>
        <h2 className="font-display text-base font-bold">Contas ligadas</h2>
        <p className="text-sm text-muted">
          Com uma conta ligada, os posts prontos saem sozinhos na hora marcada. Sem contas, tudo funciona na mesma: publica-se à mão e marca-se como publicado.
        </p>
      </div>

      {erro && !dados ? <ErroDeCarga erro={erro} onTentar={recarregar} /> : !dados ? <Carregar /> : dados.length === 0 ? (
        <p className="rounded-xl bg-divider px-3.5 py-3 text-sm text-muted">Ainda não ligou nenhuma conta.</p>
      ) : (
        <ul className="space-y-3">
          {dados.map((l) => {
            const activos = l.canais.filter((c) => c.activo);
            const tipo = l.tipo === "buffer" ? "Buffer" : "Facebook e Instagram";
            return (
              <li key={l.id} className="rounded-xl border border-line">
                <div className="flex flex-wrap items-start justify-between gap-2 px-3.5 py-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold">{l.nome}</p>
                    <p className="text-xs text-muted">
                      {l.nome.toLowerCase().includes(tipo.toLowerCase()) ? "Conferida" : `${tipo} · conferida`} {haQuanto(l.verificado_em)}
                    </p>
                  </div>
                  <span className={`pill shrink-0 ${l.estado === "activa" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>{l.estado === "activa" ? "Activa" : "Em erro"}</span>
                </div>
                {l.estado === "erro" && (
                  <p className="border-t border-line bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
                    {l.erro ?? "A ligação deixou de funcionar."} Enquanto não a voltar a ligar, os posts destas contas publicam-se à mão.
                  </p>
                )}
                <ul className="divide-y divide-line border-t border-line">
                  {activos.length === 0 && <li className="px-3.5 py-2.5 text-sm text-muted">Esta ligação não tem contas que o BOSS Social possa usar.</li>}
                  {activos.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                      <span className="min-w-0 truncate"><span className="font-semibold">{REDE[c.rede]}</span> · {c.nome}</span>
                      <span className={`shrink-0 text-xs ${c.marca ? "font-semibold text-ink" : "text-muted"}`}>{c.marca ?? "Sem cliente"}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap justify-between gap-3 border-t border-line px-3.5 py-2.5">
                  <button type="button" className="btn btn-ghost btn-sm" disabled={accao.ocupado} aria-label={`Conferir ${l.nome}`} title="Voltar a ler as contas desta ligação"
                    onClick={() => accao.fazer(async () => recebe(await api.ligacaoActualizar(l.id)))}><RefreshCw size={15} aria-hidden />{l.estado === "erro" ? "Tentar de novo" : "Conferir"}</button>
                  <button type="button" className="btn btn-danger btn-sm" disabled={accao.ocupado} aria-label={`Desligar ${l.nome}`} onClick={() => setApagar(l)}><Trash2 size={15} aria-hidden />Desligar</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dados && dados.some((l) => l.canais.some((c) => c.activo && !c.marca)) && (
        <p className="text-sm text-muted">Para uma conta começar a publicar, escolha-a na ficha do cliente, no separador «Redes».</p>
      )}

      {ignorados.length > 0 && (
        <div className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-text" role="status">
          <p className="font-semibold">{ignorados.length === 1 ? "Uma conta ficou de fora:" : `${ignorados.length} contas ficaram de fora:`}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">{ignorados.map((i, n) => <li key={n}>{i.nome}: {i.motivo}</li>)}</ul>
        </div>
      )}
      {avisos.length > 0 && (
        <div className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-text" role="status">
          {avisos.map((a, n) => <p key={n}>{a}</p>)}
        </div>
      )}
      <Erro texto={accao.erro} />

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setBuffer(true)}>Ligar o Buffer</button>
        {meta && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={accao.ocupado}
            onClick={() => accao.fazer(async () => { window.location.href = (await api.metaInicio()).url; })}>Ligar o Facebook e o Instagram</button>
        )}
      </div>
      {!meta && <p className="text-xs text-muted">A ligação directa ao Facebook e ao Instagram ainda não está disponível. Pelo Buffer já pode publicar nas duas.</p>}

      <Folha aberta={buffer} titulo="Ligar o Buffer" onFechar={() => setBuffer(false)}>
        {buffer && <LigarBuffer onFeito={(r) => { recebe(r); setBuffer(false); }} />}
      </Folha>

      <Folha aberta={!!apagar} titulo="Desligar esta conta?" onFechar={() => setApagar(null)}>
        <p className="text-[15px] text-muted">
          O BOSS Social deixa de publicar por «{apagar?.nome}». Os posts já agendados nestas contas passam a publicar-se à mão. Pode voltar a ligá-la quando quiser.
        </p>
        <div className="mt-3"><Erro texto={accao.erro} /></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn btn-danger" disabled={accao.ocupado}
            onClick={() => accao.fazer(async () => { if (apagar) setDados(await api.ligacaoApagar(apagar.id)); setApagar(null); })}>Desligar</button>
          <button type="button" className="btn btn-ghost" onClick={() => setApagar(null)}>Cancelar</button>
        </div>
      </Folha>
    </section>
  );
}

function LigarBuffer({ onFeito }: { onFeito: (r: RespostaLigar) => void }) {
  const [chave, setChave] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      setOcupado(true);
      setErro(null);
      try { onFeito(await api.ligarBuffer(chave.trim())); } catch (err) { setErro(mensagem(err)); } finally { setOcupado(false); }
    }}>
      <ol className="list-decimal space-y-1.5 pl-5 text-[15px] text-muted">
        <li>Ligue as redes dos seus clientes no Buffer, como já faz.</li>
        <li>
          No Buffer, abra <a className="font-semibold text-ink underline" href="https://publish.buffer.com/settings/api" target="_blank" rel="noreferrer">Definições › API</a> e crie uma chave.
          Marque também as permissões dos ficheiros (<span className="font-medium text-ink">assets:write</span> e <span className="font-medium text-ink">assets:read</span>): sem elas, os vídeos não entram no Facebook.
        </li>
        <li>Cole a chave aqui.</li>
      </ol>
      <div>
        <label className="field-label" htmlFor="b-chave">Chave do Buffer</label>
        <CampoSenha id="b-chave" value={chave} onChange={setChave} autoComplete="off" oQue="a chave" />
        <p className="hint">Fica guardada cifrada e nunca mais é mostrada, nem a si.</p>
      </div>
      <Erro texto={erro} />
      <button type="submit" className="btn btn-primary w-full" disabled={ocupado || chave.trim().length < 10}>{ocupado ? "A conferir no Buffer…" : "Ligar"}</button>
    </form>
  );
}
