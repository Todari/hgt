import type { Metadata } from "next";
import { PublicLegalDocument } from "@/components/legal/LegalDocument";
import { PRIVACY_POLICY } from "@/content/legal";

// Public, unauthenticated URL — store review forms link here.
export const metadata: Metadata = { title: "개인정보처리방침 | HGT" };

export default function PrivacyPage() {
  return <PublicLegalDocument markdown={PRIVACY_POLICY} />;
}
