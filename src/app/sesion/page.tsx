import type { Metadata } from "next";
import { PracticeSession } from "@/components/PracticeSession";

export const metadata: Metadata = {
  title: "Practicar — Chino App",
  description: "Sesión corta con todo lo visto en el curso, mezclado.",
};

export default function Page() {
  return <PracticeSession />;
}
