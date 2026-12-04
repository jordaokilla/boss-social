-- BOSS Social · base de testes · a fila de publicação, passo a passo, com as funções que só a chave de serviço chama
-- (o que a função `social-publicar` faz quando o Buffer ou a Meta aceitam o envio). Não deixa nada na base: acaba
-- com um erro de propósito, que desfaz tudo e traz o resultado na mensagem («FILA: {...}»). Tudo `true` = passou.
do $$
declare
  v_dona uuid := (select id from auth.users where email = 'dona@social.teste');
  v_lig uuid; v_canal uuid; v_marca uuid; v_post uuid; v_post2 uuid; v_pub uuid;
  v jsonb; r jsonb := '{}'::jsonb; v_recusou boolean := false;
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_dona, 'role', 'authenticated')::text, true);
  v_lig := social._ligacao_guardar(v_dona, '{"tipo":"buffer","nome":"Buffer · conta de teste","conta_id":"org-de-teste","segredo":"chave-falsa-de-teste-000000","canais":[{"externo_id":"canal-ig-teste","rede":"instagram","nome":"Doce Lar (teste)"}]}'::jsonb);
  select id into v_canal from social.canais where ligacao_id = v_lig and rede = 'instagram';
  v_marca := (social.marca_guardar('{"nome":"Marca da fila (teste)","aprovacao":false,"redes":["instagram"]}'::jsonb) ->> 'id')::uuid;
  perform social.canal_atribuir(v_canal, v_marca);

  -- 1. um post pronto com rede ligada: sai na fila com tudo o que a função precisa
  v_post := (social.post_guardar(jsonb_build_object('marca_id', v_marca, 'titulo', 'Fila 1', 'legenda', 'Olá.', 'estado', 'preparar', 'formato', 'texto')) ->> 'id')::uuid;
  perform social.post_mover(v_post, 'pronto');
  r := r || jsonb_build_object('sem_data_nao_sai', jsonb_array_length(social._publicacoes_devidas(10, v_post)) = 0);
  perform social.publicar_agora(v_post);
  v := social._publicacoes_devidas(10, v_post);
  v_pub := (v -> 0 ->> 'id')::uuid;
  r := r || jsonb_build_object(
    'sai_na_fila', jsonb_array_length(v) = 1 and v -> 0 ->> 'tipo' = 'buffer' and v -> 0 ->> 'canal' = 'canal-ig-teste'
                   and v -> 0 ->> 'conta_id' = 'org-de-teste' and v -> 0 ->> 'legenda' = 'Olá.',
    'leva_a_chave_do_vault', v -> 0 ->> 'segredo' = 'chave-falsa-de-teste-000000',
    'nao_sai_duas_vezes', jsonb_array_length(social._publicacoes_devidas(10, v_post)) = 0);

  -- 2. o serviço aceitou mas ainda não publicou: fica por confirmar, e o post não se reabre
  perform social._publicacao_pendente(v_pub, 'p:post-do-buffer');
  r := r || jsonb_build_object('fica_a_confirmar', (select estado = 'a_confirmar' and externo_id = 'p:post-do-buffer' from social.publicacoes where id = v_pub));
  begin
    perform social.post_mover(v_post, 'preparar');
  exception when others then v_recusou := sqlerrm like '%está a ser enviado%';
  end;
  r := r || jsonb_build_object('nao_se_reabre_a_meio', v_recusou,
    'ainda_nao_e_hora_de_perguntar', jsonb_array_length(social._publicacoes_pendentes(10, null)) = 0);
  update social.publicacoes set confirmar_em = now() - interval '1 second' where id = v_pub;
  v := social._publicacoes_pendentes(10, null);
  r := r || jsonb_build_object('pergunta_se_na_hora', jsonb_array_length(v) = 1 and v -> 0 ->> 'externo' = 'p:post-do-buffer',
    'fica_reservado', jsonb_array_length(social._publicacoes_pendentes(10, null)) = 0 and jsonb_array_length(social._publicacoes_pendentes(10, v_post)) = 0);
  update social.publicacoes set confirmar_em = now() + interval '40 seconds' where id = v_pub;
  r := r || jsonb_build_object('quem_olha_para_o_post_pergunta_mais_cedo', jsonb_array_length(social._publicacoes_pendentes(10, v_post)) = 1);

  -- 3. saiu: a publicação fica publicada com o link, e o post (só com esta rede) fica publicado
  perform social._publicacao_resultado(v_pub, true, 'post-do-buffer', 'https://www.instagram.com/p/teste/');
  r := r || jsonb_build_object(
    'publicada_com_link', (select estado = 'publicada' and link = 'https://www.instagram.com/p/teste/' and externo_id = 'post-do-buffer' from social.publicacoes where id = v_pub),
    'post_publicado', (select estado = 'publicado' and publicado_em is not null from social.posts where id = v_post),
    'historico', (select count(*) = 2 from social.historico where post_id = v_post and tipo = 'publicado' and quem_tipo = 'sistema'));

  -- 4. falha passageira: volta à fila mais tarde, até três tentativas; depois fica «falhou»
  v_post2 := (social.post_guardar(jsonb_build_object('marca_id', v_marca, 'titulo', 'Fila 2', 'legenda', 'Olá outra vez.', 'estado', 'preparar', 'formato', 'texto')) ->> 'id')::uuid;
  perform social.post_mover(v_post2, 'pronto');
  perform social.publicar_agora(v_post2);
  v_pub := (social._publicacoes_devidas(10, v_post2) -> 0 ->> 'id')::uuid;
  perform social._publicacao_resultado(v_pub, false, null, null, 'O Buffer pediu para abrandar.', false);
  r := r || jsonb_build_object('volta_a_fila_mais_tarde', (select estado = 'agendada' and para > now() + interval '4 minutes' and tentativas = 1 and erro is not null from social.publicacoes where id = v_pub));
  update social.publicacoes set para = now() where id = v_pub;
  perform social._publicacoes_devidas(10, v_post2);
  perform social._publicacao_resultado(v_pub, false, null, null, 'Outra vez.', false);
  update social.publicacoes set para = now() where id = v_pub;
  perform social._publicacoes_devidas(10, v_post2);
  perform social._publicacao_resultado(v_pub, false, null, null, 'E outra.', false);
  r := r || jsonb_build_object('a_terceira_fica_falhada', (select estado = 'falhou' and tentativas = 3 and erro = 'E outra.' from social.publicacoes where id = v_pub),
    'post_continua_pronto', (select estado = 'pronto' from social.posts where id = v_post2));

  -- 5. tentar outra vez: recomeça a contagem; uma falha definitiva não se repete
  perform social.publicar_agora(v_post2);
  v := social._publicacoes_devidas(10, v_post2);
  perform social._publicacao_resultado(v_pub, false, null, null, 'A legenda passa os 2200 caracteres do Instagram.', true);
  r := r || jsonb_build_object('tentar_outra_vez_recomeca', (v -> 0 ->> 'tentativa')::int = 1,
    'definitiva_nao_se_repete', (select estado = 'falhou' and tentativas = 1 from social.publicacoes where id = v_pub));

  -- 6. um envio que ficou preso (a função caiu a meio) volta à fila ao fim de 15 minutos
  perform social.publicar_agora(v_post2);
  perform social._publicacoes_devidas(10, v_post2);
  update social.publicacoes set tomada_em = now() - interval '16 minutes' where id = v_pub;
  v := social._publicacoes_devidas(10, v_post2);
  r := r || jsonb_build_object('preso_volta_a_fila', jsonb_array_length(v) = 1 and (v -> 0 ->> 'tentativa')::int = 2);

  -- 7. ligação em erro: os posts prontos passam a publicar-se à mão
  perform social._publicacao_resultado(v_pub, false, null, null, 'x', true);
  perform social._ligacao_erro(v_lig, 'O Buffer recusou a chave.');
  perform social.post_guardar(jsonb_build_object('id', v_post2, 'redes', jsonb_build_array('instagram')));
  r := r || jsonb_build_object('ligacao_em_erro_passa_a_manual', (select modo = 'manual' and estado = 'agendada' from social.publicacoes where id = v_pub));

  raise exception 'FILA: %', r::text;
end $$;
