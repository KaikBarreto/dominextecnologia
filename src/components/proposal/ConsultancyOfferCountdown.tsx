import { useEffect, useRef, useState } from "react";
import { Gift } from "lucide-react";
import { getConsultancyCountdown } from "./consultancyCountdown";
import "./countdown.css";

function FlipValue({ value, label }: { value: number; label: string; }) {
  const previous = useRef(value);
  const from = previous.current;
  useEffect(() => { previous.current = value; }, [value]);
  const currentText = String(value).padStart(2, "0");
  const previousText = String(from).padStart(2, "0");
  return <span className="proposal-flip-unit" aria-hidden="true"><span className="proposal-flip-card" key={value}>
    <span className="proposal-flip-half proposal-flip-top"><span>{currentText}</span></span>
    <span className="proposal-flip-half proposal-flip-bottom"><span>{currentText}</span></span>
    {from !== value && <>
      <span className="proposal-flip-half proposal-flip-bottom proposal-flip-old-bottom"><span>{previousText}</span></span>
      <span className="proposal-flip-half proposal-flip-top proposal-flip-turn-top"><span>{previousText}</span></span>
      <span className="proposal-flip-half proposal-flip-bottom proposal-flip-turn-bottom"><span>{currentText}</span></span>
    </>}
  </span><span className="proposal-flip-label">{label}</span></span>;
}

export function ConsultancyOfferCountdown() {
  const [time, setTime] = useState(() => getConsultancyCountdown());
  useEffect(() => {
    const update = () => setTime(getConsultancyCountdown());
    const timer = window.setInterval(update, 1000);
    const visible = () => { if (document.visibilityState === "visible") update(); };
    document.addEventListener("visibilitychange", visible);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, []);
  return <><aside className={`proposal-offer-bar${time.show2027PriceChange ? " proposal-offer-december" : ""}`} aria-label="Prazo da consultoria gratuita" title="Oferta até o fim do mês atual, no horário de Brasília">
    <div className="proposal-offer-bar-content"><div className="proposal-offer-bar-copy"><Gift aria-hidden="true" /><div><strong>Consultoria Revalor® grátis</strong><span>Oferta de {time.month} · até {time.deadlineLabel}</span></div></div>
      <div className="proposal-flip-clock" role="timer" aria-live="off" aria-label={`Faltam ${time.days} dias, ${time.hours} horas, ${time.minutes} minutos e ${time.seconds} segundos. Prazo no horário de Brasília.`} data-deadline={new Date(time.deadline).toISOString()}>
        <FlipValue value={time.days} label="dias" /><FlipValue value={time.hours} label="horas" /><FlipValue value={time.minutes} label="min" /><FlipValue value={time.seconds} label="seg" />
      </div>
      {time.show2027PriceChange && <strong className="proposal-offer-price-change">REAJUSTE DE PREÇOS <span>2027</span></strong>}
    </div>
  </aside><div className={`proposal-offer-spacer${time.show2027PriceChange ? " proposal-offer-december" : ""}`} aria-hidden="true" /></>;
}
