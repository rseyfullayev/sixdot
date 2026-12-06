import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import type { Knowledge, Overview } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { useData } from "@/lib/useData";
import { BrailleGlyph, Loading, PageError } from "@/components/LearningPageElements";

export function ProgressPage() {
  const { t } = useLanguage();
  const { data: knowledge, error } = useData<Knowledge[]>("/progress");
  const { data: overview } = useData<Overview>("/overview");
  const rows = knowledge ?? [];
  const totalCorrect = rows.reduce((sum, item) => sum + item.correct_count, 0);
  const totalIncorrect = rows.reduce(
    (sum, item) => sum + item.incorrect_count,
    0,
  );
  const review = rows
    .filter((item) => item.predicted_recall < 0.5)
    .sort((a, b) => a.predicted_recall - b.predicted_recall);
  return (
    <div className="route-page">
      <div className="page-intro">
        <h1>{t("See what is sticking.")}</h1>
        <p>
          {t(
            "Your attempts reveal what feels familiar and what deserves another try.",
          )}
        </p>
      </div>
      {error && <PageError message={error} />}
      {!knowledge ? (
        <Loading />
      ) : (
        <>
          <div className="stats-row">
            <div>
              <strong>
                {rows.filter((item) => item.correct_count > 0).length}
              </strong>
              <span>{t("Letters practiced")}</span>
            </div>
            <div>
              <strong>{totalCorrect}</strong>
              <span>{t("Correct attempts")}</span>
            </div>
            <div>
              <strong>{totalIncorrect}</strong>
              <span>{t("Mistakes to learn from")}</span>
            </div>
            <div>
              <strong>{overview?.completed_lessons ?? 0}</strong>
              <span>{t("Lessons completed")}</span>
            </div>
          </div>
          <section className="mastery-section">
            <h2>{t("Character knowledge")}</h2>
            {rows.length ? (
              <div className="mastery-list">
                {rows.map((item) => (
                  <div className="mastery-row" key={item.letter}>
                    <BrailleGlyph
                      mask={item.braille_mask}
                      letter={item.letter}
                    />
                    <strong>{item.letter}</strong>
                    <span>
                      {t("{correct} correct, {incorrect} mistakes", {
                        correct: item.correct_count,
                        incorrect: item.incorrect_count,
                      })}
                    </span>
                    <Progress
                      value={Math.round(item.predicted_recall * 100)}
                      aria-label={t(
                        "Estimated recall for {letter}: {percent} percent",
                        {
                          letter: item.letter,
                          percent: Math.round(item.predicted_recall * 100),
                        },
                      )}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <p>
                  {t(
                    "No letters practiced yet. Your progress will appear after the first lesson.",
                  )}
                </p>
                <Link className="text-link" to="/lessons">
                  {t("Explore lessons")}{" "}
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>
          <section className="review-section">
            <h2>{t("Ready for review")}</h2>
            {review.length ? (
              <p>
                {t(
                  "Try {letters} again. These letters have the lowest estimated recall.",
                  { letters: review.map((item) => item.letter).join(", ") },
                )}
              </p>
            ) : (
              <p>
                {t(
                  "No review suggestions yet. Complete a lesson to see what to revisit.",
                )}
              </p>
            )}
            <Link className="text-link" to="/practice">
              {t("Open practice")} <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
