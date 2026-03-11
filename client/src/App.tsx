import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { AuthGuard, GuestGuard } from "@/components/auth-guard";
import { Loader2 } from "lucide-react";

import Landing from "@/pages/landing";
import Auth from "@/pages/auth";
import JoinSession from "@/pages/join-session";
import Onboarding from "@/pages/onboarding";
import HostOnboarding from "@/pages/host-onboarding";
import StudentOnboarding from "@/pages/student-onboarding";
import HostDashboard from "@/pages/host-dashboard";
import HostSessions from "@/pages/host-sessions";
import HostAnalytics from "@/pages/host-analytics";
import HostSettings from "@/pages/host-settings";
import StudentDashboard from "@/pages/student-dashboard";
import StudentSessions from "@/pages/student-sessions";
import StudentPerformance from "@/pages/student-performance";
import StudentSettings from "@/pages/student-settings";
import LiveSessionStudio from "@/pages/live-session-studio";
import StudentSession from "@/pages/student-session";
import SessionAnalytics from "@/pages/session-analytics";
import StudentSessionResults from "@/pages/student-session-results";
import NotFound from "@/pages/not-found";

function Router() {
  const { isAuthenticated, isLoading, getRoleBasedRedirect, needsOnboarding } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" data-testid="loading-spinner" />
      </div>
    );
  }

  return (
    <Switch>
      {/* Public routes */}
      <Route path="/">
        {isAuthenticated ? (
          needsOnboarding() ? (
            <Redirect to="/onboarding" />
          ) : (
            <Redirect to={getRoleBasedRedirect()} />
          )
        ) : (
          <Landing />
        )}
      </Route>
      <Route path="/join" component={JoinSession} />
      
      {/* Auth page with auto-redirect for authenticated users */}
      <Route path="/auth">
        <GuestGuard>
          <Auth />
        </GuestGuard>
      </Route>
      
      {/* Onboarding routes */}
      <Route path="/onboarding">
        <AuthGuard requireOnboarding>
          <Onboarding />
        </AuthGuard>
      </Route>
      <Route path="/onboarding/host">
        <AuthGuard requireOnboarding>
          <HostOnboarding />
        </AuthGuard>
      </Route>
      <Route path="/onboarding/student">
        <AuthGuard requireOnboarding>
          <StudentOnboarding />
        </AuthGuard>
      </Route>
      
      {/* Host routes */}
      <Route path="/host">
        <AuthGuard allowedRoles={["host"]}>
          <HostDashboard />
        </AuthGuard>
      </Route>
      <Route path="/host/sessions">
        <AuthGuard allowedRoles={["host"]}>
          <HostSessions />
        </AuthGuard>
      </Route>
      <Route path="/host/analytics">
        <AuthGuard allowedRoles={["host"]}>
          <HostAnalytics />
        </AuthGuard>
      </Route>
      <Route path="/host/settings">
        <AuthGuard allowedRoles={["host"]}>
          <HostSettings />
        </AuthGuard>
      </Route>
      <Route path="/host/session/:id">
        <AuthGuard allowedRoles={["host"]}>
          <LiveSessionStudio />
        </AuthGuard>
      </Route>
      <Route path="/host/analytics/:id">
        <AuthGuard allowedRoles={["host"]}>
          <SessionAnalytics />
        </AuthGuard>
      </Route>
      
      {/* Student routes */}
      <Route path="/student">
        <AuthGuard allowedRoles={["student"]}>
          <StudentDashboard />
        </AuthGuard>
      </Route>
      <Route path="/student/sessions">
        <AuthGuard allowedRoles={["student"]}>
          <StudentSessions />
        </AuthGuard>
      </Route>
      <Route path="/student/performance">
        <AuthGuard allowedRoles={["student"]}>
          <StudentPerformance />
        </AuthGuard>
      </Route>
      <Route path="/student/settings">
        <AuthGuard allowedRoles={["student"]}>
          <StudentSettings />
        </AuthGuard>
      </Route>
      
      {/* Session routes (accessible by authenticated students) */}
      <Route path="/session/:id" component={StudentSession} />
      <Route path="/session/:id/results" component={StudentSessionResults} />
      
      {/* Fallback */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
