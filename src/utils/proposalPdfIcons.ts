import ruanUrl from "@/assets/proposta-ruan-aguiar.webp";
import referralUrl from "@/assets/proposta-indique-ganhe.svg";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Building2,
  Cloud,
  Gift,
  GraduationCap,
  Handshake,
  LockKeyhole,
  MonitorSmartphone,
  MousePointer2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/proposal/WhatsAppIcon";
import { proposalModuleCopy } from "@/lib/proposal/moduleCopy";
import revalor from "@/assets/proposta-revalor-light.png";
import guarantee from "@/assets/proposta-garantia-14-dias.png";
import asaasSvg from "@/assets/proposta-asaas-logo.svg?raw";
import google from "@/assets/proposta-google-logo.svg";
import { PROPOSAL_PDF_REVIEWS } from "@/lib/proposal/reviews";

function svgSource(Icon: ComponentType, color: string) {
  let svg = renderToStaticMarkup(createElement(Icon))
    .replace(/currentColor/g, color)
    .replace(/width="24"|height="24"/g, "");
  svg = svg.replace("<svg", '<svg width="128" height="128"');
  if (!svg.includes("xmlns="))
    svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
async function rasterImage(url: string): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image();
    const timer = setTimeout(() => resolve(""), 3000);
    image.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        const scale = Math.min(
          1,
          720 / Math.max(image.naturalWidth, image.naturalHeight),
        );
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        canvas
          .getContext("2d")!
          .drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve("");
      }
    };
    image.onerror = () => {
      clearTimeout(timer);
      resolve("");
    };
    image.src = url;
  });
}
let cached: Promise<Record<string, string>> | undefined;
export function loadProposalPdfAssets(): Promise<Record<string, string>> {
  if (cached) return cached;
  const icons = {
    education: GraduationCap,
    whatsapp: WhatsAppIcon,
    devices: MonitorSmartphone,
    sector: Building2,
    conditions: Handshake,
    cloud: Cloud,
    payment: ShieldCheck,
    privacy: LockKeyhole,
    ease: MousePointer2,
    users: Users,
    gift: Gift,
  };
  const sources: [string, string][] = Object.entries(icons).map(
    ([key, Icon]) => [
      key,
      svgSource(
        Icon,
        key === "whatsapp" ? "#25d366" : key === "gift" ? "#ffffff" : "#29302d",
      ),
    ],
  );
  sources.push(
    ["ruan", ruanUrl], ["referral", referralUrl],
    ["guarantee", guarantee],
    ["revalor", revalor],
    [
      "asaas",
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(asaasSvg.replace(/fill="white"/g, 'fill="#29302d"'))}`,
    ],
    ["google", google],
    ["building", svgSource(Building2, "#ffffff")],
    ["building-ink", svgSource(Building2, "#29302d")],
    ...PROPOSAL_PDF_REVIEWS.map((review): [string, string] => [
      `review:${review.id}`,
      review.photo,
    ]),
  );
  [
    "basic",
    "contracts",
    "rh",
    "crm",
    "nfe",
    "cobrancas",
    "whatsapp",
    "white_label",
    "pdv",
    "customer_portal",
    "pricing_advanced",
    "video_questions",
    "service_operations",
  ].forEach((code) =>
    sources.push(
      [`module:${code}`, svgSource(proposalModuleCopy(code).icon, "#ffffff")],
      [
        `module-ink:${code}`,
        svgSource(proposalModuleCopy(code).icon, "#29302d"),
      ],
    ),
  );
  cached = Promise.all(
    sources.map(async ([key, url]) => [key, await rasterImage(url)] as const),
  ).then(Object.fromEntries);
  return cached;
}
