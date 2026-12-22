import type { Metadata } from "next";
import { PublicLegalDocument } from "@/components/legal/LegalDocument";
import { TERMS_OF_SERVICE } from "@/content/legal";

// Public, unauthenticated URL — store review forms link here.
export const metadata: Metadata = { title: "이용약관 | HGT" };

export default function TermsPage() {
  return <PublicLegalDocument markdown={TERMS_OF_SERVICE} />;
}
