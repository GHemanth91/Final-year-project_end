import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useLocation } from "wouter";
import { Radio, ArrowLeft, Users, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

export default function JoinSession() {
  const [roomCode, setRoomCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) {
      toast({
        title: "Room code required",
        description: "Please enter a valid room code to join",
        variant: "destructive",
      });
      return;
    }

    // If not authenticated, redirect to login with return URL
    if (!isAuthenticated) {
      // Store room code in sessionStorage for after login
      sessionStorage.setItem("pendingRoomCode", roomCode.toUpperCase());
      window.location.href = "/auth";
      return;
    }

    setIsJoining(true);
    try {
      const response = await fetch(`/api/sessions/join/${roomCode.toUpperCase()}`, {
        credentials: "include",
      });
      if (response.status === 401) {
        sessionStorage.setItem("pendingRoomCode", roomCode.toUpperCase());
        window.location.href = "/auth";
        return;
      }
      if (response.status === 403) {
        const data = await response.json();
        if (data.error === "onboarding_required") {
          sessionStorage.setItem("pendingRoomCode", roomCode.toUpperCase());
          toast({
            title: "Profile setup required",
            description: "Please complete your profile first, then you can join the session.",
          });
          setLocation("/onboarding");
          return;
        }
      }
      if (!response.ok) {
        throw new Error("Session not found");
      }
      const session = await response.json();
      setLocation(`/session/${session.id}`);
    } catch {
      toast({
        title: "Session not found",
        description: "Please check your room code and try again",
        variant: "destructive",
      });
    } finally {
      setIsJoining(false);
    }
  };

  // Check for pending room code after login
  const pendingCode = typeof window !== "undefined" ? sessionStorage.getItem("pendingRoomCode") : null;
  if (pendingCode && isAuthenticated && !isLoading) {
    sessionStorage.removeItem("pendingRoomCode");
    setRoomCode(pendingCode);
    // Auto-join after a brief delay
    setTimeout(() => {
      const form = document.querySelector("form");
      if (form) form.requestSubmit();
    }, 100);
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-2 mb-4" data-testid="button-back-home">
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </Button>
          </Link>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
              <Radio className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-semibold text-2xl">PollFlow</span>
          </div>
        </div>

        <Card className="p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold mb-2">Join a Session</h1>
            <p className="text-muted-foreground">
              Enter the room code shared by your host
            </p>
          </div>

          <form onSubmit={handleJoin} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="roomCode">Room Code</Label>
              <Input
                id="roomCode"
                placeholder="Enter 6-character code"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                className="text-center text-2xl tracking-widest font-mono uppercase"
                maxLength={8}
                data-testid="input-room-code"
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={isJoining || roomCode.length < 6 || isLoading}
              data-testid="button-join"
            >
              {isJoining ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Joining...
                </>
              ) : isAuthenticated ? (
                "Join Session"
              ) : (
                "Sign In & Join"
              )}
            </Button>
          </form>

          {!isAuthenticated && !isLoading && (
            <p className="text-xs text-center text-muted-foreground mt-4">
              You'll be asked to sign in to participate in polls
            </p>
          )}

          <div className="mt-8 pt-6 border-t text-center">
            <p className="text-sm text-muted-foreground mb-3">
              Want to create your own sessions?
            </p>
            <Button variant="outline" size="sm" asChild data-testid="button-become-host">
              <Link href="/auth">Become a Host</Link>
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
