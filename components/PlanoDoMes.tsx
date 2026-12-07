"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarDays, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import { FORMATO, MESES, diaCurto, diaDe, doCampoData, hojeEmLuanda, somaDias } from "@/lib/formato";
import type { Formato, Marca } from "@/lib/tipos";
import { Folha } from "./Folha";
import { Erro, useAccao, useCarga } from "./comum";

const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
/** O dia da semana de «AAAA-MM-DD», com a segunda-feira em 0. */
const diaDaSemana = (dia: string) => (new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7;

interface Ideia {
  titulo: string;
  formato: Formato;
  nota: string | null;
  dia: string;
}

/**
 * Planear o mês de um cliente com o BOSS AI: escolhem-se os dias da semana e a hora, o BOSS AI propõe uma ideia para
 * cada dia livre e a pessoa tira as que não quer. O que ficar entra no calendário como ideias, já com a data; nada
 * segue para o cliente nem se publica sem a agência preparar cada post.
 */
export function PlanoDoMes({ marca, aberta, onFechar }: { marca: Marca; aberta: boolean; onFechar: () => void }) {
  return (
    <Folha aberta={aberta} titulo="Planear o mês com o BOSS AI" onFechar={onFechar}>
      {aberta && <Plano marca={marca} />}
    </Folha>
  );
}

function Plano({ marca }: { marca: Marca }) {
  const router = useRouter();
  const hoje = hojeEmLuanda();
  const meses = useMemo(() => {
    const [a, m] = hoje.split("-").map(Number);
    return [0, 1, 2].map((n) => new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7));
  }, [hoje]);
  // Perto do fim do mês, o plano que interessa é o do mês seguinte.
  const [mes, setMes] = useState(Number(hoje.slice(8)) > 20 ? meses[1] : meses[0]);
  const [dias, setDias] = useState<number[]>([0, 2, 4]);
  const [hora, setHora] = useState("18:00");
  const [tema, setTema] = useState("");
  const [plano, setPlano] = useState<Ideia[] | null>(null);
  const { ocupado, erro, fazer } = useAccao();

  const [ano, m] = mes.split("-").map(Number);
  const primeiro = `${mes}-01`;
  const quantos = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  const { dados: doMes } = useCarga(() => api.posts({ marca: marca.id, de: primeiro, ate: `${mes}-${String(quantos).padStart(2, "0")}` }), [marca.id, mes]);

  // Os dias do mês que calham nos dias da semana escolhidos, de amanhã em diante, sem os que já têm um post.
  const { datas, saltados } = useMemo(() => {
    const ocupados = new Set((doMes ?? []).filter((p) => p.data).map((p) => diaDe(p.data!)));
    const todos = Array.from({ length: quantos }, (_, i) => somaDias(primeiro, i)).filter((d) => d > hoje && dias.includes(diaDaSemana(d)));
    const livres = todos.filter((d) => !ocupados.has(d));
    return { datas: livres, saltados: todos.length - livres.length };
  }, [doMes, quantos, primeiro, hoje, dias]);

  const propor = () => fazer(async () => {
    const vistas = new Set<string>();
    const ideias: Omit<Ideia, "dia">[] = [];
    // O BOSS AI dá até 20 ideias de cada vez: pede-se mais do que uma vez até haver uma para cada dia.
    for (let volta = 0; volta < 6 && ideias.length < datas.length; volta++) {
      const pedido = [tema.trim(), volta > 0 ? `Ideias diferentes destas: ${ideias.slice(-5).map((i) => i.titulo).join("; ")}` : ""].filter(Boolean).join(". ").slice(0, 300);
      const r = await api.iaIdeias({ marca: marca.id, pedido: pedido || null, quantas: Math.min(20, Math.max(3, datas.length - ideias.length)) });
      const antes = ideias.length;
      for (const i of r.ideias) {
        const chave = i.titulo.trim().toLowerCase();
        if (vistas.has(chave) || ideias.length >= datas.length) continue;
        vistas.add(chave);
        ideias.push(i);
      }
      if (ideias.length === antes) break;
    }
    if (!ideias.length) throw new Error("O BOSS AI não conseguiu propor ideias. Tente de novo.");
    setPlano(ideias.map((i, n) => ({ ...i, dia: datas[n] })));
  });

  const guardar = () => fazer(async () => {
    await api.postsCriar(marca.id, plano!.map((i) => ({ titulo: i.titulo, formato: i.formato, notas: i.nota, data: doCampoData(`${i.dia}T${hora}`) })));
    router.push(`/quadro?m=${marca.id}&v=calendario&mes=${mes}`);
  });

  if (plano) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">
          Tire as ideias que não quer. As que ficarem entram no calendário de {marca.nome} como ideias, às {hora}: prepara cada post depois, e nada segue para o cliente sem si.
        </p>
        {plano.length < datas.length && plano.length > 0 && (
          <p className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-text">O BOSS AI propôs {plano.length} de {datas.length}. Pode guardar estas e pedir mais depois.</p>
        )}
        <ul className="space-y-2">
          {plano.map((i) => (
            <li key={i.dia} className="flex items-start gap-2 rounded-xl border border-line py-2.5 pr-1.5 pl-3.5">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-muted"><CalendarDays size={13} aria-hidden />{diaCurto(i.dia)} · {FORMATO[i.formato]}</p>
                <p className="mt-0.5 text-[15px] leading-snug font-semibold">{i.titulo}</p>
                {i.nota && <p className="mt-1 text-sm text-muted">{i.nota}</p>}
              </div>
              <button type="button" disabled={ocupado} onClick={() => setPlano(plano.filter((x) => x.dia !== i.dia))} aria-label={`Tirar a ideia de ${diaCurto(i.dia)}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-divider hover:text-ink"><X size={18} aria-hidden /></button>
            </li>
          ))}
        </ul>
        {plano.length === 0 && <p className="rounded-xl border border-dashed border-line px-3 py-5 text-center text-sm text-muted">Tirou todas as ideias.</p>}
        <Erro texto={erro} />
        <div className="grid gap-2">
          <button type="button" className="btn btn-primary" disabled={ocupado || plano.length === 0} onClick={guardar}>
            {ocupado ? "Um momento…" : plano.length === 1 ? "Guardar 1 ideia no calendário" : `Guardar ${plano.length} ideias no calendário`}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost" disabled={ocupado} onClick={propor}><Sparkles size={15} aria-hidden />Propor outras</button>
            <button type="button" className="btn btn-ghost" disabled={ocupado} onClick={() => setPlano(null)}>Mudar os dias</button>
          </div>
        </div>
      </div>
    );
  }

  const semFicha = !marca.sobre && !marca.tom && !marca.publico;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void propor(); }}>
      <p className="text-sm text-muted">Diga em que dias {marca.nome} publica. O BOSS AI propõe uma ideia para cada dia e a seguir escolhe as que ficam.</p>
      {semFicha && <p className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-text">A ficha deste cliente está vazia. Preencha o separador «Marca» para as ideias saírem com a voz dele.</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_9.5rem] gap-3">
        <div>
          <label className="field-label" htmlFor="pl-mes">Mês</label>
          <select id="pl-mes" className="field" value={mes} onChange={(e) => setMes(e.target.value)}>
            {meses.map((x) => <option key={x} value={x}>{MESES[Number(x.slice(5)) - 1]} {x.slice(0, 4)}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="pl-hora">Hora</label>
          <input id="pl-hora" type="time" className="field" value={hora} required onChange={(e) => setHora(e.target.value)} />
        </div>
      </div>
      <fieldset>
        <legend className="field-label">Dias da semana</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {DIAS.map((nome, d) => {
            const on = dias.includes(d);
            return (
              <button key={nome} type="button" role="checkbox" aria-checked={on} onClick={() => setDias(on ? dias.filter((x) => x !== d) : [...dias, d].sort())}
                className={`min-h-11 rounded-lg border text-sm font-semibold ${on ? "border-strong bg-strong text-on-strong" : "border-line bg-surface text-muted"}`}>
                {nome}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div>
        <label className="field-label" htmlFor="pl-tema">Sobre o quê? (opcional)</label>
        <input id="pl-tema" className="field" value={tema} maxLength={200} placeholder="Por exemplo: Natal e passagem de ano" onChange={(e) => setTema(e.target.value)} />
      </div>
      <p className="rounded-xl bg-divider px-3.5 py-3 text-sm" role="status">
        {!doMes ? "A ver o calendário…"
          : datas.length === 0 ? (dias.length === 0 ? "Escolha pelo menos um dia da semana." : "Com essa escolha já não há dias livres neste mês. Escolha outros dias ou o mês seguinte.")
          : <><strong>{datas.length === 1 ? "1 post" : `${datas.length} posts`}</strong>{datas.length === 1 ? `, ${diaCurto(datas[0])}` : `, de ${diaCurto(datas[0])} a ${diaCurto(datas[datas.length - 1])}`}.{saltados > 0 ? ` ${saltados === 1 ? "Um dia já tem post e fica" : `${saltados} dias já têm post e ficam`} de fora.` : ""}</>}
      </p>
      <Erro texto={erro} />
      <button type="submit" className="btn btn-primary w-full" disabled={ocupado || !doMes || datas.length === 0 || !/^\d{2}:\d{2}/.test(hora)}>
        <Sparkles size={16} aria-hidden />{ocupado ? "A pensar…" : datas.length <= 1 ? "Propor a ideia" : `Propor ${datas.length} ideias`}
      </button>
    </form>
  );
}
