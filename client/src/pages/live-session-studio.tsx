import { useState, useEffect, useCallback, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRoute, useLocation, Link } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Radio,
  Mic,
  MicOff,
  Play,
  Pause,
  Square,
  Users,
  BarChart3,
  Plus,
  Send,
  CheckCircle2,
  Copy,
  Eye,
  Clock,
  ArrowLeft,
  Loader2,
  X,
  Upload,
  Mail,
  Download,
  Trash2,
  Sparkles
} from "lucide-react";
import { read, utils } from "xlsx";
import type { Session, Poll } from "@shared/schema";

interface SessionWithDetails extends Session {
  participantCount: number;
  polls: Poll[];
}

interface PollResult {
  pollId: number;
  question: string;
  options: string[];
  responses: { option: number; count: number; percentage: number }[];
  correctAnswer?: number;
}

export default function LiveSessionStudio() {
  const [, params] = useRoute("/host/session/:id");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const sessionId = params?.id ? parseInt(params.id) : null;

  const [isRecording, setIsRecording] = useState(false);
  const [transcription, setTranscription] = useState("");
  const [newPollQuestion, setNewPollQuestion] = useState("");
  const [newPollOptions, setNewPollOptions] = useState(["", "", "", ""]);
  const [correctAnswer, setCorrectAnswer] = useState<number | null>(null);
  const [isCreatePollOpen, setIsCreatePollOpen] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("transcription");
  const [studentView, setStudentView] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);

  // Auto-poll generation
  const [autoPollEnabled, setAutoPollEnabled] = useState(false);
  const [autoPollInterval, setAutoPollInterval] = useState(5); // minutes
  const [lastAutoPollTime, setLastAutoPollTime] = useState<Date | null>(null);
  const [nextAutoPollIn, setNextAutoPollIn] = useState<number>(0);
  const autoPollTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownRef = useRef<NodeJS.Timeout | null>(null);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: session, isLoading, refetch } = useQuery<SessionWithDetails>({
    queryKey: ["/api/sessions", sessionId],
    enabled: !!sessionId,
    refetchInterval: 5000,
  });

  const { data: pollResults } = useQuery<PollResult[]>({
    queryKey: ["/api/sessions", sessionId, "results"],
    enabled: !!sessionId && session?.status !== "waiting",
    refetchInterval: 3000,
  });

  interface SessionInvite {
    id: number;
    email: string;
    sent: boolean;
    createdAt: string;
  }

  const { data: invites, refetch: refetchInvites } = useQuery<SessionInvite[]>({
    queryKey: ["/api/sessions", sessionId, "invites"],
    enabled: !!sessionId,
  });

  const uploadInvitesMutation = useMutation({
    mutationFn: async (emails: string[]) => {
      return apiRequest("POST", `/api/sessions/${sessionId}/invites/bulk`, { emails });
    },
    onSuccess: async (response) => {
      const data = await response.json();
      refetchInvites();
      toast({
        title: "Students invited!",
        description: `Added ${data.added} new invites${data.duplicates > 0 ? `, ${data.duplicates} already invited` : ""}`,
      });
    },
    onError: () => {
      toast({
        title: "Failed to add invites",
        description: "Please check the file format and try again",
        variant: "destructive",
      });
    },
  });

  const deleteInviteMutation = useMutation({
    mutationFn: async (inviteId: number) => {
      return apiRequest("DELETE", `/api/sessions/${sessionId}/invites/${inviteId}`);
    },
    onSuccess: () => {
      refetchInvites();
    },
  });

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!sessionId) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "join_session", sessionId, role: "host" }));
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "transcription") {
        setTranscription((prev) => prev + " " + data.text);
      } else if (data.type === "participant_joined" || data.type === "participant_left") {
        refetch();
      } else if (data.type === "new_poll" || data.type === "poll_created" || data.type === "poll_response") {
        queryClient.invalidateQueries({ queryKey: ["/api/sessions", sessionId, "results"] });
      }
    };

    wsRef.current = ws;

    return () => {
      ws.close();
    };
  }, [sessionId, refetch]);

  const startSessionMutation = useMutation({
    mutationFn: async () => apiRequest("POST", `/api/sessions/${sessionId}/start`),
    onSuccess: () => {
      refetch();
      toast({ title: "Session started!", description: "Students can now join and participate" });
    },
  });

  const pauseSessionMutation = useMutation({
    mutationFn: async () => apiRequest("POST", `/api/sessions/${sessionId}/pause`),
    onSuccess: () => {
      refetch();
      // Stop recording when session is paused
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      setIsRecording(false);
    },
  });

  const resumeSessionMutation = useMutation({
    mutationFn: async () => apiRequest("POST", `/api/sessions/${sessionId}/resume`),
    onSuccess: () => refetch(),
  });

  const endSessionMutation = useMutation({
    mutationFn: async () => apiRequest("POST", `/api/sessions/${sessionId}/end`),
    onSuccess: () => {
      // Stop recording when session ends
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      setIsRecording(false);
      toast({ title: "Session ended", description: "View analytics in your dashboard" });
      setLocation("/host");
    },
  });

  const createPollMutation = useMutation({
    mutationFn: async (poll: { question: string; options: string[]; correctAnswer?: number }) =>
      apiRequest("POST", `/api/sessions/${sessionId}/polls`, poll),
    onSuccess: () => {
      setIsCreatePollOpen(false);
      setNewPollQuestion("");
      setNewPollOptions(["", "", "", ""]);
      setCorrectAnswer(null);
      toast({ title: "Poll sent!", description: "Students are now receiving the poll" });
      queryClient.invalidateQueries({ queryKey: ["/api/sessions", sessionId] });
    },
  });

  const generateAIPollMutation = useMutation({
    mutationFn: async () => {
      const currentTranscription = transcription || session?.transcription || "";
      const response = await apiRequest("POST", `/api/sessions/${sessionId}/generate-poll`, {
        transcription: currentTranscription
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "AI Poll Generated!",
        description: "A new poll has been created from the transcription"
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sessions", sessionId] });
    },
    onError: (error: any) => {
      let description = "Could not generate poll. Try again or create one manually.";
      if (error?.message) {
        if (error.message.includes("400")) {
          description = "Need more transcription content to generate a poll.";
        } else {
          description = error.message;
        }
      }
      toast({
        title: "AI Generation Failed",
        description,
        variant: "destructive"
      });
    },
  });

  // Store transcription in ref for auto-poll access
  const transcriptionRef = useRef(transcription);
  transcriptionRef.current = transcription;

  // Auto-poll generation timer with proper synchronization
  useEffect(() => {
    // Clear existing timers
    if (autoPollTimerRef.current) {
      clearInterval(autoPollTimerRef.current);
      autoPollTimerRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }

    const hasEnoughContent = transcription.length >= 50;
    if (!autoPollEnabled || session?.status !== "live" || !hasEnoughContent) {
      setNextAutoPollIn(0);
      return;
    }

    const intervalSec = autoPollInterval * 60;
    let countdown = intervalSec;
    setNextAutoPollIn(countdown);

    // Single timer for both countdown and poll generation
    autoPollTimerRef.current = setInterval(() => {
      countdown--;
      setNextAutoPollIn(countdown);

      if (countdown <= 0) {
        // Reset countdown
        countdown = intervalSec;
        setNextAutoPollIn(countdown);

        // Generate poll using current transcription from ref
        if (transcriptionRef.current.length >= 50 && !generateAIPollMutation.isPending) {
          generateAIPollMutation.mutate();
          setLastAutoPollTime(new Date());
          toast({
            title: "Auto-generated poll",
            description: "A new poll was created from the recent transcription",
          });
        }
      }
    }, 1000);

    return () => {
      if (autoPollTimerRef.current) clearInterval(autoPollTimerRef.current);
    };
  }, [autoPollEnabled, autoPollInterval, session?.status, transcription.length >= 50]);

  // Check for Web Speech API support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
    }
  }, []);

  const startRecording = useCallback(() => {
    // Prevent double-starting
    if (isRecording || recognitionRef.current) {
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast({
        title: "Speech recognition not supported",
        description: "Please use Chrome or Edge for voice transcription",
        variant: "destructive",
      });
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript + " ";
        }
      }

      if (finalTranscript) {
        setTranscription((prev) => prev + finalTranscript);
        // Broadcast to students via WebSocket
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({
            type: "transcription",
            text: finalTranscript
          }));
        }
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error("Speech recognition error:", event.error);
      if (event.error === "not-allowed") {
        toast({
          title: "Microphone access denied",
          description: "Please allow microphone access to use voice transcription",
          variant: "destructive",
        });
        setIsRecording(false);
      }
    };

    recognition.onend = () => {
      // Auto-restart if still recording (handles browser auto-stop)
      if (isRecording && recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch {
          // Already started
        }
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);

    toast({
      title: "Recording started",
      description: "Speak clearly - your words will be transcribed in real-time",
    });
  }, [isRecording, toast]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsRecording(false);
    toast({ title: "Recording stopped" });
  }, [toast]);

  const copyRoomCode = () => {
    if (session?.roomCode) {
      navigator.clipboard.writeText(session.roomCode);
      toast({ title: "Copied!", description: "Room code copied to clipboard" });
    }
  };

  const copyInviteLink = () => {
    if (session?.roomCode) {
      const link = `${window.location.origin}/join?code=${session.roomCode}`;
      navigator.clipboard.writeText(link);
      toast({ title: "Copied!", description: "Invite link copied to clipboard" });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = utils.sheet_to_json(worksheet, { header: 1 }) as string[][];

      if (jsonData.length === 0) {
        throw new Error("Empty file");
      }

      // Try to find email column
      const headers = jsonData[0].map(h => String(h).toLowerCase().trim());
      const emailColIndex = headers.findIndex(h =>
        h.includes("email") || h === "mail" || h === "e-mail"
      );

      const emails: string[] = [];

      if (emailColIndex !== -1) {
        // Structured data with email column
        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i];
          if (row[emailColIndex]) {
            const email = String(row[emailColIndex]).trim().toLowerCase().replace(/^["']|["']$/g, '');
            if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
              emails.push(email);
            }
          }
        }
      } else {
        // Fallback: search all cells for emails
        jsonData.forEach(row => {
          row.forEach(cell => {
            const str = String(cell).trim().toLowerCase().replace(/^["']|["']$/g, '');
            // Check for multiple emails in one cell (csv style)
            const parts = str.split(/[,;\s]+/);
            parts.forEach(part => {
              if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part)) {
                emails.push(part);
              }
            });
          });
        });
      }

      if (emails.length > 0) {
        uploadInvitesMutation.mutate(emails);
      } else {
        toast({
          title: "No emails found",
          description: "Could not find any valid email addresses in the file.",
          variant: "destructive",
        });
      }

    } catch (err) {
      console.error("File upload error:", err);
      toast({
        title: "Upload failed",
        description: "Failed to parse the file. Please ensure it is a valid Excel or CSV file.",
        variant: "destructive",
      });
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const downloadInviteList = () => {
    if (!invites || invites.length === 0 || !session) return;

    const joinLink = `${window.location.origin}/join?code=${session.roomCode}`;
    const csvContent = [
      "Email,Room Code,Join Link",
      ...invites.map(inv => `${inv.email},${session.roomCode},"${joinLink}"`)
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${session.name.replace(/\s+/g, "_")}_invites.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreatePoll = (e: React.FormEvent) => {
    e.preventDefault();
    const filteredOptions = newPollOptions.filter((o) => o.trim());
    if (!newPollQuestion.trim() || filteredOptions.length < 2) {
      toast({
        title: "Invalid poll",
        description: "Please provide a question and at least 2 options",
        variant: "destructive",
      });
      return;
    }
    createPollMutation.mutate({
      question: newPollQuestion,
      options: filteredOptions,
      correctAnswer: correctAnswer !== null ? correctAnswer : undefined,
    });
  };

  if (isLoading || !session) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const isLive = session.status === "live";
  const isPaused = session.status === "paused";
  const isWaiting = session.status === "waiting";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b bg-card px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/host">
              <Button variant="ghost" size="icon" data-testid="button-back">
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-lg">{session.name}</h1>
                <Badge variant={isLive ? "default" : isPaused ? "secondary" : "outline"}>
                  {isLive ? "Live" : isPaused ? "Paused" : "Waiting"}
                </Badge>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <span className="font-mono">{session.roomCode}</span>
                <Button variant="ghost" size="sm" className="h-6 px-2" onClick={copyRoomCode} data-testid="button-copy-code">
                  <Copy className="w-3 h-3" />
                </Button>
                <span className="flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {session.participantCount || 0} participants
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {studentView ? (
              <Button variant="outline" onClick={() => setStudentView(false)} data-testid="button-exit-student-view">
                <X className="w-4 h-4 mr-2" />
                Exit Preview
              </Button>
            ) : (
              <>
                {isLive && (
                  <Button variant="outline" onClick={() => setStudentView(true)} data-testid="button-student-view">
                    <Eye className="w-4 h-4 mr-2" />
                    Student View
                  </Button>
                )}
                {isWaiting && (
                  <Button onClick={() => startSessionMutation.mutate()} disabled={startSessionMutation.isPending} data-testid="button-start-session">
                    {startSessionMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2" />}
                    Start Session
                  </Button>
                )}
                {isLive && (
                  <>
                    <Button variant="outline" onClick={() => pauseSessionMutation.mutate()} disabled={pauseSessionMutation.isPending} data-testid="button-pause">
                      <Pause className="w-4 h-4 mr-2" />
                      Pause
                    </Button>
                    <Button variant="destructive" onClick={() => endSessionMutation.mutate()} disabled={endSessionMutation.isPending} data-testid="button-end">
                      <Square className="w-4 h-4 mr-2" />
                      End
                    </Button>
                  </>
                )}
                {isPaused && (
                  <>
                    <Button onClick={() => resumeSessionMutation.mutate()} disabled={resumeSessionMutation.isPending} data-testid="button-resume">
                      <Play className="w-4 h-4 mr-2" />
                      Resume
                    </Button>
                    <Button variant="destructive" onClick={() => endSessionMutation.mutate()} disabled={endSessionMutation.isPending} data-testid="button-end-paused">
                      <Square className="w-4 h-4 mr-2" />
                      End
                    </Button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Left Panel - Transcription & Controls */}
        <div className="flex-1 p-6 flex flex-col gap-4">
          {/* Waiting State - Show before session starts */}
          {isWaiting && !studentView && (
            <div className="space-y-4">
              {/* Room Code Card */}
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-semibold mb-1">Room Code</h3>
                      <p className="text-sm text-muted-foreground">Share this with your students</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-3xl font-mono font-bold tracking-wider">{session.roomCode}</span>
                      <Button variant="ghost" size="icon" onClick={copyRoomCode} data-testid="button-copy-room-code">
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={copyInviteLink} className="flex-1" data-testid="button-copy-link">
                      <Copy className="w-4 h-4 mr-2" />
                      Copy Join Link
                    </Button>
                    <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="flex-1" data-testid="button-invite-students">
                          <Mail className="w-4 h-4 mr-2" />
                          Invite Students
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-lg">
                        <DialogHeader>
                          <DialogTitle>Invite Students</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 mt-4">
                          <div className="border-2 border-dashed rounded-lg p-6 text-center">
                            <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                            <p className="font-medium mb-1">Upload CSV or Excel file</p>
                            <p className="text-sm text-muted-foreground mb-4">
                              File should contain email addresses
                            </p>
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept=".csv,.txt,.xlsx,.xls"
                              onChange={handleFileUpload}
                              className="hidden"
                              id="csv-upload"
                              data-testid="input-csv-upload"
                            />
                            <Button
                              variant="outline"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={uploadInvitesMutation.isPending}
                            >
                              {uploadInvitesMutation.isPending ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              ) : (
                                <Upload className="w-4 h-4 mr-2" />
                              )}
                              Select File
                            </Button>
                          </div>

                          {invites && invites.length > 0 && (
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-medium">Invited Students ({invites.length})</span>
                                <Button variant="ghost" size="sm" onClick={downloadInviteList}>
                                  <Download className="w-4 h-4 mr-1" />
                                  Export
                                </Button>
                              </div>
                              <ScrollArea className="h-40 border rounded-lg">
                                <div className="p-2 space-y-1">
                                  {invites.map((invite) => (
                                    <div key={invite.id} className="flex items-center justify-between text-sm py-1 px-2 rounded hover:bg-muted">
                                      <span>{invite.email}</span>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6"
                                        onClick={() => deleteInviteMutation.mutate(invite.id)}
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              </ScrollArea>
                            </div>
                          )}
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
              </Card>

              {/* Invited count indicator */}
              {invites && invites.length > 0 && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Mail className="w-4 h-4" />
                  {invites.length} student{invites.length !== 1 ? "s" : ""} invited
                </div>
              )}
            </div>
          )}

          {/* Audio Controls - Only show when live */}
          {isLive && !studentView && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <Button
                    size="lg"
                    variant={isRecording ? "destructive" : "default"}
                    className="w-14 h-14 rounded-full flex-shrink-0"
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={!speechSupported}
                    data-testid="button-record"
                  >
                    {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </Button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium">Microphone</span>
                      {isRecording && (
                        <Badge variant="destructive" className="animate-pulse">
                          Recording
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {!speechSupported
                        ? "Use Chrome or Edge for voice transcription"
                        : isRecording
                          ? "Speaking... Your words appear in the transcription area"
                          : "Click to start recording your voice"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Transcription Area */}
          <Card className="flex-1 flex flex-col">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Live Transcription</CardTitle>
            </CardHeader>
            <CardContent className="flex-1">
              <ScrollArea className="h-[300px]">
                {transcription || session.transcription ? (
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {transcription || session.transcription}
                  </p>
                ) : (
                  <div className="h-full flex items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <Mic className="w-12 h-12 mx-auto mb-4 opacity-20" />
                      <p>Start recording to see transcription here</p>
                    </div>
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Right Panel - Polls & Results */}
        <div className="w-96 border-l bg-card p-4 flex flex-col gap-4">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="transcription" data-testid="tab-polls">Polls</TabsTrigger>
              <TabsTrigger value="results" data-testid="tab-results">Results</TabsTrigger>
            </TabsList>
            <TabsContent value="transcription" className="flex-1 flex flex-col gap-4 mt-4">
              {/* Create Poll Button - Primary Action */}
              <Dialog open={isCreatePollOpen} onOpenChange={setIsCreatePollOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full gap-2" data-testid="button-create-poll">
                    <Plus className="w-4 h-4" />
                    Create Poll
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Poll</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreatePoll} className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Textarea
                        placeholder="Enter your question..."
                        value={newPollQuestion}
                        onChange={(e) => setNewPollQuestion(e.target.value)}
                        className="resize-none"
                        data-testid="input-poll-question"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Options</label>
                      {newPollOptions.map((option, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <Input
                            placeholder={`Option ${i + 1}`}
                            value={option}
                            onChange={(e) => {
                              const updated = [...newPollOptions];
                              updated[i] = e.target.value;
                              setNewPollOptions(updated);
                            }}
                            data-testid={`input-option-${i}`}
                          />
                          <Button
                            type="button"
                            variant={correctAnswer === i ? "default" : "outline"}
                            size="icon"
                            onClick={() => setCorrectAnswer(correctAnswer === i ? null : i)}
                            title="Mark as correct answer"
                            data-testid={`button-correct-${i}`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                    <Button type="submit" className="w-full gap-2" disabled={createPollMutation.isPending} data-testid="button-submit-poll">
                      {createPollMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      Send Poll
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>

              {/* Auto-Poll Controls */}
              <Card className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Auto-Generate Polls</span>
                  </div>
                  <Button
                    variant={autoPollEnabled ? "default" : "outline"}
                    size="sm"
                    onClick={() => setAutoPollEnabled(!autoPollEnabled)}
                    disabled={!transcription || transcription.length < 50}
                    data-testid="button-toggle-auto-poll"
                  >
                    {autoPollEnabled ? "On" : "Off"}
                  </Button>
                </div>
                {autoPollEnabled && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Every</span>
                      <select
                        value={autoPollInterval}
                        onChange={(e) => setAutoPollInterval(parseInt(e.target.value))}
                        className="text-xs border rounded px-2 py-1 bg-background"
                        data-testid="select-auto-poll-interval"
                      >
                        <option value={2}>2 min</option>
                        <option value={3}>3 min</option>
                        <option value={5}>5 min</option>
                        <option value={10}>10 min</option>
                        <option value={15}>15 min</option>
                      </select>
                    </div>
                    {nextAutoPollIn > 0 && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Sparkles className="w-3 h-3" />
                        <span>
                          Next poll in {Math.floor(nextAutoPollIn / 60)}:{String(nextAutoPollIn % 60).padStart(2, '0')}
                        </span>
                      </div>
                    )}
                  </div>
                )}
                {(!transcription || transcription.length < 50) && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Record more content to enable
                  </p>
                )}
              </Card>

              {/* Generate AI Poll Button */}
              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={() => generateAIPollMutation.mutate()}
                disabled={generateAIPollMutation.isPending || !transcription || transcription.length < 50}
                data-testid="button-generate-ai-poll"
              >
                {generateAIPollMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Generate AI Poll
              </Button>

              <ScrollArea className="flex-1">
                <div className="space-y-3">
                  {session.polls?.map((poll) => (
                    <Card key={poll.id} className="p-3">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <p className="text-sm font-medium">{poll.question}</p>
                        <Badge variant={poll.isActive ? "default" : "secondary"} className="flex-shrink-0">
                          {poll.isActive ? "Active" : "Closed"}
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        {(poll.options as string[]).map((option, i) => (
                          <div key={i} className="flex items-center gap-2 text-sm">
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${poll.correctAnswer === i ? 'border-green-500 bg-green-50' : 'border-muted'}`}>
                              {poll.correctAnswer === i && <CheckCircle2 className="w-3 h-3 text-green-500" />}
                            </div>
                            <span className="text-muted-foreground">{option}</span>
                          </div>
                        ))}
                      </div>
                    </Card>
                  ))}
                  {(!session.polls || session.polls.length === 0) && (
                    <div className="text-center py-8 text-muted-foreground">
                      <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No polls yet</p>
                      <p className="text-xs mt-1">Create a poll or let AI generate one</p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
            <TabsContent value="results" className="flex-1 mt-4">
              <ScrollArea className="h-full">
                <div className="space-y-4">
                  {pollResults?.map((result) => (
                    <Card key={result.pollId} className="p-4">
                      <p className="font-medium text-sm mb-3">{result.question}</p>
                      <div className="space-y-2">
                        {result.options.map((option, i) => {
                          const response = result.responses.find((r) => r.option === i);
                          const percentage = response?.percentage || 0;
                          const isCorrect = result.correctAnswer === i;
                          return (
                            <div key={i} className="space-y-1">
                              <div className="flex items-center justify-between text-sm">
                                <span className={isCorrect ? "text-green-600 font-medium" : "text-muted-foreground"}>
                                  {option}
                                  {isCorrect && <CheckCircle2 className="w-3 h-3 inline ml-1" />}
                                </span>
                                <span className="font-mono text-xs">{percentage}%</span>
                              </div>
                              <Progress value={percentage} className={isCorrect ? "[&>div]:bg-green-500" : ""} />
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  ))}
                  {(!pollResults || pollResults.length === 0) && (
                    <div className="text-center py-8 text-muted-foreground">
                      <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No results yet</p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
