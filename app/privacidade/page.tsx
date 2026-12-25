import type { Metadata } from "next";
import Link from "next/link";
import { CONTACTO, PaginaLegal, RESPONSAVEL } from "@/components/PaginaLegal";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como o BOSS Social trata os dados das agências, dos seus clientes e das pessoas que interagem com as suas redes.",
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <PaginaLegal titulo="Política de privacidade">
      <p>
        O BOSS Social (social.boss.ao) é o módulo do BOSS com que as agências e os gestores de redes sociais preparam,
        aprovam e publicam os posts dos seus clientes, e acompanham os resultados. O responsável pelo tratamento dos dados é
        a {RESPONSAVEL}, em Angola, nos termos da Lei n.º 22/11, de 17 de Junho (Lei da Protecção de Dados Pessoais).
      </p>

      <h2>Que dados tratamos</h2>
      <ul>
        <li>Da agência e da sua equipa: nome, e-mail e o papel de cada pessoa na conta do BOSS.</li>
        <li>Dos clientes da agência: a ficha da marca, os contactos que a agência escreve, os posts, as legendas e os ficheiros.</li>
        <li>Das contas ligadas (Buffer, Facebook, Instagram): o nome e a imagem das páginas e contas, e as chaves de acesso.
          As chaves ficam cifradas no cofre da base de dados e só o servidor as lê: nenhum ecrã as mostra.</li>
        <li>Os números públicos e de estatística dos posts (alcance, visualizações, gostos, comentários, partilhas e guardados).</li>
        <li>Nas respostas automáticas, quando a agência as liga: o identificador e o nome de utilizador de quem comenta ou envia
          mensagem à página ou conta do cliente, e o texto do comentário ou da mensagem, só para enviar a resposta que a agência definiu.</li>
      </ul>

      <h2>Para que os usamos</h2>
      <ul>
        <li>Publicar os posts nas redes escolhidas, à hora marcada.</li>
        <li>Mostrar à agência e ao cliente os resultados dos posts e sugerir ideias com base no que resultou melhor.</li>
        <li>Responder, em nome da página ou da conta do cliente, aos comentários e às mensagens que a agência escolheu.</li>
      </ul>
      <p>
        Não vendemos dados, não os usamos para publicidade e não os partilhamos com terceiros, além dos serviços que fazem o
        BOSS funcionar: o alojamento da base de dados (Supabase), o armazenamento de ficheiros (Cloudflare), o Buffer e a Meta
        (para publicar e ler os números) e o serviço de inteligência artificial que propõe ideias e legendas, que recebe só a
        ficha da marca e textos de posts, sem contactos.
      </p>

      <h2>Quanto tempo os guardamos</h2>
      <p>
        Enquanto a conta da agência estiver activa. Os comentários e as mensagens recebidos para as respostas automáticas
        guardam-se no máximo 90 dias. Quando a agência desliga uma conta ou apaga um cliente, as chaves e os dados dessa conta
        deixam de ser usados e são apagados.
      </p>

      <h2>Os seus direitos</h2>
      <p>
        Pode pedir para ver, corrigir ou apagar os seus dados, ou opor-se ao seu tratamento, escrevendo para{" "}
        <a className="font-semibold underline" href={`mailto:${CONTACTO}`}>{CONTACTO}</a>. Para apagar os dados que nos chegaram
        do Facebook, do Instagram ou do Messenger, siga os passos em <Link className="font-semibold underline" href="/eliminar-dados">Eliminar os seus dados</Link>.
        Pode também apresentar queixa à Agência de Protecção de Dados de Angola.
      </p>

      <h2>Segurança</h2>
      <p>
        As ligações são cifradas, cada agência só vê os seus próprios dados e as chaves de acesso às redes ficam guardadas num
        cofre cifrado. Avisaremos as pessoas afectadas se houver uma falha de segurança que ponha os seus dados em risco.
      </p>

      <h2>Alterações</h2>
      <p>Quando esta política mudar, a data no topo é actualizada. As alterações importantes são avisadas no próprio BOSS.</p>
    </PaginaLegal>
  );
}
