import { ArrowRight, Check, ChevronDown, Gift, GraduationCap, MessageCircle, MonitorSmartphone, Cloud, ShieldCheck, Handshake, LockKeyhole, MousePointer2, Building2, Receipt, Sparkles, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { WhatsAppIcon } from "./WhatsAppIcon";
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
    <header className="offer-heading"><p className="offer-kicker">{company.trim() ? `Preparado para ${company.trim()}` : "Preparado para a sua empresa"}</p><h2>Seu pacote completo.</h2><p>O sistema, o apoio e a tranquilidade para começar. Tudo o que acompanha a sua configuração, em um só lugar.</p></header>
    <div className="offer-section-title"><h3>O que sua operação vai ter</h3><span>{unitCount} {unitCount === 1 ? "unidade" : "unidades"} · {users} {users === 1 ? "usuário" : "usuários"}</span></div>
    <div className="offer-package-list" aria-busy={loading || undefined}>
      {loading ? <p className="offer-loading" role="status">Preparando os módulos do seu pacote…</p> : items.map(item => { const Icon = item.icon ?? Building2; return <button key={item.id} type="button" className="offer-package-item" onClick={item.onDetails} aria-label={`Conhecer ${item.title}`} aria-haspopup="dialog">
        <Icon className="offer-item-icon" aria-hidden /><span className="offer-item-copy"><strong>{item.title}</strong><span>{item.description}</span>{!!item.details?.length && <span className="offer-item-highlights">{item.details.join(" · ")}</span>}{unitCount > 1 && <small>{item.units.join(" · ")}</small>}</span><span className="offer-included"><Check aria-hidden /><span>Incluído</span></span><ArrowRight className="offer-item-arrow" aria-hidden />
      </button>; })}
    </div>
    <div className="offer-section-title offer-benefits-title"><h3>E você também conta com</h3><span>Incluído na contratação</span></div>
    <ul className="offer-benefit-grid">{benefits.filter(benefit => benefit.icon !== "support").map(benefit => {const Icon = icons[benefit.icon]; return <li key={benefit.icon}>{benefit.icon === "ai" && aiIcon ? <img src={aiIcon} width={20} height={20} alt="Cato" /> : benefit.icon === "support" ? <WhatsAppIcon aria-hidden className="offer-whatsapp" /> : <Icon aria-hidden />}<div><span>{benefit.title}</span>{benefit.description && <small>{benefit.description}</small>}</div></li>;})}</ul>
    <section className="offer-included-service" aria-label="Auxílio para começar e suporte exclusivo incluídos"><Handshake aria-hidden /><div><h3>{onboardingBenefit.title}</h3><p>{onboardingBenefit.description}</p><small>{onboardingBenefit.supportHours}</small></div><div className="offer-service-price">{!pricesHidden && <s aria-label="Referência de valor do serviço">de {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 0 }).format(onboardingBenefit.referencePriceMin)} a {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 0 }).format(onboardingBenefit.referencePriceMax)}</s>}<strong>Incluído sem custo</strong></div></section>
    <button className="offer-gift-link" type="button" onClick={onGift}><span className="offer-gift-icon"><Gift aria-hidden /></span><span><strong>Uma consultoria com a Revalor® de presente.</strong><ProposalGiftPrice referencePrice={giftReferencePrice} hideReference={pricesHidden} /><span>Conheça o benefício e os temas que você pode levar ao contador.</span></span><ArrowRight aria-hidden /></button>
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

export function ProposalConsultancy({ brand, sector, title, description, referencePrice, onBack }: {
  brand: string; sector: string; title: string; description: string; referencePrice: number; onBack: () => void;
}) {
  const referenceValue = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(referencePrice);
  return <section className="offer-surface offer-consultancy" aria-label="Consultoria gratuita com a Revalor">
    <div className="offer-consultancy-top"><span className="offer-gift-badge"><Gift aria-hidden />BRINDE INCLUÍDO</span><span className="offer-partnership">{brand} + Revalor®</span></div>
    <div className="offer-consultancy-hero"><div className="offer-consultancy-copy"><p className="offer-kicker">Mais clareza para decidir</p><h2>Seu sistema organizado.<br /><span>Suas dúvidas fiscais, esclarecidas.</span></h2><p className="offer-consultancy-promise">{title}</p><p>{description}</p><div className="offer-consultancy-price" aria-label={`Consultoria de ${referenceValue} incluída gratuitamente`}><div><span>Valor da consultoria</span><s>{referenceValue}</s></div><ArrowRight aria-hidden /><div><span>Na sua contratação</span><strong>100% grátis</strong></div></div><p className="offer-consultancy-sector">Uma conversa especializada para a realidade {sector}.</p></div>
      <div className="offer-voucher-scene" aria-label="Consultoria Revalor incluída sem custo adicional"><div className="offer-voucher"><div className="offer-voucher-brand"><img className="offer-logo-light" src={revalorLight} alt="Revalor® Inteligência Contábil" width={190} height={49} /><img className="offer-logo-dark" src={revalorDark} alt="Revalor® Inteligência Contábil" width={190} height={49} /></div><span className="offer-voucher-label">SUA CORTESIA</span><strong>Uma conversa.<br />Mais segurança<br />para o seu negócio.</strong><div className="offer-voucher-perforation" /><div className="offer-voucher-footer"><span>Consultoria com<br />contador especialista</span><span className="offer-voucher-free">100%<b>GRÁTIS</b></span></div></div><span className="offer-voucher-caption">Um benefício a mais na sua contratação.</span></div>
    </div>
    <div className="offer-consultancy-bottom"><div><h3>O que você pode esclarecer</h3><ol className="offer-consultancy-topics"><li><span>01</span><div><h4>Emissão de notas fiscais</h4><p>Leve suas dúvidas sobre documentos e a rotina de emissão da sua empresa.</p></div></li><li><span>02</span><div><h4>Reforma tributária</h4><p>Converse sobre as mudanças e o que precisa de atenção no seu negócio.</p></div></li><li><span>03</span><div><h4>Rotina fiscal</h4><p>Entenda os próximos passos com a orientação de um contador especialista.</p></div></li></ol></div><aside className="offer-consultancy-access"><p className="offer-kicker">Como aproveitar</p><h3>Inclua suas dúvidas.<br />A consultoria já está incluída.</h3><p>Ao contratar, peça ao seu consultor comercial as orientações para utilizar a consultoria com a Revalor®.</p><button type="button" className="offer-primary" onClick={onBack}>Voltar ao meu plano<ArrowRight aria-hidden /></button></aside></div>
  </section>;
}

export interface OfferFaqItem { question: string; answer: string; }
export function ProposalFaq({ items, guaranteeTitle, guaranteeDescription, seal, onBack }: { items: OfferFaqItem[]; guaranteeTitle: string; guaranteeDescription: string; seal: string; onBack: () => void; }) {
  const group = useId();
  return <section className="offer-surface offer-faq" aria-label="Dúvidas frequentes sobre a proposta"><header className="offer-heading"><p className="offer-kicker">Antes de decidir</p><h2>O próximo passo, sem dúvidas.</h2><p>Respostas diretas para você escolher com tranquilidade.</p></header><div className="offer-faq-layout"><div className="offer-faq-list">{items.map((item,index) => <details key={item.question} name={group} className="offer-faq-item"><summary><span className="offer-faq-number">{String(index+1).padStart(2,"0")}</span><h3>{item.question}</h3><ChevronDown aria-hidden /></summary><p>{item.answer}</p></details>)}</div><aside className="offer-faq-assurance"><img src={seal} alt="Garantia de 14 dias" width={96} height={96} /><h3>{guaranteeTitle}</h3><p>{guaranteeDescription}</p><button type="button" className="offer-primary" onClick={onBack}>Rever meu plano<ArrowRight aria-hidden /></button></aside></div></section>;
}

export interface ModuleWorkflowStep { title: string; detail: string; }
export interface ModulePresentation { headline: string; outcomes: readonly string[]; example: string; art: { lead: string; strong: string }; workflow: readonly ModuleWorkflowStep[]; }
export function ProposalModuleArtwork({ name, presentation, icon: Icon = Building2 }: { name: string; presentation: ModulePresentation; icon?: LucideIcon; }) {
 return <figure className="offer-module-art" aria-label={`Como funciona: ${name}`}><div className="offer-module-art-top"><span><Icon aria-hidden />{name}</span><span>VISÃO GERAL</span></div><div className="offer-module-art-title">{presentation.art.lead}<br /><strong>{presentation.art.strong}</strong></div><ol className="offer-module-art-flow">{presentation.workflow.map((step,index)=><li key={step.title}><span>{String(index+1).padStart(2,"0")}</span><strong>{step.title}</strong><small>{step.detail}</small>{index<presentation.workflow.length-1&&<ArrowRight aria-hidden />}</li>)}</ol><figcaption>Passo a passo ilustrativo do dia a dia com o módulo.</figcaption></figure>;
}
export function ProposalModuleResults({ presentation }: { presentation: ModulePresentation }) {
 return <div className="offer-module-results"><p className="offer-kicker">O que muda na sua rotina</p><h3>{presentation.headline}</h3><ul>{presentation.outcomes.map(result=><li key={result}><Check aria-hidden /><span>{result}</span></li>)}</ul><div className="offer-module-example"><span>UM EXEMPLO NA PRÁTICA</span><p>{presentation.example}</p><small>Exemplo ilustrativo de uso.</small></div></div>;
}
