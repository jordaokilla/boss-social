"use client";
import { useId, useState } from "react";
import { CalendarCheck } from "lucide-react";
import type { Empurrado } from "@/lib/tipos";
import { doCampoData, jaPassou, paraCampoData, quando } from "@/lib/formato";

/** Quando publicar: agora, no próximo espaço livre do Buffer, em primeiro na fila (os outros passam para a hora a seguir), ou noutro dia e hora. */
export type Quando = "agora" | "livre" | "fila" | "outra";

export interface Horarios { livre: string | null; fila: string | null; empurra: Empurrado[]; carregando: boolean; aviso: string | null }

/** Uma hora que já passou ou falta menos de 2 minutos: já não serve para agendar. */
export const tarde = (iso: string | null) => !!iso && new Date(iso).getTime() < Date.now() + 2 * 60_000;

/**
 * A escolha que o ecrã mostra primeiro: a data já marcada (num horário do Buffer ou noutra hora); sem data, ou com uma
 * data que já passou, o próximo espaço livre do Buffer (ou «agora», se a data passou e há essa opção).
 */
export function escolhaInicial(data: string | null, h: Horarios, comAgora: boolean): Quando {
  const igual = (a: string | null) => !!a && !!data && paraCampoData(a) === paraCampoData(data);
  if (igual(h.livre)) return "livre";
  // Empurrar os outros posts é sempre uma escolha da pessoa: nunca vem escolhido.
  const filaSemMexer = h.empurra.length === 0;
  if (igual(h.fila) && filaSemMexer) return "fila";
  if (data && !jaPassou(data)) return "outra";
  if (data && comAgora) return "agora";
  if (h.livre) return "livre";
  if (h.fila && filaSemMexer) return "fila";
  return "outra";
}

/** O instante da escolha (ISO), ou null para «agora» e para «outra» sem data escrita. */
export function instanteDa(escolha: Quando, h: Horarios, outra: string): string | null {
  if (escolha === "livre") return h.livre;
  if (escolha === "fila") return h.fila;
  if (escolha === "outra") return doCampoData(outra);
  return null;
}

/**
 * Escolher quando publicar. As opções do Buffer só aparecem quando o post tem redes no Buffer; «Agora» só quando há
 * redes que se publicam sozinhas. Escolher não grava nada: só o botão do passo grava.
 */
export function EscolherQuando({ escolha, onEscolha, outra, onOutra, horarios, comBuffer, comAgora, rotuloAgora = "Agora", desactivado, opcional }: {
  escolha: Quando;
  onEscolha: (q: Quando) => void;
  outra: string;
  onOutra: (v: string) => void;
  horarios: Horarios;
  comBuffer: boolean;
  comAgora: boolean;
  rotuloAgora?: string;
  desactivado?: boolean;
  /** Só há a opção de escrever o dia e a hora, e pode ficar em branco (redes publicadas à mão). */
  opcional?: boolean;
}) {
  const id = useId();
  const opcoes: { q: Quando; titulo: string; detalhe: string | null; explica: string | null }[] = [];
  if (comAgora) opcoes.push({ q: "agora", titulo: rotuloAgora, detalhe: null, explica: null });
  if (comBuffer && horarios.livre) opcoes.push({ q: "livre", titulo: "Próximo espaço livre", detalhe: quando(horarios.livre), explica: "A primeira hora do Buffer sem nenhum outro post." });
  if (comBuffer && horarios.fila) opcoes.push({ q: "fila", titulo: "Primeiro da fila", detalhe: quando(horarios.fila), explica: explicaFila(horarios.empurra.length) });
  opcoes.push({ q: "outra", titulo: "Outro dia e hora", detalhe: null, explica: null });
  const so = opcoes.length === 1;
  return (
    <fieldset disabled={desactivado}>
      <legend className="field-label">{so && opcional ? "Quando publicar (opcional, serve de lembrete)" : "Quando publicar"}</legend>
      {!so && (
        <div className="space-y-2">
          {opcoes.map((o) => {
            const on = escolha === o.q;
            return (
              <label key={o.q} className={`flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${on ? "border-accent bg-accent-soft" : "border-line"} ${desactivado ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-accent"}`}>
                <input type="radio" name={`quando-${id}`} className="h-5 w-5 shrink-0 accent-[var(--color-accent)]" checked={on} onChange={() => onEscolha(o.q)} />
                <span className="min-w-0 text-[15px]">
                  <span className="font-semibold text-ink">{o.titulo}</span>
                  {o.detalhe && <span className="text-muted"> · {o.detalhe}</span>}
                  {o.explica && <span className="block text-sm text-muted">{o.explica}</span>}
                </span>
              </label>
            );
          })}
        </div>
      )}
      {comBuffer && escolha === "fila" && horarios.empurra.length > 0 && <Empurrados lista={horarios.empurra} />}
      {(so || escolha === "outra") && (
        <div className={so ? "" : "mt-2"}>
          <label className="sr-only" htmlFor={`${id}-data`}>Dia e hora</label>
          <input id={`${id}-data`} type="datetime-local" lang="pt-AO" className="field" value={outra} aria-describedby={`${id}-nota`} onChange={(e) => onOutra(e.target.value)} />
        </div>
      )}
      <p id={`${id}-nota`} className="hint mt-1.5" role="status">
        Hora de Luanda.
        {comBuffer && horarios.carregando && " A ler os horários do Buffer…"}
        {comBuffer && horarios.aviso && ` ${horarios.aviso}`}
      </p>
    </fieldset>
  );
}

const explicaFila = (n: number) =>
  n === 0 ? "Fica à frente dos outros posts deste cliente."
    : n === 1 ? "O post que lá estava passa para a hora a seguir."
      : `Os ${n} posts seguintes passam cada um para a hora a seguir.`;

/** Os posts que mudam de hora, com a hora antiga e a nova: os primeiros à vista, os outros com um toque. */
function Empurrados({ lista }: { lista: Empurrado[] }) {
  const linha = (e: Empurrado) => (
    <li key={e.id} className="py-2">
      <span className="line-clamp-2 text-[15px] font-semibold break-words text-ink">{e.titulo}</span>
      <span className="block text-sm text-muted">De {quando(e.de)} para <strong className="text-ink">{quando(e.para)}</strong></span>
    </li>
  );
  return (
    <div className="mt-2 rounded-xl border border-line px-3.5 py-2">
      <p className="pt-1 text-sm font-semibold">{lista.length === 1 ? "Muda de hora:" : `Mudam de hora ${lista.length} posts:`}</p>
      <ul className="divide-y divide-divider">{lista.slice(0, 3).map(linha)}</ul>
      {lista.length > 3 && (
        <details className="border-t border-divider">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold underline">Ver os outros {lista.length - 3}</summary>
          <ul className="divide-y divide-divider">{lista.slice(3).map(linha)}</ul>
        </details>
      )}
    </div>
  );
}

/** O aviso de um post já agendado: sai sozinho a essa hora. */
export function Marcado({ data }: { data: string }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-accent bg-accent-soft p-3.5 text-[15px]">
      <CalendarCheck size={18} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
      <span><strong>Agendado.</strong> Sai sozinho nas redes ligadas <strong>{quando(data)}</strong>.</span>
    </p>
  );
}

/** O texto do botão principal para a escolha feita. */
export function rotuloDoBotao(escolha: Quando, instante: string | null): string {
  if (escolha === "agora") return "Publicar agora";
  if (!instante) return "Escolha o dia e a hora";
  if (tarde(instante)) return "Essa hora já passou";
  return `Agendar · ${quando(instante)}`;
}

export function useEscolha(data: string | null, h: Horarios, comAgora: boolean) {
  const [mexeu, setMexeu] = useState<Quando | null>(null);
  const [outra, setOutra] = useState(paraCampoData(data));
  const escolha = mexeu ?? escolhaInicial(data, h, comAgora);
  return {
    escolha,
    setEscolha: setMexeu,
    outra,
    // Escrever o dia e a hora fixa a escolha (os horários do Buffer, se chegarem depois, não a trocam).
    setOutra: (v: string) => { setOutra(v); setMexeu("outra"); },
    instante: instanteDa(escolha, h, outra),
  };
}
