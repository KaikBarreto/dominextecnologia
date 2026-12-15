"""Integração local, sem SEFAZ/produção. Requer psycopg2 e PostgreSQL 15+.
FISCAL_TEST_PG_DSN aponta para servidor local de testes com CREATE DATABASE/ROLE.
Cria banco próprio, executa as migrations duas vezes e remove somente esse banco.
"""
from pathlib import Path
import os
import psycopg2
from psycopg2 import sql
ROOT=Path(__file__).resolve().parents[2]
dsn=os.environ.get('FISCAL_TEST_PG_DSN','host=127.0.0.1 port=55439 dbname=postgres user=fiscaltest')
params=psycopg2.extensions.parse_dsn(dsn)
if params.get('host') not in ('127.0.0.1','localhost','::1'):
 raise SystemExit('Use somente PostgreSQL local isolado para este teste.')
test_db_name='dominex_reforma_test_'+str(os.getpid())
admin=psycopg2.connect(dsn);admin.autocommit=True
admin.cursor().execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(test_db_name)))
c=None
try:
 params['dbname']=test_db_name;c=psycopg2.connect(**params);c.autocommit=True;c.set_client_encoding('UTF8');q=c.cursor()
 for role in ['authenticated','anon','service_role']:
  q.execute(sql.SQL("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname={}) THEN CREATE ROLE {}; END IF; END $$").format(sql.Literal(role),sql.Identifier(role)))
 q.execute('''CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('test.user',true),'')::uuid$$;
 CREATE FUNCTION public.get_user_company_id(uuid) RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('test.company',true),'')::uuid$$;
 CREATE FUNCTION public.fiscal_can_emit_goods() RETURNS boolean LANGUAGE sql STABLE AS $$SELECT coalesce(current_setting('test.allowed',true),'false')='true'$$;
 CREATE TABLE companies(id uuid PRIMARY KEY,cnpj text);
 CREATE TABLE company_fiscal_settings(id uuid PRIMARY KEY,company_id uuid,cnpj text,is_default boolean,created_at timestamptz default now());
 CREATE TABLE nfe_documents(id uuid PRIMARY KEY,company_id uuid,fiscal_config_id uuid,status text,official_status text,environment integer,access_key text,snapshot jsonb,created_at timestamptz default now(),authorized_at timestamptz,cancelled_at timestamptz,updated_at timestamptz default now(),stock_id uuid,direction text,number bigint,draft_payload jsonb);
 CREATE TABLE nfce_documents(LIKE nfe_documents INCLUDING ALL);
 CREATE TABLE inbound_nfe(id uuid PRIMARY KEY,company_id uuid,fiscal_config_id uuid,situacao_sefaz text,manifestacao text,xml_content text,data_emissao timestamptz,chave text);
 CREATE TABLE stocks(id uuid PRIMARY KEY,company_id uuid,customer_id uuid);
 CREATE TABLE inventory(id uuid PRIMARY KEY,company_id uuid,customer_id uuid,cost_price numeric);
 CREATE TABLE fiscal_inventory_movements(company_id uuid,stock_id uuid,inventory_id uuid,document_model integer,document_id uuid,document_number bigint,access_key text,item_key text,source_event text,direction text,quantity numeric,unit_cost numeric,occurred_at timestamptz,UNIQUE(company_id,document_model,document_id,item_key,source_event));
 GRANT USAGE ON SCHEMA public,auth TO authenticated,anon,service_role;
 GRANT SELECT ON companies,company_fiscal_settings,nfe_documents,nfce_documents,inbound_nfe TO authenticated;
 ''')
 # Funções reais de estoque, sem o backfill e sem depender do resto do produto.
 s=(ROOT/'supabase/migrations/20261123171000_fiscal_inventory_ledger.sql').read_text();start=s.index('CREATE OR REPLACE FUNCTION public.fiscal_inventory_insert_authorization(');end=s.index('-- Backfill repetível:')
 q.execute(s[start:end]);q.execute((ROOT/'supabase/migrations/20261124235500_fiscal_nfce_inventory_trigger_direction.sql').read_text())
 for name in ['20261216100000_reforma_simples_ibscbs.sql','20261216101000_goods_adjustments_inventory.sql','20261216102000_goods_ibscbs_assessment.sql']:
  q.execute((ROOT/'supabase/migrations'/name).read_text());q.execute((ROOT/'supabase/migrations'/name).read_text())
 for table in ['companies','company_fiscal_settings','nfe_documents','nfce_documents','inbound_nfe']:
  col='id' if table=='companies' else 'company_id'
  q.execute(f'ALTER TABLE {table} ENABLE ROW LEVEL SECURITY; CREATE POLICY tenant ON {table} FOR SELECT TO authenticated USING ({col}=public.get_user_company_id(auth.uid()))')
 # O arquivo versionado contém os casos transacionais executados neste fixture.
 q.execute((ROOT/'tests/db/goods-reforma.rollback.sql').read_text())
 print('PASS PostgreSQL: migrations idempotentes, XML, RLS, filtros e estoque/cancelamento')
finally:
 if c is not None:c.close()
 admin.cursor().execute(sql.SQL('DROP DATABASE {}').format(sql.Identifier(test_db_name)))
 admin.close()
