import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { LearningExperience } from "@/components/LearningExperience";
import type { Lesson, LessonDetail, Settings } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { useData } from "@/lib/useData";
import { BrailleGlyph, Loading, PageError } from "@/components/LearningPageElements";

export function LessonsPage() {
  const { t } = useLanguage();
  const { data: lessons, error } = useData<Lesson[]>("/lessons");
  return (
    <div className="route-page">
      <div className="page-intro">
        <h1>{t("Follow the letters.")}</h1>
        <p>
          {t(
            "Each path introduces five patterns. Finish one to build confidence for the next.",
          )}
        </p>
      </div>
      {error && <PageError message={error} />}
      {!lessons ? (
        <Loading />
      ) : (
        <section className="path-list" aria-label={t("Learning paths")}>
          {lessons.map((lesson) => (
            <div className="path-row" key={lesson.lesson_id}>
              <div className="path-content">
                <h2>{t(lesson.title)}</h2>
                <span className="path-status">
                  {t(lesson.completed ? "Completed" : "Ready to learn")}
                </span>
                <p>{t(lesson.description)}</p>
                <small>
                  {t("{count} letters", { count: lesson.character_count })}
                </small>
              </div>
              <span className="path-index" aria-hidden="true">
                0{lesson.sequence_number}
              </span>
              <Link
                className="path-link"
                to={`/lessons/${lesson.lesson_id}`}
                aria-label={t("Open {title}", { title: t(lesson.title) })}
              >
                {t(lesson.completed ? "Review" : "Open lesson")}{" "}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export function LessonDetailPage() {
  const { t } = useLanguage();
  const { id } = useParams();
  const lessonId = Number(id);
  const { data: lesson, error } = useData<LessonDetail>(`/lessons/${lessonId}`);
  const { data: settings } = useData<Settings>("/settings");
  const [finished, setFinished] = useState(false);
  if (!Number.isSafeInteger(lessonId) || lessonId <= 0)
    return <PageError message="Lesson not found." />;
  return (
    <div className="route-page">
      <Link to="/lessons" className="back-link">
        {t("Back to lessons")}
      </Link>
      {error && <PageError message={error} />}
      {!lesson ? (
        <Loading />
      ) : (
        <>
          <div className="page-intro lesson-intro">
            <h1>{t(lesson.title)}</h1>
            <p>{t(lesson.description)}</p>
            <span>
              {t("{count} letters in this lesson", {
                count: lesson.characters.length,
              })}
            </span>
          </div>
          <section
            className="character-strip"
            aria-label={t("Letters in this lesson")}
          >
            {lesson.characters.map((item) => (
              <div key={item.letter}>
                <BrailleGlyph mask={item.braille_mask} letter={item.letter} />
                <strong>{item.letter}</strong>
              </div>
            ))}
          </section>
          <p className="lesson-instruction">
            {t(
              "First listen to every letter and its dot numbers in order. Then show what you remember by entering each pattern.",
            )}
          </p>
          <LearningExperience
            key={lessonId}
            lessonId={lessonId}
            audioEnabled={settings?.audioEnabled ?? true}
            guidedSequence
            lessonCharacters={lesson.characters}
            onComplete={() => setFinished(true)}
          />
          {finished && (
            <Link className="text-link" to="/progress">
              {t("View saved progress")}{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
        </>
      )}
    </div>
  );
}
