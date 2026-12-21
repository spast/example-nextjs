import type { Metadata, Viewport } from "next";
import { PedalApp } from "@/components/pedals/PedalApp";

import "@/styles/pedals.css";

export const metadata: Metadata = {
  title: { absolute: "Pedale bauen" },
  description: "Anhören, Teile besorgen, Schritt für Schritt löten.",
};

export const viewport: Viewport = {
  themeColor: "#0f0e0d",
};

export default function PedalsPage() {
  return (
    <main className="pedal-page" lang="de">
      <PedalApp />
    </main>
  );
}
