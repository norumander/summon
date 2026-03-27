/**
 * App Root — routing and layout.
 * Auth guard: no game content visible without authentication.
 * Battle screen lazy loaded for TTI optimization (PF-1).
 */

import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthGuard } from "./components/AuthGuard.js";
import { PauseMenu } from "./components/PauseMenu.js";
import { SyncIndicator } from "./components/SyncIndicator.js";
import { ToastContainer } from "./components/Toast.js";
import { HomePage } from "./pages/HomePage.js";
import { LandingPage } from "./pages/LandingPage.js";
import { OnboardingPage } from "./pages/OnboardingPage.js";
import { PlacementOfferPage } from "./pages/PlacementOfferPage.js";
import { PlacementPage } from "./pages/PlacementPage.js";
import { SummaryPage } from "./pages/SummaryPage.js";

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

				{/* Authenticated */}
				<Route
					path="/onboarding"
					element={
						<AuthGuard>
							<OnboardingPage />
						</AuthGuard>
					}
				/>
				<Route
					path="/placement-offer"
					element={
						<AuthGuard>
							<PlacementOfferPage />
						</AuthGuard>
					}
				/>
				<Route
					path="/placement"
					element={
						<AuthGuard>
							<PlacementPage />
						</AuthGuard>
					}
				/>
				<Route
					path="/home"
					element={
						<AuthGuard>
							<HomePage />
						</AuthGuard>
					}
				/>
				<Route
					path="/battle"
					element={
						<AuthGuard>
							<Suspense fallback={<LoadingFallback />}>
								<BattlePage />
							</Suspense>
						</AuthGuard>
					}
				/>
				<Route
					path="/summary"
					element={
						<AuthGuard>
							<SummaryPage />
						</AuthGuard>
					}
				/>
			</Routes>
			<PauseMenu />
			<SyncIndicator />
			<ToastContainer />
		</BrowserRouter>
	);
}
