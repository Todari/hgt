import { MIN_MEMBER_AGE } from "@hgt-client/contract";
import { and, gte, isNotNull, sql } from "drizzle-orm";
import { users } from "./schema";

// Legacy ages were computed from birth year only. Require a new portal check.
export const verifiedAdult = sql<boolean>`${and(isNotNull(users.ageVerifiedAt), gte(users.age, MIN_MEMBER_AGE))}`;
