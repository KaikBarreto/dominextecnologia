-- Fecha avisos de cobranca que pertencem a um ciclo anterior assim que a
-- renovacao da assinatura e persistida. A data canonica continua sendo
-- companies.subscription_expires_at em UTC, igual ao produtor dos avisos.

CREATE OR REPLACE FUNCTION public.dismiss_obsolete_subscription_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_new_expiration date := (NEW.subscription_expires_at AT TIME ZONE 'UTC')::date;
BEGIN
  IF NEW.subscription_status::text <> 'active'
     OR NEW.subscription_expires_at IS NULL
     OR NOT (
       OLD.subscription_status::text IS DISTINCT FROM NEW.subscription_status::text
       OR OLD.subscription_expires_at IS DISTINCT FROM NEW.subscription_expires_at
     ) THEN
    RETURN NEW;
  END IF;

  UPDATE public.notification_deliveries d
     SET status = 'cancelled',
         claimed_at = NULL,
         last_error = COALESCE(d.last_error, 'subscription_renewed')
   WHERE d.status IN ('pending', 'retry', 'processing')
     AND d.notification_id IN (
       SELECT n.id
         FROM public.user_notifications n
        WHERE n.company_id = NEW.id
          AND n.type IN ('account.subscription_expiring', 'account.payment_required')
          AND n.dismissed_at IS NULL
          AND n.metadata->>'expiration_date'
                ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
          AND to_char(
                to_date(n.metadata->>'expiration_date', 'FXYYYY-MM-DD'),
                'YYYY-MM-DD'
              ) = n.metadata->>'expiration_date'
          AND to_date(n.metadata->>'expiration_date', 'FXYYYY-MM-DD') < v_new_expiration
     );

  UPDATE public.user_notifications n
     SET dismissed_at = COALESCE(n.dismissed_at, now()),
         read_at = COALESCE(n.read_at, now())
   WHERE n.company_id = NEW.id
     AND n.type IN ('account.subscription_expiring', 'account.payment_required')
     AND n.dismissed_at IS NULL
     AND n.metadata->>'expiration_date'
           ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
     AND to_char(
           to_date(n.metadata->>'expiration_date', 'FXYYYY-MM-DD'),
           'YYYY-MM-DD'
         ) = n.metadata->>'expiration_date'
     AND to_date(n.metadata->>'expiration_date', 'FXYYYY-MM-DD') < v_new_expiration;

  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.dismiss_obsolete_subscription_notifications()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS dismiss_obsolete_subscription_notifications
  ON public.companies;
CREATE TRIGGER dismiss_obsolete_subscription_notifications
  AFTER UPDATE OF subscription_status, subscription_expires_at
  ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.dismiss_obsolete_subscription_notifications();

-- Backfill para empresas que ja renovaram antes da instalacao deste trigger.
UPDATE public.notification_deliveries d
   SET status = 'cancelled',
       claimed_at = NULL,
       last_error = COALESCE(d.last_error, 'subscription_renewed')
  FROM public.user_notifications n,
       public.companies c
 WHERE d.notification_id = n.id
   AND d.status IN ('pending', 'retry', 'processing')
   AND n.company_id = c.id
   AND c.subscription_status::text = 'active'
   AND c.subscription_expires_at IS NOT NULL
   AND n.type IN ('account.subscription_expiring', 'account.payment_required')
   AND n.dismissed_at IS NULL
   AND n.metadata->>'expiration_date'
         ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
   AND to_char(
         to_date(n.metadata->>'expiration_date', 'FXYYYY-MM-DD'),
         'YYYY-MM-DD'
       ) = n.metadata->>'expiration_date'
   AND to_date(n.metadata->>'expiration_date', 'FXYYYY-MM-DD')
         < (c.subscription_expires_at AT TIME ZONE 'UTC')::date;

UPDATE public.user_notifications n
   SET dismissed_at = COALESCE(n.dismissed_at, now()),
       read_at = COALESCE(n.read_at, now())
  FROM public.companies c
 WHERE n.company_id = c.id
   AND c.subscription_status::text = 'active'
   AND c.subscription_expires_at IS NOT NULL
   AND n.type IN ('account.subscription_expiring', 'account.payment_required')
   AND n.dismissed_at IS NULL
   AND n.metadata->>'expiration_date'
         ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
   AND to_char(
         to_date(n.metadata->>'expiration_date', 'FXYYYY-MM-DD'),
         'YYYY-MM-DD'
       ) = n.metadata->>'expiration_date'
   AND to_date(n.metadata->>'expiration_date', 'FXYYYY-MM-DD')
         < (c.subscription_expires_at AT TIME ZONE 'UTC')::date;

CREATE OR REPLACE FUNCTION public.count_unread_user_notifications(_company_id uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  SELECT CASE
    WHEN _company_id IS DISTINCT FROM public.get_user_company_id(auth.uid()) THEN 0::bigint
    ELSE (
      SELECT count(*)
      FROM public.user_notifications n
      WHERE n.user_id = auth.uid()
        AND n.company_id = _company_id
        AND n.read_at IS NULL
        AND n.dismissed_at IS NULL
        AND n.in_app_visible
        AND (n.expires_at IS NULL OR n.expires_at > now())
    )
  END;
$fn$;

REVOKE ALL ON FUNCTION public.count_unread_user_notifications(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.count_unread_user_notifications(uuid)
  TO authenticated;
