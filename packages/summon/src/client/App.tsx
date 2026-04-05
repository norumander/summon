/**
 * App Root — routing and layout.
 * Auth guard: no game content visible without authentication.
 * When embedded in an iframe (e.g. ChatBridge), AuthGuard is skipped —
 * auth is handled by the parent via bridge TOKEN_UPDATE messages.
 * Battle screen lazy loaded for TTI optimization (PF-1).
 */

import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthGuard } from "./components/AuthGuard.js";
import { PauseMenu } from "./components/PauseMenu.js";
import { SyncIndicator } from "./components/SyncIndicator.js";
import { ToastContainer } from "./components/Toast.js";
import { EmbedAuthPage } from "./pages/EmbedAuthPage.js";
import { HomePage } from "./pages/HomePage.js";
import { LandingPage } from "./pages/LandingPage.js";
import { OnboardingPage } from "./pages/OnboardingPage.js";
import { PlacementOfferPage } from "./pages/PlacementOfferPage.js";
import { PlacementPage } from "./pages/PlacementPage.js";
import { SummaryPage } from "./pages/SummaryPage.js";

/** Detect if we're running inside an iframe (e.g. ChatBridge sandboxed embed). */
function isEmbedded(): boolean {
	try {
		return window.self !== window.top;
	} catch {
		return true; // Cross-origin restriction means we're in an iframe
	}
}

/**
 * Wraps children in AuthGuard when running standalone.
 * Skips auth gate when embedded — the parent provides auth via postMessage.
 */
function ProtectedRoute({ children }: { children: React.ReactNode }) {
	if (isEmbedded()) return <>{children}</>;
	return <AuthGuard>{children}</AuthGuard>;
}

// Lazy load battle screen for code splitting (PF-1)
const BattlePage = lazy(() =>
	import("./pages/BattlePage.js").then((m) => ({ default: m.BattlePage })),
);

function LoadingFallback() {
	return (
		<div
			style={{
				display: "flex",
				justifyContent: "center",
				alignItems: "center",
				height: "100vh",
				color: "var(--color-text-muted)",
			}}
		>
			Loading...
		</div>
	);
}

export function App() {
	return (
		<BrowserRouter>
			<Routes>
				{/* Public */}
				<Route path="/" element={<LandingPage />} />
				<Route path="/embed-auth" element={<EmbedAuthPage />} />

				{/* Authenticated */}
				<Route
					path="/onboarding"
					element={
						<ProtectedRoute>
							<OnboardingPage />
						</ProtectedRoute>
					}
				/>
				<Route
					path="/placement-offer"
					element={
						<ProtectedRoute>
							<PlacementOfferPage />
						</ProtectedRoute>
					}
				/>
				<Route
					path="/placement"
					element={
						<ProtectedRoute>
							<PlacementPage />
						</ProtectedRoute>
					}
				/>
				<Route
					path="/home"
					element={
						<ProtectedRoute>
							<HomePage />
						</ProtectedRoute>
					}
				/>
				<Route
					path="/battle"
					element={
						<ProtectedRoute>
							<Suspense fallback={<LoadingFallback />}>
								<BattlePage />
							</Suspense>
						</ProtectedRoute>
					}
				/>
				<Route
					path="/summary"
					element={
						<ProtectedRoute>
							<SummaryPage />
						</ProtectedRoute>
					}
				/>
			</Routes>
			<PauseMenu />
			<SyncIndicator />
			<ToastContainer />
		</BrowserRouter>
	);
}
