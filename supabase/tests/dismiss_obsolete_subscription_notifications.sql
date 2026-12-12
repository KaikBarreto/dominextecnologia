-- Renovacao fecha avisos do ciclo anterior e o contador ignora expiradas.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '120s';

DO $contract$
DECLARE
  v_source text;
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_trigger
     WHERE tgrelid = 'public.companies'::regclass
       AND tgname = 'dismiss_obsolete_subscription_notifications'
       AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'trigger de baixa dos avisos de assinatura nao existe';
  END IF;

  IF has_function_privilege(
       'anon',
       'public.dismiss_obsolete_subscription_notifications()',
       'EXECUTE'
     )
     OR has_function_privilege(
       'authenticated',
       'public.dismiss_obsolete_subscription_notifications()',
       'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'funcao interna do trigger ficou exposta ao navegador';
  END IF;

  IF has_function_privilege(
       'anon',
       'public.count_unread_user_notifications(uuid)',
       'EXECUTE'
     )
     OR NOT has_function_privilege(
       'authenticated',
       'public.count_unread_user_notifications(uuid)',
       'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'ACL do contador de notificacoes esta incorreta';
  END IF;

  SELECT pg_get_functiondef(
           'public.count_unread_user_notifications(uuid)'::regprocedure
         )
    INTO v_source;
  IF position('n.expires_at IS NULL OR n.expires_at > now()' in v_source) = 0 THEN
    RAISE EXCEPTION 'contador voltou a incluir notificacoes expiradas';
  END IF;
END;
$contract$;

DO $behavior$
DECLARE
  v_company uuid := '5b780000-0000-4000-8000-000000000001';
  v_user uuid := '5b780000-0000-4000-8000-000000000002';
  v_old_notification uuid := '5b780000-0000-4000-8000-000000000003';
  v_current_notification uuid := '5b780000-0000-4000-8000-000000000004';
  v_expired_notification uuid := '5b780000-0000-4000-8000-000000000005';
  v_subscription uuid := '5b780000-0000-4000-8000-000000000006';
  v_delivery uuid := '5b780000-0000-4000-8000-000000000007';
  v_unread bigint;
BEGIN
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000', v_user,
    'authenticated', 'authenticated', 'assinatura-fixture@example.invalid', '', now(),
    '{}', '{}', now(), now(), '', '', '', ''
  );

  INSERT INTO public.companies (
    id, name, subscription_status, subscription_plan, subscription_expires_at
  ) VALUES (
    v_company, 'Assinatura Empresa Ficticia', 'pending_payment', 'start',
    '2026-12-10T23:59:59Z'
  );

  UPDATE public.profiles
     SET company_id = v_company,
         is_active = true
   WHERE user_id = v_user;

  INSERT INTO public.user_notifications (
    id, user_id, company_id, type, title, metadata, expires_at
  ) VALUES
    (
      v_old_notification, v_user, v_company, 'account.payment_required',
      'Mensalidade pendente', '{"expiration_date":"2026-12-10"}',
      now() + interval '3 days'
    ),
    (
      v_current_notification, v_user, v_company, 'account.subscription_expiring',
      'Assinatura a vencer', '{"expiration_date":"2027-01-10"}',
      now() + interval '30 days'
    ),
    (
      v_expired_notification, v_user, v_company, 'general.fixture',
      'Notificacao ja expirada', '{}', now() - interval '1 minute'
    );

  INSERT INTO public.push_subscriptions (
    id, company_id, user_id, endpoint, p256dh, auth
  ) VALUES (
    v_subscription, v_company, v_user,
    'https://push.example.invalid/assinatura-fixture', 'p256dh-fixture', 'auth-fixture'
  );

  INSERT INTO public.notification_deliveries (
    id, notification_id, subscription_id, status, claimed_at
  ) VALUES (
    v_delivery, v_old_notification, v_subscription, 'processing', now()
  );

  UPDATE public.companies
     SET subscription_status = 'active',
         subscription_expires_at = '2027-01-10T23:59:59Z'
   WHERE id = v_company;

  IF NOT EXISTS (
    SELECT 1
      FROM public.user_notifications
     WHERE id = v_old_notification
       AND read_at IS NOT NULL
       AND dismissed_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'aviso do ciclo antigo permaneceu aberto depois da renovacao';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.user_notifications
     WHERE id = v_current_notification
       AND (read_at IS NOT NULL OR dismissed_at IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'aviso do ciclo atual foi fechado indevidamente';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.notification_deliveries
     WHERE id = v_delivery
       AND status = 'cancelled'
       AND claimed_at IS NULL
       AND last_error = 'subscription_renewed'
  ) THEN
    RAISE EXCEPTION 'push do aviso obsoleto nao foi cancelado';
  END IF;

  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', v_user, 'role', 'authenticated')::text,
    true
  );
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_unread := public.count_unread_user_notifications(v_company);
  EXECUTE 'RESET ROLE';

  IF v_unread <> 1 THEN
    RAISE EXCEPTION 'contador deveria ignorar dispensada e expirada; recebeu %', v_unread;
  END IF;
END;
$behavior$;

ROLLBACK;
