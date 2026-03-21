/**
 * Tier Badge — shows current tier name and level number.
 */

import { Tier } from "../../shared/index.js";

const TIER_INFO: Record<number, { name: string; color: string }> = {
	[Tier.ADDITION_BASIC]: { name: "Addition I", color: "#4080e0" },
	[Tier.ADDITION_ADVANCED]: { name: "Addition II", color: "#6060d0" },
	[Tier.MISSING_ADDEND]: { name: "Missing Number", color: "#a050c0" },
	[Tier.SUBTRACTION_BASIC]: { name: "Subtraction I", color: "#e06040" },
	[Tier.SUBTRACTION_ADVANCED]: { name: "Subtraction II", color: "#c04040" },
	[Tier.MIXED]: { name: "Mixed Ops", color: "#e0a020" },
};

export function getTierInfo(tier: number) {
	return TIER_INFO[tier] ?? { name: `Tier ${tier}`, color: "#888" };
}

/** Background gradients per tier — distinct visual identity. */
export const TIER_BACKGROUNDS: Record<number, string> = {
	[Tier.ADDITION_BASIC]: "linear-gradient(180deg, #0f1a3e 0%, #0a0f2a 60%, #0d1530 100%)",
	[Tier.ADDITION_ADVANCED]: "linear-gradient(180deg, #1a1040 0%, #10082e 60%, #150d35 100%)",
	[Tier.MISSING_ADDEND]: "linear-gradient(180deg, #251040 0%, #180828 60%, #1f0d30 100%)",
	[Tier.SUBTRACTION_BASIC]: "linear-gradient(180deg, #2a1018 0%, #1a0810 60%, #200d15 100%)",
	[Tier.SUBTRACTION_ADVANCED]: "linear-gradient(180deg, #300a10 0%, #200508 60%, #28080d 100%)",
	[Tier.MIXED]: "linear-gradient(180deg, #2a2010 0%, #1a1508 60%, #201a0d 100%)",
};

interface TierBadgeProps {
	tier: number;
}

export function TierBadge({ tier }: TierBadgeProps) {
	const info = getTierInfo(tier);

	return (
		<div
			style={{
				position: "absolute",
				top: "var(--space-md)",
				left: "50%",
				transform: "translateX(-50%)",
				padding: "var(--space-xs) var(--space-md)",
				background: "rgba(0, 0, 0, 0.6)",
				borderRadius: "var(--radius-md)",
				borderLeft: `3px solid ${info.color}`,
				fontSize: "var(--font-size-small)",
				color: "var(--color-text)",
				zIndex: 10,
				whiteSpace: "nowrap",
			}}
		>
			<span style={{ color: info.color, fontWeight: 700 }}>{info.name}</span>
		</div>
	);
}
