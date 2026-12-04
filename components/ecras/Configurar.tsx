"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, mensagem } from "@/lib/api";
import { PLANOS_DO_BOSS } from "@/lib/config";
import { useSessao } from "@/lib/sessao";
import { Aviso, Carregar } from "@/components/Moldura";

/** Primeira vez: o dono ou um gestor liga o BOSS Social na sua empresa. */
export function Configurar() {
  const { estado, recarregar, sair } = useSessao();
  const router = useRouter();
  const [nome, setNome] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const semSessao = estado.fase === "sem_sessao";
  const jaLigado = estado.fase === "pronto" && estado.eu.activo;
  useEffect(() => {
    if (semSessao) router.replace("/entrar");
    else if (jaLigado) router.replace("/marcas");
  }, [semSessao, jaLigado, router]);

  if (estado.fase !== "pronto" || jaLigado) return <Carregar />;
  const eu = estado.eu;
  if (!eu.gere_empresa) {
    return (
      <Aviso titulo={eu.ja_configurado ? "BOSS Social desligado" : "BOSS Social por ligar"} texto={`Só o dono ou um gestor de ${eu.empresa ?? "a empresa"} pode ligar o BOSS Social.`}>
        <button type="button" className="btn btn-ghost" onClick={sair}>Sair</button>
      </Aviso>
    );
  }
  // O plano da empresa não deixa ligar o módulo (BOSS Factura ou Solo, subscrição terminada, limite de módulos).
  if (eu.bloqueio) {
    return (
      <Aviso titulo="O plano não inclui o BOSS Social" texto={eu.bloqueio}>
        <a className="btn btn-primary" href={PLANOS_DO_BOSS}>Ver os planos</a>
        <button type="button" className="btn btn-ghost" onClick={sair}>Sair</button>
      </Aviso>
    );
  }
  const valor = nome ?? eu.empresa ?? "";
  const voltar = eu.ja_configurado;

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <form
        className="card w-full max-w-md space-y-5 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setErro(null);
          setOcupado(true);
          try {
            await api.activar(valor);
            await recarregar();
            router.replace("/marcas");
          } catch (err) {
            setErro(mensagem(err));
            setOcupado(false);
          }
        }}
      >
        <div className="flex items-center gap-3">
          <Image src="/boss.png" alt="BOSS" width={96} height={96} className="h-11 w-11 rounded-xl" priority />
          <h1 className="h-title">{voltar ? "Voltar a ligar o BOSS Social" : "Ligar o BOSS Social"}</h1>
        </div>
        {voltar ? (
          <p className="text-[15px] text-muted">
            O BOSS Social de <strong className="text-ink">{eu.empresa}</strong> está desligado. Ao ligar, volta tudo como estava:
            clientes, posts, links de aprovação e contas ligadas.
          </p>
        ) : (
          <>
            <p className="text-[15px] text-muted">
              O BOSS Social fica ligado a <strong className="text-ink">{eu.empresa}</strong>. A seguir cria os seus clientes (a marca
              de cada um), prepara os posts, envia o link para o cliente aprovar e publica nas redes.
            </p>
            <div>
              <label className="field-label" htmlFor="c-nome">Nome da agência</label>
              <input id="c-nome" className="field" value={valor} onChange={(e) => setNome(e.target.value)} required maxLength={120} />
              <p className="hint">É o nome que os seus clientes vêem no link de aprovação.</p>
            </div>
          </>
        )}
        {erro && <p className="text-sm font-medium text-danger" role="alert">{erro}</p>}
        <button type="submit" className="btn btn-primary w-full" disabled={ocupado || !valor.trim()}>{ocupado ? "A ligar…" : voltar ? "Voltar a ligar" : "Ligar o BOSS Social"}</button>
        <button type="button" className="btn btn-ghost w-full" onClick={sair}>Sair</button>
      </form>
    </div>
  );
}
