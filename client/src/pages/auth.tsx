import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Radio, GraduationCap, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

// Always use local email/password authentication (set to false to disable Replit Auth)
const USE_REPLIT_AUTH = false;

type Role = "host" | "student" | null;

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<Role>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading, getRoleBasedRedirect } = useAuth();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      const redirect = getRoleBasedRedirect();
      setLocation(redirect);
    }
  }, [isAuthenticated, authLoading, getRoleBasedRedirect, setLocation]);

  // On Replit, redirect to Replit Auth
  useEffect(() => {
    if (USE_REPLIT_AUTH && !isAuthenticated && !authLoading) {
      window.location.href = "/api/login";
    }
  }, [isAuthenticated, authLoading]);

  // Show loading while checking auth or redirecting to Replit Auth
  if (authLoading || (USE_REPLIT_AUTH && !isAuthenticated)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Redirecting to sign in...</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate role selection for signup
    if (!isLogin && !selectedRole) {
      toast({
        title: "Please select a role",
        description: "Choose whether you're a Host or Student",
        variant: "destructive",
      });
      return;
    }
    
    setIsLoading(true);

    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
      const body = { email, password };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "include",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Authentication failed");
      }
      
      toast({
        title: isLogin ? "Welcome back!" : "Account created!",
        description: isLogin ? "You have been logged in" : "Your account has been created",
      });

      // Check for pending room code
      const pendingRoomCode = sessionStorage.getItem("pendingRoomCode");
      
      if (pendingRoomCode) {
        sessionStorage.removeItem("pendingRoomCode");
        window.location.href = `/join?code=${pendingRoomCode}`;
      } else if (!isLogin && selectedRole === "host") {
        // New host signup - go directly to host onboarding
        window.location.href = "/onboarding/host";
      } else if (!isLogin && selectedRole === "student") {
        // New student signup - go directly to student onboarding
        window.location.href = "/onboarding/student";
      } else {
        // Login - check profile status via onboarding
        window.location.href = "/onboarding";
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
              <Radio className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-2xl font-bold">PollFlow</span>
          </div>
          <CardTitle>{isLogin ? "Welcome Back" : "Create Account"}</CardTitle>
          <CardDescription>
            {isLogin 
              ? "Sign in to your account to continue" 
              : "Create an account to get started"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Role Selection - Only for signup */}
            {!isLogin && (
              <div className="space-y-2">
                <Label>I am a...</Label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedRole("host")}
                    className={cn(
                      "p-3 rounded-lg border-2 text-left transition-all hover-elevate",
                      selectedRole === "host"
                        ? "border-primary bg-primary/5"
                        : "border-border"
                    )}
                    data-testid="button-role-host"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <GraduationCap className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">Host</p>
                        <p className="text-xs text-muted-foreground">Run sessions</p>
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRole("student")}
                    className={cn(
                      "p-3 rounded-lg border-2 text-left transition-all hover-elevate",
                      selectedRole === "student"
                        ? "border-primary bg-primary/5"
                        : "border-border"
                    )}
                    data-testid="button-role-student"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Users className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">Student</p>
                        <p className="text-xs text-muted-foreground">Join sessions</p>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                data-testid="input-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                data-testid="input-password"
              />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading || (!isLogin && !selectedRole)} data-testid="button-submit">
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isLogin ? "Sign In" : "Create Account"}
            </Button>
          </form>
          <div className="mt-4 text-center text-sm">
            {isLogin ? (
              <>
                Don't have an account?{" "}
                <button
                  type="button"
                  onClick={() => setIsLogin(false)}
                  className="text-primary hover:underline"
                  data-testid="link-register"
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setIsLogin(true)}
                  className="text-primary hover:underline"
                  data-testid="link-login"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
