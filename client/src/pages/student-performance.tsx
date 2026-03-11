import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/hooks/use-auth";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { StudentSidebar } from "@/components/student-sidebar";
import {
  Loader2,
  Trophy,
  Target,
  CheckCircle2,
  TrendingUp,
  BarChart3
} from "lucide-react";

interface StudentStats {
  totalSessions: number;
  totalResponses: number;
  accuracy: number;
  rank?: number;
}

export default function StudentPerformance() {
  const { studentProfile, isLoading: authLoading } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery<StudentStats>({
    queryKey: ["/api/student/stats"],
  });

  if (authLoading || !studentProfile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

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
            <Badge variant="secondary">Performance</Badge>
          </header>

          <main className="flex-1 overflow-auto p-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h1 className="text-2xl font-bold">Your Performance</h1>
                <p className="text-muted-foreground">Track your participation and accuracy across sessions</p>
              </div>

              <div className="grid gap-4 md:grid-cols-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Sessions Joined</CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold" data-testid="stat-total-sessions">
                      {statsLoading ? "..." : stats?.totalSessions || 0}
                    </div>
                    <p className="text-xs text-muted-foreground">Total sessions</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Responses</CardTitle>
                    <Target className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold" data-testid="stat-total-responses">
                      {statsLoading ? "..." : stats?.totalResponses || 0}
                    </div>
                    <p className="text-xs text-muted-foreground">Polls answered</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Accuracy</CardTitle>
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold" data-testid="stat-accuracy">
                      {statsLoading ? "..." : `${stats?.accuracy || 0}%`}
                    </div>
                    <p className="text-xs text-muted-foreground">Correct answers</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Rank</CardTitle>
                    <Trophy className="h-4 w-4 text-yellow-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold" data-testid="stat-rank">
                      {statsLoading ? "..." : stats?.rank ? `#${stats.rank}` : "-"}
                    </div>
                    <p className="text-xs text-muted-foreground">Overall standing</p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5" />
                    Progress Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>Accuracy Rate</span>
                      <span className="font-medium">{stats?.accuracy || 0}%</span>
                    </div>
                    <Progress value={stats?.accuracy || 0} className="h-2" data-testid="progress-accuracy" />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>Participation</span>
                      <span className="font-medium">{stats?.totalResponses || 0} responses</span>
                    </div>
                    <Progress 
                      value={Math.min((stats?.totalResponses || 0) * 10, 100)} 
                      className="h-2" 
                      data-testid="progress-participation" 
                    />
                  </div>

                  {(stats?.totalSessions || 0) === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      <Trophy className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>Join sessions to start tracking your performance</p>
                      <p className="text-sm mt-1">Your stats will appear here after participating in polls</p>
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
