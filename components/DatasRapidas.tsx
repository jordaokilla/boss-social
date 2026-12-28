"use client";
import { hojeEmLuanda, somaDias } from "@/lib/formato";

/** A hora agora em Luanda (0–23). */
function horaEmLuanda(): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Luanda", hour: "2-digit", hour12: false }).format(new Date())) % 24;
}

/** Os atalhos para marcar a data com um toque: hoje à tarde, amanhã, sábado. Os valores são para um campo «datetime-local». */
export function atalhosDeData(): { rotulo: string; valor: string }[] {
  const hoje = hojeEmLuanda();
  const amanha = somaDias(hoje, 1);
  const semana = new Date(`${hoje}T12:00:00Z`).getUTCDay(); // 0 = domingo
  const sabado = somaDias(hoje, ((6 - semana + 7) % 7) || 7);
  const lista: { rotulo: string; valor: string }[] = [];
  if (horaEmLuanda() < 17) lista.push({ rotulo: "Hoje às 18h", valor: `${hoje}T18:00` });
  lista.push({ rotulo: "Amanhã às 9h", valor: `${amanha}T09:00` }, { rotulo: "Amanhã às 18h", valor: `${amanha}T18:00` });
  if (sabado !== amanha) lista.push({ rotulo: "Sábado às 10h", valor: `${sabado}T10:00` });
  else lista.push({ rotulo: "Amanhã (sábado) às 10h", valor: `${sabado}T10:00` });
  return lista;
}

/** Botões pequenos por baixo do campo da data, para não ter de abrir o calendário do telemóvel. */
export function DatasRapidas({ valor, onMudar, antes = [] }: {
  valor: string;
  onMudar: (v: string) => void;
  /** Opções que vêm primeiro no mesmo grupo (os horários do Buffer). */
  antes?: { rotulo: string; valor: string }[];
}) {
  const atalhos = [...antes, ...atalhosDeData().filter((a) => !antes.some((b) => b.valor === a.valor))];
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Escolher a data com um toque">
      {atalhos.map((a) => (
        <button key={a.rotulo} type="button" aria-pressed={valor === a.valor}
          className={`min-h-11 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${valor === a.valor ? "border-accent bg-accent-soft text-accent-text" : "border-line text-muted hover:border-accent hover:text-ink"}`}
          onClick={() => onMudar(a.valor)}>
          {a.rotulo}
        </button>
      ))}
      {valor && (
        <button type="button" className="min-h-11 rounded-full border border-line px-3.5 text-[13px] font-semibold text-muted hover:text-ink" onClick={() => onMudar("")}>Tirar a data</button>
      )}
    </div>
  );
}
