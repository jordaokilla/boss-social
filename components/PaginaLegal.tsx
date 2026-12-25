import Image from "next/image";
import Link from "next/link";

/**
 * O responsável pelos dados e o contacto que aparecem nas páginas públicas de privacidade e de eliminação de dados
 * (a Meta exige as duas para a aplicação do Instagram e do Messenger). Mude aqui, num só sítio.
 */
export const RESPONSAVEL = "BWE VIP GROUP (SU), LDA";
export const CONTACTO = "geral@boss.ao";
export const ACTUALIZADA = "26 de Dezembro de 2026";

/** Moldura simples das páginas públicas: sem conta, sem menu, legível no telemóvel e na impressão. */
export function PaginaLegal({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <main className="container-x mx-auto w-full max-w-2xl py-8">
      <Link href="/" className="mb-6 inline-flex items-center gap-2 font-display text-base font-bold">
        <Image src="/icone-192.png" alt="" width={28} height={28} className="rounded-lg" />
        BOSS Social
      </Link>
      <article className="card space-y-4 p-5 text-[15px] leading-relaxed sm:p-7 [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-base [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal">
        <header>
          <h1 className="h-title">{titulo}</h1>
          <p className="text-sm text-muted">Última actualização: {ACTUALIZADA}</p>
        </header>
        {children}
      </article>
      <p className="mt-4 flex gap-4 text-sm text-muted">
        <Link href="/privacidade" className="underline-offset-2 hover:underline">Política de privacidade</Link>
        <Link href="/eliminar-dados" className="underline-offset-2 hover:underline">Eliminar os seus dados</Link>
      </p>
    </main>
  );
}
