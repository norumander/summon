/**
 * Run Map View — 3-node linear map (bottom to top).
 * Fight 1 → Fight 2 → Boss
 */

import type { RunMap } from "../../shared/index.js";

const NODE_ICONS: Record<string, string> = {
	fight: "⚔️",
	mystery: "❓",
	boss: "👑",
};

const NODE_LABELS: Record<string, string> = {
	fight: "Fight",
	mystery: "Mystery",
	boss: "Boss",
};

interface RunMapViewProps {
	runMap: RunMap;
	onSelectNode: (nodeId: number) => void;
}

export function RunMapView({ runMap, onSelectNode }: RunMapViewProps) {
	const { nodes, currentNodeId } = runMap;
	const currentNode = nodes.find((n) => n.id === currentNodeId);
	const availableNodes = currentNode?.nextNodes ?? [];

	// Bottom to top: reverse the node order
	const reversedNodes = [...nodes].reverse();

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				gap: "var(--space-xl)",
				padding: "var(--space-xl)",
			}}
		>
			{reversedNodes.map((node, idx) => {
				const isAvailable = availableNodes.includes(node.id);
				const isCompleted = node.completed;
				const levelNum = nodes.length - idx;

				return (
					<div
						key={node.id}
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: "var(--space-xs)",
						}}
					>
						{/* Connector line (except for top node) */}
						{idx > 0 && (
							<div
								style={{
									width: 2,
									height: 24,
									background:
										isCompleted || reversedNodes[idx - 1]?.completed
											? "var(--color-correct)"
											: "var(--color-text-muted)",
									opacity: 0.3,
									marginBottom: "var(--space-xs)",
								}}
							/>
						)}
						<button
							type="button"
							onClick={() => isAvailable && onSelectNode(node.id)}
							disabled={!isAvailable}
							style={{
								width: 90,
								height: 90,
								borderRadius: "var(--radius-lg)",
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								justifyContent: "center",
								gap: 4,
								fontSize: "2rem",
								background: isCompleted
									? "var(--color-correct)"
									: isAvailable
										? "var(--color-bg-surface)"
										: "var(--color-bg)",
								color: isCompleted
									? "var(--color-bg)"
									: isAvailable
										? "var(--color-text)"
										: "var(--color-text-muted)",
								border: isAvailable
									? "3px solid var(--color-accent)"
									: isCompleted
										? "3px solid var(--color-correct)"
										: "2px solid var(--color-text-muted)",
								opacity: isAvailable || isCompleted ? 1 : 0.4,
								cursor: isAvailable ? "pointer" : "default",
								transition: "all var(--duration-fast)",
							}}
						>
							<span>{NODE_ICONS[node.type]}</span>
						</button>
						<span
							style={{
								fontSize: "0.75rem",
								color: isCompleted ? "var(--color-correct)" : "var(--color-text-muted)",
								fontWeight: isAvailable ? 600 : 400,
							}}
						>
							{NODE_LABELS[node.type]} {levelNum}
						</span>
					</div>
				);
			})}
		</div>
	);
}
