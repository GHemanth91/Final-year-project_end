import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { HostSidebar } from "@/components/host-sidebar";
import {
  Loader2,
  Users,
  BarChart3,
  TrendingUp,
  CheckCircle2,
  ArrowRight,
  Radio
} from "lucide-react";
import type { Session } from "@shared/schema";

interface DashboardStats {
  totalSessions: number;
  activeSessions: number;
  totalParticipants: number;
  avgEngagement: number;
}

export default function HostAnalytics() {
  const { hostProfile, isLoading: authLoading } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/host/stats"],
  });

  const { data: sessions } = useQuery<Session[]>({
    queryKey: ["/api/host/sessions"],
  });

  if (authLoading || !hostProfile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const endedSessions = sessions?.filter((s) => s.status === "ended") || [];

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
            <Badge variant="secondary">Analytics</Badge>
          </header>

          <main className="flex-1 overflow-auto p-6">
            <div className="max-w-5xl mx-auto space-y-6">
              <div>
                <h1 className="text-2xl font-bold">Analytics Overview</h1>
                <p className="text-muted-foreground">Track your session performance and engagement</p>
              </div>

              <div className="grid gap-4 md:grid-cols-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
                    <Radio className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold" data-testid="stat-total-sessions">
                      {statsLoading ? "..." : stats?.totalSessions || 0}
                    </div>
                    <p className="text-xs text-muted-foreground">All time</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Active Now</CardTitle>
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold" data-testid="stat-active-sessions">
                      {statsLoading ? "..." : stats?.activeSessions || 0}
                    </div>
                    <p className="text-xs text-muted-foreground">Live sessions</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Participants</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold" data-testid="stat-total-participants">
                      {statsLoading ? "..." : stats?.totalParticipants || 0}
                    </div>
                    <p className="text-xs text-muted-foreground">All sessions</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Avg Engagement</CardTitle>
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold" data-testid="stat-avg-engagement">
                      {statsLoading ? "..." : `${stats?.avgEngagement || 0}%`}
                    </div>
                    <p className="text-xs text-muted-foreground">Poll responses</p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" />
                    Session Analytics
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {endedSessions.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No completed sessions yet</p>
                      <p className="text-sm">Complete a session to see detailed analytics</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {endedSessions.slice(0, 5).map((session) => (
                        <div key={session.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover-elevate">
                          <div>
                            <h4 className="font-medium" data-testid={`text-session-${session.id}`}>{session.name}</h4>
                            <p className="text-sm text-muted-foreground">
                              View detailed analytics
                            </p>
                          </div>
                          <Link href={`/host/analytics/${session.id}`}>
                            <Button size="sm" variant="ghost" data-testid={`button-view-analytics-${session.id}`}>
                              View
                              <ArrowRight className="w-4 h-4 ml-1" />
                            </Button>
                          </Link>
                        </div>
                      ))}
                      {endedSessions.length > 5 && (
                        <Link href="/host/sessions">
                          <Button variant="outline" className="w-full" data-testid="button-view-all-sessions">
                            View All Sessions
                          </Button>
                        </Link>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
