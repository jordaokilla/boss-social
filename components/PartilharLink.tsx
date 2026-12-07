"use client";
import { useState } from "react";
import { Check, Copy, Mail, MessageCircle } from "lucide-react";
import { telemovel } from "@/lib/formato";
import type { LinkAprovacao } from "@/lib/tipos";

export const enderecoDoLink = (codigo: string) => `${window.location.origin}/a?c=${codigo}`;

/** Copia texto e mostra «Copiado» por um momento. */
export function BotaoCopiar({ texto, nome = "Copiar", className = "btn btn-ghost" }: { texto: () => string; nome?: string; className?: string }) {
  const [feito, setFeito] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => {
      try {
        await navigator.clipboard.writeText(texto());
        setFeito(true);
        setTimeout(() => setFeito(false), 1800);
      } catch { /* sem permissão para a área de transferência: a pessoa copia à mão */ }
    }}>
      {feito ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{feito ? "Copiado" : nome}
    </button>
  );
}

/**
 * O link de aprovação do cliente, para a agência enviar do seu próprio WhatsApp ou e-mail.
 * O BOSS não envia nada sozinho: é a pessoa da agência que partilha.
 */
export function PartilharLink({ link, marca, aprova = true, lembrete = false }: { link: LinkAprovacao; marca: string; aprova?: boolean; /** A mensagem lembra o cliente dos posts que já lá estão à espera. */ lembrete?: boolean }) {
  const url = enderecoDoLink(link.codigo);
  const ola = link.contacto_nome ? `Olá, ${link.contacto_nome.split(" ")[0]}.` : "Olá.";
  const lembra = lembrete && aprova && link.a_espera > 0;
  const texto = lembra
    ? `${ola} Ainda tem ${link.a_espera === 1 ? "1 post" : `${link.a_espera} posts`} de ${marca} à espera da sua aprovação. Pode ver e aprovar aqui: ${url}`
    : aprova
      ? `${ola} Os posts de ${marca} estão prontos para ver e aprovar aqui: ${url}`
      : `${ola} Pode ver aqui os posts de ${marca}, os que estão prontos e os que já saíram: ${url}`;
  const assunto = lembra ? `Posts de ${marca} à espera de aprovação` : aprova ? `Posts de ${marca} para aprovar` : `Posts de ${marca}`;
  const tel = telemovel(link.contacto_telefone);
  return (
    <div className="space-y-3">
      {lembra && <p className="rounded-xl border border-line px-3.5 py-3 text-[15px]">{texto}</p>}
      {!lembra && <p className="rounded-xl bg-divider px-3.5 py-3 font-mono text-[13px] break-all select-all">{url}</p>}
      <div className="grid grid-cols-2 gap-2">
        <a className={`btn col-span-2 ${aprova ? "btn-primary" : "btn-ghost"}`} target="_blank" rel="noreferrer" href={`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(texto)}`}>
          <MessageCircle size={16} aria-hidden />WhatsApp
        </a>
        <BotaoCopiar texto={() => (lembra ? texto : url)} nome={lembra ? "Copiar texto" : "Copiar link"} />
        <a className="btn btn-ghost" href={`mailto:${link.contacto_email ?? ""}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(texto)}`}>
          <Mail size={16} aria-hidden />E-mail
        </a>
      </div>
      {!tel && <p className="text-xs text-muted">Sem o telemóvel de quem aprova na ficha do cliente, o WhatsApp abre para escolher a conversa.</p>}
      <p className="text-xs text-muted">
        O link é sempre o mesmo para este cliente e não pede conta nem palavra-passe: {aprova ? "mostra todos os posts à espera dele." : "mostra os posts prontos e os já publicados, sem lhe pedir para aprovar."}
        {link.visto_em ? " O cliente já o abriu." : " O cliente ainda não o abriu."}
      </p>
    </div>
  );
}
