/**
 * App Root — routing and layout.
 * Auth guard: no game content visible without authentication.
 * When embedded in an iframe (e.g. ChatBridge), AuthGuard is skipped —
 * auth is handled by the parent via bridge TOKEN_UPDATE messages.
 * Battle screen lazy loaded for TTI optimization (PF-1).
 */

import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, MemoryRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { isEmbedded, sendReady, useBridgeToken, useBridgeToolHandler } from "./bridge.js";
import { useAuth } from "./hooks/use-auth.js";
import { createToolHandlers } from "./bridge-handlers.js";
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

/**
 * Bridge integration for embedded mode.
 * Must be rendered INSIDE BrowserRouter (needs useNavigate).
 * Listens for tool invocations, accepts tokens, signals READY on mount.
 */
function BridgeProvider({ children }: { children: React.ReactNode }) {
	const navigate = useNavigate();
	const token = useBridgeToken();
	const { checkSession } = useAuth();
	useBridgeToolHandler(createToolHandlers(navigate));

	// When bridge token arrives, hydrate auth + game state from server
	useEffect(() => {
		if (token) {
			checkSession();
		}
	}, [token, checkSession]);

	// Signal READY on mount so ChatBridge knows the iframe is loaded
	useEffect(() => {
		sendReady();
	}, []);

	return <>{children}</>;
}

function AppRoutes() {
	return (
		<>
			<Routes>
				{/* Public */}
				<Route path="/" element={isEmbedded() ? <Navigate to="/home" replace /> : <LandingPage />} />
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
		</>
	);
}

export function App() {
	if (isEmbedded()) {
		// MemoryRouter avoids History API (pushState) which is blocked in
		// sandboxed iframes without allow-same-origin. Start at /home to
		// skip the landing page (Google Sign-In crashes without cookies).
		return (
			<MemoryRouter initialEntries={["/home"]}>
				<BridgeProvider>
					<AppRoutes />
				</BridgeProvider>
			</MemoryRouter>
		);
	}

	return (
		<BrowserRouter>
			<AppRoutes />
		</BrowserRouter>
	);
}
