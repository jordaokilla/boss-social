"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { LayoutGrid, LogOut } from "lucide-react";
import { BotaoTema } from "@/components/Tema";
import { BASE_DE_TESTES, PAINEL_DO_BOSS, PLANOS_DO_BOSS } from "@/lib/config";
import { PAPEL } from "@/lib/formato";
import { useSessao } from "@/lib/sessao";
import type { Eu, Papel } from "@/lib/tipos";

export function Carregar({ texto = "A carregar…" }: { texto?: string }) {
  return <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted" role="status">{texto}</div>;
}

export function Aviso({ titulo, texto, children }: { titulo: string; texto: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="card w-full max-w-sm p-6 text-center">
        <h1 className="h-title">{titulo}</h1>
        <p className="mt-2 text-[15px] text-muted">{texto}</p>
        {children && <div className="mt-5 flex flex-col gap-2">{children}</div>}
      </div>
    </div>
  );
}

function Navegacao({ eu }: { eu: Eu }) {
  const caminho = usePathname();
  const itens: { href: string; nome: string; activo: boolean }[] = [
    { href: "/hoje", nome: "Hoje", activo: caminho === "/hoje" },
    { href: "/quadro", nome: "Posts", activo: caminho === "/quadro" || caminho === "/post" },
    { href: "/marcas", nome: "Clientes", activo: caminho === "/marcas" || caminho === "/marca" },
  ];
  if (eu.papel === "gestor") itens.push({ href: "/gestao", nome: "Gestão", activo: caminho === "/gestao" || caminho === "/ligar" });
  return (
    <nav aria-label="Principal" className="container-x flex gap-1.5 overflow-x-auto pb-2.5">
      {itens.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.activo ? "page" : undefined} className={`tab ${i.activo ? "tab-on" : ""}`}>
          {i.nome}
        </Link>
      ))}
    </nav>
  );
}

/**
 * Moldura dos ecrãs da agência: confere a sessão e o papel, mostra o cabeçalho e a navegação.
 * `papeis` são os papéis que podem abrir o ecrã (por omissão, os dois).
 */
export function Moldura({ papeis = ["gestor", "criador"], children }: { papeis?: Papel[]; children: (eu: Eu) => React.ReactNode }) {
  const { estado, sair, recarregar } = useSessao();
  const router = useRouter();

  // Sem sessão, ou com o segundo factor por confirmar: o ecrã de entrada trata disso.
  const semSessao = estado.fase === "sem_sessao" || estado.fase === "codigo" || estado.fase === "activar_factor";
  const porConfigurar = estado.fase === "pronto" && !estado.eu.activo && estado.eu.gere_empresa;
  useEffect(() => {
    // Sem sessão (por exemplo, ao abrir o link de um post): depois de entrar volta a este ecrã.
    if (semSessao) router.replace(`/entrar?voltar=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    else if (porConfigurar) router.replace("/configurar");
  }, [semSessao, porConfigurar, router]);

  if (estado.fase === "erro") {
    return (
      <Aviso titulo="Não foi possível carregar" texto={estado.erro}>
        <button type="button" className="btn btn-primary" onClick={recarregar}>Tentar de novo</button>
        <button type="button" className="btn btn-ghost" onClick={sair}>Sair</button>
      </Aviso>
    );
  }
  if (estado.fase !== "pronto" || porConfigurar) return <Carregar />;
  const eu = estado.eu;
  if (!eu.company_id) {
    return (
      <Aviso titulo="Conta sem empresa" texto="Esta conta do BOSS ainda não está ligada a uma empresa.">
        <button type="button" className="btn btn-ghost" onClick={sair}>Sair</button>
      </Aviso>
    );
  }
  if (!eu.activo) {
    return (
      <Aviso
        titulo={eu.ja_configurado ? "BOSS Social desligado" : "BOSS Social por ligar"}
        texto={eu.ja_configurado
          ? `O BOSS Social está desligado em ${eu.empresa}. O dono ou um gestor da empresa pode voltar a ligá-lo.`
          : `O BOSS Social ainda não está ligado em ${eu.empresa}. Peça ao dono ou a um gestor da empresa para o ligar.`}
      >
        <button type="button" className="btn btn-ghost" onClick={sair}>Sair</button>
      </Aviso>
    );
  }
  if (!eu.papel) {
    return (
      <Aviso titulo="Sem acesso ao BOSS Social" texto="A sua conta ainda não tem um papel na agência. Peça a um gestor para lho dar em Gestão › Equipa.">
        <button type="button" className="btn btn-primary" onClick={() => recarregar()}>Já me deram: tentar de novo</button>
        <button type="button" className="btn btn-ghost" onClick={sair}>Sair</button>
      </Aviso>
    );
  }
  if (!papeis.includes(eu.papel)) {
    return (
      <Aviso titulo="Este ecrã é só para gestores" texto={`A sua conta entra como ${PAPEL[eu.papel].toLowerCase()}.`}>
        <Link href="/hoje" className="btn btn-primary">Ir para o meu ecrã</Link>
      </Aviso>
    );
  }

  return (
    <>
      {BASE_DE_TESTES && (
        <p className="bg-strong px-4 py-1 text-center text-xs font-semibold text-on-strong print:hidden">Base de testes · nada aqui é publicado nas redes a sério</p>
      )}
      {eu.demonstracao && (
        <p className="bg-strong px-4 py-1 text-center text-xs font-semibold text-on-strong print:hidden">Demonstração · agência e clientes de exemplo</p>
      )}
      <header className="sticky top-0 z-30 border-b border-line bg-surface print:hidden">
        <div className="container-x flex h-14 items-center justify-between gap-3">
          <Link href="/hoje" className="flex min-w-0 items-center gap-2.5">
            <Image src="/boss.png" alt="BOSS" width={96} height={96} className="h-8 w-8 rounded-lg" />
            <span className="min-w-0">
              <span className="block truncate font-display text-[15px] leading-tight font-bold">{eu.agencia?.nome ?? "BOSS Social"}</span>
              <span className="block truncate text-xs leading-tight text-muted">{eu.nome} · {PAPEL[eu.papel]}</span>
            </span>
          </Link>
          <span className="flex shrink-0 items-center gap-1">
            <a href={PAINEL_DO_BOSS} className="btn btn-ghost btn-sm shrink-0" aria-label="Ir para o BOSS">
              <LayoutGrid size={15} aria-hidden />
              <span className="hidden sm:inline">BOSS</span>
            </a>
            <BotaoTema />
            <button type="button" onClick={sair} className="btn btn-ghost btn-sm shrink-0" aria-label="Sair da conta">
              <LogOut size={15} aria-hidden />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </span>
        </div>
        <Navegacao eu={eu} />
      </header>
      {eu.modulo === "suspenso" && (
        <div className="border-b border-line bg-danger-soft print:hidden" role="status">
          <p className="container-x py-2.5 text-sm font-medium text-danger">
            O plano da empresa já não inclui o BOSS Social. Pode consultar o que já fez, mas não criar posts nem publicar.{" "}
            {eu.gere_empresa ? <a className="font-bold underline" href={PLANOS_DO_BOSS}>Renovar ou subir de plano</a> : "Fale com o dono ou um gestor da empresa."}
          </p>
        </div>
      )}
      <main className="container-x flex-1 py-5">{children(eu)}</main>
    </>
  );
}
