/**
 * Run Map View — 7-node branching map, displayed bottom to top.
 * Structure: Fight → [Fight | ?] → Fight → [Fight | ?] → Boss
 */

import type { MapNode, RunMap } from "../../shared/index.js";

const NODE_ICONS: Record<string, string> = {
	tutorial: "🎯",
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
	const isCurrent = currentNode && !currentNode.completed && currentNode.type !== "tutorial";
	const availableNodes = isCurrent
		? [currentNodeId]
		: currentNode?.nextNodes ?? [];

	const byId = (id: number) => nodes.find((n) => n.id === id);
	const hasTutorial = nodes.some((n) => n.type === "tutorial");

	// Layout rows bottom-to-top: [boss], [branch2], [reconverge], [branch1], [start], [tutorial?]
	const rows: (MapNode | undefined)[][] = [
		[byId(7)],
		[byId(5), byId(6)],
		[byId(4)],
		[byId(2), byId(3)],
		[byId(1)],
		...(hasTutorial ? [[byId(0)]] : []),
	];

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				gap: "var(--space-md)",
				padding: "var(--space-xl)",
			}}
		>
			{rows.map((row, rowIdx) => (
				<div
					key={rowIdx}
					style={{
						display: "flex",
						gap: "var(--space-xl)",
						justifyContent: "center",
						alignItems: "center",
					}}
				>
					{row.map((node) => {
						if (!node) return null;
						const isTutorial = node.type === "tutorial";
						const isAvailable = !isTutorial && availableNodes.includes(node.id);
						const isCompleted = node.completed;

						return (
							<button
								key={node.id}
								type="button"
								onClick={() => isAvailable && onSelectNode(node.id)}
								disabled={!isAvailable}
								style={{
									width: 72,
									height: 72,
									borderRadius: node.type === "boss" ? "var(--radius-lg)" : "50%",
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
									fontSize: "1.5rem",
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
									opacity: isAvailable || isCompleted ? 1 : 0.35,
									cursor: isAvailable ? "pointer" : "default",
									transition: "all var(--duration-fast)",
								}}
							>
								{NODE_ICONS[node.type]}
							</button>
						);
					})}
				</div>
			))}
		</div>
	);
}
