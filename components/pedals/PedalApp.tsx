"use client";

import { useEffect, useMemo, useState } from "react";
import { AreaScreen } from "@/components/pedals/AreaScreen";
import { BasicsScreen } from "@/components/pedals/BasicsScreen";
import { DesignGuideScreen } from "@/components/pedals/DesignGuideScreen";
import { DesignScreen } from "@/components/pedals/DesignScreen";
import { DesignsScreen } from "@/components/pedals/DesignsScreen";
import { EffectBoardScreen } from "@/components/pedals/EffectBoardScreen";
import { ListScreen } from "@/components/pedals/ListScreen";
import { ModsScreen } from "@/components/pedals/ModsScreen";
import { PartsScreen } from "@/components/pedals/PartsScreen";
import { PaywallScreen } from "@/components/pedals/PaywallScreen";
import { PedalScreen } from "@/components/pedals/PedalScreen";
import { ProgramsScreen } from "@/components/pedals/ProgramsScreen";
import { ProjectsScreen } from "@/components/pedals/ProjectsScreen";
import { SimulationScreen } from "@/components/pedals/SimulationScreen";
import { StepsScreen } from "@/components/pedals/StepsScreen";
import { getMods, modOptions, type ModSelection } from "@/config/mods";
import type { PartSettings } from "@/config/parts";
import { type Filter, type Pedal, pedals } from "@/config/pedals";
import { getPrograms } from "@/config/programs";
import { getSteps } from "@/config/steps";
import type { Design } from "@/lib/breadboard";
import { EMPTY_BOARD, type EffectBoard } from "@/lib/effect-board";
import { loadBuilds, STORAGE_KEY, saveBuilds } from "@/lib/saved-builds";

const tabs = [
  { screen: "list", label: "Pedale" },
  { screen: "projects", label: "Meine Projekte" },
  { screen: "basics", label: "Grundlagen" },
] as const;

/** Parts of a pedal's build guide. Locked without a subscription. */
export type Section =
  | "schematic"
  | "simulation"
  | "parts"
  | "steps"
  | "programs"
  | "tuning";

type Screen =
  | (typeof tabs)[number]["screen"]
  | Section
  | "pedal"
  | "paywall"
  | "designs"
  | "effect-board"
  | "design"
  | "design-guide";

const NO_MODS: ModSelection = {};

export function PedalApp() {
  const [screen, setScreen] = useState<Screen>("list");
  const [filter, setFilter] = useState<Filter>("Alle");
  const [pedalId, setPedalId] = useState(pedals[0].id);
  // Prototype only: there is no billing, so this is lost on reload.
  const [subscribed, setSubscribed] = useState(false);
  // Current step index of each started build, by pedal id.
  const [progress, setProgress] = useState<Record<string, number>>({});
  // Parts that are ticked off and shown in the pedal, by pedal id.
  const [installedParts, setInstalledParts] = useState<
    Record<string, string[]>
  >({});
  const [partSettings, setPartSettings] = useState<
    Record<string, PartSettings>
  >({});

  const [modSelections, setModSelections] = useState<
    Record<string, ModSelection>
  >({});
  // Id of the program that runs on the pedal, by pedal id.
  const [programs, setPrograms] = useState<Record<string, string>>({});
  const [designs, setDesigns] = useState<Design[]>([]);
  const [effectBoard, setEffectBoard] = useState<EffectBoard>(EMPTY_BOARD);
  const [designId, setDesignId] = useState<string | null>(null);
  // The server does not know what is saved, so it is loaded afterwards.
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    function load() {
      const builds = loadBuilds();
      if (builds) {
        setProgress(builds.progress);
        setInstalledParts(builds.installedParts);
        setPartSettings(builds.partSettings);
        setModSelections(builds.modSelections);
        setPrograms(builds.programs);
        setDesigns(builds.designs);
        setEffectBoard(builds.board);
      }
      setLoaded(true);
    }
    // Takes over changes from other tabs, instead of overwriting them.
    function onStorage({ key }: StorageEvent) {
      if (key === STORAGE_KEY) load();
    }
    load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    setSaved(
      saveBuilds({
        progress,
        installedParts,
        partSettings,
        modSelections,
        programs,
        designs,
        board: effectBoard,
      }),
    );
  }, [
    loaded,
    progress,
    installedParts,
    partSettings,
    modSelections,
    programs,
    designs,
    effectBoard,
  ]);

  const pedal = pedals.find(({ id }) => id === pedalId) ?? pedals[0];
  const isLocked = ({ free }: Pedal) => !free && !subscribed;
  const locked = isLocked(pedal);
  const steps = getSteps(pedal.id);
  const step = progress[pedal.id] ?? 0;
  const installed = installedParts[pedal.id] ?? [];
  const settings = partSettings[pedal.id] ?? {};

  const modSelection = modSelections[pedal.id] ?? NO_MODS;
  // Kept, so that the simulation only restarts when a mod changes.
  const mods = useMemo(
    () => getMods(pedal.id, modSelection),
    [pedal.id, modSelection],
  );

  const design = designs.find(({ id }) => id === designId);

  function changeDesign(changed: Design) {
    setDesigns(
      designs.map((other) => (other.id === changed.id ? changed : other)),
    );
  }

  function openNewDesign(created: Design) {
    setDesigns([...designs, created]);
    setDesignId(created.id);
    setScreen("design");
  }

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
    setInstalledParts({
      ...installedParts,
      [pedal.id]: installed.includes(part)
        ? installed.filter((other) => other !== part)
        : [...installed, part],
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
            onDesigns={() => setScreen("designs")}
          />
        )}
        {(screen === "designs" || (screen === "design" && !design)) && (
          <DesignsScreen
            designs={designs}
            saved={saved}
            onOpen={(id) => {
              setDesignId(id);
              setScreen("design");
            }}
            onCreate={openNewDesign}
            onEffects={() => setScreen("effect-board")}
            onBack={() => setScreen("list")}
          />
        )}
        {screen === "effect-board" && (
          <EffectBoardScreen
            board={effectBoard}
            onChange={setEffectBoard}
            onCreate={openNewDesign}
            onBack={() => setScreen("designs")}
          />
        )}
        {screen === "design" && design && (
          <DesignScreen
            design={design}
            onChange={changeDesign}
            onGuide={() => setScreen("design-guide")}
            onDelete={() => {
              setDesigns(designs.filter((other) => other !== design));
              setScreen("designs");
            }}
            onBack={() => setScreen("designs")}
          />
        )}
        {screen === "design-guide" && design && (
          <DesignGuideScreen
            design={design}
            onStep={(next) => changeDesign({ ...design, step: next })}
            onBack={() => setScreen("design")}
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
            steps={steps}
            step={step}
            pedalId={pedal.id}
            mods={mods}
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
            installed={installed}
            mods={mods}
            settings={settings}
            onToggle={togglePart}
            onSetting={(part, setting) =>
              setPartSettings({
                ...partSettings,
                [pedal.id]: { ...settings, [part]: setting },
              })
            }
            onBack={goToPedal}
          />
        )}
        {screen === "simulation" && (
          <SimulationScreen pedal={pedal} mods={mods} onBack={goToPedal} />
        )}
        {screen === "programs" && (
          <ProgramsScreen
            pedal={pedal}
            programs={getPrograms(pedal.id)}
            installed={programs[pedal.id]}
            onInstalled={(program) => {
              const { [pedal.id]: _, ...rest } = programs;
              setPrograms(program ? { ...rest, [pedal.id]: program } : rest);
            }}
            onBack={goToPedal}
          />
        )}
        {screen === "tuning" && modOptions[pedal.id] ? (
          <ModsScreen
            pedal={pedal}
            options={modOptions[pedal.id] ?? []}
            selection={modSelection}
            mods={mods}
            onSelection={(selection) =>
              setModSelections({ ...modSelections, [pedal.id]: selection })
            }
            onBack={goToPedal}
          />
        ) : (
          (screen === "schematic" || screen === "tuning") && (
            <AreaScreen pedal={pedal} area={screen} onBack={goToPedal} />
          )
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
            saved={saved}
            onResume={(project) => {
              setPedalId(project.id);
              setScreen(isLocked(project) ? "paywall" : "steps");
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
