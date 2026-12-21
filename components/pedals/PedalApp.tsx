"use client";

import { useState } from "react";
import { AreaScreen } from "@/components/pedals/AreaScreen";
import { BasicsScreen } from "@/components/pedals/BasicsScreen";
import { ListScreen } from "@/components/pedals/ListScreen";
import { PartsScreen } from "@/components/pedals/PartsScreen";
import { PaywallScreen } from "@/components/pedals/PaywallScreen";
import { PedalScreen } from "@/components/pedals/PedalScreen";
import { ProjectsScreen } from "@/components/pedals/ProjectsScreen";
import { StepsScreen } from "@/components/pedals/StepsScreen";
import { type Filter, pedals, steps } from "@/config/pedals";

const tabs = [
  { screen: "list", label: "Pedale" },
  { screen: "projects", label: "Meine Projekte" },
  { screen: "basics", label: "Grundlagen" },
] as const;

/** Parts of a pedal's build guide. Locked without a subscription. */
export type Section = "schematic" | "parts" | "steps" | "tuning";

type Screen = (typeof tabs)[number]["screen"] | Section | "pedal" | "paywall";

export function PedalApp() {
  const [screen, setScreen] = useState<Screen>("list");
  const [filter, setFilter] = useState<Filter>("Alle");
  const [pedalId, setPedalId] = useState(pedals[0].id);
  // Prototype only: there is no billing, so this is lost on reload.
  const [subscribed, setSubscribed] = useState(false);
  // Current step index of each started build, by pedal id.
  const [progress, setProgress] = useState<Record<string, number>>({});
  // Parts ticked off, by pedal id.
  const [checkedParts, setCheckedParts] = useState<Record<string, string[]>>(
    {},
  );

  const pedal = pedals.find(({ id }) => id === pedalId) ?? pedals[0];
  const locked = !pedal.free && !subscribed;
  const step = progress[pedal.id] ?? 0;
  const checked = checkedParts[pedal.id] ?? [];

  const goToPedal = () => setScreen("pedal");

  function openSection(section: Section) {
    if (locked) {
      setScreen("paywall");
      return;
    }
    if (section === "steps") {
      setProgress({ ...progress, [pedal.id]: step });
    }
    setScreen(section);
  }

  function nextStep() {
    if (step < steps.length - 1) {
      setProgress({ ...progress, [pedal.id]: step + 1 });
      return;
    }
    // Finished builds are no longer listed as projects.
    const { [pedal.id]: _, ...rest } = progress;
    setProgress(rest);
    goToPedal();
  }

  function togglePart(part: string) {
    setCheckedParts({
      ...checkedParts,
      [pedal.id]: checked.includes(part)
        ? checked.filter((other) => other !== part)
        : [...checked, part],
    });
  }

  return (
    <div className="pedal-app">
      {/* Keyed so that every screen starts scrolled to the top. */}
      <div className="pedal-scroll" key={screen}>
        {screen === "list" && (
          <ListScreen
            filter={filter}
            onFilter={setFilter}
            subscribed={subscribed}
            onOpen={(id) => {
              setPedalId(id);
              goToPedal();
            }}
          />
        )}
        {screen === "pedal" && (
          <PedalScreen
            pedal={pedal}
            locked={locked}
            onBack={() => setScreen("list")}
            onOpen={openSection}
          />
        )}
        {screen === "steps" && (
          <StepsScreen
            step={step}
            onPause={goToPedal}
            onPrevious={() =>
              setProgress({ ...progress, [pedal.id]: Math.max(0, step - 1) })
            }
            onNext={nextStep}
          />
        )}
        {screen === "parts" && (
          <PartsScreen
            pedal={pedal}
            checked={checked}
            onToggle={togglePart}
            onBack={goToPedal}
          />
        )}
        {(screen === "schematic" || screen === "tuning") && (
          <AreaScreen pedal={pedal} area={screen} onBack={goToPedal} />
        )}
        {screen === "paywall" && (
          <PaywallScreen
            onClose={goToPedal}
            onSubscribe={() => {
              setSubscribed(true);
              goToPedal();
            }}
          />
        )}
        {screen === "projects" && (
          <ProjectsScreen
            progress={progress}
            onResume={(id) => {
              setPedalId(id);
              setScreen("steps");
            }}
          />
        )}
        {screen === "basics" && <BasicsScreen />}
      </div>

      {tabs.some((tab) => tab.screen === screen) && (
        <nav className="pedal-tabs">
          {tabs.map((tab) => (
            <button
              key={tab.screen}
              type="button"
              className="pedal-tab"
              aria-current={tab.screen === screen ? "page" : undefined}
              onClick={() => setScreen(tab.screen)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
