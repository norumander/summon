/**
 * TutorialArrow — bouncing arrow that tracks a DOM element.
 *
 * Positions itself above whichever element has
 * `data-tutorial-target={target}`. Re-measures on an interval
 * so it follows layout shifts.
 */

import { useEffect, useState } from "react";

interface TutorialArrowProps {
	target: string;
}

export function TutorialArrow({ target }: TutorialArrowProps) {
	const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

	useEffect(() => {
		function update() {
			const el = document.querySelector(`[data-tutorial-target="${target}"]`);
			if (!el) {
				setPos(null);
				return;
			}
			const rect = el.getBoundingClientRect();
			setPos({ top: rect.top - 36, left: rect.left + rect.width / 2 });
		}
		update();
		const interval = setInterval(update, 500);
		return () => clearInterval(interval);
	}, [target]);

	if (!pos) return null;

	return (
		<div
			style={{
				position: "fixed",
				top: pos.top,
				left: pos.left,
				transform: "translateX(-50%)",
				zIndex: 90,
				pointerEvents: "none",
				animation: "tutorialBounce 0.8s ease-in-out infinite",
				fontSize: "2rem",
			}}
		>
			👇
		</div>
	);
}
