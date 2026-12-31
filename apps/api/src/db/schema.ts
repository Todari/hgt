import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  real,
  timestamp,
  date,
  primaryKey,
  unique,
  index,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/**
 * Relational translation of the legacy Mongo document model
 * (`legacy/hgt-server/models`).
 *
 * Mongo array fields (hobbies / keywords / target / ex_partner) become
 * many-to-many join tables; single ObjectID references (height / smoke /
 * religion / mbti / partner) become foreign-key columns.
 */

/* ----------------------------- properties ----------------------------- */
// Lookup table of selectable option values (age, smoke, mbti, height, ...).
export const properties = pgTable(
  "properties",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").notNull(),
    value: text("value").notNull(),
  },
  (t) => ({
    typeValueUnique: unique("properties_type_value_unique").on(t.type, t.value),
  }),
);

/* -------------------------------- users ------------------------------- */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    // Auth — session token rotated on each sign-in, sent via Authorization
    // header. Null = logged out (no valid session).
    session: text("session"),

    // Basics (required)
    name: text("name").notNull(),
    studentId: text("student_id").notNull().unique(),
    major: text("major").notNull(),
    gender: boolean("gender").notNull(), // true = 남 (verified from portal)
    army: boolean("army"), // true = 군필, null = 미입력 (not provided by the portal)
    age: integer("age").notNull(),
    // Null on pre-verification rows. The portal birth date is never stored.
    ageVerifiedAt: timestamp("age_verified_at", { withTimezone: true }),
    academicStatus: text("academic_status"), // 재학 / 휴학 / 졸업 ... (학적 gating)

    // Optional profile
    description: text("description"),
    explore: boolean("explore").notNull().default(false),

    // Single-value property references
    heightId: uuid("height_id").references(() => properties.id),
    smokeId: uuid("smoke_id").references(() => properties.id),
    religionId: uuid("religion_id").references(() => properties.id),
    mbtiId: uuid("mbti_id").references(() => properties.id),

    // Matching preferences
    canCc: boolean("can_cc").notNull().default(false), // allow same-major matches
    targetMinAge: integer("target_min_age"),
    targetMaxAge: integer("target_max_age"),

    // Result of matching
    partnerId: uuid("partner_id").references((): AnyPgColumn => users.id),

    // Consent — 포털 인증 전 개인정보 수집·이용에 처음 동의한 시각.
    // Null on accounts created before sign-in asked for it.
    privacyAgreedAt: timestamp("privacy_agreed_at", { withTimezone: true }),
    // Consent — 이용약관 / 개인정보처리방침 동의 시각 (null = 미동의)
    termsAgreedAt: timestamp("terms_agreed_at", { withTimezone: true }),
    // 민감정보(종교) 수집·이용 별도 동의 시각 — 개인정보보호법 제23조 (null = 미동의).
    // religionId는 이 동의 없이는 저장되지 않는다 (PUT /me/profile에서 강제).
    sensitiveConsentAt: timestamp("sensitive_consent_at", { withTimezone: true }),

    // Ops — refreshed by sessionAuth at most every 15 min (fire-and-forget).
    lastActiveAt: timestamp("last_active_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    // sessionAuth resolves a bearer token on every request — keep it indexed.
    sessionIdx: index("users_session_idx").on(t.session),
  }),
);

/* --------------------------- banned students -------------------------- */
// Ban list keyed by 학번 — survives account deletion, blocks re-signup. Kept
// until an operator lifts the restriction (DELETE /admin/bans/:studentId).
export const bannedStudents = pgTable("banned_students", {
  studentId: text("student_id").primaryKey(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ----------------------- many-to-many: properties --------------------- */
export const userHobbies = pgTable(
  "user_hobbies",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.userId, t.propertyId] }) }),
);

export const userKeywords = pgTable(
  "user_keywords",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.userId, t.propertyId] }) }),
);

/* ------------------------- many-to-many: users ------------------------ */
// Desired match targets.
export const userTargets = pgTable(
  "user_targets",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetUserId: uuid("target_user_id")
      .notNull()
      .references((): AnyPgColumn => users.id, { onDelete: "cascade" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.userId, t.targetUserId] }) }),
);

// Excluded partners.
export const userExPartners = pgTable(
  "user_ex_partners",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    exPartnerUserId: uuid("ex_partner_user_id")
      .notNull()
      .references((): AnyPgColumn => users.id, { onDelete: "cascade" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.userId, t.exPartnerUserId] }) }),
);

/* =====================================================================
 * Keyword-based matching (current product design)
 * ===================================================================== */

/** Curated keyword catalog. `category` enables partial-credit scoring. */
export const keywords = pgTable("keywords", {
  id: uuid("id").primaryKey().defaultRandom(),
  value: text("value").notNull().unique(),
  category: text("category").notNull(), // 성격 / 취미 / 관심사 / 라이프스타일 / 가치관
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Keywords describing the user themselves. */
export const userSelfKeywords = pgTable(
  "user_self_keywords",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    keywordId: uuid("keyword_id")
      .notNull()
      .references(() => keywords.id, { onDelete: "cascade" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.userId, t.keywordId] }) }),
);

/** Keywords describing the user's ideal partner. */
export const userIdealKeywords = pgTable(
  "user_ideal_keywords",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    keywordId: uuid("keyword_id")
      .notNull()
      .references(() => keywords.id, { onDelete: "cascade" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.userId, t.keywordId] }) }),
);

/** Weekly matching round. One row per week (keyed by the week's Monday). */
export const matchRounds = pgTable("match_rounds", {
  id: uuid("id").primaryKey().defaultRandom(),
  weekStart: date("week_start").notNull().unique(),
  status: text("status").notNull().default("pending"), // pending / completed
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A 1:1 (남↔여) match produced by a round. */
export const matches = pgTable(
  "matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roundId: uuid("round_id")
      .notNull()
      .references(() => matchRounds.id, { onDelete: "cascade" }),
    maleUserId: uuid("male_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    femaleUserId: uuid("female_user_id")
      .notNull()
      .references((): AnyPgColumn => users.id, { onDelete: "cascade" }),
    score: real("score").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    // each user is matched at most once per round
    roundMaleUnique: unique("matches_round_male_unique").on(t.roundId, t.maleUserId),
    roundFemaleUnique: unique("matches_round_female_unique").on(t.roundId, t.femaleUserId),
  }),
);

/* =====================================================================
 * Chat + push
 * ===================================================================== */

/** One conversation per matched pair (userA = male, userB = female). */
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: uuid("match_id").references(() => matches.id, { onDelete: "set null" }),
    userAId: uuid("user_a_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userBId: uuid("user_b_id")
      .notNull()
      .references((): AnyPgColumn => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ pairUnique: unique("conversations_pair_unique").on(t.userAId, t.userBId) }),
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => ({
    // History pagination filters by conversation + created_at cursor.
    conversationCreatedIdx: index("messages_conversation_id_created_at_idx").on(
      t.conversationId,
      t.createdAt,
    ),
  }),
);

/** FCM registration tokens per user. */
export const deviceTokens = pgTable("device_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  platform: text("platform").notNull(), // ios | android | web
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* =====================================================================
 * Safety: blocks + reports
 * ===================================================================== */

export const blocks = pgTable(
  "blocks",
  {
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references((): AnyPgColumn => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.blockerId, t.blockedId] }) }),
);

// Reports must survive account deletion (ban evidence): user FKs are nullable
// with `set null`, and the reported user's identity is snapshotted at insert.
export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  reporterId: uuid("reporter_id").references(() => users.id, { onDelete: "set null" }),
  reportedId: uuid("reported_id").references((): AnyPgColumn => users.id, {
    onDelete: "set null",
  }),
  // Snapshot of the reported user at report time (kept if the account is deleted).
  reportedStudentId: text("reported_student_id"),
  reportedName: text("reported_name"),
  reason: text("reason").notNull(),
  // Set by an operator. The report is deleted one year later (lib/retention.ts).
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
