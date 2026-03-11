import {
  organisations,
  hostProfiles,
  studentProfiles,
  sessions,
  polls,
  pollResponses,
  sessionParticipants,
  sessionInvites,
  type Organisation,
  type InsertOrganisation,
  type HostProfile,
  type InsertHostProfile,
  type StudentProfile,
  type InsertStudentProfile,
  type Session,
  type InsertSession,
  type Poll,
  type InsertPoll,
  type PollResponse,
  type InsertPollResponse,
  type SessionParticipant,
  type InsertSessionParticipant,
  type SessionInvite,
  type InsertSessionInvite,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, inArray } from "drizzle-orm";

export interface IStorage {
  // Organisations
  getOrganisation(id: number): Promise<Organisation | undefined>;
  getOrganisationByDomain(domain: string): Promise<Organisation | undefined>;
  createOrganisation(org: InsertOrganisation): Promise<Organisation>;

  // Host Profiles
  getHostProfile(id: number): Promise<HostProfile | undefined>;
  getHostProfileByUserId(userId: string): Promise<HostProfile | undefined>;
  createHostProfile(profile: InsertHostProfile): Promise<HostProfile>;

  // Student Profiles
  getStudentProfile(id: number): Promise<StudentProfile | undefined>;
  getStudentProfileByUserId(userId: string): Promise<StudentProfile | undefined>;
  createStudentProfile(profile: InsertStudentProfile): Promise<StudentProfile>;

  // Sessions
  getSession(id: number): Promise<Session | undefined>;
  getSessionByRoomCode(roomCode: string): Promise<Session | undefined>;
  getSessionsByHost(hostId: number): Promise<Session[]>;
  getSessionsByStudent(studentId: number): Promise<Session[]>;
  createSession(session: InsertSession): Promise<Session>;
  updateSession(id: number, updates: Partial<Session>): Promise<Session | undefined>;

  // Polls
  getPoll(id: number): Promise<Poll | undefined>;
  getPollsBySession(sessionId: number): Promise<Poll[]>;
  getActivePollBySession(sessionId: number): Promise<Poll | undefined>;
  createPoll(poll: InsertPoll): Promise<Poll>;
  updatePoll(id: number, updates: Partial<Poll>): Promise<Poll | undefined>;

  // Poll Responses
  getPollResponse(pollId: number, studentId: number): Promise<PollResponse | undefined>;
  getPollResponsesByPoll(pollId: number): Promise<PollResponse[]>;
  createPollResponse(response: InsertPollResponse): Promise<PollResponse>;

  // Session Participants
  getSessionParticipant(sessionId: number, studentId: number): Promise<SessionParticipant | undefined>;
  getSessionParticipants(sessionId: number): Promise<SessionParticipant[]>;
  addParticipant(participant: InsertSessionParticipant): Promise<SessionParticipant>;
  removeParticipant(sessionId: number, studentId: number): Promise<void>;
  getParticipantCount(sessionId: number): Promise<number>;

  // Session Invites
  createSessionInvite(invite: InsertSessionInvite): Promise<SessionInvite>;
  getSessionInvites(sessionId: number): Promise<SessionInvite[]>;
  deleteSessionInvite(inviteId: number): Promise<void>;

  // Stats
  getStudentStats(studentId: number): Promise<{ totalSessions: number; totalResponses: number; correctAnswers: number }>;
}

export class DatabaseStorage implements IStorage {
  // Organisations
  async getOrganisation(id: number): Promise<Organisation | undefined> {
    const [org] = await db.select().from(organisations).where(eq(organisations.id, id));
    return org;
  }

  async getOrganisationByDomain(domain: string): Promise<Organisation | undefined> {
    const [org] = await db.select().from(organisations).where(eq(organisations.domain, domain));
    return org;
  }

  async createOrganisation(org: InsertOrganisation): Promise<Organisation> {
    const [created] = await db.insert(organisations).values(org).returning();
    return created;
  }

  // Host Profiles
  async getHostProfile(id: number): Promise<HostProfile | undefined> {
    const [profile] = await db.select().from(hostProfiles).where(eq(hostProfiles.id, id));
    return profile;
  }

  async getHostProfileByUserId(userId: string): Promise<HostProfile | undefined> {
    const [profile] = await db.select().from(hostProfiles).where(eq(hostProfiles.userId, userId));
    return profile;
  }

  async createHostProfile(profile: InsertHostProfile): Promise<HostProfile> {
    const [created] = await db.insert(hostProfiles).values(profile).returning();
    return created;
  }

  // Student Profiles
  async getStudentProfile(id: number): Promise<StudentProfile | undefined> {
    const [profile] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, id));
    return profile;
  }

  async getStudentProfileByUserId(userId: string): Promise<StudentProfile | undefined> {
    const [profile] = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, userId));
    return profile;
  }

  async createStudentProfile(profile: InsertStudentProfile): Promise<StudentProfile> {
    const [created] = await db.insert(studentProfiles).values(profile).returning();
    return created;
  }

  // Sessions
  async getSession(id: number): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions).where(eq(sessions.id, id));
    return session;
  }

  async getSessionByRoomCode(roomCode: string): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions).where(eq(sessions.roomCode, roomCode));
    return session;
  }

  async getSessionsByHost(hostId: number): Promise<Session[]> {
    return db.select().from(sessions).where(eq(sessions.hostId, hostId)).orderBy(desc(sessions.createdAt));
  }

  async getSessionsByStudent(studentId: number): Promise<Session[]> {
    const participations = await db
      .select({ sessionId: sessionParticipants.sessionId })
      .from(sessionParticipants)
      .where(eq(sessionParticipants.studentId, studentId));

    if (participations.length === 0) return [];

    const sessionIds = participations.map((p) => p.sessionId);
    return db
      .select()
      .from(sessions)
      .where(inArray(sessions.id, sessionIds))
      .orderBy(desc(sessions.createdAt));
  }

  async createSession(session: InsertSession): Promise<Session> {
    const [created] = await db.insert(sessions).values(session).returning();
    return created;
  }

  async updateSession(id: number, updates: Partial<Session>): Promise<Session | undefined> {
    const [updated] = await db.update(sessions).set(updates).where(eq(sessions.id, id)).returning();
    return updated;
  }

  // Polls
  async getPoll(id: number): Promise<Poll | undefined> {
    const [poll] = await db.select().from(polls).where(eq(polls.id, id));
    return poll;
  }

  async getPollsBySession(sessionId: number): Promise<Poll[]> {
    return db.select().from(polls).where(eq(polls.sessionId, sessionId)).orderBy(desc(polls.createdAt));
  }

  async getActivePollBySession(sessionId: number): Promise<Poll | undefined> {
    const [poll] = await db
      .select()
      .from(polls)
      .where(and(eq(polls.sessionId, sessionId), eq(polls.isActive, true)))
      .orderBy(desc(polls.createdAt))
      .limit(1);
    return poll;
  }

  async createPoll(poll: InsertPoll): Promise<Poll> {
    const [created] = await db.insert(polls).values(poll).returning();
    return created;
  }

  async updatePoll(id: number, updates: Partial<Poll>): Promise<Poll | undefined> {
    const [updated] = await db.update(polls).set(updates).where(eq(polls.id, id)).returning();
    return updated;
  }

  // Poll Responses
  async getPollResponse(pollId: number, studentId: number): Promise<PollResponse | undefined> {
    const [response] = await db
      .select()
      .from(pollResponses)
      .where(and(eq(pollResponses.pollId, pollId), eq(pollResponses.studentId, studentId)));
    return response;
  }

  async getPollResponsesByPoll(pollId: number): Promise<PollResponse[]> {
    return db.select().from(pollResponses).where(eq(pollResponses.pollId, pollId));
  }

  async createPollResponse(response: InsertPollResponse): Promise<PollResponse> {
    const [created] = await db.insert(pollResponses).values(response).returning();
    return created;
  }

  // Session Participants
  async getSessionParticipant(sessionId: number, studentId: number): Promise<SessionParticipant | undefined> {
    const [participant] = await db
      .select()
      .from(sessionParticipants)
      .where(and(eq(sessionParticipants.sessionId, sessionId), eq(sessionParticipants.studentId, studentId)));
    return participant;
  }

  async getSessionParticipants(sessionId: number): Promise<SessionParticipant[]> {
    return db.select().from(sessionParticipants).where(eq(sessionParticipants.sessionId, sessionId));
  }

  async addParticipant(participant: InsertSessionParticipant): Promise<SessionParticipant> {
    const existing = await this.getSessionParticipant(participant.sessionId, participant.studentId);
    if (existing) return existing;
    const [created] = await db.insert(sessionParticipants).values(participant).returning();
    return created;
  }

  async removeParticipant(sessionId: number, studentId: number): Promise<void> {
    await db
      .update(sessionParticipants)
      .set({ leftAt: new Date() })
      .where(and(eq(sessionParticipants.sessionId, sessionId), eq(sessionParticipants.studentId, studentId)));
  }

  async getParticipantCount(sessionId: number): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(sessionParticipants)
      .where(and(eq(sessionParticipants.sessionId, sessionId), sql`${sessionParticipants.leftAt} IS NULL`));
    return Number(result[0]?.count) || 0;
  }

  // Session Invites
  async createSessionInvite(invite: InsertSessionInvite): Promise<SessionInvite> {
    const [created] = await db.insert(sessionInvites).values(invite).returning();
    return created;
  }

  async createBulkSessionInvites(sessionId: number, emails: string[]): Promise<SessionInvite[]> {
    if (emails.length === 0) return [];
    const invites = emails.map(email => ({ sessionId, email }));
    const created = await db.insert(sessionInvites).values(invites).returning();
    return created;
  }

  async getSessionInvites(sessionId: number): Promise<SessionInvite[]> {
    return db.select().from(sessionInvites).where(eq(sessionInvites.sessionId, sessionId));
  }

  async deleteSessionInvite(inviteId: number): Promise<void> {
    await db.delete(sessionInvites).where(eq(sessionInvites.id, inviteId));
  }

  // Stats
  async getStudentStats(studentId: number): Promise<{ totalSessions: number; totalResponses: number; correctAnswers: number }> {
    console.log(`[Stats] Calculating for studentId: ${studentId}`);

    // Total sessions joined
    const sessionsJoined = await this.getSessionsByStudent(studentId);
    console.log(`[Stats] Sessions joined: ${sessionsJoined.length}`);

    // Total polls answered and correct answers verification
    // We join pollResponses with polls to compare selectedOption with correctAnswer
    const responses = await db
      .select({
        selectedOption: pollResponses.selectedOption,
        correctAnswer: polls.correctAnswer
      })
      .from(pollResponses)
      .innerJoin(polls, eq(pollResponses.pollId, polls.id))
      .where(eq(pollResponses.studentId, studentId));

    console.log(`[Stats] Responses found: ${responses.length}`);

    const totalResponses = responses.length;
    let correctAnswers = 0;

    responses.forEach(r => {
      if (r.correctAnswer !== null && r.selectedOption === r.correctAnswer) {
        correctAnswers++;
      }
    });

    return {
      totalSessions: sessionsJoined.length,
      totalResponses,
      correctAnswers
    };
  }
}

export const storage = new DatabaseStorage();
