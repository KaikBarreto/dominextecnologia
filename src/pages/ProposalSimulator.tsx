import { ProposalTabContent } from "@/components/proposal/ProposalTabContent";
import { useProposalMotion } from "@/components/proposal/useProposalMotion";
import { ConsultancyOfferCountdown } from "@/components/proposal/ConsultancyOfferCountdown";
import { ProposalConsultancy, ProposalFaq, ProposalPackageContents, ProposalReferenceTotal } from "@/components/proposal/ProposalOfferSections";
import { OFFER_FAQ, OFFER_BENEFITS, getModulePresentation, getOfferModuleIcon } from "@/components/proposal/offerContent";
import { PROPOSAL_GUARANTEE, REVALOR_BENEFIT, PROPOSAL_ONBOARDING_BENEFIT } from "@/lib/proposal/benefits";
import guaranteeSeal from "@/assets/proposta-garantia-14-dias.png";
import {
  BUSINESS_CORE_BUNDLES,
  corePlanFeatures,
} from "@/lib/businessCoreCatalog";
import {
  parseBusinessCore,
  corePlanCode,
  SERVICE_DEPENDENT_MODULE_CODES,
  type BusinessCore,
} from "@/lib/businessCore";
import {
  customCommercialModulesForCore,
  requiredCustomModulesForCore,
} from "@/lib/businessCorePricing";
import { useEffect, useMemo, useRef, useState } from "react";
import { getProposalModuleVideos, getProposalCoreFeatureVideos, getProposalExceptionFeatureVideos, type ProposalSummaryItem } from "@/lib/proposal/moduleVideos";
import { ProposalModuleVideoDialog } from "@/components/proposal/ProposalModuleVideoDialog";
import { ProposalReferral } from "@/components/proposal/ProposalReferral";
import { ProposalPrice } from "@/components/proposal/ProposalPrice";
import { ProposalReviews } from "@/components/proposal/ProposalReviews";
import { ProposalBenefits } from "@/components/proposal/ProposalBenefits";
import { EditableProposalName } from "@/components/proposal/EditableProposalName";
import { ProposalPdfPreview } from "@/components/proposal/ProposalPdfPreview";
import { proposalModuleCopy } from "@/lib/proposal/moduleCopy";
import {
  allocateProposalAmount,
  proposalPeriodLabels,
  quoteProposalPeriod,
  type ProposalBillingPeriod,
} from "@/lib/proposal/period";
import "@/components/proposal/proposal.css";
import summaryCover from "@/assets/proposta-resumo-fundo.jpg";
import logoBlack from "@/assets/logo-black-horizontal.png";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowRight,
  Building2,
  Play,
  ChevronDown,
  SlidersHorizontal,
  Users,
  Check,
  Copy,
  Eye,
  EyeOff,
  Network,
  Handshake,
  Table2,
  Gift,
  CircleHelp,
  Calculator,
  Minus,
  Moon,
  Plus,
  FileDown,
  FileSignature,
  Loader2,
  Trash2,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumericInput } from "@/components/ui/numeric-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ResponsiveModal } from "@/components/ui/ResponsiveModal";
import {
  usePublicSubscriptionCatalog,
  type PublicSubscriptionModule,
  type PublicSubscriptionPlan,
} from "@/hooks/usePublicSubscriptionPlans";
import { cn } from "@/lib/utils";
import {
  EXTRA_USER_MODULE_CODE,
  isRequiredCustomModule,
  isRetiredProposalModule,
} from "@/lib/subscriptionCatalog";
import {
  MAX_PROPOSAL_UNITS,
  MAX_PROPOSAL_USERS,
  MAX_PROPOSAL_INSTALLMENTS,
  MIN_PROPOSAL_INSTALLMENTS,
  BASE_MODULE_CODE,
  CUSTOM_PLAN_CODE,
  CUSTOM_PLAN_INCLUDED_USERS,
  calculateProposalTotals,
  cleanProposalDiscount,
  cleanProposalInstallments,
  createProposalUnit,
  defaultUnitName,
  maxProposalDiscountPercent,
  parsePublicProposal,
  proposalDiscountAmount,
  serializePublicProposal,
  type ProposalDiscount,
  type ProposalDiscountMode,
  type ProposalDiscountPeriod,
  type ProposalUnit,
} from "@/lib/publicProposal";
import { formatBRL } from "@/utils/currency";
import logoWhite from "@/assets/logo-white-horizontal.png";
import {
  generateProposalSimulatorPdf,
  type GenerateProposalPdfInput,
  type ProposalPdfModuleValue,
} from "@/utils/proposalSimulatorPdf";
import { generateProposalContractPdf } from "@/utils/proposalContractPdf";

type ModulePricePeriod = "monthly" | "annual";

interface ProposalExportSettings {
  showModulePrices: boolean;
  modulePricePeriod: ModulePricePeriod;
  showMonthlyPrice: boolean;
  showPixInstallments: boolean;
}

const DEFAULT_EXPORT_SETTINGS: ProposalExportSettings = {
  showModulePrices: false,
  modulePricePeriod: "monthly",
  showMonthlyPrice: false,
  showPixInstallments: false,
};

const MODULE_LABELS: Record<string, string> = {
  basic: "Gestão completa de serviços e equipes",
  customer_portal: "Portal do cliente",
  rh: "Funcionários, ponto e RH",
  contracts: "Contratos e PMOC",
  crm: "CRM e Kanban",
  nfe: "Emissão de notas fiscais",
  pricing_advanced: "Orçamentos e Precificação",
  video_questions: "Perguntas em vídeo nos checklists",
  white_label: "White Label",
  whatsapp: "Integração com o WhatsApp",
  cobrancas: "Cobranças",
  pdv: "PDV (Loja)",
};

function money(value: number) {
  return `R$ ${formatBRL(value)}`;
}

function moduleBenefits(
  moduleCodes: string[],
  catalogModules: Array<{ code: string; name: string }> = [],
  businessCore: BusinessCore = "services",
): ProposalSummaryItem[] {
  const catalogNames = new Map(catalogModules.map(module => [module.code, module.name]));
  const items = moduleCodes.flatMap((code): ProposalSummaryItem[] => {
    if (isRetiredProposalModule(code)) return [];
    if (code === BASE_MODULE_CODE)
      return BUSINESS_CORE_BUNDLES[businessCore].features.map((label, index) => ({ label, presentationKey: `core:${businessCore}:${index}`, videos: getProposalCoreFeatureVideos(businessCore, index) }));
    if (businessCore === "retail" && !moduleCodes.includes("service_operations") && (SERVICE_DEPENDENT_MODULE_CODES as readonly string[]).includes(code)) return [];
    if (isRequiredCustomModule(code)) return [];
    const label = MODULE_LABELS[code] ?? catalogNames.get(code);
    return label ? [{ label, presentationKey: code, videos: getProposalModuleVideos(code) }] : [];
  });
  return [...new Map(items.map(item => [item.label, item])).values()];
}

function moduleDisplayName(
  module: { code: string; name: string },
  businessCore: BusinessCore = "services",
): string {
  if (module.code === "basic") return BUSINESS_CORE_BUNDLES[businessCore].label;
  return MODULE_LABELS[module.code] ?? module.name;
}

function planModules(
  plan: PublicSubscriptionPlan,
  businessCore: BusinessCore = "services",
): ProposalSummaryItem[] {
  if (plan.code === "excecao" || plan.code === "retail_excecao")
    return corePlanFeatures(businessCore, plan.code).map((label, index) => ({ label, presentationKey: getProposalExceptionFeatureVideos(businessCore, index)[0]?.slug, videos: getProposalExceptionFeatureVideos(businessCore, index) }));
  return moduleBenefits(
    [BASE_MODULE_CODE, ...plan.includedModules],
    [],
    businessCore,
  );
}

function DiscountField({
  id,
  label,
  period,
  discount,
  fullPrice,
  onChange,
}: {
  id: string;
  label: string;
  period: ProposalDiscountPeriod;
  discount: ProposalDiscount;
  fullPrice: number;
  onChange: (discount: ProposalDiscount) => void;
}) {
  const maxPercent = maxProposalDiscountPercent(period);
  const maxAmount = Math.round(fullPrice * maxPercent) / 100;
  const [inputValue, setInputValue] = useState(
    discount.value > 0 ? String(discount.value).replace(".", ",") : "",
  );

  useEffect(() => {
    setInputValue(
      discount.value > 0 ? String(discount.value).replace(".", ",") : "",
    );
  }, [discount.mode, discount.value]);

  function changeMode(mode: ProposalDiscountMode) {
    const appliedAmount = proposalDiscountAmount(fullPrice, discount, period);
    const convertedValue =
      mode === "amount"
        ? appliedAmount
        : fullPrice > 0
          ? Math.round((appliedAmount / fullPrice) * 10_000) / 100
          : 0;
    onChange(cleanProposalDiscount({ mode, value: convertedValue }, period));
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        <ToggleGroup
          type="single"
          value={discount.mode}
          onValueChange={(mode) =>
            mode && changeMode(mode as ProposalDiscountMode)
          }
          variant="outline"
          size="sm"
          aria-label={`Formato do ${label.toLowerCase()}`}
          className="gap-0"
        >
          <ToggleGroupItem
            value="percent"
            aria-label={`${label} em percentual`}
            className="h-8 rounded-r-none px-3"
          >
            %
          </ToggleGroupItem>
          <ToggleGroupItem
            value="amount"
            aria-label={`${label} em reais`}
            className="h-8 rounded-l-none border-l-0 px-3"
          >
            R$
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <NumericInput
        id={id}
        decimal
        maxDecimals={2}
        placeholder="0"
        value={inputValue}
        onValueChange={(value) => {
          const numericValue =
            value === "" ? 0 : Number(value.replace(",", "."));
          const cleanedDiscount = cleanProposalDiscount(
            {
              ...discount,
              value: numericValue,
            },
            period,
          );
          setInputValue(
            cleanedDiscount.value === numericValue
              ? value
              : String(cleanedDiscount.value).replace(".", ","),
          );
          onChange(cleanedDiscount);
        }}
      />
      <p className="text-xs text-muted-foreground">
        Até {maxPercent}%{" "}
        {period === "annual"
          ? "da base anual negociada"
          : "do valor mensal cheio"}
        {discount.mode === "amount" ? ` (${money(maxAmount)})` : ""}.
      </p>
    </div>
  );
}

export default function ProposalSimulator() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [businessCore, setBusinessCore] = useState<BusinessCore>(
    () => parseBusinessCore(searchParams.get("nucleo")) ?? "services",
  );
  const coreBundle = BUSINESS_CORE_BUNDLES[businessCore];
  const initialState = useMemo(() => parsePublicProposal(searchParams), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [clientName, setClientName] = useState(initialState.clientName);
  const [units, setUnits] = useState<ProposalUnit[]>(initialState.units);
  const [pricesHidden, setPricesHidden] = useState(initialState.pricesHidden);
  const [annualDiscount, setAnnualDiscount] = useState(
    initialState.annualDiscount,
  );
  const [monthlyDiscount, setMonthlyDiscount] = useState(
    initialState.monthlyDiscount,
  );
  const [installments, setInstallments] = useState(initialState.installments);
  const [billingPeriod, setBillingPeriod] = useState<ProposalBillingPeriod>(
    initialState.billingPeriod ?? "annual",
  );
  const [pixVisible, setPixVisible] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const lastSearch = useRef(searchParams.toString());
  const [monthlyPlanVisible, setMonthlyPlanVisible] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportSettings, setExportSettings] = useState<ProposalExportSettings>(
    DEFAULT_EXPORT_SETTINGS,
  );
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "proposal" | "referral" | "structure" | "pricing" | "value" | "gift" | "faq"
  >("proposal");
  const motionRef = useProposalMotion(activeTab);
  const referralTabRef = useRef<HTMLButtonElement>(null);
  const openReferral = () => {
    setActiveTab("referral");
    window.requestAnimationFrame(() => {
      referralTabRef.current?.focus({ preventScroll: true });
      referralTabRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    });
  };
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      return localStorage.getItem("dominex-proposal-theme") === "dark"
        ? "dark"
        : "light";
    } catch {
      return "light";
    }
  });
  const [openUnitId, setOpenUnitId] = useState<string | undefined>();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingContractPdf, setIsGeneratingContractPdf] = useState(false);

  const {
    data: catalog,
    isLoading,
    isError,
  } = usePublicSubscriptionCatalog(businessCore);
  const plans = useMemo(() => catalog?.plans ?? [], [catalog?.plans]);
  const modules = useMemo(() => catalog?.modules ?? [], [catalog?.modules]);
  const proposalModules = useMemo(
    () => modules.filter((module) => !isRetiredProposalModule(module.code)),
    [modules],
  );
  const baseModule = useMemo(
    () => proposalModules.find((module) => module.code === BASE_MODULE_CODE),
    [proposalModules],
  );
  const paidAddonModules = useMemo(
    () =>
      proposalModules.filter(
        (module): module is PublicSubscriptionModule =>
          module.price > 0 &&
          module.code !== BASE_MODULE_CODE &&
          module.code !== EXTRA_USER_MODULE_CODE &&
          !isRequiredCustomModule(module.code),
      ),
    [proposalModules],
  );
  const extraUserPrice = catalog?.extraUserPrice ?? 0;

  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains("dark");
    root.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem("dominex-proposal-theme", theme);
    } catch {
      // O simulador continua funcionando quando o navegador bloqueia o storage.
    }
    return () => {
      root.classList.toggle("dark", wasDark);
    };
  }, [theme]);

  useEffect(() => {
    const search = searchParams.toString();
    if (search !== lastSearch.current) {
      lastSearch.current = search;
      const incoming = parsePublicProposal(searchParams);
      setClientName(incoming.clientName);
      setUnits(incoming.units);
      setPricesHidden(incoming.pricesHidden);
      setAnnualDiscount(incoming.annualDiscount);
      setMonthlyDiscount(incoming.monthlyDiscount);
      setInstallments(incoming.installments);
      setBillingPeriod(incoming.billingPeriod ?? "annual");
      setBusinessCore(
        parseBusinessCore(searchParams.get("nucleo")) ?? "services",
      );
      setOpenUnitId(undefined);
      setExportDialogOpen(false);
      return;
    }
    const params = serializePublicProposal({
      clientName,
      units,
      pricesHidden,
      annualDiscount,
      monthlyDiscount,
      installments,
      billingPeriod,
    });
    if (businessCore !== "services") params.set("nucleo", businessCore);
    if (params.toString() !== search) {
      lastSearch.current = params.toString();
      setSearchParams(params, { replace: true });
    }
  }, [
    annualDiscount,
    billingPeriod,
    businessCore,
    clientName,
    installments,
    monthlyDiscount,
    pricesHidden,
    searchParams,
    setSearchParams,
    units,
  ]);

  useEffect(() => {
    if (plans.length === 0) return;
    const validCodes = new Set([
      ...plans.map((plan) => plan.code),
      CUSTOM_PLAN_CODE,
    ]);
    const fallback = plans[0].code;
    setUnits((current) => {
      const shouldNormalize = current.some(
        (unit) => !validCodes.has(unit.planCode),
      );
      return shouldNormalize
        ? current.map((unit) => ({
            ...unit,
            planCode: validCodes.has(unit.planCode) ? unit.planCode : fallback,
          }))
        : current;
    });
  }, [plans]);

  const demoTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [moduleDemo, setModuleDemo] = useState<ProposalSummaryItem | null>(null);
  useEffect(() => { setModuleDemo(null); }, [activeTab]);

  const unitViews = useMemo(
    () =>
      units.map((unit) => {
        if (unit.planCode === CUSTOM_PLAN_CODE) {
          const selectedModules = proposalModules.filter((module) =>
            unit.moduleCodes.includes(module.code),
          );
          const monthly = calculateProposalTotals(
            [unit],
            plans,
            proposalModules,
            extraUserPrice,
          ).monthlyFull;
          const summaryItems = moduleBenefits(unit.moduleCodes, selectedModules, businessCore);
          return {
            unit,
            code: CUSTOM_PLAN_CODE,
            name: "Personalizado",
            modules: summaryItems.map(item => item.label),
            summaryItems,
            users: unit.users,
            monthly,
            moduleValues: selectedModules
              .filter((module) => module.price > 0)
              .map(
                (module): ProposalPdfModuleValue => ({
                  name: moduleDisplayName(module, businessCore),
                  code: module.code,
                  monthlyPrice: module.price,
                }),
              ),
          };
        }
        const plan =
          plans.find((candidate) => candidate.code === unit.planCode) ??
          plans[0];
        const planModuleCodes = new Set([
          BASE_MODULE_CODE,
          ...(plan?.includedModules ?? []),
        ]);
        const summaryItems = plan ? planModules(plan, businessCore) : [];
        return {
          unit,
          code: plan?.code ?? unit.planCode,
          name: plan?.name ?? "Plano",
          modules: summaryItems.map(item => item.label),
          summaryItems,
          users: plan?.maxUsers ?? 0,
          monthly: plan?.price ?? 0,
          moduleValues: proposalModules
            .filter(
              (module) => planModuleCodes.has(module.code) && module.price > 0,
            )
            .map(
              (module): ProposalPdfModuleValue => ({
                name: moduleDisplayName(module, businessCore),
                code: module.code,
                monthlyPrice: module.price,
              }),
            ),
        };
      }),
    [extraUserPrice, plans, proposalModules, units, businessCore],
  );
  const packageItems = useMemo(() => {
    const included = new Map<string, { item: ProposalSummaryItem; units: string[] }>();
    for (const view of unitViews) for (const item of view.summaryItems) {
      const existing = included.get(item.label);
      if (existing) existing.units.push(view.unit.name);
      else included.set(item.label, { item, units: [view.unit.name] });
    }
    return [...included.values()].map(({ item, units }) => ({
      id: item.label,
      title: item.label,
      icon: getOfferModuleIcon(item.presentationKey ?? item.videos[0]?.slug ?? ""),
      description: getModulePresentation(item.presentationKey ?? item.videos[0]?.slug ?? "", item.label).headline,
      units,
      onDetails: () => {
        demoTriggerRef.current = document.activeElement as HTMLButtonElement;
        setModuleDemo(item);
      },
    }));
  }, [unitViews]);
  const totals = useMemo(
    () =>
      calculateProposalTotals(units, plans, proposalModules, extraUserPrice, {
        annualDiscount,
        monthlyDiscount,
        installments,
      }),
    [
      annualDiscount,
      extraUserPrice,
      installments,
      monthlyDiscount,
      plans,
      proposalModules,
      units,
    ],
  );

  useEffect(() => {
    if (isLoading) return;
    const annualMaximum =
      Math.round(
        totals.yearlyNegotiatedBase * maxProposalDiscountPercent("annual"),
      ) / 100;
    const monthlyMaximum =
      Math.round(totals.monthlyFull * maxProposalDiscountPercent("monthly")) /
      100;
    if (
      annualDiscount.mode === "amount" &&
      annualDiscount.value > annualMaximum
    ) {
      setAnnualDiscount({ mode: "amount", value: annualMaximum });
    }
    if (
      monthlyDiscount.mode === "amount" &&
      monthlyDiscount.value > monthlyMaximum
    ) {
      setMonthlyDiscount({ mode: "amount", value: monthlyMaximum });
    }
  }, [
    annualDiscount,
    isLoading,
    monthlyDiscount,
    totals.monthlyFull,
    totals.yearlyNegotiatedBase,
  ]);
  const term = useMemo(
    () => quoteProposalPeriod(totals, billingPeriod),
    [totals, billingPeriod],
  );
  const periodLabels = proposalPeriodLabels(billingPeriod);
  const unitPrices = allocateProposalAmount(
    term.total,
    unitViews.map((view) => view.monthly),
  );
  const unitMonthlyPrices = allocateProposalAmount(
    totals.monthly,
    unitViews.map((view) => view.monthly),
  );
  const unitPixPrices = allocateProposalAmount(term.pixInstallment, unitPrices);
  const unitBasePrices = allocateProposalAmount(
    term.full,
    unitViews.map((view) => view.monthly),
  );
  function updateUnit(id: string, patch: Partial<ProposalUnit>) {
    setUnits((current) =>
      current.map((unit) => (unit.id === id ? { ...unit, ...patch } : unit)),
    );
  }

  function adjustUnitUsers(id: string, amount: number) {
    setUnits((current) =>
      current.map((unit) =>
        unit.id === id
          ? {
              ...unit,
              users: Math.min(
                MAX_PROPOSAL_USERS,
                Math.max(CUSTOM_PLAN_INCLUDED_USERS, unit.users + amount),
              ),
            }
          : unit,
      ),
    );
  }

  function changePlan(unit: ProposalUnit, planCode: string) {
    if (planCode === CUSTOM_PLAN_CODE) {
      updateUnit(unit.id, {
        planCode,
        moduleCodes: requiredCustomModulesForCore(businessCore),
        users: CUSTOM_PLAN_INCLUDED_USERS,
      });
      return;
    }
    const plan = plans.find((candidate) => candidate.code === planCode);
    updateUnit(unit.id, {
      planCode,
      moduleCodes: plan?.includedModules ?? [BASE_MODULE_CODE],
      users: plan?.maxUsers ?? CUSTOM_PLAN_INCLUDED_USERS,
    });
  }

  function toggleModule(unit: ProposalUnit, moduleCode: string) {
    if (
      isRequiredCustomModule(moduleCode) ||
      isRetiredProposalModule(moduleCode) ||
      moduleCode === EXTRA_USER_MODULE_CODE
    )
      return;
    const selected = unit.moduleCodes.includes(moduleCode);
    updateUnit(unit.id, {
      moduleCodes: customCommercialModulesForCore(
        businessCore,
        selected
          ? unit.moduleCodes.filter(
              (code) =>
                code !== moduleCode &&
                !(
                  businessCore === "retail" &&
                  moduleCode === "service_operations" &&
                  (
                    SERVICE_DEPENDENT_MODULE_CODES as readonly string[]
                  ).includes(code)
                ),
            )
          : [...unit.moduleCodes, moduleCode],
      ),
    });
  }

  function addUnit() {
    if (units.length >= MAX_PROPOSAL_UNITS) {
      toast.error(`A proposta aceita até ${MAX_PROPOSAL_UNITS} unidades.`);
      return;
    }
    const unit = createProposalUnit(
      defaultUnitName(units.length + 1),
      plans[0]?.code,
    );
    setUnits((current) => [...current, unit]);
    setOpenUnitId(unit.id);
  }

  function removeUnit(id: string) {
    if (units.length === 1) return;
    const remaining = units.filter((unit) => unit.id !== id);
    setUnits(remaining);
    if (openUnitId === id) setOpenUnitId(undefined);
  }

  async function copyLink() {
    try {
      const url = new URL("/proposta", window.location.origin);
      url.search = serializePublicProposal({
        clientName,
        units,
        pricesHidden,
        annualDiscount,
        monthlyDiscount,
        installments,
        billingPeriod,
      }).toString();
      if (businessCore !== "services")
        url.searchParams.set("nucleo", businessCore);
      await navigator.clipboard.writeText(url.toString());
      toast.success("Link da proposta copiado");
    } catch {
      toast.error("Não foi possível copiar o link");
    }
  }

  function buildPdfInput(
    settings: ProposalExportSettings,
  ): GenerateProposalPdfInput {
    return {
      clientName,
      logoUrl: logoWhite,
      businessCore,
      billingPeriod,
      units: unitViews.map((view, index) => {
        const unitTotals = calculateProposalTotals(
          [view.unit],
          plans,
          proposalModules,
          extraUserPrice,
        );
        return {
          name: view.unit.name,
          planName: view.name,
          modules: view.modules,
          users: view.users,
          monthly: unitMonthlyPrices[index],
          yearlyFull: unitTotals.yearlyFull,
          yearlyDiscounted: allocateProposalAmount(
            totals.yearlyDiscounted,
            unitViews.map((unitView) => unitView.monthly),
          )[index],
          termFull: unitBasePrices[index],
          termTotal: unitPrices[index],
          termInstallment: unitPixPrices[index],
          moduleValues: view.moduleValues,
        };
      }),
      totals,
      showModulePrices: settings.showModulePrices,
      modulePricePeriod: settings.modulePricePeriod,
      showMonthlyPrice: settings.showMonthlyPrice,
      showPixInstallments: settings.showPixInstallments,
    };
  }

  function validatePdfClient(documentLabel: string): boolean {
    if (!clientName.trim()) {
      toast.error(`Informe o nome do cliente antes de gerar ${documentLabel}.`);
      return false;
    }
    return true;
  }

  async function generatePdf(settings: ProposalExportSettings) {
    if (!validatePdfClient("a proposta")) return;

    setPdfError(null);
    setIsGeneratingPdf(true);
    try {
      await generateProposalSimulatorPdf(buildPdfInput(settings));
      setExportDialogOpen(false);
      toast.success("Proposta em PDF gerada com sucesso.");
    } catch (error) {
      console.error(error);
      setPdfError("Não foi possível gerar a proposta em PDF. Tente novamente.");
      toast.error("Não foi possível gerar a proposta em PDF. Tente novamente.");
    } finally {
      setIsGeneratingPdf(false);
    }
  }

  async function generateContractPdf(settings: ProposalExportSettings) {
    if (billingPeriod === "biennial") return;
    if (!validatePdfClient("a minuta")) return;

    setIsGeneratingContractPdf(true);
    try {
      await generateProposalContractPdf(buildPdfInput(settings));
      setExportDialogOpen(false);
      toast.success("Minuta contratual em PDF gerada com sucesso.");
    } catch (error) {
      console.error(error);
      toast.error(
        "Não foi possível gerar a minuta contratual em PDF. Tente novamente.",
      );
    } finally {
      setIsGeneratingContractPdf(false);
    }
  }

  const selectCore = (next: BusinessCore) => {
    setBusinessCore(next);
    setUnits((current) =>
      current.map((unit) => {
        const chosen = unit.moduleCodes.filter(
          (code) =>
            next === "services" ||
            unit.moduleCodes.includes("service_operations") ||
            !(SERVICE_DEPENDENT_MODULE_CODES as readonly string[]).includes(
              code,
            ),
        );
        return {
          ...unit,
          planCode: corePlanCode(next, unit.planCode),
          moduleCodes: customCommercialModulesForCore(next, chosen),
        };
      }),
    );
  };
  const coreSelector = (
    <div className="dp-core">
      <Label htmlFor="proposal-business-core">Perfil da empresa</Label>
      <Select
        value={businessCore}
        onValueChange={(value) => selectCore(value as BusinessCore)}
      >
        <SelectTrigger id="proposal-business-core">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="dp-theme-portal">
          <SelectItem value="services">Serviços</SelectItem>
          <SelectItem value="retail">Loja</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
  const previewInput = useMemo(
    () => buildPdfInput(exportSettings),
    [
      clientName,
      unitViews,
      totals,
      exportSettings,
      billingPeriod,
      businessCore,
    ],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  const openExport = () => {
    setExportSettings({
      ...DEFAULT_EXPORT_SETTINGS,
      showModulePrices: !pricesHidden,
      showMonthlyPrice: monthlyPlanVisible,
      showPixInstallments: pixVisible,
    });
    setPdfError(null);
    setExportDialogOpen(true);
  };

  function renderUnitConfig(unit: ProposalUnit, compact = false) {
    const view = unitViews.find((view) => view.unit.id === unit.id);
    const configurableModules = proposalModules.filter(
      (module) =>
        module.code !== EXTRA_USER_MODULE_CODE &&
        !isRequiredCustomModule(module.code) &&
        (businessCore === "services" ||
          unit.moduleCodes.includes("service_operations") ||
          module.code !== "contracts"),
    );
    return (
      <div
        data-proposal-stagger className={cn("dp-unit-config", compact && "dp-unit-config-compact")}
      >
        <div className="dp-plan-field">
          <Label htmlFor={`unit-plan-${unit.id}`}>Plano</Label>
          <Select
            value={unit.planCode}
            onValueChange={(planCode) => changePlan(unit, planCode)}
          >
            <SelectTrigger id={`unit-plan-${unit.id}`}>
              <SelectValue placeholder="Escolha o plano" />
            </SelectTrigger>
            <SelectContent className="dp-theme-portal">
              {plans.map((plan) => (
                <SelectItem key={plan.code} value={plan.code}>
                  {plan.name}
                </SelectItem>
              ))}
              <SelectItem value={CUSTOM_PLAN_CODE}>Personalizado</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {unit.planCode === CUSTOM_PLAN_CODE ? (
          <>
            <div className="dp-base-module">
              <Check aria-hidden />
              <div>
                <strong>{coreBundle.label}</strong>
                <p>{coreBundle.description}</p>
              </div>
            </div>
            <div
              data-proposal-stagger className="dp-module-grid"
              aria-label={`Módulos de ${unit.name}`}
            >
              {configurableModules.map((module) => {
                const selected = unit.moduleCodes.includes(module.code);
                const copy = proposalModuleCopy(
                  module.code,
                  module.description,
                );
                const Icon = copy.icon;
                return (
                  <button
                    key={module.code}
                    type="button"
                    className="dp-module"
                    aria-pressed={selected}
                    onClick={() => toggleModule(unit, module.code)}
                  >
                    <Icon aria-hidden />
                    <span>{moduleDisplayName(module, businessCore)}</span>
                    {selected ? <Check aria-hidden /> : <Plus aria-hidden />}
                  </button>
                );
              })}
            </div>
            <div className="dp-user-counter">
              <div>
                <Label htmlFor={`users-${unit.id}`}>
                  Usuários nesta unidade
                </Label>
                <small>
                  {CUSTOM_PLAN_INCLUDED_USERS} inclusos no plano personalizado
                </small>
              </div>
              <div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Diminuir usuários"
                  disabled={unit.users <= CUSTOM_PLAN_INCLUDED_USERS}
                  onClick={() => adjustUnitUsers(unit.id, -1)}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <NumericInput
                  id={`users-${unit.id}`}
                  aria-label={`Usuários de ${unit.name}`}
                  value={String(unit.users)}
                  onValueChange={(value) =>
                    updateUnit(unit.id, {
                      users: Math.min(
                        MAX_PROPOSAL_USERS,
                        Math.max(
                          CUSTOM_PLAN_INCLUDED_USERS,
                          Number(value) || CUSTOM_PLAN_INCLUDED_USERS,
                        ),
                      ),
                    })
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Aumentar usuários"
                  disabled={unit.users >= MAX_PROPOSAL_USERS}
                  onClick={() => adjustUnitUsers(unit.id, 1)}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <ul data-proposal-stagger className="dp-plan-features">
            {view?.modules.map((label) => (
              <li key={label}>
                <Check aria-hidden />
                {label}
              </li>
            ))}
            <li>
              <Users aria-hidden />
              {view?.users} usuários inclusos
            </li>
          </ul>
        )}
      </div>
    );
  }

  const paymentOptions = (
    <div className="dp-options-content">
      <label>
        <Switch checked={pixVisible} onCheckedChange={setPixVisible} />
        Parcelamento no Pix
      </label>
      <label>
        <Switch
          checked={monthlyPlanVisible}
          onCheckedChange={setMonthlyPlanVisible}
        />
        Opção mensal
      </label>
      <div className="dp-negotiation">
        {billingPeriod === "annual" ? (
          <DiscountField
            id="proposal-annual-discount"
            label="Desconto adicional no anual"
            period="annual"
            discount={annualDiscount}
            fullPrice={totals.yearlyNegotiatedBase}
            onChange={setAnnualDiscount}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Bianual: 24 meses com 25% de desconto sobre a base negociada.
          </p>
        )}
        <DiscountField
          id="proposal-monthly-discount"
          label="Desconto mensal"
          period="monthly"
          discount={monthlyDiscount}
          fullPrice={totals.monthlyFull}
          onChange={setMonthlyDiscount}
        />
        <div className="space-y-2">
          <Label htmlFor="proposal-installments">Parcelas no Pix</Label>
          <Select
            value={String(installments)}
            onValueChange={(value) =>
              setInstallments(cleanProposalInstallments(value))
            }
          >
            <SelectTrigger id="proposal-installments">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="dp-theme-portal">
              {Array.from(
                {
                  length:
                    MAX_PROPOSAL_INSTALLMENTS - MIN_PROPOSAL_INSTALLMENTS + 1,
                },
                (_, index) => MIN_PROPOSAL_INSTALLMENTS + index,
              ).map((value) => (
                <SelectItem key={value} value={String(value)}>
                  {value}x
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );

  if (isError)
    return (
      <main className="dp-error">
        <h1>Não foi possível carregar os planos</h1>
        {coreSelector}
        <p>Recarregue a página para tentar novamente.</p>
        <Button onClick={() => window.location.reload()}>Recarregar</Button>
      </main>
    );

  return (
    <main className={cn("dominex-proposal", theme === "dark" && "dark")}>
      <ConsultancyOfferCountdown />
      <div className="dp-shell">
        <header className="dp-header">
          <div className="dp-brand">
            <img
              src={theme === "dark" ? logoWhite : logoBlack}
              alt="Dominex"
              width={150}
              height={30}
            />
            <span>Proposta comercial</span>
            {coreSelector}
          </div>
          <div className="dp-actions">
            <div className="dp-tools">
              <Button
                variant="ghost"
                size="icon"
                title={
                  theme === "dark" ? "Usar tema claro" : "Usar tema escuro"
                }
                aria-label={
                  theme === "dark" ? "Usar tema claro" : "Usar tema escuro"
                }
                onClick={() =>
                  setTheme((current) => (current === "dark" ? "light" : "dark"))
                }
              >
                {theme === "dark" ? <Sun /> : <Moon />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title={pricesHidden ? "Mostrar preços" : "Ocultar preços"}
                aria-label={pricesHidden ? "Mostrar preços" : "Ocultar preços"}
                onClick={() => setPricesHidden((value) => !value)}
              >
                {pricesHidden ? <Eye /> : <EyeOff />}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void copyLink()}>
                <Copy className="h-4 w-4" />
                <span>Link</span>
              </Button>
            </div>
            <Button
              className="dp-theme-action"
              onClick={openExport}
              disabled={isGeneratingPdf || isGeneratingContractPdf || isLoading}
            >
              <FileDown className="h-4 w-4" />
              Gerar proposta
            </Button>
          </div>
        </header>
        <Tabs
          ref={motionRef}
          className="proposal-motion"
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as typeof activeTab)}
        >
          <TabsList variant="underline" wrapperClassName="dp-tabs" className="dp-browser-tabs w-full">
            <TabsTrigger variant="underline" value="proposal"><SlidersHorizontal aria-hidden="true" />Monte seu plano</TabsTrigger>
            <TabsTrigger variant="underline" value="value"><Calculator aria-hidden="true" />Quanto poderia custar</TabsTrigger>
            <TabsTrigger variant="underline" value="referral" ref={referralTabRef}><Handshake aria-hidden="true" />Indique e ganhe</TabsTrigger>
            <TabsTrigger variant="underline" value="gift"><Gift aria-hidden="true" />Consultoria grátis</TabsTrigger>
            <TabsTrigger variant="underline" value="faq"><CircleHelp aria-hidden="true" />Dúvidas frequentes</TabsTrigger>
            <TabsTrigger variant="underline" value="structure"><Network aria-hidden="true" />Organograma</TabsTrigger>
            <TabsTrigger variant="underline" value="pricing"><Table2 aria-hidden="true" />Tabela</TabsTrigger>
          </TabsList>
          <ProposalTabContent activeTab={activeTab} value="referral" className="mt-0">
            <ProposalReferral key={billingPeriod} totals={totals} billingPeriod={billingPeriod}
              units={unitViews.map(view => ({ id: view.unit.id, nome: view.unit.name, planLabel: view.name, users: view.users }))}
              pricesHidden={pricesHidden} isLoading={isLoading} onBack={() => setActiveTab("proposal")} />
          </ProposalTabContent>
          <ProposalTabContent activeTab={activeTab} value="proposal" className="mt-0">
            <div className="dp-builder-grid">
              <div className="dp-builder-column">
                <section
                  data-proposal-reveal className="dp-units"
                  aria-label="Configuração da proposta"
                >
                  {isLoading ? (
                    <Skeleton className="h-48 w-full" />
                  ) : (
                    units.map((unit, index) => (
                      <article
                        key={unit.id}
                        className="dp-unit"
                        data-open={openUnitId === unit.id}
                      >
                        <header data-proposal-reveal className="dp-unit-header">
                          <Building2 aria-hidden />
                          <EditableProposalName
                            value={unit.name}
                            placeholder={defaultUnitName(index + 1)}
                            label={`Nome da unidade ${index + 1}`}
                            onChange={(name) => updateUnit(unit.id, { name })}
                          />
                          <button
                            type="button"
                            className="dp-unit-toggle"
                            aria-expanded={openUnitId === unit.id}
                            aria-controls={`unit-content-${unit.id}`}
                            aria-label={`${openUnitId === unit.id ? "Recolher" : "Expandir"} ${unit.name}`}
                            onClick={() =>
                              setOpenUnitId((current) =>
                                current === unit.id ? undefined : unit.id,
                              )
                            }
                          >
                            <span>
                              {unitViews[index]?.name} · {unitViews[index]?.users}{" "}
                              usuários
                            </span>
                            <ChevronDown aria-hidden />
                          </button>
                          {index > 0 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="dp-remove"
                              aria-label={`Remover ${unit.name}`}
                              onClick={() => removeUnit(unit.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </header>
                        {openUnitId === unit.id && (
                          <div id={`unit-content-${unit.id}`}>
                            {renderUnitConfig(unit)}
                          </div>
                        )}
                      </article>
                    ))
                  )}
                  <Button
                    variant="outline"
                    data-proposal-reveal className="dp-add-unit"
                    onClick={addUnit}
                    disabled={units.length >= MAX_PROPOSAL_UNITS}
                  >
                    <Plus className="h-4 w-4" />
                    Adicionar unidade
                  </Button>
                </section>
                <ProposalReviews />
              </div>
              <aside className="dp-summary-column">
                <section data-proposal-reveal className="dp-summary" aria-label="Resumo da proposta">
                  <div data-proposal-stagger className="dp-summary-cover" style={{ backgroundImage: `url(${summaryCover})` }}>
                    <p>Proposta preparada para</p>
                    <h1>
                      <EditableProposalName
                        value={clientName}
                        onChange={setClientName}
                        placeholder="Sua empresa"
                        label="Nome da empresa ou do cliente"
                        maxLength={120}
                      />
                    </h1>
                    <span className="dp-cover-mark">
                      <img src={logoWhite} alt="" width={90} height={18} />
                    </span>
                  </div>
                  <div className="dp-summary-body">
                    <div data-proposal-stagger className="dp-summary-units">
                      {unitViews.map((view, index) => (
                        <section key={view.unit.id}>
                          <Building2 aria-hidden />
                          <div>
                            <header data-proposal-stagger className="dp-summary-unit-heading"><h2>{view.unit.name || defaultUnitName(index + 1)}</h2><p>{view.name} · {view.users} usuários</p></header>
                            <ul data-proposal-stagger>
                              {view.summaryItems.map(item => (
                                <li key={item.label}>{<button type="button" className="dp-module-demo-trigger" onClick={event => { demoTriggerRef.current = event.currentTarget; setModuleDemo(item); }} aria-label={`Ver demonstração de ${item.label}`} aria-haspopup="dialog"><span>{item.label}</span><Play aria-hidden /></button>}</li>
                              ))}
                            </ul>
                          </div>
                        </section>
                      ))}
                    </div>
                    {!pricesHidden && !isLoading && (
                      <ProposalPrice
                        totals={totals}
                        period={billingPeriod}
                        onPeriodChange={setBillingPeriod}
                        monthlyVisible={monthlyPlanVisible}
                        pixVisible={pixVisible}
                      />
                    )}
                    <ProposalBenefits businessCore={businessCore} onReferral={openReferral} />
                  </div>
                </section>
                <div className="dp-options">
                  <button
                    type="button"
                    aria-expanded={moreOptionsOpen}
                    onClick={() => setMoreOptionsOpen((open) => !open)}
                  >
                    <SlidersHorizontal />
                    Opções
                    <ChevronDown />
                  </button>
                  {moreOptionsOpen && paymentOptions}
                </div>
              </aside>
            </div>
          </ProposalTabContent>
          <ProposalTabContent activeTab={activeTab} value="structure" className="mt-0">
            <section data-proposal-stagger className="dp-organogram">
              <header data-proposal-stagger>
                <Network />
                <h1>{clientName.trim() || "Sua empresa"}</h1>
                <p>Organograma</p>
              </header>
              <div className="dp-org-grid">
                {unitViews.map((view, index) => (
                  <article key={view.unit.id}>
                    <div data-proposal-stagger className="dp-org-title">
                      <Building2 />
                      <EditableProposalName
                        value={view.unit.name}
                        placeholder={defaultUnitName(index + 1)}
                        label={`Nome da unidade ${index + 1}`}
                        onChange={(name) => updateUnit(view.unit.id, { name })}
                      />
                    </div>
                    {renderUnitConfig(view.unit, true)}
                    {!pricesHidden && (
                      <div data-proposal-stagger className="dp-org-price">
                        <span>{periodLabels.plan}</span>
                        <strong>
                          {money(unitPrices[index])}
                          <small>{periodLabels.suffix}</small>
                        </strong>
                        {pixVisible && (
                          <p>
                            Em até {installments}x de{" "}
                            {money(unitPixPrices[index])} no Pix
                          </p>
                        )}
                        {monthlyPlanVisible && (
                          <p>{money(unitMonthlyPrices[index])}/mês</p>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
              <footer>
                <div className="dp-periods">
                  {(["annual", "biennial"] as const).map((value) => (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={billingPeriod === value}
                      onClick={() => setBillingPeriod(value)}
                    >
                      {value === "annual" ? "Plano anual" : "Bianual"}
                    </button>
                  ))}
                </div>
                <details className="dp-org-options">
                  <summary>
                    <SlidersHorizontal />
                    Opções
                  </summary>
                  {paymentOptions}
                </details>
              </footer>
            </section>
          </ProposalTabContent>
          <ProposalTabContent activeTab={activeTab} value="pricing" className="mt-0">
            <section data-proposal-stagger className="dp-catalog" aria-label="Tabela de preços">
              <header data-proposal-stagger>
                <h1>Tabela de preços</h1>
                <p>Valores mensais por módulo.</p>
              </header>
              {[
                {
                  code: "basic",
                  name: coreBundle.label,
                  description: coreBundle.description,
                  price: baseModule?.price ?? 0,
                },
                ...paidAddonModules,
                {
                  code: "extra_user",
                  name: "Usuário adicional",
                  description: `Amplie o acesso da equipe, além dos ${CUSTOM_PLAN_INCLUDED_USERS} usuários inclusos no personalizado.`,
                  price: extraUserPrice,
                },
              ].map((module) => {
                const copy = proposalModuleCopy(
                  module.code,
                  module.description,
                );
                const Icon = copy.icon;
                return (
                  <article key={module.code}>
                    <Icon />
                    <div>
                      <h2>
                        {module.code === "basic"
                          ? coreBundle.label
                          : moduleDisplayName(module, businessCore)}
                      </h2>
                      <p>
                        {module.code === "basic" || module.code === "extra_user"
                          ? module.description
                          : copy.description}
                      </p>
                    </div>
                    {!pricesHidden && (
                      <strong>
                        {money(module.price)}
                        <small>/mês</small>
                      </strong>
                    )}
                  </article>
                );
              })}
            </section>
          </ProposalTabContent>
          <ProposalTabContent activeTab={activeTab} value="gift" className="mt-0"><ProposalConsultancy brand="Dominex" sector={businessCore === "retail" ? "das lojas" : "das empresas de serviços"} {...REVALOR_BENEFIT} onBack={() => setActiveTab("proposal")} /></ProposalTabContent>
          <ProposalTabContent activeTab={activeTab} value="faq" className="mt-0"><ProposalFaq items={OFFER_FAQ} guaranteeTitle={PROPOSAL_GUARANTEE.title} guaranteeDescription={PROPOSAL_GUARANTEE.description} seal={guaranteeSeal} onBack={() => setActiveTab("proposal")} /></ProposalTabContent>
          <ProposalTabContent activeTab={activeTab} value="value" className="mt-0">
            <div className="offer-value-layout">
              <ProposalPackageContents company={clientName} items={packageItems} benefits={OFFER_BENEFITS.map(benefit => benefit.icon === "sector" ? {...benefit, title: businessCore === "retail" ? "Desenvolvido para a gestão de lojas e vendas" : "Desenvolvido para empresas de serviços e equipes em campo"} : benefit)} users={unitViews.reduce((sum, view) => sum + view.users, 0)} unitCount={unitViews.length} loading={isLoading} onGift={() => setActiveTab("gift")} giftReferencePrice={REVALOR_BENEFIT.referencePrice} onboardingBenefit={PROPOSAL_ONBOARDING_BENEFIT} />
              <aside data-proposal-stagger className="offer-surface offer-value-aside">
                <p className="offer-reference-heading">Quanto este pacote poderia custar</p>
                <dl data-proposal-stagger className="offer-reference-breakdown"><div><dt>Sistema · {periodLabels.name.toLocaleLowerCase("pt-BR")}</dt><dd>{money(term.full * 2)}</dd></div><div><dt>Consultoria Revalor®<small>Benefício único na contratação</small></dt><dd>+ {money(REVALOR_BENEFIT.referencePrice)}</dd></div><div className="offer-reference-service"><dt>Implantação (orientação inicial e suporte exclusivo)<small>Quanto poderia custar, caso fosse cobrado</small></dt><dd>+ de R$ 15 mil a R$ 30 mil</dd></div></dl><div className="offer-reference-total-block"><p className="offer-reference-total-label">Total do pacote</p><ProposalReferenceTotal minimum={term.full * 2 + REVALOR_BENEFIT.referencePrice + PROPOSAL_ONBOARDING_BENEFIT.referencePriceMin} maximum={term.full * 2 + REVALOR_BENEFIT.referencePrice + PROPOSAL_ONBOARDING_BENEFIT.referencePriceMax} /></div>
                <button className="offer-reference-action" type="button" onClick={() => setActiveTab("proposal")}>Ver meu investimento<ArrowRight aria-hidden /></button>
              </aside>
            </div>
          </ProposalTabContent>
        </Tabs>
        {moduleDemo && <ProposalModuleVideoDialog name={moduleDemo.label} presentationKey={moduleDemo.presentationKey ?? moduleDemo.videos[0]?.slug} videos={moduleDemo.videos} dark={theme === "dark"} onClose={() => { setModuleDemo(null); requestAnimationFrame(() => demoTriggerRef.current?.focus({ preventScroll: true })); }} />}
      </div>
      <ResponsiveModal
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        title="Gerar proposta"
        description="Confira o documento com as condições que você escolheu."
        className={cn("dp-export-modal", theme === "dark" && "dark")}
        bodyClassName="dp-export-body"
        density="compact"
        footer={
          <div className="dp-export-actions">
            <Button
              variant="outline"
              onClick={() => setExportDialogOpen(false)}
              disabled={isGeneratingPdf || isGeneratingContractPdf}
            >
              Cancelar
            </Button>
            <Button
              variant="outline"
              onClick={() => void generateContractPdf(exportSettings)}
              disabled={
                billingPeriod === "biennial" ||
                isGeneratingPdf ||
                isGeneratingContractPdf
              }
              title={
                billingPeriod === "biennial"
                  ? "A minuta atual contempla somente o plano anual."
                  : undefined
              }
            >
              <FileSignature className="h-4 w-4" />
              {isGeneratingContractPdf ? "Gerando…" : "Gerar minuta"}
            </Button>
            <Button
              className="dp-theme-action"
              onClick={() => void generatePdf(exportSettings)}
              disabled={isGeneratingPdf || isGeneratingContractPdf}
            >
              {isGeneratingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              Baixar proposta
            </Button>
          </div>
        }
      >
        <div className="dp-export-grid">
          <div className="dp-export-settings">
            <div className="space-y-2">
              <Label htmlFor="pdf-client">Proposta preparada para</Label>
              <Input
                id="pdf-client"
                value={clientName}
                placeholder="Nome da empresa"
                maxLength={120}
                onChange={(event) => setClientName(event.target.value)}
              />
            </div>
            <div
              className="dp-periods"
              role="group"
              aria-label="Período do PDF"
            >
              {(["annual", "biennial"] as const).map((value) => (
                <button
                  key={value}
                  aria-pressed={billingPeriod === value}
                  onClick={() => setBillingPeriod(value)}
                >
                  {value === "annual" ? "Anual" : "Bianual"}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {periodLabels.months} meses · {term.discountPercent}% de desconto
            </p>
            <label className="dp-export-toggle">
              <span>Mostrar valor mensal</span>
              <Switch
                checked={exportSettings.showMonthlyPrice}
                onCheckedChange={(checked) =>
                  setExportSettings((current) => ({
                    ...current,
                    showMonthlyPrice: checked,
                  }))
                }
              />
            </label>
            <label className="dp-export-toggle">
              <span>Mostrar parcelamento no Pix</span>
              <Switch
                checked={exportSettings.showPixInstallments}
                onCheckedChange={(checked) =>
                  setExportSettings((current) => ({
                    ...current,
                    showPixInstallments: checked,
                  }))
                }
              />
            </label>
            <label className="dp-export-toggle">
              <span>Mostrar valores dos módulos</span>
              <Switch
                checked={exportSettings.showModulePrices}
                onCheckedChange={(checked) =>
                  setExportSettings((current) => ({
                    ...current,
                    showModulePrices: checked,
                  }))
                }
              />
            </label>
            {exportSettings.showModulePrices && (
              <div className="space-y-2">
                <Label htmlFor="proposal-export-module-period">
                  Valor dos módulos
                </Label>
                <Select
                  value={exportSettings.modulePricePeriod}
                  onValueChange={(value) =>
                    setExportSettings((current) => ({
                      ...current,
                      modulePricePeriod: value as ModulePricePeriod,
                    }))
                  }
                >
                  <SelectTrigger id="proposal-export-module-period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="dp-theme-portal">
                    <SelectItem value="monthly">Mensal</SelectItem>
                    <SelectItem value="annual">
                      {periodLabels.name} conforme a condição negociada
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Capa Dominex e conteúdo em folha branca. A prévia e o arquivo
              baixado usam o mesmo documento.
            </p>
            {billingPeriod === "biennial" && (
              <p className="text-xs text-muted-foreground">
                A minuta atual contempla o anual. Para o bianual, gere a
                proposta comercial.
              </p>
            )}
            {pdfError && (
              <p role="alert" className="text-sm text-destructive">
                {pdfError}
              </p>
            )}
          </div>
          {exportDialogOpen && <ProposalPdfPreview input={previewInput} />}
        </div>
      </ResponsiveModal>
    </main>
  );
}
