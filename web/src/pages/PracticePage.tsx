import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { LearningExperience } from "@/components/LearningExperience";
import type { Lesson, Settings } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { useData } from "@/lib/useData";
import { Loading, PageError } from "@/components/LearningPageElements";

export function PracticePage() {
  const { t } = useLanguage();
  const { data: lessons, error } = useData<Lesson[]>("/lessons");
  const { data: settings } = useData<Settings>("/settings");
  const [params, setParams] = useSearchParams();
  const requested = Number(params.get("lesson"));
  const selected =
    lessons?.find((item) => item.lesson_id === requested) ??
    lessons?.find((item) => !item.completed) ??
    lessons?.[0];
  return (
    <div className="route-page practice-page">
      <div className="page-intro">
        <h1>{t("Practice a pattern.")}</h1>
        <p>
          {t(
            "Adaptive order brings less familiar letters forward. Take your time with each try.",
          )}
        </p>
      </div>
      {error && <PageError message={error} />}
      {!lessons ? (
        <Loading />
      ) : (
        <>
          <div
            className="practice-paths"
            role="group"
            aria-label={t("Choose a lesson to practice")}
          >
            {lessons.map((item) => (
              <Button
                key={item.lesson_id}
                variant={
                  selected?.lesson_id === item.lesson_id ? "default" : "outline"
                }
                onClick={() => setParams({ lesson: String(item.lesson_id) })}
              >
                {t(item.title)}
              </Button>
            ))}
          </div>
          {selected && (
            <LearningExperience
              key={selected.lesson_id}
              lessonId={selected.lesson_id}
              audioEnabled={settings?.audioEnabled ?? true}
              autoCheckDelayMs={1500}
            />
          )}
        </>
      )}
    </div>
  );
}
