import { ProgressBar } from "@/components/pedals/ProgressBar";
import { pedals } from "@/config/pedals";
import { getSteps } from "@/config/steps";

type Props = {
  progress: Record<string, number>;
  onResume: (pedalId: string) => void;
};

export function ProjectsScreen({ progress, onResume }: Props) {
  const projects = pedals.filter(({ id }) => id in progress);

  return (
    <div className="pedal-screen pedal-screen-tab pedal-screen-compact">
      <h1 className="pedal-heading">Meine Projekte</h1>
      {projects.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          className="pedal-card pedal-project"
          onClick={() => onResume(id)}
        >
          <span className="pedal-label-large">{name}</span>
          <span className="pedal-text-small">
            Lötanleitung: Schritt {progress[id] + 1} von {getSteps(id).length}
          </span>
          <ProgressBar step={progress[id]} total={getSteps(id).length} />
          <span className="pedal-project-action">Weiterbauen</span>
        </button>
      ))}
      {projects.length === 0 && (
        <div className="pedal-placeholder">
          Noch kein Projekt begonnen. Starte eine Lötanleitung, dann siehst du
          hier deinen Fortschritt.
        </div>
      )}
    </div>
  );
}
