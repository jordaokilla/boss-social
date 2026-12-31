"use client";
import { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { doCampoData, jaPassou, paraCampoData, quando } from "@/lib/formato";

/** Quando publicar: agora, no próximo espaço livre do Buffer, em primeiro na fila do Buffer, ou noutro dia e hora. */
export type Quando = "agora" | "livre" | "fila" | "outra";

export interface Horarios { livre: string | null; fila: string | null; carregando: boolean; aviso: string | null }

/** A escolha que o ecrã mostra primeiro: a data já marcada, ou o próximo espaço livre do Buffer. */
export function escolhaInicial(data: string | null, h: Horarios): Quando {
  const igual = (a: string | null) => !!a && !!data && paraCampoData(a) === paraCampoData(data);
  if (igual(h.livre)) return "livre";
  if (igual(h.fila)) return "fila";
  if (data) return "outra";
  if (h.livre) return "livre";
  if (h.fila) return "fila";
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
 * O passo de publicar, num só sítio: escolhe-se quando e carrega-se num botão. As opções do Buffer só aparecem
 * quando o post tem redes no Buffer; «Agora» só quando há redes que se publicam sozinhas.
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
  const opcoes: { q: Quando; titulo: string; detalhe: string | null }[] = [];
  if (comAgora) opcoes.push({ q: "agora", titulo: rotuloAgora, detalhe: null });
  if (comBuffer && horarios.livre) opcoes.push({ q: "livre", titulo: "Próximo espaço livre", detalhe: quando(horarios.livre) });
  if (comBuffer && horarios.fila) opcoes.push({ q: "fila", titulo: "Primeiro da fila", detalhe: quando(horarios.fila) });
  opcoes.push({ q: "outra", titulo: "Escolher dia e hora", detalhe: null });
  const so = opcoes.length === 1;
  return (
    <fieldset disabled={desactivado}>
      <legend className="field-label">{so && opcional ? "Quando publicar (opcional, só para lembrar)" : "Quando publicar"}</legend>
      {!so && (
        <div className="space-y-2">
          {opcoes.map((o) => {
            const on = escolha === o.q;
            return (
              <label key={o.q} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${on ? "border-accent bg-accent-soft" : "border-line hover:border-accent"}`}>
                <input type="radio" name="quando" className="size-4 shrink-0 accent-[var(--color-accent)]" checked={on} onChange={() => onEscolha(o.q)} />
                <span className="min-w-0 text-[15px]">
                  <span className="font-semibold text-ink">{o.titulo}</span>
                  {o.detalhe && <span className="text-muted"> · {o.detalhe}</span>}
                </span>
              </label>
            );
          })}
        </div>
      )}
      {(so || escolha === "outra") && (
        <div className={so ? "" : "mt-2"}>
          <label className="sr-only" htmlFor="p-data">Dia e hora</label>
          <input id="p-data" type="datetime-local" className="field" value={outra} onChange={(e) => onOutra(e.target.value)} />
        </div>
      )}
      <p className="hint mt-1.5">
        Hora de Luanda.
        {comBuffer && horarios.carregando && " A ler os horários do Buffer…"}
        {comBuffer && horarios.aviso && ` ${horarios.aviso}`}
      </p>
    </fieldset>
  );
}

/** O aviso de um post já marcado: sai sozinho a essa hora. */
export function Marcado({ data }: { data: string }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-line p-3.5 text-[15px]">
      <CalendarCheck size={18} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
      <span>Agendado: sai sozinho <strong>{quando(data)}</strong> nas redes ligadas.</span>
    </p>
  );
}

/** O texto do botão principal para a escolha feita. */
export function rotuloDoBotao(escolha: Quando, instante: string | null, verbo = "Publicar"): string {
  if (escolha === "agora") return `${verbo} agora`;
  if (!instante) return "Escolha o dia e a hora";
  if (jaPassou(instante)) return "Essa hora já passou";
  return `Agendar · ${quando(instante)}`;
}

export function useEscolha(data: string | null, h: Horarios) {
  const [mexeu, setMexeu] = useState<Quando | null>(null);
  const [outra, setOutra] = useState(paraCampoData(data));
  const escolha = mexeu ?? escolhaInicial(data, h);
  return { escolha, setEscolha: setMexeu, outra, setOutra, instante: instanteDa(escolha, h, outra), mexeu: mexeu !== null };
}
