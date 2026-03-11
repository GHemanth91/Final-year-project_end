import type { Express, Request, Response, RequestHandler } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { randomBytes } from "crypto";
import OpenAI from "openai";
import { sendInvitationEmail } from "./email";
import { setupLocalAuth, isLocalAuthenticated as isAuthenticated } from "./localAuth";

// Determine which AI provider to use
// Ollama for local, OpenAI via API Key
const USE_OLLAMA = process.env.USE_OLLAMA === "true" || !process.env.OPENAI_API_KEY;
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2";

// Always use local email/password authentication
const USE_LOCAL_AUTH = true;

// OpenAI client for AI poll generation (only initialized when not using Ollama)
const openai = USE_OLLAMA ? null : new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Generate poll using Ollama (local AI)
async function generatePollWithOllama(transcription: string): Promise<{ question: string; options: string[]; correctAnswer: number | null }> {
  const prompt = `You are an educational assistant that creates multiple-choice poll questions from lecture transcriptions.
  Given the transcription text, create ONE engaging poll question that tests understanding of the key concept discussed.
  
  IMPORTANT: Respond ONLY with valid JSON in this exact format (no other text):
  {
    "question": "A clear, concise question about the main topic",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": 0
  }
  
  Rules:
  - Create exactly 4 options
  - correctAnswer is the 0-based index of the correct option (0, 1, 2, or 3)
  - Make the question test comprehension, not just recall
  - Keep options similar in length
  - Ensure only one answer is clearly correct
  
  Create a poll question from this transcription:
  
  "${transcription.slice(-1000)}"`;

  const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
      format: "json",
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama request failed: ${response.statusText}`);
  }

  const data = await response.json() as { response: string };
  const content = data.response || "{}";

  // Parse the JSON response
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  const pollData = jsonMatch ? JSON.parse(jsonMatch[0]) : {};

  return {
    question: pollData.question || "Question not generated",
    options: pollData.options || ["Option 1", "Option 2", "Option 3", "Option 4"],
    correctAnswer: typeof pollData.correctAnswer === "number" ? pollData.correctAnswer : null,
  };
}

// Generate poll using OpenAI
async function generatePollWithOpenAI(transcription: string): Promise<{ question: string; options: string[]; correctAnswer: number | null }> {
  const systemPrompt = `You are an educational assistant that creates multiple-choice poll questions from lecture transcriptions.
  Given the transcription text, create ONE engaging poll question that tests understanding of the key concept discussed.
  
  IMPORTANT: Respond ONLY with valid JSON in this exact format:
  {
    "question": "A clear, concise question about the main topic",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": 0
  }
  
  Rules:
  - Create exactly 4 options
  - correctAnswer is the 0-based index of the correct option (0, 1, 2, or 3)
  - Make the question test comprehension, not just recall
  - Keep options similar in length
  - Ensure only one answer is clearly correct`;

  const response = await openai!.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: `Create a poll question from this transcription:\n\n"${transcription.slice(-1000)}"` }
    ],
    response_format: { type: "json_object" },
    max_completion_tokens: 500,
  });

  const content = response.choices[0]?.message?.content || "{}";
  const pollData = JSON.parse(content);

  return {
    question: pollData.question || "Question not generated",
    options: pollData.options || ["Option 1", "Option 2", "Option 3", "Option 4"],
    correctAnswer: typeof pollData.correctAnswer === "number" ? pollData.correctAnswer : null,
  };
}

// Main AI poll generation function - automatically picks provider
async function generatePollWithAI(transcription: string): Promise<{ question: string; options: string[]; correctAnswer: number | null }> {
  if (USE_OLLAMA) {
    console.log(`Using Ollama (${OLLAMA_MODEL}) for poll generation`);
    return generatePollWithOllama(transcription);
  } else {
    console.log("Using OpenAI for poll generation");
    return generatePollWithOpenAI(transcription);
  }
}

// Generate 6-character room code
function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

// WebSocket clients by session
const sessionClients = new Map<number, Set<{ ws: WebSocket; role: string; userId?: string }>>();

function broadcastToSession(sessionId: number, message: object, excludeWs?: WebSocket) {
  const clients = sessionClients.get(sessionId);
  if (!clients) return;
  const msgStr = JSON.stringify(message);
  clients.forEach((client) => {
    if (client.ws !== excludeWs && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msgStr);
    }
  });
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // Setup authentication
  await setupLocalAuth(app);

  // WebSocket server
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws) => {
    let currentSessionId: number | null = null;
    let currentRole: string | null = null;

    ws.on("message", async (data) => {
      try {
        const message = JSON.parse(data.toString());

        if (message.type === "join_session") {
          currentSessionId = message.sessionId;
          currentRole = message.role;

          if (!sessionClients.has(message.sessionId)) {
            sessionClients.set(message.sessionId, new Set());
          }
          sessionClients.get(message.sessionId)!.add({ ws, role: message.role, userId: message.userId });

          if (message.role === "student") {
            broadcastToSession(message.sessionId, { type: "participant_joined" }, ws);
          }
        }

        // Handle transcription broadcast from host (Web Speech API runs in browser)
        if (message.type === "transcription" && currentSessionId && currentRole === "host") {
          try {
            // Broadcast transcription to all clients
            broadcastToSession(currentSessionId, {
              type: "transcription",
              text: message.text,
            }, ws);

            // Update session transcription in database
            const session = await storage.getSession(currentSessionId);
            if (session) {
              await storage.updateSession(currentSessionId, {
                transcription: (session.transcription || "") + " " + message.text,
              });
            }
          } catch (err) {
            console.error("Transcription error:", err);
          }
        }
      } catch (err) {
        console.error("WebSocket message error:", err);
      }
    });

    ws.on("close", () => {
      if (currentSessionId) {
        const clients = sessionClients.get(currentSessionId);
        if (clients) {
          clients.forEach((client) => {
            if (client.ws === ws) {
              clients.delete(client);
            }
          });
          if (currentRole === "student") {
            broadcastToSession(currentSessionId, { type: "participant_left" });
          }
        }
      }
    });
  });

  // ==================== HOST ROUTES ====================

  // Get host profile
  app.get("/api/host/profile", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getHostProfileByUserId(userId);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      res.json(profile);
    } catch (error) {
      console.error("Error fetching host profile:", error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  // Host onboarding
  app.post("/api/host/onboard", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const { category, name, subject, department, domain, organisationName, email } = req.body;

      // Create or find organisation
      let organisation = await storage.getOrganisationByDomain(email?.split("@")[1] || "");
      if (!organisation) {
        organisation = await storage.createOrganisation({
          name: organisationName,
          domain: email?.split("@")[1],
          type: category === "educator" ? "educational" : category === "trainer" ? "corporate" : "coaching",
        });
      }

      // Create host profile
      const profile = await storage.createHostProfile({
        userId,
        organisationId: organisation.id,
        category,
        name,
        subject: subject || null,
        department: department || null,
        domain: domain || null,
      });

      res.status(201).json(profile);
    } catch (error) {
      console.error("Error in host onboarding:", error);
      res.status(500).json({ error: "Failed to complete onboarding" });
    }
  });

  // Get host sessions
  app.get("/api/host/sessions", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getHostProfileByUserId(userId);
      if (!profile) {
        return res.json([]);
      }
      const hostSessions = await storage.getSessionsByHost(profile.id);
      res.json(hostSessions);
    } catch (error) {
      console.error("Error fetching host sessions:", error);
      res.status(500).json({ error: "Failed to fetch sessions" });
    }
  });

  // Get host stats
  app.get("/api/host/stats", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getHostProfileByUserId(userId);
      if (!profile) {
        return res.json({ totalSessions: 0, activeSessions: 0, totalParticipants: 0, avgEngagement: 0 });
      }
      const hostSessions = await storage.getSessionsByHost(profile.id);
      const activeSessions = hostSessions.filter((s) => s.status === "live" || s.status === "paused").length;

      res.json({
        totalSessions: hostSessions.length,
        activeSessions,
        totalParticipants: 0, // Would calculate from participants table
        avgEngagement: 85, // Would calculate from responses
      });
    } catch (error) {
      console.error("Error fetching host stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Helper to ensure user has host profile and owns session
  async function verifySessionOwnership(userId: string, sessionId: number): Promise<{ error?: string; session?: any; profile?: any }> {
    const profile = await storage.getHostProfileByUserId(userId);
    if (!profile) {
      return { error: "Host profile required" };
    }
    const session = await storage.getSession(sessionId);
    if (!session) {
      return { error: "Session not found" };
    }
    if (session.hostId !== profile.id) {
      return { error: "Unauthorized access to session" };
    }
    return { session, profile };
  }

  // ==================== SESSION ROUTES ====================

  // Create session
  app.post("/api/sessions", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getHostProfileByUserId(userId);
      if (!profile) {
        return res.status(400).json({ error: "Host profile required" });
      }

      const { name, pollMode } = req.body;
      let roomCode = generateRoomCode();

      // Ensure unique room code
      while (await storage.getSessionByRoomCode(roomCode)) {
        roomCode = generateRoomCode();
      }

      const session = await storage.createSession({
        hostId: profile.id,
        organisationId: profile.organisationId,
        name,
        roomCode,
        pollMode: pollMode || "ai",
        status: "waiting",
        transcription: "",
      });

      res.status(201).json(session);
    } catch (error) {
      console.error("Error creating session:", error);
      res.status(500).json({ error: "Failed to create session" });
    }
  });

  // Get session by ID (for host - with ownership check)
  app.get("/api/sessions/:id", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error, session } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(error === "Session not found" ? 404 : 403).json({ error });
      }

      const participantCount = await storage.getParticipantCount(sessionId);
      const sessionPolls = await storage.getPollsBySession(sessionId);

      res.json({
        ...session,
        participantCount,
        polls: sessionPolls,
      });
    } catch (error) {
      console.error("Error fetching session:", error);
      res.status(500).json({ error: "Failed to fetch session" });
    }
  });

  // Get session for student (authenticated - must be participant)
  app.get("/api/sessions/:id/student", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);
      const session = await storage.getSession(sessionId);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Get student profile - must exist (onboarding required)
      const studentProfile = await getStudentProfile(userId);
      if (!studentProfile) {
        return res.status(403).json({ error: "onboarding_required", message: "Please complete your profile setup first" });
      }

      // Verify student is a participant (must have joined via room code)
      const participant = await storage.getSessionParticipant(sessionId, studentProfile.id);
      if (!participant) {
        return res.status(403).json({ error: "You must join via room code first" });
      }

      const participantCount = await storage.getParticipantCount(sessionId);
      const activePoll = await storage.getActivePollBySession(sessionId);
      const host = await storage.getHostProfile(session.hostId);

      // Check if student has already responded to active poll
      let hasResponded = false;
      let selectedOption: number | undefined;
      if (activePoll) {
        const response = await storage.getPollResponse(activePoll.id, studentProfile.id);
        if (response) {
          hasResponded = true;
          selectedOption = response.selectedOption;
        }
      }

      res.json({
        ...session,
        participantCount,
        hostName: host?.name || "Unknown Host",
        activePoll: activePoll ? { ...activePoll, hasResponded, selectedOption } : null,
      });
    } catch (error) {
      console.error("Error fetching session for student:", error);
      res.status(500).json({ error: "Failed to fetch session" });
    }
  });

  // Join session by room code - authenticated only, adds participant
  app.get("/api/sessions/join/:roomCode", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const roomCode = req.params.roomCode.toUpperCase();
      const session = await storage.getSessionByRoomCode(roomCode);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Check if user has a profile (host or student)
      const hostProfile = await storage.getHostProfileByUserId(userId);
      const studentProfile = await getStudentProfile(userId);

      if (!hostProfile && !studentProfile) {
        return res.status(403).json({ error: "onboarding_required", sessionId: session.id });
      }

      // Only add as participant if they're a student
      if (studentProfile) {
        await storage.addParticipant({
          sessionId: session.id,
          studentId: studentProfile.id,
        });
      }

      res.json(session);
    } catch (error) {
      console.error("Error joining session:", error);
      res.status(500).json({ error: "Failed to join session" });
    }
  });

  // Register as participant (for authenticated users joining via room code)
  app.post("/api/sessions/:id/join", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const session = await storage.getSession(sessionId);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Require student profile
      const studentProfile = await getStudentProfile(userId);
      if (!studentProfile) {
        return res.status(403).json({ error: "onboarding_required" });
      }

      await storage.addParticipant({
        sessionId,
        studentId: studentProfile.id,
      });

      res.json({ success: true, sessionId, studentId: studentProfile.id });
    } catch (error) {
      console.error("Error registering participant:", error);
      res.status(500).json({ error: "Failed to join session" });
    }
  });

  // Session control routes (with ownership checks)
  app.post("/api/sessions/:id/start", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const session = await storage.updateSession(sessionId, {
        status: "live",
        startedAt: new Date(),
      });
      broadcastToSession(sessionId, { type: "session_state", status: "live" });
      res.json(session);
    } catch (error) {
      console.error("Error starting session:", error);
      res.status(500).json({ error: "Failed to start session" });
    }
  });

  app.post("/api/sessions/:id/pause", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const session = await storage.updateSession(sessionId, { status: "paused" });
      broadcastToSession(sessionId, { type: "session_state", status: "paused" });
      res.json(session);
    } catch (error) {
      console.error("Error pausing session:", error);
      res.status(500).json({ error: "Failed to pause session" });
    }
  });

  app.post("/api/sessions/:id/resume", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const session = await storage.updateSession(sessionId, { status: "live" });
      broadcastToSession(sessionId, { type: "session_state", status: "live" });
      res.json(session);
    } catch (error) {
      console.error("Error resuming session:", error);
      res.status(500).json({ error: "Failed to resume session" });
    }
  });

  app.post("/api/sessions/:id/end", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const session = await storage.updateSession(sessionId, {
        status: "ended",
        endedAt: new Date(),
      });
      broadcastToSession(sessionId, { type: "session_state", status: "ended" });
      res.json(session);
    } catch (error) {
      console.error("Error ending session:", error);
      res.status(500).json({ error: "Failed to end session" });
    }
  });

  // ==================== INVITE ROUTES ====================

  // Get session invites
  app.get("/api/sessions/:id/invites", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const invites = await storage.getSessionInvites(sessionId);
      res.json(invites);
    } catch (error) {
      console.error("Error getting invites:", error);
      res.status(500).json({ error: "Failed to get invites" });
    }
  });

  // Bulk add invites from CSV
  app.post("/api/sessions/:id/invites/bulk", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error, session } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const { emails } = req.body;

      if (!Array.isArray(emails) || emails.length === 0) {
        return res.status(400).json({ error: "No emails provided" });
      }

      // Validate and clean emails
      const validEmails = emails
        .map((e: string) => e.trim().toLowerCase())
        .filter((e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

      if (validEmails.length === 0) {
        return res.status(400).json({ error: "No valid email addresses found" });
      }

      // Get existing invites to avoid duplicates
      const existingInvites = await storage.getSessionInvites(sessionId);
      const existingEmails = new Set(existingInvites.map(i => i.email.toLowerCase()));
      const newEmails = validEmails.filter((e: string) => !existingEmails.has(e));

      if (newEmails.length === 0) {
        return res.json({
          added: 0,
          duplicates: validEmails.length,
          message: "All emails are already invited"
        });
      }

      const invites = await storage.createBulkSessionInvites(sessionId, newEmails);

      // Send emails in background to avoid blocking response
      const protocol = req.protocol;
      const host = req.get('host');
      const origin = `${protocol}://${host}`;

      const sessionName = session.name;
      const hostName = (await storage.getHostProfile(session.hostId))?.name || "The Host";
      const inviteLink = `${origin}/session/${session.id}`; // Direct link might need auth handling, but room code works

      // We fire and forget efficiently
      Promise.allSettled(newEmails.map(email =>
        sendInvitationEmail({
          to: email,
          sessionName: sessionName,
          hostName: hostName,
          roomCode: session.roomCode,
          link: inviteLink
        })
      )).then(results => {
        const successCount = results.filter(r => r.status === 'fulfilled' && r.value).length;
        console.log(`Sent ${successCount}/${newEmails.length} invitation emails`);
      });

      res.json({
        added: invites.length,
        duplicates: validEmails.length - newEmails.length,
        roomCode: session?.roomCode,
        invites
      });
    } catch (error) {
      console.error("Error adding bulk invites:", error);
      res.status(500).json({ error: "Failed to add invites" });
    }
  });

  // Delete an invite
  app.delete("/api/sessions/:id/invites/:inviteId", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const inviteId = parseInt(req.params.inviteId);
      await storage.deleteSessionInvite(inviteId);

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting invite:", error);
      res.status(500).json({ error: "Failed to delete invite" });
    }
  });

  // ==================== POLL ROUTES ====================

  // Generate AI poll from transcription (with ownership check)
  app.post("/api/sessions/:id/generate-poll", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error, session } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const { transcription } = req.body;

      if (!transcription || transcription.trim().length < 20) {
        return res.status(400).json({ error: "Need more transcription content to generate a poll" });
      }

      try {
        // Generate poll using OpenAI
        const pollData = await generatePollWithAI(transcription);

        // Validate poll data
        if (!pollData.question || pollData.options.length < 2) {
          throw new Error("Invalid poll generated");
        }

        // Deactivate previous polls
        const existingPolls = await storage.getPollsBySession(sessionId);
        for (const poll of existingPolls) {
          if (poll.isActive) {
            await storage.updatePoll(poll.id, { isActive: false });
          }
        }

        // Create the poll
        const poll = await storage.createPoll({
          sessionId,
          question: pollData.question.trim(),
          options: pollData.options.slice(0, 4),
          correctAnswer: pollData.correctAnswer,
          isActive: true,
        });

        broadcastToSession(sessionId, { type: "new_poll", poll });
        res.status(201).json(poll);

      } catch (aiError: any) {
        console.error("AI poll generation error:", aiError);
        return res.status(500).json({
          error: "Failed to generate poll",
          message: "AI could not generate a poll. Try again or create one manually."
        });
      }

    } catch (error) {
      console.error("Error in generate-poll:", error);
      res.status(500).json({ error: "Failed to generate poll" });
    }
  });

  // Create poll (with ownership check)
  app.post("/api/sessions/:id/polls", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const { question, options, correctAnswer } = req.body;

      // Deactivate previous polls
      const existingPolls = await storage.getPollsBySession(sessionId);
      for (const poll of existingPolls) {
        if (poll.isActive) {
          await storage.updatePoll(poll.id, { isActive: false });
        }
      }

      const poll = await storage.createPoll({
        sessionId,
        question,
        options,
        correctAnswer: correctAnswer !== undefined ? correctAnswer : null,
        isActive: true,
      });

      broadcastToSession(sessionId, { type: "new_poll", poll });
      res.status(201).json(poll);
    } catch (error) {
      console.error("Error creating poll:", error);
      res.status(500).json({ error: "Failed to create poll" });
    }
  });

  // Submit poll response (authenticated - must be participant)
  app.post("/api/polls/:id/respond", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const pollId = parseInt(req.params.id);
      const { selectedOption } = req.body;

      // Get student profile - must exist
      const studentProfile = await getStudentProfile(userId);
      if (!studentProfile) {
        return res.status(403).json({ error: "onboarding_required" });
      }

      const poll = await storage.getPoll(pollId);
      if (!poll) {
        return res.status(404).json({ error: "Poll not found" });
      }

      // Check if student is a participant in this session
      const session = await storage.getSession(poll.sessionId);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Verify student is a participant
      const participant = await storage.getSessionParticipant(poll.sessionId, studentProfile.id);
      if (!participant) {
        return res.status(403).json({ error: "You must join this session first" });
      }

      // Check if already responded
      const existing = await storage.getPollResponse(pollId, studentProfile.id);
      if (existing) {
        return res.status(400).json({ error: "Already responded" });
      }

      const isCorrect = poll.correctAnswer !== null ? selectedOption === poll.correctAnswer : null;

      const response = await storage.createPollResponse({
        pollId,
        studentId: studentProfile.id,
        selectedOption,
        isCorrect,
      });

      broadcastToSession(poll.sessionId, { type: "poll_response", pollId });
      res.status(201).json(response);
    } catch (error) {
      console.error("Error submitting response:", error);
      res.status(500).json({ error: "Failed to submit response" });
    }
  });

  // Get poll results (with ownership check)
  app.get("/api/sessions/:id/results", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(403).json({ error });
      }

      const sessionPolls = await storage.getPollsBySession(sessionId);

      const results = await Promise.all(
        sessionPolls.map(async (poll) => {
          const responses = await storage.getPollResponsesByPoll(poll.id);
          const totalResponses = responses.length;

          const optionCounts = (poll.options as string[]).map((_, i) => {
            const count = responses.filter((r) => r.selectedOption === i).length;
            return {
              option: i,
              count,
              percentage: totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0,
            };
          });

          return {
            pollId: poll.id,
            question: poll.question,
            options: poll.options,
            correctAnswer: poll.correctAnswer,
            responses: optionCounts,
          };
        })
      );

      res.json(results);
    } catch (error) {
      console.error("Error fetching results:", error);
      res.status(500).json({ error: "Failed to fetch results" });
    }
  });

  // Get session analytics (with ownership check)
  app.get("/api/sessions/:id/analytics", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);

      const { error, session } = await verifySessionOwnership(userId, sessionId);
      if (error) {
        return res.status(error === "Session not found" ? 404 : 403).json({ error });
      }

      const host = await storage.getHostProfile(session.hostId);
      const sessionPolls = await storage.getPollsBySession(sessionId);
      const participants = await storage.getSessionParticipants(sessionId);

      // Calculate duration in minutes
      const duration = session.startedAt && session.endedAt
        ? Math.round((new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()) / 60000)
        : 0;

      // Get all poll results
      let totalResponses = 0;
      let totalCorrect = 0;
      const pollResults = await Promise.all(
        sessionPolls.map(async (poll) => {
          const responses = await storage.getPollResponsesByPoll(poll.id);
          const correctCount = responses.filter((r) => r.isCorrect).length;
          totalResponses += responses.length;
          totalCorrect += correctCount;

          const optionCounts = (poll.options as string[]).map((_, i) => {
            const count = responses.filter((r) => r.selectedOption === i).length;
            return {
              option: i,
              count,
              percentage: responses.length > 0 ? Math.round((count / responses.length) * 100) : 0,
            };
          });

          return {
            id: poll.id,
            question: poll.question,
            options: poll.options,
            correctAnswer: poll.correctAnswer,
            responses: optionCounts,
            totalResponses: responses.length,
            accuracyRate: poll.correctAnswer !== null && responses.length > 0
              ? Math.round((correctCount / responses.length) * 100)
              : 0,
          };
        })
      );

      res.json({
        session: {
          id: session.id,
          name: session.name,
          roomCode: session.roomCode,
          status: session.status,
          startedAt: session.startedAt,
          endedAt: session.endedAt,
          duration,
          hostName: host?.name || "Unknown",
        },
        stats: {
          totalParticipants: participants.length,
          totalPolls: sessionPolls.length,
          totalResponses,
          averageAccuracy: totalResponses > 0 ? Math.round((totalCorrect / totalResponses) * 100) : 0,
          engagementRate: participants.length > 0 && sessionPolls.length > 0
            ? Math.round((totalResponses / (participants.length * sessionPolls.length)) * 100)
            : 0,
        },
        polls: pollResults,
        participants: [], // Would include participant details
        timeline: [], // Would include engagement over time data
      });
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  // ==================== STUDENT ROUTES ====================

  // Helper to get existing student profile (no auto-creation - must onboard first)
  async function getStudentProfile(userId: string): Promise<any | null> {
    return await storage.getStudentProfileByUserId(userId);
  }

  // Get student profile (returns 404 if not found - for auth checking)
  app.get("/api/student/profile", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getStudentProfileByUserId(userId);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      res.json(profile);
    } catch (error) {
      console.error("Error fetching student profile:", error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  // Student onboarding
  app.post("/api/student/onboard", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const { organisationEmail, rollNumber } = req.body;

      // Validate required fields
      if (!organisationEmail || typeof organisationEmail !== "string") {
        return res.status(400).json({ error: "Organisation email is required" });
      }

      const emailParts = organisationEmail.split("@");
      if (emailParts.length !== 2 || !emailParts[1] || emailParts[1].length < 3) {
        return res.status(400).json({ error: "Invalid email format" });
      }

      // Check if already has a profile
      const existing = await storage.getStudentProfileByUserId(userId);
      if (existing) {
        return res.status(400).json({ error: "Already onboarded" });
      }

      // Find or create organisation by email domain
      const emailDomain = emailParts[1];
      let organisation = await storage.getOrganisationByDomain(emailDomain);
      if (!organisation) {
        const orgName = emailDomain.split(".")[0];
        organisation = await storage.createOrganisation({
          name: orgName.charAt(0).toUpperCase() + orgName.slice(1),
          domain: emailDomain,
          type: "educational",
        });
      }

      // Create student profile
      const profile = await storage.createStudentProfile({
        userId,
        organisationId: organisation.id,
        rollNumber: rollNumber || null,
      });

      res.status(201).json(profile);
    } catch (error) {
      console.error("Error in student onboarding:", error);
      res.status(500).json({ error: "Failed to complete onboarding" });
    }
  });

  // Get student sessions
  app.get("/api/student/sessions", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await getStudentProfile(userId);
      if (!profile) {
        return res.json([]);
      }
      const studentSessions = await storage.getSessionsByStudent(profile.id);
      res.json(studentSessions);
    } catch (error) {
      console.error("Error fetching student sessions:", error);
      res.status(500).json({ error: "Failed to fetch sessions" });
    }
  });

  // Get student stats
  app.get("/api/student/stats", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await getStudentProfile(userId);
      if (!profile) {
        return res.json({ totalSessions: 0, totalResponses: 0, accuracy: 0, rank: null });
      }

      const stats = await storage.getStudentStats(profile.id);

      const accuracy = stats.totalResponses > 0
        ? Math.round((stats.correctAnswers / stats.totalResponses) * 100)
        : 0;

      res.json({
        totalSessions: stats.totalSessions,
        totalResponses: stats.totalResponses,
        accuracy,
        rank: null, // Rank is complex to calc globaly, keep null for now
      });
    } catch (error) {
      console.error("Error fetching student stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Student session stats
  app.get("/api/sessions/:id/student-stats", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);
      const profile = await getStudentProfile(userId);
      if (!profile) {
        return res.status(403).json({ error: "onboarding_required" });
      }

      // Add participant to session if not already
      await storage.addParticipant({
        sessionId,
        studentId: profile.id,
      });

      // Get session polls and responses
      const sessionPolls = await storage.getPollsBySession(sessionId);
      let correctAnswers = 0;
      let totalAnswered = 0;

      for (const poll of sessionPolls) {
        const response = await storage.getPollResponse(poll.id, profile.id);
        if (response) {
          totalAnswered++;
          if (response.isCorrect) correctAnswers++;
        }
      }

      res.json({
        correctAnswers,
        totalAnswered,
        accuracy: totalAnswered > 0 ? Math.round((correctAnswers / totalAnswered) * 100) : 0,
        rank: 1, // Would calculate based on all participants
        totalParticipants: await storage.getParticipantCount(sessionId),
      });
    } catch (error) {
      console.error("Error fetching student session stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // Student session results (for session summary view)
  app.get("/api/student/sessions/:id/results", isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const sessionId = parseInt(req.params.id);
      const profile = await getStudentProfile(userId);

      if (!profile) {
        return res.status(403).json({ error: "onboarding_required" });
      }

      // Get session with polls
      const session = await storage.getSession(sessionId);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Verify student participated in this session
      const participant = await storage.getSessionParticipant(sessionId, profile.id);
      if (!participant) {
        return res.status(403).json({ error: "You did not participate in this session" });
      }

      const polls = await storage.getPollsBySession(sessionId);
      const participantCount = await storage.getParticipantCount(sessionId);

      // Get student's responses
      const responses: { pollId: number; selectedOption: number; isCorrect: boolean | null; createdAt: string }[] = [];
      let answered = 0;
      let correct = 0;

      for (const poll of polls) {
        const response = await storage.getPollResponse(poll.id, profile.id);
        if (response) {
          answered++;
          const isCorrect = poll.correctAnswer !== null ? response.selectedOption === poll.correctAnswer : null;
          if (isCorrect) correct++;
          responses.push({
            pollId: poll.id,
            selectedOption: response.selectedOption,
            isCorrect,
            createdAt: response.answeredAt?.toISOString() || new Date().toISOString(),
          });
        }
      }

      res.json({
        session: {
          ...session,
          polls,
          participantCount,
        },
        responses,
        summary: {
          totalPolls: polls.length,
          answered,
          correct,
          accuracy: answered > 0 ? Math.round((correct / answered) * 100) : 0,
        },
      });
    } catch (error) {
      console.error("Error fetching student session results:", error);
      res.status(500).json({ error: "Failed to fetch session results" });
    }
  });

  // AI Poll Generation endpoint (using OpenAI via Replit AI Integrations)
  app.post("/api/ai/generate-poll", isAuthenticated, async (req: any, res: Response) => {
    try {
      const { transcription } = req.body;

      if (!transcription || transcription.trim().length < 10) {
        return res.status(400).json({ error: "Please provide more transcription text to generate a poll" });
      }

      const pollData = await generatePollWithAI(transcription);

      res.json({
        question: pollData.question,
        options: pollData.options,
        correctAnswer: pollData.correctAnswer ?? 0,
      });
    } catch (error) {
      console.error("Error generating poll:", error);
      res.status(500).json({
        error: "Failed to generate poll. Please try again.",
        details: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  return httpServer;
}
