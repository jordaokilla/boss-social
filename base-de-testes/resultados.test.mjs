// As contas do separador «Resultados» (lib/resultados.ts): números, comparações e lições.
// Uso: node --no-warnings --test base-de-testes/resultados.test.mjs   (Node 22.18 ou mais novo: lê o TypeScript sozinho)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  diaDaSemana, duracaoTexto, horaEmLuanda, licoes, mediana, numero, ordenar, pct, periodoDoDia, variacao,
} from "../lib/resultados.ts";

let seq = 0;
const post = (o = {}) => ({
  id: `p${++seq}`, rede: "instagram", publicado_em: "2026-12-10T18:00:00Z", formato: "imagem", duracao: null, texto: "Olá",
  capa: null, link: null, numeros: {}, alcance: 100, envolvimento: 2, numeros_em: null, post: null, ...o,
});

test("mediana, variação e formatos de número", () => {
  assert.equal(mediana([]), null);
  assert.equal(mediana([3, 1, 2]), 2);
  assert.equal(mediana([4, 1, 2, 3]), 2.5);
  assert.equal(variacao(120, 100), 20);
  assert.equal(variacao(50, 100), -50);
  assert.equal(variacao(10, 0), null);
  assert.equal(variacao(null, 5), null);
  assert.equal(numero(950), "950");
  assert.equal(numero(34164), "34,2 mil");
  assert.equal(numero(1_250_000), "1,3 M");
  assert.equal(numero(null), "—");
  assert.equal(pct(13.74), "13,7%");
  assert.equal(duracaoTexto(45), "45 s");
  assert.equal(duracaoTexto(125), "2 min 5 s");
  assert.equal(duracaoTexto(120), "2 min");
});

test("hora e dia em Luanda (UTC+1)", () => {
  assert.equal(horaEmLuanda("2026-12-10T23:30:00Z"), 0);
  assert.equal(periodoDoDia("2026-12-10T23:30:00Z"), "madrugada");
  assert.equal(periodoDoDia("2026-12-10T10:00:00Z"), "manha");
  assert.equal(periodoDoDia("2026-12-10T17:00:00Z"), "noite");
  assert.equal(diaDaSemana("2026-12-12T23:30:00Z"), 0); // sábado 23h30 UTC já é domingo em Luanda
});

test("ordenar", () => {
  const a = post({ envolvimento: 1, alcance: 900, publicado_em: "2026-12-01T10:00:00Z" });
  const b = post({ envolvimento: 5, alcance: 100, publicado_em: "2026-12-03T10:00:00Z" });
  const c = post({ envolvimento: null, alcance: 50, publicado_em: "2026-12-02T10:00:00Z" });
  assert.deepEqual(ordenar([a, b, c], "envolvimento").map((x) => x.id), [b.id, a.id, c.id]);
  assert.deepEqual(ordenar([a, b, c], "alcance").map((x) => x.id), [a.id, b.id, c.id]);
  assert.deepEqual(ordenar([a, b, c], "recentes").map((x) => x.id), [b.id, c.id, a.id]);
});

test("sem posts suficientes não há lições", () => {
  assert.deepEqual(licoes(Array.from({ length: 7 }, () => post())), []);
});

test("vídeos longos contra curtos, e o pedido de comentários que não resulta", () => {
  const lista = [
    ...Array.from({ length: 4 }, () => post({ formato: "reel", duracao: 90, envolvimento: 4.4, numeros: { comments: 6 } })),
    ...Array.from({ length: 4 }, () => post({ formato: "reel", duracao: 20, envolvimento: 1.8, texto: "Comente BOSS", numeros: { comments: 0 } })),
    ...Array.from({ length: 4 }, () => post({ formato: "imagem", envolvimento: 2, numeros: { comments: 2 } })),
  ];
  const ls = licoes(lista);
  const d = ls.find((l) => l.id === "duracao");
  assert.ok(d, "lição da duração");
  assert.equal(d.titulo, "Vídeos com mais de 60 s");
  assert.match(d.texto, /4,4% de envolvimento \(4 posts\), contra 1,8% nos vídeos até 30 s/);
  const c = ls.find((l) => l.id === "comentarios");
  assert.ok(c, "lição dos comentários");
  assert.equal(c.titulo, "O pedido de comentários não resulta");
  assert.match(c.texto, /Os 4 posts que pedem comentários tiveram em mediana 0 comentários, contra 4 nos outros/);
  // ordenadas da mais forte para a mais fraca
  for (let i = 1; i < ls.length; i++) assert.ok(ls[i - 1].forca >= ls[i].forca);
});

test("diferenças pequenas e grupos com menos de 3 posts não dão lição", () => {
  const lista = [
    ...Array.from({ length: 5 }, () => post({ formato: "reel", envolvimento: 2.1 })),
    ...Array.from({ length: 5 }, () => post({ formato: "imagem", envolvimento: 2.0 })),
    ...Array.from({ length: 2 }, () => post({ formato: "carrossel", envolvimento: 9 })),
  ];
  assert.equal(licoes(lista).find((l) => l.id === "formato"), undefined);
});

test("as histórias não entram nas lições", () => {
  const lista = Array.from({ length: 10 }, () => post({ formato: "story", envolvimento: 50 }));
  assert.deepEqual(licoes(lista), []);
});
