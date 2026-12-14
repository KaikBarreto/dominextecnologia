import { ArrowRight, BookOpen, Check, ChevronDown, Gift, GraduationCap, MessageCircle, MonitorSmartphone, Cloud, ShieldCheck, Handshake, LockKeyhole, MousePointer2, Building2, Plus, Receipt, Sparkles, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { WhatsAppIcon } from "./WhatsAppIcon";
import ruanAguiar from "@/assets/proposta-ruan-aguiar.webp";
import revalorLight from "@/assets/proposta-revalor-light.png";
import revalorDark from "@/assets/proposta-revalor-dark.png";
import "./offer.css";
import "./typography.css";

export interface OfferPackageItem {
  id: string;
  title: string;
  description: string;
  details?: readonly string[];
  units: string[];
  icon?: LucideIcon;
  onDetails: () => void;
}
export interface OfferBenefit { title: string; description?: string; icon: "education" | "support" | "devices" | "cloud" | "guarantee" | "conditions" | "privacy" | "ease" | "sector" | "payment" | "ai"; }
const icons = { education: GraduationCap, support: MessageCircle, devices: MonitorSmartphone, cloud: Cloud, guarantee: ShieldCheck, conditions: Handshake, privacy: LockKeyhole, ease: MousePointer2, sector: Building2, payment: Receipt, ai: Sparkles };

export function ProposalPackageContents({ company, items, benefits, users, unitCount, loading, onGift, aiIcon, giftReferencePrice, pricesHidden, onboardingBenefit }: {
  company: string; items: OfferPackageItem[]; benefits: OfferBenefit[]; users: number; unitCount: number; loading?: boolean; onGift: () => void; aiIcon?: string; giftReferencePrice: number; pricesHidden?: boolean; onboardingBenefit: { referencePriceMin: number; referencePriceMax: number; title: string; description: string; supportHours: string; };
}) {
  return <section className="offer-surface offer-package" aria-label="Pacote completo da proposta">
    <header data-proposal-stagger className="offer-heading"><p className="offer-kicker">{company.trim() ? `Preparado para ${company.trim()}` : "Preparado para a sua empresa"}</p><h2>Seu pacote completo</h2></header>
    <div className="offer-section-title"><h3>Módulos do seu plano</h3><span>{unitCount} {unitCount === 1 ? "unidade" : "unidades"} · {users} {users === 1 ? "usuário" : "usuários"}</span></div>
    <div data-proposal-stagger className="offer-package-list" aria-busy={loading || undefined}>
      {loading ? <p className="offer-loading" role="status">Preparando os módulos do seu pacote…</p> : items.map(item => { const Icon = item.icon ?? Building2; return <button key={item.id} type="button" className="offer-package-item" onClick={item.onDetails} aria-label={`Conhecer ${item.title}`} aria-haspopup="dialog">
        <Icon className="offer-item-icon" aria-hidden /><span className="offer-item-copy"><strong>{item.title}</strong><span>{item.description}</span>{unitCount > 1 && <small>{item.units.join(" · ")}</small>}</span><span className="offer-included"><Check aria-hidden /><span>Incluído</span></span><ArrowRight className="offer-item-arrow" aria-hidden />
      </button>; })}
    </div>
    <div className="offer-section-title offer-benefits-title"><h3>Benefícios incluídos</h3></div>
    <ul data-proposal-stagger className="offer-benefit-grid">{benefits.filter(benefit => benefit.icon !== "support").map(benefit => {const Icon = icons[benefit.icon]; return <li key={benefit.icon}>{benefit.icon === "ai" && aiIcon ? <img src={aiIcon} width={20} height={20} alt="Cato" /> : benefit.icon === "support" ? <WhatsAppIcon aria-hidden className="offer-whatsapp" /> : <Icon aria-hidden />}<div><span>{benefit.title}</span>{benefit.description && <small>{benefit.description}</small>}</div></li>;})}</ul>
    <section data-proposal-stagger className="offer-included-service" aria-label="Auxílio para começar e suporte exclusivo incluídos"><Handshake aria-hidden /><div><h3>Orientação inicial e suporte exclusivo</h3><p>Tutoriais e grupo da sua empresa no WhatsApp, com acesso prioritário ao nosso time.</p><small>{onboardingBenefit.supportHours}</small></div><div className="offer-service-price">{!pricesHidden && <s aria-label="Referência de valor do serviço">de {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 0 }).format(onboardingBenefit.referencePriceMin)} a {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 0 }).format(onboardingBenefit.referencePriceMax)}</s>}<strong>Incluído sem custo</strong></div></section>
    <button data-proposal-reveal className="offer-gift-link" type="button" onClick={onGift}><span className="offer-gift-icon"><Gift aria-hidden /></span><span><strong>Consultoria + e-book Revalor®</strong><ProposalGiftPrice referencePrice={giftReferencePrice} hideReference={pricesHidden} /></span><ArrowRight aria-hidden /></button>
  </section>;
}

export function ProposalReferenceTotal({ minimum, maximum }: { minimum: number; maximum: number; }) {
  const format = (value: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
  return <p className="offer-reference-total" aria-label={`Total do pacote: de ${format(minimum)} a ${format(maximum)}`}>
    <span><small>de</small>{" "}<strong>{format(minimum)}</strong></span>{" "}
    <span><small>a</small>{" "}<strong>{format(maximum)}</strong></span>
  </p>;
}

export function ProposalGiftPrice({ referencePrice, hideReference = false }: { referencePrice: number; hideReference?: boolean; }) {
  const value = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(referencePrice);
  return <span className="offer-gift-price">{!hideReference && <s aria-label={`Valor da consultoria: ${value}`}>{value}</s>}<b>100% grátis</b></span>;
}

export function ProposalConsultancy({ brand, sector, referencePrice, ebookReferencePrice, ebookTitle, onBack }: {
  brand: string; sector: string; referencePrice: number; ebookReferencePrice: number; ebookTitle: string; onBack: () => void;
}) {
  const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const referenceValue = currency.format(referencePrice);
  const ebookValue = currency.format(ebookReferencePrice);
  const totalValue = currency.format(referencePrice + ebookReferencePrice);
  return <section className="offer-surface offer-consultancy" aria-label="Consultoria gratuita com a Revalor">
    <header data-proposal-stagger className="offer-consultancy-top">
      <div className="offer-consultancy-partner">
        <div className="offer-consultancy-logo" role="img" aria-label="Revalor — Inteligência Contábil">
          <img className="offer-consultancy-logo-light" src={revalorLight} alt="" width={816} height={212} />
          <img className="offer-consultancy-logo-dark" src={revalorDark} alt="" width={816} height={212} />
        </div>
        <p className="offer-partnership">Em parceria com {brand}</p>
      </div>
      <span className="offer-gift-badge"><Gift aria-hidden />BRINDE INCLUÍDO</span>
    </header>
    <div className="offer-consultancy-hero">
      <div data-proposal-stagger className="offer-consultancy-copy">
        <h2 data-proposal-reveal>Consultoria + <span className="whitespace-nowrap">e-book</span> grátis.</h2>
        <p data-proposal-reveal>Tire suas dúvidas com um contador da Revalor® especializado na realidade {sector}.</p>
        <div data-proposal-stagger className="offer-consultancy-price" role="group" aria-label={`Consultoria de ${referenceValue} mais e-book de ${ebookValue}: total de ${totalValue}, incluído gratuitamente na contratação`}>
          <div><span>Valor da consultoria</span><s>{referenceValue}</s></div>
          <Plus className="offer-consultancy-price-plus" aria-hidden />
          <div><span>Valor do e-book</span><s>{ebookValue}</s></div>
          <ArrowRight className="offer-consultancy-price-arrow" aria-hidden />
          <div className="offer-consultancy-price-total"><span>Total de {totalValue}</span><strong>100% grátis</strong></div>
        </div>
        <div data-proposal-stagger className="offer-consultancy-ebook">
          <div data-proposal-stagger className="offer-ebook-copy">
            <span><BookOpen aria-hidden />E-book incluído</span>
            <h3>{ebookTitle}</h3>
          </div>
          <div data-proposal-ambient className="offer-ebook-stage" aria-hidden="true">
            <div className="offer-ebook-cover">
              <img src={revalorLight} alt="" width={816} height={212} />
              <span className="offer-ebook-cover-label">E-BOOK</span>
              <strong>{ebookTitle}</strong>
              <svg className="offer-ebook-cover-art" viewBox="0 0 160 72" fill="none" focusable="false">
                <path d="M0 70 70 0h32L32 70Z" fill="#08764a" />
                <path d="M50 70 120 0h32L82 70Z" fill="#0aa86c" />
                <path d="m100 70 60-60v32l-28 28Z" fill="#08764a" />
              </svg>
              <small>IBS · CBS · REFORMA TRIBUTÁRIA</small>
            </div>
          </div>
        </div>
        <div data-proposal-stagger className="offer-consultancy-subjects">
          <h3>O que você pode esclarecer</h3>
          <ul data-proposal-stagger className="offer-consultancy-topics">
            <li><Check aria-hidden /><span>Emissão de notas fiscais</span></li>
            <li><Check aria-hidden /><span>Reforma tributária</span></li>
            <li><Check aria-hidden /><span>Rotina fiscal</span></li>
          </ul>
        </div>
      </div>
      <figure data-proposal-stagger className="offer-specialist">
        <img className="offer-specialist-photo" src={ruanAguiar} alt="Ruan Aguiar, contador e sócio da Revalor" width={720} height={720} />
        <figcaption data-proposal-stagger>
          <p className="offer-specialist-label">Especialista da Revalor designado pra você</p>
          <h3>Ruan Aguiar</h3>
          <p className="offer-specialist-role">Contador · Sócio da Revalor</p>
          <div className="offer-specialist-education">
            <GraduationCap aria-hidden />
            <p>Pós-graduação em IBS/CBS e Reforma Tributária<small>Em andamento</small></p>
          </div>
        </figcaption>
      </figure>
    </div>
    <aside data-proposal-stagger className="offer-consultancy-access">
      <div data-proposal-stagger><h3>Como usar</h3><p>Após contratar, peça a consultoria e o e-book ao seu consultor comercial.</p></div>
      <button type="button" className="offer-primary" onClick={onBack}>Voltar ao meu plano<ArrowRight aria-hidden /></button>
    </aside>
  </section>;
}

export interface OfferFaqItem { question: string; answer: string; }
export function ProposalFaq({ items, guaranteeTitle, guaranteeDescription, seal, onBack }: { items: OfferFaqItem[]; guaranteeTitle: string; guaranteeDescription: string; seal: string; onBack: () => void; }) {
  const group = useId();
  return <section className="offer-surface offer-faq" aria-label="Dúvidas frequentes sobre a proposta"><header data-proposal-stagger className="offer-heading"><h2>Dúvidas frequentes</h2></header><div className="offer-faq-layout"><div data-proposal-stagger className="offer-faq-list">{items.map((item,index) => <details key={item.question} name={group} className="offer-faq-item"><summary><span className="offer-faq-number">{String(index+1).padStart(2,"0")}</span><h3>{item.question}</h3><ChevronDown aria-hidden /></summary><p>{item.answer}</p></details>)}</div><aside data-proposal-stagger className="offer-faq-assurance"><img src={seal} alt="Garantia de 14 dias" width={96} height={96} /><h3>{guaranteeTitle}</h3><p>{guaranteeDescription}</p><button type="button" className="offer-primary" onClick={onBack}>Rever meu plano<ArrowRight aria-hidden /></button></aside></div></section>;
}

export interface ModuleWorkflowStep { title: string; detail: string; }
export interface ModulePresentation { headline: string; outcomes: readonly string[]; example: string; art: { lead: string; strong: string }; workflow: readonly ModuleWorkflowStep[]; }
export function ProposalModuleArtwork({ name, presentation, icon: Icon = Building2 }: { name: string; presentation: ModulePresentation; icon?: LucideIcon; }) {
 return <figure className="offer-module-art" aria-label={`Como funciona: ${name}`}><div className="offer-module-art-top"><span><Icon aria-hidden />{name}</span><span>VISÃO GERAL</span></div><div className="offer-module-art-title">{presentation.art.lead}<br /><strong>{presentation.art.strong}</strong></div><ol className="offer-module-art-flow">{presentation.workflow.map((step,index)=><li key={step.title}><span>{String(index+1).padStart(2,"0")}</span><strong>{step.title}</strong><small>{step.detail}</small>{index<presentation.workflow.length-1&&<ArrowRight aria-hidden />}</li>)}</ol><figcaption>Passo a passo ilustrativo do dia a dia com o módulo.</figcaption></figure>;
}
export function ProposalModuleResults({ presentation }: { presentation: ModulePresentation }) {
 return <div className="offer-module-results"><p className="offer-kicker">O que muda na sua rotina</p><h3>{presentation.headline}</h3><ul>{presentation.outcomes.map(result=><li key={result}><Check aria-hidden /><span>{result}</span></li>)}</ul><div className="offer-module-example"><span>UM EXEMPLO NA PRÁTICA</span><p>{presentation.example}</p><small>Exemplo ilustrativo de uso.</small></div></div>;
}
