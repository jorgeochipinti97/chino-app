import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LESSON_MATERIALS } from "@/data/lessons";
import { PracticeSession } from "@/components/PracticeSession";

export function generateStaticParams() {
  return LESSON_MATERIALS.map((lesson) => ({
    numero: String(lesson.lesson_number).padStart(2, "0"),
  }));
}

const findLesson = (numero: string) => {
  const parsed = Number(numero);
  if (!Number.isInteger(parsed)) return undefined;
  return LESSON_MATERIALS.find((lesson) => lesson.lesson_number === parsed);
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ numero: string }>;
}): Promise<Metadata> {
  const { numero } = await params;
  const lesson = findLesson(numero);
  return { title: lesson ? `Practicar clase ${lesson.lesson_number} — Chino App` : "Clase no encontrada — Chino App" };
}

export default async function PracticarPage({ params }: { params: Promise<{ numero: string }> }) {
  const { numero } = await params;
  const lesson = findLesson(numero);
  if (!lesson) notFound();
  return <PracticeSession lessonNumber={lesson.lesson_number} />;
}
