import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import type { Knowledge, Lesson, Overview } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useData } from "@/lib/useData";
import { Loading, PageError } from "@/components/LearningPageElements";

export function DashboardPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const overview = useData<Overview>("/overview");
  const lessons = useData<Lesson[]>("/lessons");
  const knowledge = useData<Knowledge[]>("/progress");
  const recommended =
    lessons.data?.find((item) => !item.completed) ?? lessons.data?.[0];
  const nextReview = [...(knowledge.data ?? [])].sort(
    (a, b) => a.predicted_recall - b.predicted_recall,
  )[0];
  return (
    <div className="route-page dashboard-page">
      <div className="page-intro">
        <h1>
          {t("Keep your learning moving, {name}.", {
            name: user?.name.split(" ")[0] ?? "",
          })}
        </h1>
        <p>
          {t("A few focused minutes can make the next pattern feel familiar.")}
        </p>
      </div>
      {(overview.error || lessons.error || knowledge.error) && (
        <PageError
          message={overview.error || lessons.error || knowledge.error}
        />
      )}
      {!overview.data || !lessons.data ? (
        <Loading />
      ) : (
        <div className="dashboard-grid">
          <section className="daily-panel">
            <div className="panel-top">
              <h2>{t("Today’s goal")}</h2>
              <span>
                {t("{correct} of {goal} correct", {
                  correct: overview.data.correct_today,
                  goal: overview.data.daily_goal,
                })}
              </span>
            </div>
            <Progress
              value={Math.min(
                100,
                (overview.data.correct_today / overview.data.daily_goal) * 100,
              )}
              aria-label={t("{correct} of {goal} correct answers today", {
                correct: overview.data.correct_today,
                goal: overview.data.daily_goal,
              })}
            />
            <p>
              {t(
                overview.data.correct_today >= overview.data.daily_goal
                  ? "Goal reached. You can keep practicing."
                  : "Each correct pattern moves you closer.",
              )}
            </p>
            <Link to="/practice" className="text-link">
              {t("Continue practice")}{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
          <section className="recommend-panel">
            <h2>{t("Recommended next")}</h2>
            {recommended ? (
              <>
                <h3>{t(recommended.title)}</h3>
                <p>{t(recommended.description)}</p>
                <Link
                  className="primary-cta route-cta"
                  to={`/lessons/${recommended.lesson_id}`}
                >
                  {t("Open lesson")} <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </>
            ) : (
              <p>{t("No lessons are available yet.")}</p>
            )}
          </section>
          <section className="dashboard-detail">
            <h2>{t("Your learning at a glance")}</h2>
            <div className="detail-line">
              <span>{t("Completed lessons")}</span>
              <strong>
                {t("{count} of {total}", {
                  count: overview.data.completed_lessons,
                  total: lessons.data.length,
                })}
              </strong>
            </div>
            <div className="detail-line">
              <span>{t("Letters practiced")}</span>
              <strong>
                {t("{count} of {total}", {
                  count:
                    knowledge.data?.filter((item) => item.correct_count > 0)
                      .length ?? 0,
                  total: lessons.data.reduce(
                    (sum, item) => sum + item.character_count,
                    0,
                  ),
                })}
              </strong>
            </div>
            <div className="detail-line">
              <span>{t("Attempts today")}</span>
              <strong>{overview.data.attempts_today}</strong>
            </div>
            {nextReview && (
              <p className="review-note">
                {t(
                  "Review suggestion: letter {letter} is ready for another try.",
                  { letter: nextReview.letter },
                )}
              </p>
            )}
            <Link className="text-link" to="/progress">
              {t("See your progress")}{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
        </div>
      )}
    </div>
  );
}
