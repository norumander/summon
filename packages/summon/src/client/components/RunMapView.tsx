/**
 * Run Map View (TASK-026)
 *
 * Shows the full 6-node map at run start.
 * Branch points visible (left = fight, right = mystery).
 * Player taps a node to proceed. Completed nodes visually distinguished.
 */

import type { MapNode, RunMap } from "../../shared/index.js";

const NODE_ICONS: Record<string, string> = {
	fight: "⚔️",
	mystery: "❓",
	boss: "👑",
};

interface RunMapViewProps {
	runMap: RunMap;
	onSelectNode: (nodeId: number) => void;
}

export function RunMapView({ runMap, onSelectNode }: RunMapViewProps) {
	const { nodes, currentNodeId } = runMap;
	const currentNode = nodes.find((n) => n.id === currentNodeId);
	const availableNodes = currentNode?.nextNodes ?? [];

	// Layout: vertical map, bottom-to-top (start at bottom, boss at top)
	// Reversed: [6], [4, 5], [3], [1, 2], [0]
	const rows: MapNode[][] = [
		[nodes[6]],
		[nodes[4], nodes[5]],
		[nodes[3]],
		[nodes[1], nodes[2]],
		[nodes[0]],
	];

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				gap: "var(--space-lg)",
				padding: "var(--space-xl)",
			}}
		>
			<h2 style={{ fontSize: "1.5rem", color: "var(--color-accent)" }}>Choose Your Path</h2>

			{rows.map((row, rowIdx) => (
				<div
					key={rowIdx}
					style={{
						display: "flex",
						gap: "var(--space-xl)",
						justifyContent: "center",
					}}
				>
					{row.map((node) => {
						if (!node) return null;
						const isCurrent = node.id === currentNodeId;
						const isAvailable = availableNodes.includes(node.id);
						const isCompleted = node.completed;

						return (
							<button
								key={node.id}
								type="button"
								onClick={() => isAvailable && onSelectNode(node.id)}
								disabled={!isAvailable}
								style={{
									width: 80,
									height: 80,
									borderRadius: "50%",
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
									gap: 2,
									fontSize: "1.5rem",
									background: isCompleted
										? "var(--color-correct)"
										: isCurrent
											? "var(--color-accent)"
											: isAvailable
												? "var(--color-bg-surface)"
												: "var(--color-bg)",
									color:
										isCompleted || isCurrent
											? "var(--color-bg)"
											: isAvailable
												? "var(--color-text)"
												: "var(--color-text-muted)",
									border: isAvailable
										? "3px solid var(--color-accent)"
										: "2px solid var(--color-text-muted)",
									opacity: isAvailable || isCompleted || isCurrent ? 1 : 0.4,
									cursor: isAvailable ? "pointer" : "default",
									transition: "all var(--duration-fast)",
								}}
							>
								<span>{NODE_ICONS[node.type]}</span>
								<span style={{ fontSize: "0.625rem" }}>HP {node.enemyHp}</span>
							</button>
						);
					})}
				</div>
			))}

			{/* Path lines (simplified) */}
			<div
				style={{
					position: "absolute",
					top: 0,
					left: 0,
					width: "100%",
					height: "100%",
					pointerEvents: "none",
					zIndex: -1,
				}}
			/>
		</div>
	);
}
