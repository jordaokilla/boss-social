-- BOSS Social · base de testes · uma ligação ao Buffer com uma chave falsa (o Buffer verdadeiro recusa-a).
-- Corre-se com a chave de serviço, depois de provas_base.mjs ligar o módulo. Pode repetir-se: repõe a ligação activa.
select social._ligacao_guardar((select id from auth.users where email = 'dona@social.teste'),
  '{"tipo":"buffer","nome":"Buffer · conta de teste","conta_id":"org-de-teste","segredo":"chave-falsa-de-teste-000000","canais":[{"externo_id":"canal-ig-teste","rede":"instagram","nome":"Doce Lar (teste)"},{"externo_id":"canal-fb-teste","rede":"facebook","nome":"Doce Lar FB (teste)"}]}'::jsonb);
