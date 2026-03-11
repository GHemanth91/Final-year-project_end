import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, serial, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth models
export * from "./models/auth";
export * from "./models/chat";

// Organisation types
export type HostCategory = "educator" | "tutor" | "trainer";

// Organisations table
export const organisations = pgTable("organisations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  domain: text("domain").unique(),
  type: text("type").notNull(), // educational, coaching, corporate
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Host profiles (linked to users)
export const hostProfiles = pgTable("host_profiles", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  organisationId: integer("organisation_id").references(() => organisations.id),
  category: text("category").notNull(), // educator, tutor, trainer
  name: text("name").notNull(),
  subject: text("subject"), // For educators
  department: text("department"), // For educators
  domain: text("domain"), // For tutors/trainers
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Student profiles (linked to users)
export const studentProfiles = pgTable("student_profiles", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  organisationId: integer("organisation_id").references(() => organisations.id),
  rollNumber: text("roll_number"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Sessions
export const sessions = pgTable("poll_sessions", {
  id: serial("id").primaryKey(),
  hostId: integer("host_id").references(() => hostProfiles.id).notNull(),
  organisationId: integer("organisation_id").references(() => organisations.id),
  name: text("name").notNull(),
  roomCode: varchar("room_code", { length: 8 }).unique().notNull(),
  pollMode: text("poll_mode").notNull().default("ai"), // ai, manual, hybrid
  status: text("status").notNull().default("waiting"), // waiting, live, paused, ended
  transcription: text("transcription").default(""),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  startedAt: timestamp("started_at"),
  endedAt: timestamp("ended_at"),
});

// Polls
export const polls = pgTable("polls", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").references(() => sessions.id).notNull(),
  question: text("question").notNull(),
  options: jsonb("options").notNull().$type<string[]>(),
  correctAnswer: integer("correct_answer"), // Index of correct option
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Poll responses
export const pollResponses = pgTable("poll_responses", {
  id: serial("id").primaryKey(),
  pollId: integer("poll_id").references(() => polls.id).notNull(),
  studentId: integer("student_id").references(() => studentProfiles.id).notNull(),
  selectedOption: integer("selected_option").notNull(),
  isCorrect: boolean("is_correct"),
  answeredAt: timestamp("answered_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Session participants (students who joined)
export const sessionParticipants = pgTable("session_participants", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").references(() => sessions.id).notNull(),
  studentId: integer("student_id").references(() => studentProfiles.id).notNull(),
  joinedAt: timestamp("joined_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  leftAt: timestamp("left_at"),
});

// Session invites
export const sessionInvites = pgTable("session_invites", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").references(() => sessions.id).notNull(),
  email: text("email").notNull(),
  sent: boolean("sent").default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// Relations
export const organisationsRelations = relations(organisations, ({ many }) => ({
  hostProfiles: many(hostProfiles),
  studentProfiles: many(studentProfiles),
  sessions: many(sessions),
}));

export const hostProfilesRelations = relations(hostProfiles, ({ one, many }) => ({
  organisation: one(organisations, {
    fields: [hostProfiles.organisationId],
    references: [organisations.id],
  }),
  sessions: many(sessions),
}));

export const studentProfilesRelations = relations(studentProfiles, ({ one, many }) => ({
  organisation: one(organisations, {
    fields: [studentProfiles.organisationId],
    references: [organisations.id],
  }),
  pollResponses: many(pollResponses),
  sessionParticipants: many(sessionParticipants),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  host: one(hostProfiles, {
    fields: [sessions.hostId],
    references: [hostProfiles.id],
  }),
  organisation: one(organisations, {
    fields: [sessions.organisationId],
    references: [organisations.id],
  }),
  polls: many(polls),
  participants: many(sessionParticipants),
  invites: many(sessionInvites),
}));

export const pollsRelations = relations(polls, ({ one, many }) => ({
  session: one(sessions, {
    fields: [polls.sessionId],
    references: [sessions.id],
  }),
  responses: many(pollResponses),
}));

export const pollResponsesRelations = relations(pollResponses, ({ one }) => ({
  poll: one(polls, {
    fields: [pollResponses.pollId],
    references: [polls.id],
  }),
  student: one(studentProfiles, {
    fields: [pollResponses.studentId],
    references: [studentProfiles.id],
  }),
}));

export const sessionParticipantsRelations = relations(sessionParticipants, ({ one }) => ({
  session: one(sessions, {
    fields: [sessionParticipants.sessionId],
    references: [sessions.id],
  }),
  student: one(studentProfiles, {
    fields: [sessionParticipants.studentId],
    references: [studentProfiles.id],
  }),
}));

export const sessionInvitesRelations = relations(sessionInvites, ({ one }) => ({
  session: one(sessions, {
    fields: [sessionInvites.sessionId],
    references: [sessions.id],
  }),
}));

// Insert schemas
export const insertOrganisationSchema = createInsertSchema(organisations).omit({
  id: true,
  createdAt: true,
});

export const insertHostProfileSchema = createInsertSchema(hostProfiles).omit({
  id: true,
  createdAt: true,
});

export const insertStudentProfileSchema = createInsertSchema(studentProfiles).omit({
  id: true,
  createdAt: true,
});

export const insertSessionSchema = createInsertSchema(sessions).omit({
  id: true,
  createdAt: true,
  startedAt: true,
  endedAt: true,
});

export const insertPollSchema = createInsertSchema(polls).omit({
  id: true,
  createdAt: true,
});

export const insertPollResponseSchema = createInsertSchema(pollResponses).omit({
  id: true,
  answeredAt: true,
});

export const insertSessionParticipantSchema = createInsertSchema(sessionParticipants).omit({
  id: true,
  joinedAt: true,
  leftAt: true,
});

export const insertSessionInviteSchema = createInsertSchema(sessionInvites).omit({
  id: true,
  createdAt: true,
});

// Types
export type Organisation = typeof organisations.$inferSelect;
export type InsertOrganisation = z.infer<typeof insertOrganisationSchema>;

export type HostProfile = typeof hostProfiles.$inferSelect;
export type InsertHostProfile = z.infer<typeof insertHostProfileSchema>;

export type StudentProfile = typeof studentProfiles.$inferSelect;
export type InsertStudentProfile = z.infer<typeof insertStudentProfileSchema>;

export type Session = typeof sessions.$inferSelect;
export type InsertSession = z.infer<typeof insertSessionSchema>;

export type Poll = typeof polls.$inferSelect;
export type InsertPoll = z.infer<typeof insertPollSchema>;

export type PollResponse = typeof pollResponses.$inferSelect;
export type InsertPollResponse = z.infer<typeof insertPollResponseSchema>;

export type SessionParticipant = typeof sessionParticipants.$inferSelect;
export type InsertSessionParticipant = z.infer<typeof insertSessionParticipantSchema>;

export type SessionInvite = typeof sessionInvites.$inferSelect;
export type InsertSessionInvite = z.infer<typeof insertSessionInviteSchema>;
