/**
 * Auth Guard — redirects unauthenticated users to landing page.
 * No game content visible without authentication.
 */

import { type ReactNode, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/use-auth.js";

interface AuthGuardProps {
	children: ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
	const { isAuthenticated, checkSession } = useAuth();
	const [checking, setChecking] = useState(true);

	useEffect(() => {
		if (!isAuthenticated) {
			checkSession().finally(() => setChecking(false));
		} else {
			setChecking(false);
		}
	}, [isAuthenticated, checkSession]);

	if (checking) {
		return (
			<div
				style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}
			>
				<div>Loading...</div>
			</div>
		);
	}

	if (!isAuthenticated) {
		return <Navigate to="/" replace />;
	}

	return <>{children}</>;
}
