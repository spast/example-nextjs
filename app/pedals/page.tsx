import type { Metadata } from "next";
import { PedalApp } from "@/components/pedals/PedalApp";

import "@/styles/pedals.css";

export const metadata: Metadata = {
  title: { absolute: "Pedale bauen" },
  description: "Anhören, Teile besorgen, Schritt für Schritt löten.",
};

export default function PedalsPage() {
  return (
    <main className="pedal-page" lang="de">
      <PedalApp />
    </main>
  );
}
