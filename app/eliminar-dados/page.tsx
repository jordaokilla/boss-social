import type { Metadata } from "next";
import Link from "next/link";
import { CONTACTO, PaginaLegal } from "@/components/PaginaLegal";

export const metadata: Metadata = {
  title: "Eliminar os seus dados",
  description: "Como pedir ao BOSS Social para apagar os dados que recebeu do Facebook, do Instagram ou do Messenger.",
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <PaginaLegal titulo="Eliminar os seus dados">
      <p>
        Pode pedir em qualquer altura para o BOSS Social apagar os dados que recebeu sobre si do Facebook, do Instagram ou do
        Messenger, incluindo os comentários e as mensagens usados nas respostas automáticas.
      </p>

      <h2>Se ligou uma página ou conta sua ao BOSS Social</h2>
      <ol>
        <li>No Facebook, abra Definições e privacidade › Definições › Aplicações e sites (no Instagram: Definições › Aplicações e sites).</li>
        <li>Escolha «BOSS Social» e carregue em «Remover». O BOSS Social deixa logo de ter acesso à página ou à conta.</li>
        <li>Para apagarmos também o que já guardámos, envie um e-mail como indicado abaixo.</li>
      </ol>

      <h2>Se comentou ou enviou mensagem a uma marca que usa o BOSS Social</h2>
      <p>Envie um e-mail como indicado abaixo, com o nome da página ou da conta a que escreveu.</p>

      <h2>Como pedir</h2>
      <p>
        Escreva para <a className="font-semibold underline" href={`mailto:${CONTACTO}?subject=${encodeURIComponent("Eliminar os meus dados do BOSS Social")}`}>{CONTACTO}</a>{" "}
        com o assunto «Eliminar os meus dados do BOSS Social», o seu nome de utilizador no Facebook ou no Instagram e, se
        souber, a página ou a conta em causa. Apagamos os dados no prazo de 30 dias e respondemos a confirmar.
      </p>
      <p className="text-sm text-muted">
        Mais detalhes na <Link className="underline" href="/privacidade">Política de privacidade</Link>.
      </p>
    </PaginaLegal>
  );
}
