import { useAuth, UserRole } from "@/hooks/use-auth";
import { Redirect } from "wouter";
import { Loader2 } from "lucide-react";

interface AuthGuardProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  requireOnboarding?: boolean;
}

export function AuthGuard({ children, allowedRoles, requireOnboarding = false }: AuthGuardProps) {
  const { isAuthenticated, isLoading, role, needsOnboarding, getRoleBasedRedirect } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" data-testid="loading-spinner" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/" />;
  }

  if (needsOnboarding() && !requireOnboarding) {
    return <Redirect to="/onboarding" />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Redirect to={getRoleBasedRedirect()} />;
  }

  return <>{children}</>;
}

export function GuestGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, getRoleBasedRedirect } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" data-testid="loading-spinner" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Redirect to={getRoleBasedRedirect()} />;
  }

  return <>{children}</>;
}
