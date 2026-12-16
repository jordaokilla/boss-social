// A contagem da legenda em cada rede (lib/limites.ts), com os mesmos casos que a base (social._tamanho_rede) e as
// funções do appbossao (supabase/functions/_shared/social-limites.ts) usam.
// Uso: node --no-warnings --test base-de-testes/limites.test.mjs   (Node 22.18 ou mais novo: lê o TypeScript sozinho)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  LIMITES, legendaPara, limite, mensagemAcima, pesoX, redesAcima, tamanho, temSinaisProibidos, temVersao,
} from "../lib/limites.ts";

const { casos } = JSON.parse(readFileSync(new URL("./limites_casos.json", import.meta.url), "utf8"));
const texto = (partes) => partes.map(([t, n]) => t.repeat(n)).join("");

test("os casos comuns contam como a base", () => {
  assert.ok(casos.length >= 20);
  for (const c of casos) assert.equal(tamanho(texto(c.partes), c.rede), c.tamanho, c.nome);
});

test("X: links, emojis, acentos e mudanças de linha", () => {
  assert.equal(tamanho("a".repeat(280), "x"), 280);
  assert.equal(tamanho("a".repeat(281), "x"), 281);
  // Um link conta sempre 23, seja qual for o tamanho.
  assert.equal(tamanho("https://boss.ao/uma/pagina/muito/comprida/com/muitas/letras?x=1", "x"), 23);
  assert.equal(tamanho("Veja www.boss.ao.", "x"), 5 + 23 + 1);
  // Um domínio sem http também é link.
  assert.equal(tamanho("boss.ao", "x"), 23);
  // Emoji: 2; com tom de pele ou juntos (família) não conta mais por cada pedaço invisível.
  assert.equal(tamanho("😀", "x"), 2);
  assert.equal(tamanho("👍🏽", "x"), 2);
  assert.equal(pesoX("👨‍👩‍👧"), 6);
  // Acentos: 1, escritos de uma vez ou com o acento à parte (fica igual depois de normalizar).
  assert.equal(tamanho("ação", "x"), 4);
  assert.equal(tamanho("ação", "x"), 4);
  // Mudança de linha: 1 no X, 2 no Instagram.
  assert.equal(tamanho("a\nb", "x"), 3);
  assert.equal(tamanho("a\nb", "instagram"), 4);
  // Letras chinesas e japonesas contam 2.
  assert.equal(tamanho("日本", "x"), 4);
});

test("limites de cada rede", () => {
  assert.equal(limite("x"), 280);
  assert.equal(limite("threads"), 500);
  assert.equal(limite("instagram"), 2196);
  assert.equal(limite("tiktok", "imagem", false), 4000);
  assert.equal(limite("tiktok", "reel", false), 2200);
  assert.equal(limite("tiktok", "carrossel", true), 2200);
  assert.equal(LIMITES.facebook, 5000);
  // O YouTube conta bytes e não aceita < nem >.
  assert.equal(tamanho("Preço < 5000 Kz", "youtube"), 16);
  assert.ok(temSinaisProibidos("a < b", "youtube"));
  assert.ok(!temSinaisProibidos("a < b", "x"));
});

test("a versão de uma rede e o que passa o limite", () => {
  const longa = "a".repeat(400);
  const p = { legenda: longa, legendas_rede: { x: "  curta  " }, redes: ["instagram", "x", "threads"], formato: "imagem" };
  assert.equal(legendaPara(p, "x"), "curta");
  assert.equal(legendaPara(p, "instagram"), longa);
  assert.ok(temVersao(p, "x"));
  assert.ok(!temVersao({ legendas_rede: { x: " \n " } }, "x"));
  assert.deepEqual(redesAcima(p), []);
  const sem = { ...p, legendas_rede: {}, legenda: "a".repeat(600) };
  assert.deepEqual(redesAcima(sem).map((a) => a.rede), ["x", "threads"]);
  assert.equal(mensagemAcima(redesAcima(sem)),
    "A legenda não cabe no X (280) nem no Threads (500). Escreva uma versão para cada uma ou tire-as das redes.");
  assert.equal(mensagemAcima(redesAcima({ ...p, legendas_rede: {} })),
    "A legenda passa os 280 caracteres do X. Escreva a versão para o X ou tire o X das redes.");
  assert.equal(mensagemAcima(redesAcima({ ...p, legendas_rede: { x: "b".repeat(301) } })),
    "A versão para o X tem 301 de 280 caracteres. Encurte-a ou tire o X das redes.");
  assert.equal(mensagemAcima(redesAcima({ legenda: "Preço <b>", redes: ["youtube"], formato: "video" }, true)),
    "O YouTube não aceita os sinais < e > na legenda. Tire-os ou escreva a versão para o YouTube.");
  assert.equal(mensagemAcima([]), null);
});
