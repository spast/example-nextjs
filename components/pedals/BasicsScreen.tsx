import { basics } from "@/config/pedals";

export function BasicsScreen() {
  return (
    <div className="pedal-screen pedal-screen-tab pedal-screen-compact">
      <div className="pedal-intro">
        <h1 className="pedal-heading">Grundlagen</h1>
        <p className="pedal-text">Kostenlos für alle.</p>
      </div>
      {basics.map(({ title, text }) => (
        <div key={title} className="pedal-card pedal-basic">
          <span className="pedal-label">{title}</span>
          <span className="pedal-text-small">{text}</span>
        </div>
      ))}
    </div>
  );
}
