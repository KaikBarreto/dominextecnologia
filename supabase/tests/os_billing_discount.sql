-- Fixtures fictícias; executado em transação com rollback, sem gateway externo.
BEGIN;
DO $test$
DECLARE
 c uuid:=gen_random_uuid(); other_c uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
 customer uuid:=gen_random_uuid(); os uuid:=gen_random_uuid(); account uuid:=gen_random_uuid();
 plan text:='qa-os-discount-'||gen_random_uuid()::text;
 reply jsonb; rev bigint;
BEGIN
 INSERT INTO subscription_plans(code,name,included_modules) VALUES(plan,'Plano QA','["basic","finance","service_operations","customer_portal"]');
 INSERT INTO companies(id,name,subscription_status,subscription_plan) VALUES(c,'Empresa QA','active',plan),(other_c,'Outra QA','active',plan);
 INSERT INTO auth.users(id,email) VALUES(u,'qa-desconto-'||u||'@example.com'),(outsider,'qa-desconto-'||outsider||'@example.com');
 INSERT INTO profiles(user_id,full_name,company_id,is_active) VALUES(u,'Usuário QA',c,true),(outsider,'Outro QA',other_c,true)
  ON CONFLICT(user_id) DO UPDATE SET company_id=excluded.company_id,is_active=true;
 INSERT INTO user_permissions(user_id,permissions,is_active) VALUES(u,'["*"]',true),(outsider,'["*"]',true);
 INSERT INTO customers(id,company_id,name) VALUES(customer,c,'Cliente QA');
 INSERT INTO company_settings(company_id,timezone,currency) VALUES(c,'America/Sao_Paulo','BRL')
  ON CONFLICT(company_id) DO UPDATE SET timezone=excluded.timezone,currency=excluded.currency;
 INSERT INTO financial_accounts(id,company_id,name,type,is_active) VALUES(account,c,'Banco QA','banco',true);
 INSERT INTO financial_categories(company_id,name,type,is_active) VALUES(c,'Receita QA','entrada',true);
 INSERT INTO service_orders(id,company_id,customer_id,status,total_value,order_number)
 VALUES(os,c,customer,'concluida',1000,321);
 INSERT INTO service_order_budget_items(service_order_id,company_id,position,item_type,description,quantity,unit_price,total_price)
 VALUES(os,c,0,'servico','Serviço QA',1,1000,1000);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u)::text,true);

 rev:=(SELECT commercial_revision FROM service_orders WHERE id=os);
 reply:=set_os_billing_discount(os,rev,150);
 IF (reply->>'total')::numeric<>850 OR (reply->>'adjustment')::numeric<>-150 THEN RAISE EXCEPTION 'Desconto deveria gerar total 850'; END IF;
 -- Reenvio do mesmo pedido após timeout (revisão antiga) é idempotente.
 IF (set_os_billing_discount(os,rev,150)->>'total')::numeric<>850 THEN RAISE EXCEPTION 'Reenvio divergente'; END IF;
 -- Revisão antiga com outro valor é recusada.
 BEGIN PERFORM set_os_billing_discount(os,rev,100); RAISE EXCEPTION 'Aceitou revisão antiga';
 EXCEPTION WHEN SQLSTATE 'OSC01' THEN NULL; END;
 -- Trocar o desconto substitui o anterior (não acumula).
 reply:=set_os_billing_discount(os,(reply->>'revision')::bigint,100);
 IF (reply->>'total')::numeric<>900 THEN RAISE EXCEPTION 'Desconto deveria substituir o anterior'; END IF;
 BEGIN PERFORM set_os_billing_discount(os,(reply->>'revision')::bigint,1000); RAISE EXCEPTION 'Zerou a OS';
 EXCEPTION WHEN SQLSTATE 'OSC03' THEN NULL; END;
 BEGIN PERFORM set_os_billing_discount(os,(reply->>'revision')::bigint,10.555); RAISE EXCEPTION 'Aceitou fração de centavo';
 EXCEPTION WHEN SQLSTATE 'OSC03' THEN NULL; END;

 -- Outra empresa e usuário sem permissão de preço não alteram.
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',outsider)::text,true);
 BEGIN PERFORM set_os_billing_discount(os,(reply->>'revision')::bigint,50); RAISE EXCEPTION 'Cruzou empresa';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u)::text,true);
 UPDATE user_permissions SET permissions='["fn:os_finish_revenue","fn:edit_os"]' WHERE user_id=u;
 BEGIN PERFORM set_os_billing_discount(os,(reply->>'revision')::bigint,50); RAISE EXCEPTION 'Alterou preço sem permissão';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE user_permissions SET permissions='["*"]' WHERE user_id=u;

 -- O faturamento usa o total com desconto; depois disso o desconto trava.
 reply:=bill_os_receive_payment(os,gen_random_uuid(),NULL,900,0,NULL,NULL,NULL,NULL,'2026-12-20','Receita QA');
 IF (SELECT amount FROM financial_transactions WHERE service_order_id=os AND parent_transaction_id IS NULL)<>900 THEN
  RAISE EXCEPTION 'Conta a receber deveria nascer com 900';
 END IF;
 BEGIN PERFORM set_os_billing_discount(os,(SELECT commercial_revision FROM service_orders WHERE id=os),200);
  RAISE EXCEPTION 'Alterou OS faturada'; EXCEPTION WHEN SQLSTATE 'OSC02' THEN NULL; END;
END;$test$;
ROLLBACK;
