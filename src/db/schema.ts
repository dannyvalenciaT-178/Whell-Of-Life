import {
  bigint,
  boolean,
  date,
  integer,
  numeric,
  pgSchema,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const identity = pgSchema("identity");
export const app = pgSchema("app");

const moment = (name: string) => timestamp(name, { withTimezone: true, precision: 3 });

export const user = identity.table("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("first_names").notNull(),
  paternalSurname: text("paternal_surname"),
  maternalSurname: text("maternal_surname"),
  nationalId: text("national_id").unique(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  privacyVersion: text("privacy_version"),
  privacyAcceptedAt: moment("privacy_accepted_at"),
  createdAt: moment("created_at").notNull().defaultNow(),
  updatedAt: moment("updated_at").notNull().defaultNow(),
});

export const session = identity.table("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: moment("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: moment("created_at").notNull().defaultNow(),
  updatedAt: moment("updated_at").notNull().defaultNow(),
});

export const account = identity.table("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  password: text("password"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: moment("access_token_expires_at"),
  refreshTokenExpiresAt: moment("refresh_token_expires_at"),
  scope: text("scope"),
  createdAt: moment("created_at").notNull().defaultNow(),
  updatedAt: moment("updated_at").notNull().defaultNow(),
});

export const verification = identity.table("verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: moment("expires_at").notNull(),
  createdAt: moment("created_at").notNull().defaultNow(),
  updatedAt: moment("updated_at").notNull().defaultNow(),
});

export const rateLimit = identity.table("rate_limits", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const ROLES = ["member", "coach"] as const;
export const STATUSES = ["pending", "active", "rejected", "suspended"] as const;

export type Role = (typeof ROLES)[number];
export type Status = (typeof STATUSES)[number];

export const profiles = app.table("profiles", {
  id: uuid("id").primaryKey(),
  timezone: text("timezone").notNull(),
  role: text("role", { enum: ROLES }).notNull(),
  isAdmin: boolean("is_admin").notNull(),
  status: text("status", { enum: STATUSES }).notNull(),
  invitationId: uuid("invitation_id"),
  approvedBy: uuid("approved_by"),
  approvedAt: moment("approved_at"),
  createdAt: moment("created_at").notNull(),
});

export const invitations = app.table("invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdBy: uuid("created_by"),
  teamId: uuid("team_id"),
  email: text("email"),
  tokenHash: text("token_hash").notNull(),
  maxUses: integer("max_uses").notNull().default(1),
  usedCount: integer("used_count").notNull().default(0),
  expiresAt: moment("expires_at").notNull(),
  revokedAt: moment("revoked_at"),
  createdAt: moment("created_at").notNull().defaultNow(),
});

export const teams = app.table("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdBy: uuid("created_by"),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: moment("created_at").notNull().defaultNow(),
  archivedAt: moment("archived_at"),
});

export const teamMembers = app.table(
  "team_members",
  {
    teamId: uuid("team_id").notNull(),
    userId: uuid("user_id").notNull(),
    role: text("role", { enum: ROLES }).notNull().default("member"),
    joinedAt: moment("joined_at").notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.teamId, table.userId] })],
);

export const VISIBILITIES = ["private", "team"] as const;

export type Visibility = (typeof VISIBILITIES)[number];

export const areas = app.table("areas", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  position: smallint("position").notNull(),
});

export const wheels = app.table("wheels", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  title: text("title"),
  status: text("status", { enum: ["draft", "saved"] }).notNull().default("draft"),
  visibility: text("visibility", { enum: VISIBILITIES }).notNull().default("private"),
  reflection: text("reflection"),
  takenAt: moment("taken_at"),
  clientUpdatedAt: moment("client_updated_at").notNull().defaultNow(),
  createdAt: moment("created_at").notNull().defaultNow(),
});

export const wheelScores = app.table(
  "wheel_scores",
  {
    wheelId: uuid("wheel_id").notNull(),
    areaId: text("area_id").notNull(),
    current: smallint("current_score"),
    desired: smallint("desired_score"),
    goal: smallint("goal_score"),
    note: text("note"),
  },
  (table) => [primaryKey({ columns: [table.wheelId, table.areaId] })],
);

export const TRACKING_MODES = ["sum", "latest"] as const;
export const CADENCES = ["daily", "weekly", "monthly", "once"] as const;
export const ACTIVITY_STATUSES = ["pending", "doing", "done"] as const;

export type TrackingMode = (typeof TRACKING_MODES)[number];
export type Cadence = (typeof CADENCES)[number];
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

const amount = (name: string) => numeric(name, { precision: 12, scale: 2, mode: "number" });

export const areaPlans = app.table("area_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  areaId: text("area_id").notNull(),
  sourceWheelId: uuid("source_wheel_id"),
  vision: text("vision"),
  note: text("note"),
  visibility: text("visibility", { enum: VISIBILITIES }).notNull().default("private"),
  createdAt: moment("created_at").notNull().defaultNow(),
  archivedAt: moment("archived_at"),
});

export const activities = app.table("activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  areaPlanId: uuid("area_plan_id").notNull(),
  position: smallint("position").notNull(),
  title: text("title").notNull(),
  dueDate: date("due_date"),
  status: text("status", { enum: ACTIVITY_STATUSES }).notNull().default("pending"),
  createdAt: moment("created_at").notNull().defaultNow(),
});

export const goals = app.table("goals", {
  id: uuid("id").primaryKey().defaultRandom(),
  activityId: uuid("activity_id").notNull(),
  title: text("title").notNull(),
  unit: text("metric_unit").notNull(),
  mode: text("tracking_mode", { enum: TRACKING_MODES }).notNull(),
  startValue: amount("start_value"),
  targetValue: amount("target_value").notNull(),
  cadence: text("cadence", { enum: CADENCES }).notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date"),
  createdAt: moment("created_at").notNull().defaultNow(),
});

export const progressLogs = app.table("progress_logs", {
  id: uuid("id").primaryKey(),
  goalId: uuid("goal_id").notNull(),
  value: amount("value").notNull(),
  loggedOn: date("logged_on").notNull(),
  note: text("note"),
  createdAt: moment("created_at").notNull().defaultNow(),
});

export const comments = app.table("comments", {
  id: uuid("id").primaryKey(),
  authorId: uuid("author_id").notNull(),
  wheelId: uuid("wheel_id"),
  areaId: text("area_id"),
  areaPlanId: uuid("area_plan_id"),
  body: text("body").notNull(),
  createdAt: moment("created_at").notNull().defaultNow(),
});

export const goalProgress = app
  .view("goal_progress", {
    goalId: uuid("goal_id").notNull(),
    activityId: uuid("activity_id").notNull(),
    currentValue: amount("current_value").notNull(),
    percent: integer("percent").notNull(),
  })
  .existing();

export const planProgress = app
  .view("plan_progress", {
    areaPlanId: uuid("area_plan_id").notNull(),
    activities: integer("activities").notNull(),
    percent: integer("percent").notNull(),
  })
  .existing();
