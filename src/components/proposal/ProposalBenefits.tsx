import {
  ArrowRight,
  Building2,
  ChevronDown,
  Cloud,
  Gift,
  GraduationCap,
  Handshake,
  LockKeyhole,
  MonitorSmartphone,
  MousePointer2,
  ShieldCheck,
} from "lucide-react";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { ProposalGiftPrice } from "./ProposalOfferSections";
import {
  PROPOSAL_BENEFITS,
  PROPOSAL_MORE_BENEFITS,
  PROPOSAL_GUARANTEE,
  REVALOR_BENEFIT,
} from "@/lib/proposal/benefits";
import type { BusinessCore } from "@/lib/businessCore";
import revalorLight from "@/assets/proposta-revalor-light.png";
import revalorDark from "@/assets/proposta-revalor-dark.png";
import referralSeal from "@/assets/proposta-indique-ganhe.svg";
import seal from "@/assets/proposta-garantia-14-dias.png";
import asaas from "@/assets/proposta-asaas-logo.svg";
const BENEFIT_ICONS = {
  education: GraduationCap,
  whatsapp: WhatsAppIcon,
  devices: MonitorSmartphone,
  sector: Building2,
  conditions: Handshake,
  cloud: Cloud,
  payment: ShieldCheck,
  privacy: LockKeyhole,
  ease: MousePointer2,
};

export function ProposalBenefits({
  businessCore,
  onReferral,
}: {
  businessCore: BusinessCore;
  onReferral: () => void;
}) {
  return (
    <details className="dp-benefits dp-disclosure">
      <summary>
        <ShieldCheck className="dp-disclosure-icon" aria-hidden />
        <span className="dp-disclosure-closed">Ver benefícios e garantia</span>
        <span className="dp-disclosure-open">Recolher benefícios</span>
        <ChevronDown className="dp-disclosure-arrow" aria-hidden />
      </summary>
      <div className="dp-trust">
        <ul data-proposal-stagger className="dp-primary-benefits">
          {PROPOSAL_BENEFITS.map((benefit) => {
            const Icon = BENEFIT_ICONS[benefit.icon];
            return (
              <li key={benefit.icon}>
                <Icon aria-hidden />
                <div>
                  <span>{benefit.title}</span>
                  {"description" in benefit && (
                    <small>{benefit.description}</small>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div data-proposal-stagger className="dp-guarantee">
          <img
            src={seal}
            alt="14 dias de garantia de reembolso integral"
            width={94}
            height={94}
          />
          <div>
            <h3>{PROPOSAL_GUARANTEE.title}</h3>
            <p>{PROPOSAL_GUARANTEE.description}</p>
          </div>
        </div>
      </div>
      <details className="dp-more-benefits dp-disclosure">
        <summary>
          <Gift className="dp-disclosure-icon" aria-hidden />
          <span className="dp-disclosure-closed">Ver brindes e mais vantagens</span>
          <span className="dp-disclosure-open">Recolher brindes e vantagens</span>
          <ChevronDown className="dp-disclosure-arrow" aria-hidden />
        </summary>
        <section data-proposal-stagger className="dp-revalor" aria-label="Brinde Revalor">
          <div data-proposal-stagger>
            <div data-proposal-stagger className="dp-revalor-heading">
              <span className="dp-gift"><Gift aria-hidden />BRINDE</span>

            </div>
            <h3>{REVALOR_BENEFIT.title.replace(/ da Revalor®$/, "")} <span className="whitespace-nowrap">da Revalor®</span></h3>
            <ProposalGiftPrice referencePrice={REVALOR_BENEFIT.referencePrice} />
            <p>{REVALOR_BENEFIT.description}</p>
          </div>
          <div className="dp-revalor-logo" role="img" aria-label="Revalor® Inteligência Contábil">
            <img className="dp-revalor-light" src={revalorLight} alt="" width={144} height={37} />
            <img className="dp-revalor-dark" src={revalorDark} alt="" width={144} height={37} />
          </div>
        </section>
        <ul data-proposal-stagger className="dp-secondary-benefits">
          {PROPOSAL_MORE_BENEFITS.map((benefit) => {
            const Icon = BENEFIT_ICONS[benefit.icon];
            return (
              <li key={benefit.icon}>
                <Icon aria-hidden />
                <span>
                  {benefit.icon === "payment" ? (
                    <>
                      Pagamento seguro <span className="whitespace-nowrap">via <img src={asaas} alt="Asaas" className="dp-asaas" /></span>{" "}
                      <span className="whitespace-nowrap">com nota fiscal</span>
                    </>
                  ) : "services" in benefit ? (
                    benefit[businessCore]
                  ) : (
                    benefit.title
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <section data-proposal-stagger className="dp-referral-benefit" aria-label="Programa Indique e ganhe">
          <img src={referralSeal} width={96} height={96} alt="Indique e ganhe: os dois economizam" />
          <div data-proposal-stagger>
            <h3>Indique e ganhe</h3>
            <p>Quem você indica ganha desconto extra na primeira contratação. Você ganha desconto na próxima renovação.</p>
            <button type="button" onClick={onReferral}>Simular minha economia <ArrowRight aria-hidden /></button>
          </div>
        </section>
      </details>
    </details>
  );
}
