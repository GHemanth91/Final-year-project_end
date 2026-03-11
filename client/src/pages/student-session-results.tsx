import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useRoute, Link } from "wouter";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trophy,
  Target,
  Clock,
  Users,
  BarChart3
} from "lucide-react";
import type { Session, Poll } from "@shared/schema";

interface SessionWithPolls extends Session {
  polls: Poll[];
  participantCount: number;
}

interface StudentSessionResult {
  session: SessionWithPolls;
  responses: {
    pollId: number;
    selectedOption: number;
    isCorrect: boolean | null;
    createdAt: string;
  }[];
  summary: {
    totalPolls: number;
    answered: number;
    correct: number;
    accuracy: number;
  };
}

export default function StudentSessionResults() {
  const [, params] = useRoute("/session/:id/results");
  const sessionId = params?.id ? parseInt(params.id) : null;

  const { data, isLoading, error } = useQuery<StudentSessionResult>({
    queryKey: ["/api/student/sessions", sessionId, "results"],
    enabled: !!sessionId,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-4xl mx-auto p-6 space-y-6">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md p-6 text-center">
          <XCircle className="w-12 h-12 mx-auto mb-4 text-destructive" />
          <h2 className="text-xl font-semibold mb-2">Session Not Found</h2>
          <p className="text-muted-foreground mb-4">
            Unable to load session results. You may not have participated in this session.
          </p>
          <Link href="/student">
            <Button data-testid="button-back-to-dashboard">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  const { session, responses, summary } = data;

  const getPollResponse = (pollId: number) => {
    return responses.find((r) => r.pollId === pollId);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/student">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold" data-testid="text-session-name">{session.name}</h1>
            <p className="text-muted-foreground flex items-center gap-2">
              <Clock className="w-4 h-4" />
              {session.endedAt ? new Date(session.endedAt).toLocaleDateString() : "Session ended"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Target className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold" data-testid="stat-answered">{summary.answered}</p>
                  <p className="text-xs text-muted-foreground">Answered</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold" data-testid="stat-correct">{summary.correct}</p>
                  <p className="text-xs text-muted-foreground">Correct</p>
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
                  <p className="text-2xl font-bold" data-testid="stat-accuracy">{summary.accuracy}%</p>
                  <p className="text-xs text-muted-foreground">Accuracy</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold" data-testid="stat-total">{summary.totalPolls}</p>
                  <p className="text-xs text-muted-foreground">Total Polls</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Poll Results
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[400px]">
              <div className="space-y-4">
                {session.polls?.map((poll, index) => {
                  const response = getPollResponse(poll.id);
                  const options = poll.options as string[];
                  
                  return (
                    <Card key={poll.id} className="p-4" data-testid={`poll-result-${poll.id}`}>
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
                          {index + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">{poll.question}</p>
                          {!response && (
                            <Badge variant="secondary" className="mt-1">
                              Not Answered
                            </Badge>
                          )}
                        </div>
                        {response && (
                          <div>
                            {response.isCorrect === true ? (
                              <Badge className="bg-green-500">
                                <CheckCircle2 className="w-3 h-3 mr-1" />
                                Correct
                              </Badge>
                            ) : response.isCorrect === false ? (
                              <Badge variant="destructive">
                                <XCircle className="w-3 h-3 mr-1" />
                                Incorrect
                              </Badge>
                            ) : (
                              <Badge variant="secondary">Answered</Badge>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="space-y-2 ml-11">
                        {options.map((option, i) => {
                          const isSelected = response?.selectedOption === i;
                          const isCorrect = poll.correctAnswer === i;
                          
                          return (
                            <div
                              key={i}
                              className={`flex items-center gap-2 p-2 rounded-lg border ${
                                isCorrect
                                  ? "border-green-500 bg-green-50 dark:bg-green-900/20"
                                  : isSelected
                                    ? "border-red-500 bg-red-50 dark:bg-red-900/20"
                                    : "border-muted"
                              }`}
                            >
                              <div
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                                  isCorrect
                                    ? "border-green-500"
                                    : isSelected
                                      ? "border-red-500"
                                      : "border-muted-foreground/30"
                                }`}
                              >
                                {isCorrect && (
                                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                                )}
                                {isSelected && !isCorrect && (
                                  <XCircle className="w-4 h-4 text-red-500" />
                                )}
                              </div>
                              <span className={`text-sm ${isSelected ? "font-medium" : ""}`}>
                                {option}
                              </span>
                              {isSelected && (
                                <Badge variant="outline" className="ml-auto text-xs">
                                  Your answer
                                </Badge>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  );
                })}
                {(!session.polls || session.polls.length === 0) && (
                  <div className="text-center py-8 text-muted-foreground">
                    <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-20" />
                    <p>No polls in this session</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
