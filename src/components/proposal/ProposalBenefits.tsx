import {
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
import {
  PROPOSAL_BENEFITS,
  PROPOSAL_MORE_BENEFITS,
  PROPOSAL_GUARANTEE,
  REVALOR_BENEFIT,
} from "@/lib/proposal/benefits";
import type { BusinessCore } from "@/lib/businessCore";
import revalorLight from "@/assets/proposta-revalor-light.png";
import revalorDark from "@/assets/proposta-revalor-dark.png";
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
}: {
  businessCore: BusinessCore;
}) {
  return (
    <div className="dp-benefits">
      <div className="dp-trust">
        <ul className="dp-primary-benefits">
          {PROPOSAL_BENEFITS.map((benefit) => {
            const Icon = BENEFIT_ICONS[benefit.icon];
            return (
              <li key={benefit.icon}>
                <Icon aria-hidden />
                <div>
                  <span>{benefit.title}</span>
                  {"description" in benefit && (
                    <small>
                      <span className="inline-block">Segunda a Sexta: <span className="whitespace-nowrap">de 08h a 20h</span></span>{" "}
                      <span className="inline-block">Sábado: <span className="whitespace-nowrap">de 08h a 13h</span></span>
                    </small>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="dp-guarantee">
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
      <details className="dp-more-benefits">
        <summary aria-label="Ver mais benefícios">
          <ChevronDown aria-hidden />
          <span className="sr-only">Ver mais ou menos benefícios</span>
        </summary>
        <section className="dp-revalor" aria-label="Brinde Revalor">
          <div>
            <div className="dp-revalor-heading">
              <span className="dp-gift"><Gift aria-hidden />BRINDE</span>
              <div className="dp-revalor-availability">
                <p>{REVALOR_BENEFIT.availability}</p>
                <div className="dp-revalor-progress" aria-hidden><span /></div>
              </div>
            </div>
            <h3>{REVALOR_BENEFIT.title.replace(/ da Revalor®$/, "")} <span className="whitespace-nowrap">da Revalor®</span></h3>
            <p>{REVALOR_BENEFIT.description}</p>
          </div>
          <div className="dp-revalor-logo" role="img" aria-label="Revalor® Inteligência Contábil">
            <img className="dp-revalor-light" src={revalorLight} alt="" width={144} height={37} />
            <img className="dp-revalor-dark" src={revalorDark} alt="" width={144} height={37} />
          </div>
        </section>
        <ul className="dp-secondary-benefits">
          {PROPOSAL_MORE_BENEFITS.map((benefit) => {
            const Icon = BENEFIT_ICONS[benefit.icon];
            return (
              <li key={benefit.icon}>
                <Icon aria-hidden />
                <span>
                  {benefit.icon === "payment" ? (
                    <>
                      Pagamento seguro via{" "}
                      <img src={asaas} alt="Asaas" className="dp-asaas" /> com
                      nota fiscal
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
      </details>
    </div>
  );
}
