import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { HostSidebar } from "@/components/host-sidebar";
import {
  Radio,
  Plus,
  Play,
  Clock,
  Users,
  BarChart3,
  CheckCircle2,
  Loader2,
  Mic,
  Sparkles,
  Calendar,
  TrendingUp,
  ArrowRight,
  Pause
} from "lucide-react";
import type { Session } from "@shared/schema";

interface DashboardStats {
  totalSessions: number;
  activeSessions: number;
  totalParticipants: number;
  avgEngagement: number;
}

export default function HostDashboard() {
  const { hostProfile: profile, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newSession, setNewSession] = useState({
    name: "",
    pollMode: "ai",
  });

  const { data: sessions, isLoading: sessionsLoading } = useQuery<Session[]>({
    queryKey: ["/api/host/sessions"],
  });

  const { data: stats } = useQuery<DashboardStats>({
    queryKey: ["/api/host/stats"],
  });

  const createSessionMutation = useMutation({
    mutationFn: async (data: { name: string; pollMode: string }) => {
      return apiRequest("POST", "/api/sessions", data);
    },
    onSuccess: async (response) => {
      const session = await response.json();
      queryClient.invalidateQueries({ queryKey: ["/api/host/sessions"] });
      setIsCreateOpen(false);
      setNewSession({ name: "", pollMode: "ai" });
      toast({
        title: "Session created!",
        description: `Room code: ${session.roomCode}`,
      });
      setLocation(`/host/session/${session.id}`);
    },
    onError: () => {
      toast({
        title: "Failed to create session",
        description: "Please try again",
        variant: "destructive",
      });
    },
  });

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSession.name.trim()) {
      toast({
        title: "Session name required",
        description: "Please enter a name for your session",
        variant: "destructive",
      });
      return;
    }
    createSessionMutation.mutate(newSession);
  };

  if (authLoading || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const activeSessions = sessions?.filter((s) => s.status === "live" || s.status === "paused") || [];
  const waitingSessions = sessions?.filter((s) => s.status === "waiting") || [];
  const pastSessions = sessions?.filter((s) => s.status === "ended") || [];

  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={sidebarStyle as React.CSSProperties}>
      <div className="flex min-h-screen w-full">
        <HostSidebar />
        <div className="flex flex-col flex-1">
          <header className="flex items-center justify-between h-14 px-4 border-b bg-background">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <Badge variant="secondary">Host Dashboard</Badge>
          </header>

          <main className="flex-1 overflow-auto p-6">
            <div className="max-w-6xl mx-auto space-y-8">
              {/* Welcome & Quick Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold">Welcome back, {profile.name?.split(" ")[0]}</h1>
                  <p className="text-muted-foreground">Manage your sessions and engage with students</p>
                </div>
                <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                  <DialogTrigger asChild>
                    <Button className="gap-2" data-testid="button-create-session">
                      <Plus className="w-4 h-4" />
                      Create Session
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Session</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateSession} className="space-y-4 mt-4">
                      <div className="space-y-2">
                        <Label htmlFor="sessionName">Session Name</Label>
                        <Input
                          id="sessionName"
                          placeholder="Biology 101 - Chapter 5"
                          value={newSession.name}
                          onChange={(e) => setNewSession((prev) => ({ ...prev, name: e.target.value }))}
                          data-testid="input-session-name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="pollMode">Poll Generation Mode</Label>
                        <Select
                          value={newSession.pollMode}
                          onValueChange={(value) => setNewSession((prev) => ({ ...prev, pollMode: value }))}
                        >
                          <SelectTrigger data-testid="select-poll-mode">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ai">
                              <div className="flex items-center gap-2">
                                <Sparkles className="w-4 h-4" />
                                AI Generated
                              </div>
                            </SelectItem>
                            <SelectItem value="manual">
                              <div className="flex items-center gap-2">
                                <Mic className="w-4 h-4" />
                                Manual Only
                              </div>
                            </SelectItem>
                            <SelectItem value="hybrid">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4" />
                                Hybrid
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          {newSession.pollMode === "ai" && "AI will automatically generate polls from your speech"}
                          {newSession.pollMode === "manual" && "You'll create all polls manually"}
                          {newSession.pollMode === "hybrid" && "AI suggests polls, you approve before sending"}
                        </p>
                      </div>
                      <Button type="submit" className="w-full" disabled={createSessionMutation.isPending} data-testid="button-submit-session">
                        {createSessionMutation.isPending ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Creating...
                          </>
                        ) : (
                          "Create Session"
                        )}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>

              {/* Active Session Banner */}
              {activeSessions.length > 0 ? (
                <Card className="border-green-200 dark:border-green-800 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20">
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/50 flex items-center justify-center flex-shrink-0">
                        <Radio className="w-7 h-7 text-green-600 dark:text-green-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h2 className="text-xl font-semibold truncate" data-testid="text-active-session-name">{activeSessions[0].name}</h2>
                          <Badge className="bg-green-600 dark:bg-green-700">
                            {activeSessions[0].status === "live" ? "Live" : "Paused"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="font-mono">{activeSessions[0].roomCode}</span>
                          <span className="flex items-center gap-1">
                            <Users className="w-4 h-4" />
                            Participants connected
                          </span>
                        </div>
                      </div>
                      <Link href={`/host/session/${activeSessions[0].id}`}>
                        <Button size="lg" data-testid="button-enter-session">
                          Enter Session
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="border-dashed">
                  <CardContent className="p-8 text-center">
                    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                      <Play className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-medium mb-2">No active sessions</h3>
                    <p className="text-muted-foreground mb-4">
                      Start a new session to engage with your students in real-time
                    </p>
                    <Button onClick={() => setIsCreateOpen(true)} data-testid="button-create-first-session">
                      <Plus className="w-4 h-4 mr-2" />
                      Start New Session
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Calendar className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{stats?.totalSessions || sessions?.length || 0}</p>
                        <p className="text-sm text-muted-foreground">Total Sessions</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                        <Play className="w-6 h-6 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{activeSessions.length}</p>
                        <p className="text-sm text-muted-foreground">Active Now</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                        <Users className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{stats?.totalParticipants || 0}</p>
                        <p className="text-sm text-muted-foreground">Total Participants</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                        <TrendingUp className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold">{stats?.avgEngagement || 0}%</p>
                        <p className="text-sm text-muted-foreground">Avg Engagement</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Sessions Grid */}
              <div className="grid lg:grid-cols-2 gap-8">
                {/* Waiting Sessions */}
                {waitingSessions.length > 0 && (
                  <div className="space-y-4 lg:col-span-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-semibold">Ready to Start</h2>
                      <Badge variant="secondary">{waitingSessions.length}</Badge>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {waitingSessions.map((session) => (
                        <Card key={session.id} className="hover-elevate">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                                <Clock className="w-6 h-6 text-muted-foreground" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="font-medium truncate">{session.name}</h3>
                                <span className="text-sm font-mono text-muted-foreground">{session.roomCode}</span>
                              </div>
                              <Link href={`/host/session/${session.id}`}>
                                <Button size="sm" data-testid={`button-start-session-${session.id}`}>
                                  <Play className="w-4 h-4 mr-1" />
                                  Start
                                </Button>
                              </Link>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* Past Sessions */}
                <div className="space-y-4 lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-semibold">Past Sessions</h2>
                      <Badge variant="secondary">{pastSessions.length}</Badge>
                    </div>
                    {pastSessions.length > 5 && (
                      <Link href="/host/sessions">
                        <Button variant="ghost" size="sm" data-testid="button-view-all-sessions">View All</Button>
                      </Link>
                    )}
                  </div>
                  {sessionsLoading ? (
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Skeleton className="h-24 w-full" />
                      <Skeleton className="h-24 w-full" />
                    </div>
                  ) : pastSessions.length === 0 ? (
                    <Card className="p-8 text-center">
                      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                        <BarChart3 className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <p className="text-muted-foreground">Completed sessions will appear here</p>
                    </Card>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-3">
                      {pastSessions.slice(0, 6).map((session) => (
                        <Card key={session.id} className="hover-elevate">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                                <CheckCircle2 className="w-6 h-6 text-muted-foreground" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="font-medium truncate">{session.name}</h3>
                                <p className="text-sm text-muted-foreground">
                                  {session.endedAt ? new Date(session.endedAt).toLocaleDateString() : "Ended"}
                                </p>
                              </div>
                              <Link href={`/host/analytics/${session.id}`}>
                                <Button variant="outline" size="sm" data-testid={`button-analytics-${session.id}`}>
                                  <BarChart3 className="w-4 h-4" />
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
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
