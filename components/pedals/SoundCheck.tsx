import { useState } from "react";
import { IconPlay } from "@/components/icons/Play";

const modes = ["Clean", "Pedal an"];

export function SoundCheck() {
  const [mode, setMode] = useState(modes[0]);

  return (
    <div className="pedal-soundcheck">
      <div className="pedal-row">
        <h2 className="pedal-heading-small">Soundcheck</h2>
        <span className="pedal-soundcheck-note">Gratis für alle</span>
      </div>
      <div className="pedal-soundcheck-modes">
        {modes.map((option) => (
          <button
            key={option}
            type="button"
            className="pedal-soundcheck-mode"
            aria-pressed={option === mode}
            onClick={() => setMode(option)}
          >
            {option}
          </button>
        ))}
      </div>
      {/* Playback stays disabled until there are recordings. */}
      <div className="pedal-player">
        <button
          type="button"
          className="pedal-play"
          aria-label="Abspielen (Aufnahme folgt)"
          disabled
        >
          <IconPlay />
        </button>
        <div className="pedal-player-body">
          <div className="pedal-player-track" />
          <span className="pedal-player-status">Aufnahme „{mode}“ folgt</span>
        </div>
      </div>
    </div>
  );
}
