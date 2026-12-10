// change-fiscal-configs
// ---------------------
// Contrata configurações fiscais ADICIONAIS (emitir por mais um CNPJ).
//
// Regra comercial (docs/planos/2026-12-10-multiplas-configuracoes-fiscais.md):
//   - 2 configurações inclusas (companies.max_fiscal_configs, padrão 2);
//   - cada adicional custa companies.extra_fiscal_configs_price por mês
//     (padrão R$ 100), somado a companies.subscription_value.
//
// Entrada: { company_id, target_extra_fiscal_configs }   (total desejado de adicionais)
//
// Fluxo (espelha change-nfse-tier):
//   - Tenant com período pago vigente: cria cotação proporcional
//     (subscription_change_requests.target_extra_fiscal_configs). O espaço só
//     é liberado quando o pagamento é confirmado no servidor — o gatilho
//     trg_apply_fiscal_config_slots_on_upgrade grava companies.extra_fiscal_configs
//     na mesma transação em que a cotação vira `applied`.
//   - Sem período a ratear (trial) ou ajuste abaixo do piso: aplica na hora e
//     a mensalidade seguinte já vem com o valor novo.
//   - Super admin: concessão manual imediata e auditável.
//   - Redução de adicionais fica FORA daqui (só pelo painel/suporte, e o banco
//     recusa cair abaixo do que está em uso).
//
// Auth: gestor da própria empresa (can_manage_system) OU super_admin.
// Preço sempre do banco, nunca do cliente.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders, handleCors } from "../_shared/cors.ts";
import { asaas, AsaasApiError, AsaasConfigError } from "../_shared/asaas-client.ts";
import { authorizeAsaasCompany } from "../_shared/asaas-auth.ts";
import { createUpgradeRequest } from "../_shared/subscription-upgrade-request.ts";

class ValidationError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const MAX_EXTRA_FISCAL_CONFIGS = 50;

interface ChangeFiscalConfigsRequest {
  company_id: string;
  target_extra_fiscal_configs: number;
}

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;
  const corsHeaders = getCorsHeaders(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const body: ChangeFiscalConfigsRequest = await req.json();
    const company_id = typeof body?.company_id === "string" ? body.company_id : "";
    const target = Number(body?.target_extra_fiscal_configs);

    if (!company_id) {
      throw new ValidationError("invalid_request", "Empresa não informada.");
    }
    if (!Number.isInteger(target) || target < 1 || target > MAX_EXTRA_FISCAL_CONFIGS) {
      throw new ValidationError("invalid_request", "Quantidade de configurações fiscais adicionais inválida.");
    }

    const auth = await authorizeAsaasCompany(supabase, req.headers.get("Authorization"), company_id);
    if (!auth.ok) {
      return json({ error: "unauthorized", message: auth.message }, auth.status ?? 403);
    }

    // Contratar adicional pago é decisão de gestor, não de qualquer usuário.
    if (!auth.isSuperAdmin) {
      const { data: canManage, error: manageErr } = await supabase.rpc("can_manage_system", {
        _user_id: auth.userId,
      });
      if (manageErr) {
        throw new ValidationError("permission_check_failed", "Não foi possível verificar suas permissões.");
      }
      if (canManage !== true) {
        return json({
          error: "forbidden",
          message: "Somente o administrador da empresa pode contratar configurações fiscais adicionais.",
        }, 403);
      }
    }

    const { data: hasModule, error: moduleErr } = await supabase.rpc("company_has_module", {
      p_company_id: company_id,
      p_module_code: "nfe",
    });
    if (moduleErr) {
      throw new ValidationError("module_check_failed", "Não foi possível verificar o módulo de Notas Fiscais.");
    }
    if (!hasModule) {
      throw new ValidationError(
        "module_not_active",
        "O módulo de Notas Fiscais não está ativo nesta empresa. Contrate o módulo antes de adicionar configurações fiscais.",
      );
    }

    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select(
        "id, name, nfse_tier, whatsapp_tier, subscription_value, subscription_expires_at, billing_cycle, max_users, extra_users, asaas_subscription_id, subscription_plan, subscription_status, custom_price, custom_price_months, custom_price_payments_made, max_fiscal_configs, extra_fiscal_configs, extra_fiscal_configs_price",
      )
      .eq("id", company_id)
      .single();
    if (companyError || !company) {
      throw new ValidationError("company_not_found", "Empresa não encontrada.");
    }

    const { count: activePromotionCount, error: activePromotionError } = await supabase
      .from("company_subscription_promotions")
      .select("id", { count: "exact", head: true })
      .eq("company_id", company_id)
      .eq("status", "active");
    if (activePromotionError) {
      throw new ValidationError("promotion_check_failed", "Não foi possível validar as condições promocionais da empresa.");
    }
    if ((activePromotionCount || 0) > 0) {
      throw new ValidationError(
        "promotion_active",
        "Ajuste a condição promocional ativa antes de contratar configurações fiscais adicionais.",
      );
    }

    const currentExtra = Math.max(0, Number(company.extra_fiscal_configs) || 0);
    if (target <= currentExtra) {
      throw new ValidationError(
        "invalid_change",
        target === currentExtra
          ? "A empresa já tem esta quantidade de configurações fiscais adicionais."
          : "A redução de configurações fiscais adicionais é feita pelo suporte.",
      );
    }

    const unitPrice = Math.max(0, Number(company.extra_fiscal_configs_price) || 0);
    const added = target - currentExtra;
    const delta = Math.round(unitPrice * added * 100) / 100;
    const currentValue = Number(company.subscription_value) || 0;
    const newSubscriptionValue = Math.max(0, Math.round((currentValue + delta) * 100) / 100);
    const totalAfter = (Number(company.max_fiscal_configs) || 2) + target;
    const label = added === 1
      ? `Configuração fiscal adicional (total ${totalAfter})`
      : `${added} configurações fiscais adicionais (total ${totalAfter})`;

    if (!auth.isSuperAdmin) {
      const cp = Number(company.custom_price) || 0;
      const cpMonths = Number(company.custom_price_months) || 0;
      const cpMade = Number(company.custom_price_payments_made) || 0;
      const sourceMonthlyValue = cp > 0 && cpMonths > 0 && cpMade < cpMonths ? cp : currentValue;
      const { data: moduleRows, error: modulesError } = await supabase
        .from("company_modules")
        .select("module_code")
        .eq("company_id", company_id);
      if (modulesError) {
        throw new ValidationError("module_check_failed", "Não foi possível preparar a contratação.");
      }
      const quote = await createUpgradeRequest(supabase, {
        company,
        requestedBy: auth.userId ?? null,
        sourceMonthlyValue,
        targetMonthlyValue: newSubscriptionValue,
        targetModules: (moduleRows ?? []).map((row) => row.module_code),
        targetMaxUsers: Number(company.max_users) || 1,
        targetExtraUsers: Number(company.extra_users) || 0,
        targetLabel: label,
        fingerprintScope: `fiscal-configs:${currentExtra}->${target}`,
        targetExtraFiscalConfigs: target,
      });
      if (quote) {
        return json({
          ok: true,
          requires_payment: true,
          change_request_id: quote.requestId,
          checkout_url: quote.checkoutUrl,
          amount_due: quote.amountDue,
          monthly_increase: delta,
          message: "Contratação preparada. Pague o ajuste proporcional para liberar a nova configuração fiscal.",
        });
      }
    }

    // Aplicação imediata (super admin, trial ou ajuste abaixo do piso).
    const companyUpdate: Record<string, unknown> = {
      extra_fiscal_configs: target,
      subscription_value: newSubscriptionValue,
    };
    if (!auth.isSuperAdmin) {
      companyUpdate.custom_price = null;
      companyUpdate.custom_price_months = null;
      companyUpdate.custom_price_payments_made = 0;
    }
    const { error: updErr } = await supabase
      .from("companies")
      .update(companyUpdate)
      .eq("id", company_id);
    if (updErr) {
      throw new ValidationError("update_failed", "Não foi possível liberar a configuração fiscal adicional.");
    }

    await supabase.from("subscription_history").insert({
      company_id,
      changed_by: auth.userId ?? null,
      previous_plan: company.subscription_plan ?? null,
      new_plan: company.subscription_plan ?? null,
      previous_value: currentValue,
      new_value: newSubscriptionValue,
      previous_status: company.subscription_status ?? null,
      new_status: company.subscription_status ?? null,
      reason: `Configurações fiscais adicionais: ${JSON.stringify({
        type: "fiscal_configs_change",
        from: currentExtra,
        to: target,
        unit_price: unitPrice,
        delta,
        granted_by_super_admin: auth.isSuperAdmin === true,
      })}`,
    });

    let asaasUpdated = false;
    let asaasWarning: string | undefined;
    const subId: string | null = company.asaas_subscription_id ?? null;
    if (subId && subId.startsWith("sub_")) {
      try {
        await asaas.put(`/subscriptions/${subId}`, {
          value: newSubscriptionValue,
          updatePendingPayments: false,
        });
        asaasUpdated = true;
      } catch (e) {
        asaasWarning = e instanceof AsaasConfigError
          ? "Integração de pagamento não configurada; o valor será ajustado na próxima cobrança."
          : "Não foi possível sincronizar o novo valor com a operadora agora; será ajustado na próxima cobrança.";
        console.error(`[change-fiscal-configs] falha ao atualizar subscription ${subId} no Asaas:`, e);
      }
    }

    return json({
      ok: true,
      requires_payment: false,
      extra_fiscal_configs: target,
      new_subscription_value: newSubscriptionValue,
      asaas_updated: asaasUpdated,
      ...(asaasWarning ? { asaas_warning: asaasWarning } : {}),
      message: "Configuração fiscal adicional liberada.",
    });
  } catch (error: unknown) {
    console.error("change-fiscal-configs error:", error);
    let status = 500;
    let code = "internal_error";
    let message = "Erro ao contratar configuração fiscal adicional.";
    if (error instanceof AsaasConfigError) {
      status = 503;
      code = "asaas_not_configured";
      message = error.message;
    } else if (error instanceof ValidationError) {
      status = error.code === "module_not_active" ? 409 : 400;
      code = error.code;
      message = error.message;
    } else if (error instanceof AsaasApiError) {
      status = 400;
      code = "asaas_error";
      message = error.message;
    } else if (error instanceof Error) {
      message = error.message;
    }
    return json({ error: code, message }, status);
  }
});
