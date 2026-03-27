/**
 * MuteToggle — speaker icon that toggles all audio (narration + SFX).
 * Lives in the PauseMenu (Escape key) so it's accessible from any screen.
 */

import { useNarration } from "../hooks/use-narration.js";

export function MuteToggle() {
	const { muted, toggleMute } = useNarration();

	return (
		<button
			type="button"
			onClick={toggleMute}
			aria-label={muted ? "Unmute audio" : "Mute audio"}
			style={{
				background: "none",
				border: "none",
				cursor: "pointer",
				fontSize: "1.5rem",
				padding: "4px 8px",
				opacity: muted ? 0.5 : 1,
				transition: "opacity 0.2s",
			}}
		>
			{muted ? "\u{1F507}" : "\u{1F50A}"}
		</button>
	);
}
