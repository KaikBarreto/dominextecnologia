import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const migration = readFileSync(
  new URL('../../supabase/migrations/20261205150000_timeclock_management_crud.sql', import.meta.url),
  'utf8',
);

test('gestão do ponto deriva identidade e empresa no servidor', () => {
  assert.match(migration, /_user_id = auth\.uid\(\)/);
  assert.match(migration, /v_uid\s+uuid := auth\.uid\(\)/g);
  assert.match(migration, /v_company := public\.get_user_company_id\(v_uid\)/g);
  assert.match(migration, /IF NOT public\.can_manage_timeclock\(v_uid\) THEN/g);
  assert.match(migration, /tr\.company_id = v_company/g);
  assert.match(migration, /v_emp_company IS DISTINCT FROM v_company/);
});

test('somente papéis e permissões administrativas explícitas liberam o CRUD', () => {
  assert.match(migration, /public\.is_admin_or_gestor\(_user_id\)/);
  assert.match(migration, /up\.permissions \? '\*'/);
  assert.match(migration, /up\.permissions \? 'fn:manage_timeclock'/);
  assert.match(migration, /up\.permissions \? 'fn:manage_employees'/);
  assert.doesNotMatch(migration, /screen:employees/);
});

test('acesso visual à tela de funcionários, sozinho, não libera alterações de ponto', () => {
  const permissionFunction = migration.match(
    /CREATE OR REPLACE FUNCTION public\.can_manage_timeclock[\s\S]*?\$\$;/,
  )?.[0] ?? '';

  assert.doesNotMatch(permissionFunction, /screen:employees/);
  assert.match(permissionFunction, /up\.is_active = true/);
});

test('lançamento, edição e exclusão administrativa exigem justificativa', () => {
  assert.match(migration, /v_is_admin_op AND NULLIF\(btrim\(p_notes\), ''\) IS NULL/);
  assert.equal(
    (migration.match(/IF NULLIF\(btrim\(p_notes\), ''\) IS NULL THEN/g) ?? []).length,
    2,
  );
  assert.equal(
    (migration.match(/RAISE EXCEPTION 'punch_notes_required'/g) ?? []).length,
    3,
  );
});

test('exclusão é lógica e mantém trilha de auditoria', () => {
  assert.match(migration, /SET is_valid = false,/);
  assert.match(migration, /invalidated_at = now\(\)/);
  assert.match(migration, /invalidated_by = v_uid/);
  assert.match(migration, /invalidation_reason = btrim\(p_notes\)/);
  assert.doesNotMatch(migration, /DELETE FROM public\.time_records/);
});

test('edição recompõe atomicamente os dias de origem e destino', () => {
  assert.match(migration, /PERFORM public\.recompute_time_sheet\(v_company, v_record\.employee_id, v_record\.date\)/);
  assert.match(migration, /IF v_new_date IS DISTINCT FROM v_record\.date THEN[\s\S]*PERFORM public\.recompute_time_sheet\(v_company, v_record\.employee_id, v_new_date\)/);
  assert.match(migration, /original_recorded_at = COALESCE\(original_recorded_at, recorded_at\)/);
  assert.match(migration, /edited_at = now\(\)/);
  assert.match(migration, /edited_by = v_uid/);
});

test('edição recusa tipo inválido, horário ausente e batida já excluída', () => {
  assert.match(migration, /p_type NOT IN \('clock_in', 'break_start', 'break_end', 'clock_out'\)/);
  assert.match(migration, /IF p_recorded_at IS NULL THEN/);
  assert.match(migration, /AND COALESCE\(tr\.is_valid, true\)/g);
  assert.match(migration, /RAISE EXCEPTION 'time_punch_not_found'/g);
});

test('batidas legadas com is_valid nulo são preservadas como válidas', () => {
  assert.match(migration, /UPDATE public\.time_records[\s\S]*SET is_valid = true[\s\S]*WHERE is_valid IS NULL/);
});

test('excluir a última batida recompõe o espelho do dia na mesma transação', () => {
  const invalidateFunction = migration.match(
    /CREATE OR REPLACE FUNCTION public\.invalidate_time_punch_admin[\s\S]*?\$\$;/,
  )?.[0] ?? '';

  assert.match(invalidateFunction, /SET is_valid = false/);
  assert.match(invalidateFunction, /PERFORM public\.recompute_time_sheet\(v_company, v_record\.employee_id, v_record\.date\)/);
});

test('browser só escreve pelas RPCs autenticadas', () => {
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.recompute_time_sheet\(uuid, uuid, date\) FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.recompute_time_sheet\(uuid, uuid, date\) TO service_role/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.update_time_punch_admin\(uuid, text, timestamptz, text\) FROM PUBLIC, anon/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.update_time_punch_admin\(uuid, text, timestamptz, text\) TO authenticated/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.invalidate_time_punch_admin\(uuid, text\) FROM PUBLIC, anon/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.invalidate_time_punch_admin\(uuid, text\) TO authenticated/);
  assert.match(migration, /DROP POLICY IF EXISTS "Users can insert own time_records" ON public\.time_records/);
});
