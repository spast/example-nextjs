import { useState } from "react";
import { IconCheck } from "@/components/icons/Check";
import { BackButton } from "@/components/pedals/BackButton";

const benefits = [
  "Alle Schaltpläne und Platinen-Infos",
  "Lötanleitungen mit Fortschritt",
  "Tuning und Mods",
];

type Props = {
  onClose: () => void;
  onSubscribe: () => void;
};

export function PaywallScreen({ onClose, onSubscribe }: Props) {
  const [plan, setPlan] = useState<"year" | "month">("year");

  return (
    <div className="pedal-screen">
      <BackButton icon="close" onClick={onClose}>
        Später
      </BackButton>
      <div className="pedal-step">
        <h1 className="pedal-heading pedal-heading-tight">
          Alle Pedale freischalten
        </h1>
        <p className="pedal-text pedal-text-strong">
          Schaltpläne, Lötanleitungen, Teilelisten und Mods für jedes Pedal.
          Jeden Monat kommt Neues dazu.
        </p>
      </div>
      <div className="pedal-plans">
        <button
          type="button"
          className="pedal-plan"
          aria-pressed={plan === "year"}
          onClick={() => setPlan("year")}
        >
          <span className="pedal-section-body">
            <span className="pedal-label">Jährlich</span>
            <span className="pedal-caption">
              24,99 € im Jahr, rund 2,08 € im Monat
            </span>
          </span>
          <span className="pedal-badge pedal-badge-tall pedal-badge-accent">
            Spart 30 %
          </span>
        </button>
        <button
          type="button"
          className="pedal-plan"
          aria-pressed={plan === "month"}
          onClick={() => setPlan("month")}
        >
          <span className="pedal-section-body">
            <span className="pedal-label">Monatlich</span>
            <span className="pedal-caption">
              2,99 € im Monat, jederzeit kündbar
            </span>
          </span>
        </button>
      </div>
      <ul className="pedal-benefits">
        {benefits.map((benefit) => (
          <li key={benefit}>
            <IconCheck />
            {benefit}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="pedal-button-primary"
        onClick={onSubscribe}
      >
        7 Tage gratis testen
      </button>
      <p className="pedal-fine-print">
        Danach {plan === "year" ? "24,99 € im Jahr" : "2,99 € im Monat"}.
        Abrechnung über Google Play, kündbar in den Play-Store-Einstellungen.
      </p>
    </div>
  );
}
