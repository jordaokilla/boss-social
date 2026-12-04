-- Dados da base de testes do BOSS Social: uma agência com dona (gestora), um criador de conteúdos e uma pessoa sem
-- papel, e dois clientes do BOSS para ligar às marcas. Só para a base de testes.
-- A senha dos utilizadores de teste não fica no repositório: defina-a antes de correr,
--   select set_config('teste.senha', '<senha>', false);
do $$
declare
  v_emp uuid := gen_random_uuid();
  v_senha text := current_setting('teste.senha');
  r record; v_id uuid;
begin
  if exists (select 1 from public.companies where name = 'Agência Kwanza Digital (teste)') then
    raise notice 'A Agência Kwanza Digital (teste) já existe.'; return;
  end if;
  insert into public.companies (id, name, nif, address) values
    (v_emp, 'Agência Kwanza Digital (teste)', '5000000025', 'Rua Rainha Ginga, 12, Luanda');
  insert into public.billing_settings (company_id, city, phone) values (v_emp, 'Luanda', '923 300 300');
  insert into public.company_subscriptions (company_id, plan_type, expires_at) values (v_emp, 'basic', now() + interval '1 year');
  for r in select * from (values
      ('dona@social.teste', 'Gilda Gestora', 'owner'),
      ('criador@social.teste', 'Carlos Criador', null),
      ('semacesso@social.teste', 'Sara Sem Acesso', null)) as t(email, nome, papel) loop
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', r.email,
      extensions.crypt(v_senha, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('name', r.nome), now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', r.email, 'email_verified', true), 'email', now(), now(), now());
    insert into public.profiles (id, company_id, full_name, email) values (v_id, v_emp, r.nome, r.email);
    if r.papel is not null then insert into public.user_roles (user_id, company_id, role) values (v_id, v_emp, r.papel::public.app_role); end if;
  end loop;
  insert into public.billing_clients (company_id, name, nif) values
    (v_emp, 'Pastelaria Doce Lar, Lda', '5410007771'), (v_emp, 'Ginásio Forte', '5410007772');
end $$;
