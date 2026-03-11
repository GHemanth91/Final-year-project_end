import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { StudentSidebar } from "@/components/student-sidebar";
import {
  Radio,
  Loader2,
  Users,
  Trophy,
  Target,
  CheckCircle2,
  Clock,
  ArrowRight,
  Search,
  Zap,
  RefreshCw
} from "lucide-react";
import type { Session } from "@shared/schema";

interface StudentStats {
  totalSessions: number;
  totalResponses: number;
  accuracy: number;
  rank?: number;
}

export default function StudentDashboard() {
  const { user, studentProfile: profile, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [roomCode, setRoomCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  const { data: sessions, isLoading: sessionsLoading, refetch: refetchSessions } = useQuery<Session[]>({
    queryKey: ["/api/student/sessions"],
    refetchInterval: 5000,
  });

  const { data: stats, refetch: refetchStats, dataUpdatedAt } = useQuery<StudentStats>({
    queryKey: ["/api/student/stats"],
    refetchInterval: 5000,
  });

  const handleRefresh = () => {
    refetchSessions();
    refetchStats();
    toast({
      title: "Refreshed",
      description: "Dashboard data updated",
    });
  };

  const handleJoinSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) {
      toast({
        title: "Room code required",
        description: "Please enter a valid room code",
        variant: "destructive",
      });
      return;
    }

    setIsJoining(true);
    try {
      const response = await fetch(`/api/sessions/join/${roomCode.toUpperCase()}`);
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

  if (authLoading || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const activeSessions = sessions?.filter((s) => s.status === "live" || s.status === "waiting") || [];
  const pastSessions = sessions?.filter((s) => s.status === "ended") || [];

  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={sidebarStyle as React.CSSProperties}>
      <div className="flex min-h-screen w-full">
        <StudentSidebar />
        <div className="flex flex-col flex-1">
          <header className="flex items-center justify-between h-14 px-4 border-b bg-background">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <Badge variant="outline">Student</Badge>
          </header>

          <main className="flex-1 overflow-auto p-6">
            <div className="max-w-4xl mx-auto space-y-8">
              {/* Welcome */}
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-bold">
                    Hey, {user?.firstName || "there"}!
                  </h1>
                  <p className="text-muted-foreground">Ready to participate in some live sessions?</p>
                </div>
                <div className="flex items-center gap-2">
                  {dataUpdatedAt && (
                    <span className="text-xs text-muted-foreground mr-2">
                      Updated: {new Date(dataUpdatedAt).toLocaleTimeString()}
                    </span>
                  )}
                  <Button variant="outline" size="icon" onClick={handleRefresh}>
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Live Now Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Zap className="w-5 h-5 text-green-500 dark:text-green-400" />
                  <h2 className="text-lg font-semibold">Live Now</h2>
                </div>

                {activeSessions.length > 0 ? (
                  <div className="grid gap-3">
                    {activeSessions.map((session) => (
                      <Card key={session.id} className="border-green-200 dark:border-green-800 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 hover-elevate">
                        <CardContent className="p-5">
                          <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/50 flex items-center justify-center flex-shrink-0">
                              <Radio className="w-7 h-7 text-green-600 dark:text-green-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-semibold truncate" data-testid={`text-session-name-${session.id}`}>{session.name}</h3>
                                <Badge className="bg-green-600 dark:bg-green-700">Live</Badge>
                              </div>
                              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                <span className="font-mono">{session.roomCode}</span>
                                <span className="flex items-center gap-1">
                                  <Users className="w-4 h-4" />
                                  Session in progress
                                </span>
                              </div>
                            </div>
                            <Link href={`/session/${session.id}`}>
                              <Button data-testid={`button-join-session-${session.id}`}>
                                Join Now
                                <ArrowRight className="w-4 h-4 ml-2" />
                              </Button>
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card className="border-dashed">
                    <CardContent className="p-8 text-center">
                      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                        <Clock className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-lg font-medium mb-2">No live sessions at the moment</h3>
                      <p className="text-muted-foreground mb-4">
                        Enter a room code to join a session, or check back later
                      </p>
                      <form onSubmit={handleJoinSession} className="flex gap-3 max-w-sm mx-auto">
                        <div className="relative flex-1">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            placeholder="Enter room code"
                            value={roomCode}
                            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                            className="pl-9 font-mono uppercase tracking-wider"
                            maxLength={8}
                            data-testid="input-room-code"
                          />
                        </div>
                        <Button type="submit" disabled={isJoining || roomCode.length < 6} data-testid="button-join">
                          {isJoining ? <Loader2 className="w-4 h-4 animate-spin" /> : "Join"}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Quick Join (if there are live sessions) */}
              {activeSessions.length > 0 && (
                <Card className="bg-gradient-to-r from-primary/5 to-purple-500/5 dark:to-purple-500/10 border-primary/20">
                  <CardContent className="p-5">
                    <form onSubmit={handleJoinSession} className="flex flex-col sm:flex-row items-center gap-4">
                      <div className="flex-1 text-center sm:text-left">
                        <h3 className="font-medium">Have a different room code?</h3>
                        <p className="text-sm text-muted-foreground">Enter it below to join another session</p>
                      </div>
                      <div className="flex gap-3 w-full sm:w-auto">
                        <div className="relative flex-1 sm:w-40">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            placeholder="ROOM CODE"
                            value={roomCode}
                            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                            className="pl-9 font-mono uppercase tracking-wider"
                            maxLength={8}
                            data-testid="input-room-code-alt"
                          />
                        </div>
                        <Button type="submit" disabled={isJoining || roomCode.length < 6} data-testid="button-join-alt">
                          {isJoining ? <Loader2 className="w-4 h-4 animate-spin" /> : "Join"}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              {/* Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{stats?.totalSessions || 0}</p>
                        <p className="text-xs text-muted-foreground">Sessions Joined</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                        <Target className="w-5 h-5 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{stats?.totalResponses || 0}</p>
                        <p className="text-xs text-muted-foreground">Polls Answered</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                        <Trophy className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{stats?.accuracy || 0}%</p>
                        <p className="text-xs text-muted-foreground">Accuracy Rate</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                        <Trophy className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">#{stats?.rank || "-"}</p>
                        <p className="text-xs text-muted-foreground">Your Rank</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Session History */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Session History</h2>
                  {pastSessions.length > 5 && (
                    <Link href="/student/sessions">
                      <Button variant="ghost" size="sm" data-testid="button-view-all-history">View All</Button>
                    </Link>
                  )}
                </div>
                {sessionsLoading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : pastSessions.length === 0 ? (
                  <Card className="p-8 text-center">
                    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                      <Clock className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <p className="text-muted-foreground">No session history yet</p>
                    <p className="text-sm text-muted-foreground mt-1">Join your first session to get started!</p>
                  </Card>
                ) : (
                  <div className="grid gap-3">
                    {pastSessions.slice(0, 5).map((session) => (
                      <Card key={session.id} className="hover-elevate">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                              <CheckCircle2 className="w-6 h-6 text-muted-foreground" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-medium truncate">{session.name}</h3>
                              <p className="text-sm text-muted-foreground">
                                {session.endedAt ? new Date(session.endedAt).toLocaleDateString() : "Completed"}
                              </p>
                            </div>
                            <Link href={`/session/${session.id}/results`}>
                              <Button variant="outline" size="sm" data-testid={`button-view-results-${session.id}`}>
                                View Results
                              </Button>
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
