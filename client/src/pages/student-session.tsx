import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useRoute, Link, useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import {
  Radio,
  Clock,
  CheckCircle2,
  Trophy,
  Users,
  Target,
  ArrowLeft,
  Loader2,
  Sparkles
} from "lucide-react";
import type { Session, Poll } from "@shared/schema";

interface SessionDetails extends Session {
  participantCount: number;
  hostName: string;
  activePoll?: Poll & { hasResponded?: boolean; selectedOption?: number };
}

interface StudentSessionStats {
  correctAnswers: number;
  totalAnswered: number;
  accuracy: number;
  rank: number;
  totalParticipants: number;
}

export default function StudentSession() {
  const [, params] = useRoute("/session/:id");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading, needsOnboarding } = useAuth();
  const sessionId = params?.id ? parseInt(params.id) : null;

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [transcription, setTranscription] = useState("");
  const wsRef = useRef<WebSocket | null>(null);

  const { data: session, isLoading, error, refetch } = useQuery<SessionDetails>({
    queryKey: ["/api/sessions", sessionId, "student"],
    enabled: !!sessionId && isAuthenticated,
    refetchInterval: 3000,
    retry: false,
  });

  const { data: stats } = useQuery<StudentSessionStats>({
    queryKey: ["/api/sessions", sessionId, "student-stats"],
    enabled: !!sessionId && session?.status !== "waiting",
    refetchInterval: 5000,
  });

  // WebSocket for real-time updates
  useEffect(() => {
    if (!sessionId) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "join_session", sessionId, role: "student" }));
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "transcription") {
        setTranscription((prev) => prev + " " + data.text);
      } else if (data.type === "new_poll") {
        setSelectedOption(null);
        setHasSubmitted(false);
        refetch();
        toast({ title: "New poll!", description: "A new poll is available" });
      } else if (data.type === "session_state") {
        refetch();
      } else if (data.type === "poll_closed") {
        refetch();
      }
    };

    wsRef.current = ws;

    return () => {
      ws.close();
    };
  }, [sessionId, refetch, toast]);

  // Reset state when poll changes
  useEffect(() => {
    if (session?.activePoll) {
      if (session.activePoll.hasResponded) {
        setSelectedOption(session.activePoll.selectedOption ?? null);
        setHasSubmitted(true);
      } else {
        setSelectedOption(null);
        setHasSubmitted(false);
      }
    }
  }, [session?.activePoll?.id]);

  const submitResponseMutation = useMutation({
    mutationFn: async (option: number) =>
      apiRequest("POST", `/api/polls/${session?.activePoll?.id}/respond`, { selectedOption: option }),
    onSuccess: () => {
      setHasSubmitted(true);
      queryClient.invalidateQueries({ queryKey: ["/api/sessions", sessionId, "student-stats"] });
      toast({ title: "Response submitted!" });
    },
    onError: () => {
      toast({ title: "Failed to submit", description: "Please try again", variant: "destructive" });
    },
  });

  const handleSubmit = () => {
    if (selectedOption === null) {
      toast({ title: "Select an option", description: "Please choose an answer", variant: "destructive" });
      return;
    }
    submitResponseMutation.mutate(selectedOption);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated && !authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-8 text-center max-w-md">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
            <Radio className="w-8 h-8 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-2">Sign In Required</h2>
          <p className="text-muted-foreground mb-4">Please sign in to participate in this session</p>
          <Button asChild>
            <Link href="/auth">Sign In</Link>
          </Button>
        </Card>
      </div>
    );
  }

  // Check for onboarding required
  if (needsOnboarding()) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-8 text-center max-w-md">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
            <Radio className="w-8 h-8 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-2">Profile Setup Required</h2>
          <p className="text-muted-foreground mb-4">
            Please complete your profile setup before joining sessions
          </p>
          <Button onClick={() => setLocation("/onboarding")}>Complete Setup</Button>
        </Card>
      </div>
    );
  }

  // Check error type from response
  const errorMessage = error ? (error as Error).message || "" : "";
  const isOnboardingRequired = errorMessage.includes("onboarding_required");
  const isNotParticipant = errorMessage.includes("403") && !isOnboardingRequired;

  if (isOnboardingRequired) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-8 text-center max-w-md">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
            <Radio className="w-8 h-8 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-2">Profile Setup Required</h2>
          <p className="text-muted-foreground mb-4">
            Please complete your profile setup before joining sessions
          </p>
          <Button onClick={() => setLocation("/onboarding")}>Complete Setup</Button>
        </Card>
      </div>
    );
  }

  if (!session || isNotParticipant) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-8 text-center max-w-md">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
            <Radio className="w-8 h-8 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-2">
            {isNotParticipant ? "Join Required" : "Session Not Found"}
          </h2>
          <p className="text-muted-foreground mb-4">
            {isNotParticipant 
              ? "You need to join this session using the room code" 
              : "This session may have ended or doesn't exist"}
          </p>
          <Link href="/join">
            <Button>{isNotParticipant ? "Enter Room Code" : "Join a Session"}</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const isWaiting = session.status === "waiting";
  const isLive = session.status === "live";
  const isPaused = session.status === "paused";
  const isEnded = session.status === "ended";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b bg-card px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href={isAuthenticated ? "/student" : "/join"}>
              <Button variant="ghost" size="icon" data-testid="button-back">
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-semibold">{session.name}</h1>
                <Badge variant={isLive ? "default" : isPaused ? "secondary" : "outline"}>
                  {isLive && (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-white mr-1.5 animate-pulse" />
                      Live
                    </>
                  )}
                  {isPaused && "Paused"}
                  {isWaiting && "Waiting"}
                  {isEnded && "Ended"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Hosted by {session.hostName}
                <span className="ml-3">
                  <Users className="w-3 h-3 inline mr-1" />
                  {session.participantCount} participants
                </span>
              </p>
            </div>
          </div>
          {stats && (
            <div className="hidden sm:flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1">
                <Target className="w-4 h-4 text-green-500" />
                <span>{stats.accuracy}% accuracy</span>
              </div>
              <div className="flex items-center gap-1">
                <Trophy className="w-4 h-4 text-yellow-500" />
                <span>Rank #{stats.rank}</span>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full p-4 flex flex-col gap-4">
        {/* Waiting State */}
        {isWaiting && (
          <Card className="flex-1 flex items-center justify-center">
            <div className="text-center p-8">
              <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
                <Clock className="w-10 h-10 text-primary animate-pulse" />
              </div>
              <h2 className="text-2xl font-semibold mb-2">Waiting for Session to Start</h2>
              <p className="text-muted-foreground mb-4">The host will begin the session shortly</p>
              <div className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
                <Users className="w-4 h-4" />
                <span>{session.participantCount} participants waiting</span>
              </div>
            </div>
          </Card>
        )}

        {/* Paused State */}
        {isPaused && (
          <Card className="p-6 bg-yellow-50 border-yellow-200">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
                <Clock className="w-6 h-6 text-yellow-600" />
              </div>
              <div>
                <h3 className="font-semibold text-yellow-800">Session Paused</h3>
                <p className="text-sm text-yellow-700">The host has paused the session. Please wait...</p>
              </div>
            </div>
          </Card>
        )}

        {/* Ended State */}
        {isEnded && (
          <Card className="flex-1 flex items-center justify-center">
            <div className="text-center p-8">
              <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-10 h-10 text-green-600" />
              </div>
              <h2 className="text-2xl font-semibold mb-2">Session Complete</h2>
              <p className="text-muted-foreground mb-6">Thank you for participating!</p>
              {stats && (
                <div className="grid grid-cols-3 gap-4 max-w-md mx-auto mb-6">
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-2xl font-bold text-primary">{stats.correctAnswers}</p>
                    <p className="text-xs text-muted-foreground">Correct</p>
                  </div>
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-2xl font-bold text-primary">{stats.accuracy}%</p>
                    <p className="text-xs text-muted-foreground">Accuracy</p>
                  </div>
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-2xl font-bold text-primary">#{stats.rank}</p>
                    <p className="text-xs text-muted-foreground">Rank</p>
                  </div>
                </div>
              )}
              <Link href={isAuthenticated ? "/student" : "/join"}>
                <Button data-testid="button-back-dashboard">Back to Dashboard</Button>
              </Link>
            </div>
          </Card>
        )}

        {/* Live Content */}
        {isLive && (
          <div className="flex-1 grid lg:grid-cols-2 gap-4">
            {/* Transcription */}
            <Card className="flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Radio className="w-4 h-4 text-primary animate-pulse" />
                  Live Transcription
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1">
                <ScrollArea className="h-[250px]">
                  {transcription || session.transcription ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {transcription || session.transcription}
                    </p>
                  ) : (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                      <p className="text-sm">Waiting for transcription...</p>
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Active Poll */}
            <Card className="flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  Current Poll
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                {session.activePoll ? (
                  <>
                    <p className="font-medium mb-4">{session.activePoll.question}</p>
                    <div className="space-y-2 flex-1">
                      {(session.activePoll.options as string[]).map((option, i) => (
                        <button
                          key={i}
                          className={`w-full p-4 rounded-lg border text-left transition-all ${
                            selectedOption === i
                              ? "border-primary bg-primary/10 ring-2 ring-primary"
                              : "border-border hover:border-primary/50 hover:bg-muted/50"
                          } ${hasSubmitted ? "pointer-events-none" : ""}`}
                          onClick={() => !hasSubmitted && setSelectedOption(i)}
                          disabled={hasSubmitted}
                          data-testid={`button-option-${i}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                              selectedOption === i ? "border-primary bg-primary" : "border-muted-foreground"
                            }`}>
                              {selectedOption === i && <CheckCircle2 className="w-4 h-4 text-white" />}
                            </div>
                            <span>{option}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                    {!hasSubmitted ? (
                      <Button
                        className="w-full mt-4"
                        onClick={handleSubmit}
                        disabled={selectedOption === null || submitResponseMutation.isPending}
                        data-testid="button-submit-answer"
                      >
                        {submitResponseMutation.isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        ) : null}
                        Submit Answer
                      </Button>
                    ) : (
                      <div className="mt-4 p-4 bg-green-50 rounded-lg text-center">
                        <CheckCircle2 className="w-6 h-6 text-green-600 mx-auto mb-2" />
                        <p className="text-green-800 font-medium">Response submitted!</p>
                        <p className="text-sm text-green-700">Waiting for next poll...</p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-30" />
                      <p className="text-sm">No active poll</p>
                      <p className="text-xs mt-1">Waiting for the host to send a poll...</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Stats Bar (mobile) */}
        {stats && isLive && (
          <Card className="sm:hidden">
            <CardContent className="py-3">
              <div className="flex items-center justify-around text-sm">
                <div className="text-center">
                  <p className="font-bold text-lg">{stats.correctAnswers}/{stats.totalAnswered}</p>
                  <p className="text-xs text-muted-foreground">Correct</p>
                </div>
                <div className="text-center">
                  <p className="font-bold text-lg">{stats.accuracy}%</p>
                  <p className="text-xs text-muted-foreground">Accuracy</p>
                </div>
                <div className="text-center">
                  <p className="font-bold text-lg">#{stats.rank}</p>
                  <p className="text-xs text-muted-foreground">Rank</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
