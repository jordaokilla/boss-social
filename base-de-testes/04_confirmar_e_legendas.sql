-- BOSS Social · base de testes · as correcções da revisão das legendas por rede e da confirmação dos envios
-- (migração 20270406090000_social_legendas_por_rede.sql). Como 03_fila_de_teste.sql: não deixa nada na base, acaba
-- com um erro de propósito que desfaz tudo e traz o resultado na mensagem («CONFIRMAR: {...}»). Tudo `true` = passou.
--   1. a confirmação leva a legenda da rede (social.legenda_para), como o envio;
--   2. só um pedido toma um envio por confirmar antes de criar o post (_publicacao_trocar, compare-and-set), um
--      pedido atrasado não apaga o que outro gravou (_publicacao_pendente com p_de) e a reserva dura 3 minutos;
--   3. um envio que não chegou a começar volta à fila sem gastar a tentativa (_publicacao_devolver);
--   4. o X publicado à mão (sem canal do X) avisa mas não prende o post; com canal do X, prende;
--   5. um post à espera do cliente com o X longo: a recusa diz como escrever a versão.
do $$
declare
  v_dona uuid := (select id from auth.users where email = 'dona@social.teste');
  v_lig uuid; v_canal uuid; v_canal_x uuid; v_marca uuid; v_marca2 uuid; v_post uuid; v_post2 uuid; v_post3 uuid; v_pub uuid;
  v jsonb; r jsonb := '{}'::jsonb; v_msg text; v_longa text := repeat('Bolo-rei fresco todos os dias na Pastelaria Doce Lar. ', 7);
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_dona, 'role', 'authenticated')::text, true);
  v_lig := social._ligacao_guardar(v_dona, '{"tipo":"buffer","nome":"Buffer · conta de teste","conta_id":"org-de-teste","segredo":"chave-falsa-de-teste-000000","canais":[{"externo_id":"canal-ig-teste","rede":"instagram","nome":"Doce Lar (teste)"},{"externo_id":"canal-x-teste","rede":"x","nome":"Doce Lar no X (teste)"}]}'::jsonb);
  select id into v_canal from social.canais where ligacao_id = v_lig and rede = 'instagram';
  select id into v_canal_x from social.canais where ligacao_id = v_lig and rede = 'x';
  v_marca := (social.marca_guardar('{"nome":"Marca da confirmação (teste)","aprovacao":true,"redes":["instagram","x"]}'::jsonb) ->> 'id')::uuid;
  perform social.canal_atribuir(v_canal, v_marca);

  -- 1. a confirmação leva a versão da rede
  v_post := (social.post_guardar(jsonb_build_object('marca_id', v_marca, 'titulo', 'Confirmar 1', 'legenda', 'Legenda principal.',
             'legendas_rede', jsonb_build_object('instagram', 'Versão do Instagram.'), 'redes', jsonb_build_array('instagram'),
             'estado', 'preparar', 'formato', 'texto')) ->> 'id')::uuid;
  perform social.post_mover(v_post, 'pronto');
  perform social.publicar_agora(v_post);
  v := social._publicacoes_devidas(10, v_post);
  v_pub := (v -> 0 ->> 'id')::uuid;
  r := r || jsonb_build_object('envio_leva_a_versao', v -> 0 ->> 'legenda' = 'Versão do Instagram.');
  perform social._publicacao_pendente(v_pub, 'a:asset-1');
  update social.publicacoes set confirmar_em = now() - interval '1 second' where id = v_pub;
  v := social._publicacoes_pendentes(10, null);
  r := r || jsonb_build_object('confirmacao_leva_a_versao', jsonb_array_length(v) = 1 and v -> 0 ->> 'legenda' = 'Versão do Instagram.'
                                                              and v -> 0 ->> 'externo' = 'a:asset-1');

  -- 2. a reserva dura 3 minutos: nem a tarefa nem o ecrã do post o tomam outra vez
  r := r || jsonb_build_object(
    'reserva_de_3_minutos', (select confirmar_em between now() + interval '170 seconds' and now() + interval '190 seconds' from social.publicacoes where id = v_pub),
    'tarefa_nao_retoma', jsonb_array_length(social._publicacoes_pendentes(10, null)) = 0,
    'ecra_nao_retoma', jsonb_array_length(social._publicacoes_pendentes(10, v_post)) = 0);
  -- só um pedido troca a referência (quem cria o post)
  r := r || jsonb_build_object(
    'primeiro_troca', social._publicacao_trocar(v_pub, 'a:asset-1', 'n:a:asset-1'),
    'segundo_nao_troca', not social._publicacao_trocar(v_pub, 'a:asset-1', 'n:a:asset-1'));
  -- (numa linha à parte: dentro da mesma expressão, a leitura ainda não vê a troca)
  r := r || jsonb_build_object('fica_n', (select externo_id = 'n:a:asset-1' from social.publicacoes where id = v_pub));
  -- um pedido atrasado (com a referência antiga) não apaga o que outro gravou
  perform social._publicacao_pendente(v_pub, 'a:asset-1', 'a:asset-1');
  r := r || jsonb_build_object('atrasado_nao_apaga', (select externo_id = 'n:a:asset-1' from social.publicacoes where id = v_pub));
  perform social._publicacao_pendente(v_pub, 'p:post-1.asset-1', 'n:a:asset-1');
  r := r || jsonb_build_object('quem_tomou_grava', (select externo_id = 'p:post-1.asset-1' and confirmar_em <= now() + interval '61 seconds' from social.publicacoes where id = v_pub));
  -- soltar só se a referência for a mesma
  update social.publicacoes set confirmar_em = now() + interval '3 minutes' where id = v_pub;
  perform social._publicacao_soltar(v_pub, 'a:asset-1');
  r := r || jsonb_build_object('soltar_com_ref_antiga_nao_mexe', (select confirmar_em > now() + interval '2 minutes' from social.publicacoes where id = v_pub));
  perform social._publicacao_soltar(v_pub, 'p:post-1.asset-1');
  r := r || jsonb_build_object('soltar_volta_a_um_minuto', (select confirmar_em <= now() + interval '61 seconds' from social.publicacoes where id = v_pub),
    'ecra_so_15_s_depois', jsonb_array_length(social._publicacoes_pendentes(10, v_post)) = 0);
  update social.publicacoes set confirmar_em = now() + interval '40 seconds' where id = v_pub;
  r := r || jsonb_build_object('ecra_toma_depois', jsonb_array_length(social._publicacoes_pendentes(10, v_post)) = 1);
  -- uma referência «n:» presa (a função caiu a meio) dá-se por falhada ao fim de hora e meia, a pedir que se veja na rede
  perform social._publicacao_trocar(v_pub, 'p:post-1.asset-1', 'n:p:post-1.asset-1');
  update social.publicacoes set tomada_em = now() - interval '91 minutes' where id = v_pub;
  perform social._publicacoes_pendentes(10, null);
  r := r || jsonb_build_object('n_preso_falha_com_aviso', (select estado = 'falhou' and erro like 'Não foi possível confirmar%Veja na rede%' from social.publicacoes where id = v_pub));

  -- 3. sem tempo para começar: volta à fila sem gastar a tentativa
  perform social.publicar_agora(v_post);
  v := social._publicacoes_devidas(10, v_post);
  v_pub := (v -> 0 ->> 'id')::uuid;
  perform social._publicacao_devolver(v_pub);
  r := r || jsonb_build_object('devolvido_sem_gastar', (select estado = 'agendada' and tentativas = 0 and tomada_em is null from social.publicacoes where id = v_pub));

  -- 4. X à mão (a marca não tem canal do X): avisa mas não prende
  v_post2 := (social.post_guardar(jsonb_build_object('marca_id', v_marca, 'titulo', 'X à mão', 'legenda', v_longa,
              'redes', jsonb_build_array('instagram', 'x'), 'estado', 'preparar', 'formato', 'texto')) ->> 'id')::uuid;
  v := social.post(v_post2) -> 'acima';
  r := r || jsonb_build_object('x_a_mao_vem_no_aviso', jsonb_array_length(v) = 1 and v -> 0 ->> 'rede' = 'x' and (v -> 0 ->> 'manual')::boolean);
  perform social.post_mover(v_post2, 'aprovacao');
  r := r || jsonb_build_object('x_a_mao_vai_ao_cliente', (select estado = 'aprovacao' from social.posts where id = v_post2));
  -- e com o post à espera do cliente, juntar o X à mão não é recusado
  perform social.post_mover(v_post2, 'preparar');
  perform social.post_guardar(jsonb_build_object('id', v_post2, 'redes', jsonb_build_array('instagram')));
  perform social.post_mover(v_post2, 'aprovacao');
  perform social.post_guardar(jsonb_build_object('id', v_post2, 'redes', jsonb_build_array('instagram', 'x')));
  r := r || jsonb_build_object('juntar_x_a_mao_a_espera_passa', (select redes @> array['x'] from social.posts where id = v_post2));

  -- com canal do X ligado à marca, prende
  perform social.canal_atribuir(v_canal_x, v_marca);
  v_post3 := (social.post_guardar(jsonb_build_object('marca_id', v_marca, 'titulo', 'X ligado', 'legenda', v_longa,
              'redes', jsonb_build_array('instagram', 'x'), 'estado', 'preparar', 'formato', 'texto')) ->> 'id')::uuid;
  v_msg := null;
  begin
    perform social.post_mover(v_post3, 'aprovacao');
  exception when others then v_msg := sqlerrm;
  end;
  r := r || jsonb_build_object('x_ligado_prende', v_msg like 'A legenda passa os 280 caracteres do X.%',
                               'x_ligado_nao_e_manual', not ((social.post(v_post3) -> 'acima' -> 0 ->> 'manual')::boolean));

  -- 5. o post antigo (v_post2, à espera do cliente com o X longo, de antes de o canal existir): a recusa diz o caminho
  v_msg := null;
  begin
    perform social.post_mover(v_post2, 'pronto');
  exception when others then v_msg := sqlerrm;
  end;
  r := r || jsonb_build_object('antigo_diz_como_escrever', v_msg like '%Escreva a versão para o X%traga o post de volta a «A preparar» e envie-o outra vez ao cliente.');

  raise exception 'CONFIRMAR: %', r::text;
end $$;
