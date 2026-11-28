import { Navigate, useLocation } from "react-router-dom";
import { type JSX } from "react";
import { useAuth } from "../context/useAuth.js";
import { LogoMark } from "../components/Logo";

export default function ProtectedRoute({
  children,
}: {
  children: JSX.Element;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center"
        aria-busy="true"
        aria-label="Loading"
      >
        <div className="animate-pulse">
          <LogoMark size={56} />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
