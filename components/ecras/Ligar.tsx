"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, mensagem } from "@/lib/api";
import { Aviso, Carregar, Moldura } from "@/components/Moldura";

/** O regresso do Facebook depois de a pessoa autorizar o BOSS Social: troca o código pelas contas e volta à Gestão. */
export function Ligar() {
  return <Moldura papeis={["gestor"]}>{() => <Concluir />}</Moldura>;
}

function Concluir() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const feito = useRef(false);
  useEffect(() => {
    // O código só serve uma vez: não se repete o pedido.
    if (feito.current) return;
    feito.current = true;
    const q = new URLSearchParams(window.location.search);
    const code = q.get("code");
    const state = q.get("state");
    const falhou = (texto: string) => setTimeout(() => setErro(texto), 0);
    if (q.get("error") || !code || !state) {
      return void falhou(q.get("error") === "access_denied" ? "Não autorizou a ligação no Facebook. Nada foi ligado." : "O Facebook não concluiu a ligação. Tente de novo.");
    }
    api.metaFim(code, state)
      .then((r) => {
        try { if (r.ignorados.length) sessionStorage.setItem("social-ignorados", JSON.stringify(r.ignorados)); } catch { /* sem armazenamento */ }
        router.replace("/gestao");
      })
      .catch((err) => setErro(mensagem(err)));
  }, [router]);
  if (!erro) return <Carregar texto="A ligar as contas do Facebook e do Instagram…" />;
  return (
    <Aviso titulo="Não foi possível ligar" texto={erro}>
      <Link href="/gestao" className="btn btn-primary">Voltar à Gestão</Link>
    </Aviso>
  );
}
