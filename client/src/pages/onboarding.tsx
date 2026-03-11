import { useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { GraduationCap, Users, Loader2, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, isLoading, role, hostProfile, studentProfile } = useAuth();

  // Redirect if not authenticated - wait a moment first for session to establish
  useEffect(() => {
    // Give the session a moment to be picked up after registration redirect
    const timer = setTimeout(() => {
      if (!isLoading && !isAuthenticated) {
        setLocation("/auth");
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [isAuthenticated, isLoading, setLocation]);

  // Redirect if already has a profile
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      if (hostProfile) {
        setLocation("/host");
      } else if (studentProfile) {
        setLocation("/student");
      }
    }
  }, [isAuthenticated, isLoading, hostProfile, studentProfile, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect
  }

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    window.location.href = "/auth";
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-xl">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className="mb-4"
          data-testid="button-back-auth"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Sign In
        </Button>
        <div className="text-center mb-8">
          <div className="flex justify-center mb-6">
            <div className="w-20 h-20 rounded-2xl flex items-center justify-center overflow-hidden shadow-lg">
              <img src="/logo.png" alt="PollFlow Logo" className="w-full h-full object-cover" />
            </div>
          </div>
          <h1 className="text-3xl font-bold mb-2">Welcome to PollFlow</h1>
          <p className="text-muted-foreground">
            How would you like to use PollFlow?
          </p>
        </div>

        <div className="grid gap-4">
          <Card
            className="p-6 cursor-pointer hover-elevate"
            onClick={() => setLocation("/onboarding/host")}
            data-testid="card-role-host"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <GraduationCap className="w-7 h-7 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg">I'm a Host</h3>
                <p className="text-muted-foreground text-sm">
                  Create and run live polling sessions for your students or trainees
                </p>
              </div>
            </div>
          </Card>

          <Card
            className="p-6 cursor-pointer hover-elevate"
            onClick={() => setLocation("/onboarding/student")}
            data-testid="card-role-student"
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Users className="w-7 h-7 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg">I'm a Student</h3>
                <p className="text-muted-foreground text-sm">
                  Join sessions and participate in live polls
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
