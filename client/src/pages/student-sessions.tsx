import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { StudentSidebar } from "@/components/student-sidebar";
import {
  Radio,
  Loader2,
  Users,
  Clock,
  BarChart3,
  Play,
  CheckCircle2,
  FolderOpen,
  ArrowRight
} from "lucide-react";
import type { Session } from "@shared/schema";

export default function StudentSessions() {
  const { studentProfile, isLoading: authLoading } = useAuth();

  const { data: sessions, isLoading: sessionsLoading } = useQuery<Session[]>({
    queryKey: ["/api/student/sessions"],
  });

  if (authLoading || !studentProfile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const activeSessions = sessions?.filter((s) => s.status === "live" || s.status === "waiting") || [];
  const endedSessions = sessions?.filter((s) => s.status === "ended") || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "live":
        return <Badge className="bg-green-600 dark:bg-green-700"><Radio className="w-3 h-3 mr-1" />Live</Badge>;
      case "waiting":
        return <Badge variant="outline"><Clock className="w-3 h-3 mr-1" />Waiting</Badge>;
      case "ended":
        return <Badge variant="secondary"><CheckCircle2 className="w-3 h-3 mr-1" />Ended</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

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
            <Badge variant="secondary">My Sessions</Badge>
          </header>

          <main className="flex-1 overflow-auto p-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-bold">My Sessions</h1>
                  <p className="text-muted-foreground">View sessions you've participated in</p>
                </div>
                <Link href="/student">
                  <Button data-testid="button-join-session">Join a Session</Button>
                </Link>
              </div>

              {sessionsLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-24 w-full" />
                  ))}
                </div>
              ) : !sessions || sessions.length === 0 ? (
                <Card>
                  <CardContent className="p-12 text-center">
                    <FolderOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-semibold mb-2">No sessions yet</h3>
                    <p className="text-muted-foreground mb-4">Join your first polling session using a room code</p>
                    <Link href="/student">
                      <Button data-testid="button-join-first-session">Join Session</Button>
                    </Link>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6">
                  {activeSessions.length > 0 && (
                    <div className="space-y-3">
                      <h2 className="text-lg font-semibold flex items-center gap-2">
                        <Radio className="w-5 h-5 text-green-500" />
                        Active Sessions
                      </h2>
                      {activeSessions.map((session) => (
                        <Card key={session.id} className="border-green-200 dark:border-green-800 hover-elevate">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <h3 className="font-semibold" data-testid={`text-session-name-${session.id}`}>{session.name}</h3>
                                  {getStatusBadge(session.status)}
                                </div>
                                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                  <span className="font-mono">{session.roomCode}</span>
                                </div>
                              </div>
                              <Link href={`/session/${session.id}`}>
                                <Button size="sm" data-testid={`button-join-${session.id}`}>
                                  <Play className="w-4 h-4 mr-1" />
                                  Join
                                </Button>
                              </Link>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}

                  {endedSessions.length > 0 && (
                    <div className="space-y-3">
                      <h2 className="text-lg font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-muted-foreground" />
                        Past Sessions
                      </h2>
                      {endedSessions.map((session) => (
                        <Card key={session.id} className="hover-elevate">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <h3 className="font-semibold" data-testid={`text-session-name-${session.id}`}>{session.name}</h3>
                                  {getStatusBadge(session.status)}
                                </div>
                                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                  <span className="font-mono">{session.roomCode}</span>
                                </div>
                              </div>
                              <Link href={`/session/${session.id}/results`}>
                                <Button size="sm" variant="outline" data-testid={`button-results-${session.id}`}>
                                  <BarChart3 className="w-4 h-4 mr-1" />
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
              )}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
