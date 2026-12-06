import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Check,
  CircleHelp,
  Cpu,
  RotateCcw,
  Usb,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LearningExperience } from "@/components/LearningExperience";
import {
  api,
  type Knowledge,
  type Lesson,
  type LessonDetail,
  type Overview,
  type Settings,
} from "@/lib/api";
import { dotNumbers, virtualBrailleDevice } from "@/lib/device";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useDevice } from "@/lib/device-context";

function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(
    () =>
      api<T>(path)
        .then((value) => {
          setData(value);
          setError("");
        })
        .catch((e) => setError(e.message)),
    [path],
  );
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, reload };
}

function PageError({ message }: { message: string }) {
  const { t } = useLanguage();
  return (
    <div className="error-message" role="alert">
      <CircleHelp size={18} aria-hidden="true" /> {t(message)}
    </div>
  );
}
function Loading() {
  const { t } = useLanguage();
  return (
    <div className="page-loading" role="status">
      {t("Loading your learning space…")}
    </div>
  );
}

function BrailleGlyph({ mask, letter }: { mask: number; letter: string }) {
  const { t } = useLanguage();
  const dots = dotNumbers(mask);
  return (
    <span
      className="braille-glyph"
      role="img"
      aria-label={t("{letter}: dots {dots}", { letter, dots: dots.join(", ") })}
    >
      {[1, 4, 2, 5, 3, 6].map((dot) => (
        <i key={dot} className={dots.includes(dot) ? "raised" : ""} />
      ))}
    </span>
  );
}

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
            />
          )}
        </>
      )}
    </div>
  );
}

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

export function SettingsPage() {
  const { t } = useLanguage();
  const device = useDevice();
  const { refreshPorts, onInput } = device;
  const { data: settings, error, reload } = useData<Settings>("/settings");
  const [audioEnabled, setAudioEnabled] = useState<boolean | null>(null);
  const [dailyGoal, setDailyGoal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [testMask, setTestMask] = useState(0);
  const [selectedPort, setSelectedPort] = useState("");
  const [deviceBusy, setDeviceBusy] = useState(false);
  useEffect(() => {
    void refreshPorts();
  }, [refreshPorts]);
  useEffect(
    () =>
      onInput((input) => {
        if (input.type === "dot")
          setTestMask((value) => virtualBrailleDevice.toggle(value, input.dot));
        if (input.type === "clear") setTestMask(0);
      }),
    [onInput],
  );
  async function deviceAction(action: () => Promise<void>) {
    setDeviceBusy(true);
    try {
      await action();
    } finally {
      setDeviceBusy(false);
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setSaveError("");
    try {
      await api("/settings", "PUT", {
        audioEnabled: audioEnabled ?? settings?.audioEnabled ?? true,
        dailyGoal: dailyGoal ?? settings?.dailyGoal ?? 5,
      });
      setMessage("Settings saved.");
      await reload();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="route-page">
      <div className="page-intro">
        <h1>{t("Make it yours.")}</h1>
        <p>{t("Choose the pace and guidance that works for you.")}</p>
      </div>
      {error && <PageError message={error} />}
      {!settings ? (
        <Loading />
      ) : (
        <div className="settings-layout">
          <form className="settings-form" onSubmit={save}>
            <h2>{t("Learning preferences")}</h2>
            <div className="settings-toggle">
              <span>
                <Volume2 size={19} aria-hidden="true" />
                <span>
                  <strong>{t("Spoken guidance")}</strong>
                  <small>
                    {t("Hear the target letter and answer feedback.")}
                  </small>
                </span>
              </span>
              <input
                type="checkbox"
                aria-label={t("Spoken guidance")}
                checked={audioEnabled ?? settings.audioEnabled}
                onChange={(e) => setAudioEnabled(e.target.checked)}
              />
            </div>
            <div className="goal-field">
              <Label htmlFor="daily-goal">
                {t("Daily correct answers goal")}
              </Label>
              <p>{t("Choose between 1 and 30 correct patterns per day.")}</p>
              <Input
                id="daily-goal"
                type="number"
                min={1}
                max={30}
                value={dailyGoal ?? settings.dailyGoal}
                onChange={(e) => setDailyGoal(Number(e.target.value))}
                required
              />
            </div>
            <Button className="primary-cta" disabled={busy} type="submit">
              {t(busy ? "Saving…" : "Save preferences")}{" "}
              <Check aria-hidden="true" />
            </Button>
            {message && (
              <p className="success-message" role="status">
                {t(message)}
              </p>
            )}
            {saveError && <PageError message={saveError} />}
          </form>
          <section className="device-management">
            <h2>
              <Cpu size={22} aria-hidden="true" /> {t("Input device")}
            </h2>
            <div className="usb-device-panel" aria-live="polite">
              <div className="usb-device-heading">
                <Cpu size={28} aria-hidden="true" />
                <div>
                  <strong>{t("USB Braille device")}</strong>
                  <small>
                    {t(
                      device.status.phase === "connected"
                        ? "Connected"
                        : device.status.phase === "waiting_approval"
                          ? "Waiting for approval"
                          : device.status.phase === "waiting_device"
                            ? "Waiting for Nano"
                            : device.status.phase === "in_use"
                              ? "In use"
                              : "Not connected",
                    )}
                  </small>
                </div>
              </div>
              {device.status.message && (
                <p role="status">{t(device.status.message)}</p>
              )}
              {device.status.device && (
                <p>
                  {device.status.device.id} · {t("Firmware")}{" "}
                  {device.status.device.firmwareVersion}
                </p>
              )}
              {device.status.phase === "waiting_approval" &&
                device.status.pending && (
                  <div
                    className="usb-approval"
                    role="group"
                    aria-label={t("Approve USB peripheral")}
                  >
                    <strong>{t("Approve USB peripheral")}</strong>
                    <p>{device.status.pending.label}</p>
                    <p>
                      {t(
                        "Only approve the Nano you connected. The local server will open its USB serial port after approval.",
                      )}
                    </p>
                    <div className="usb-actions">
                      <Button
                        type="button"
                        disabled={deviceBusy}
                        onClick={() =>
                          void deviceAction(device.approveConnection)
                        }
                      >
                        {t("Approve and connect")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={deviceBusy}
                        onClick={() =>
                          void deviceAction(device.rejectConnection)
                        }
                      >
                        {t("Cancel request")}
                      </Button>
                    </div>
                  </div>
                )}
              {device.status.phase === "waiting_device" && (
                <p role="status">{t("Waiting for the Nano handshake…")}</p>
              )}
              {device.status.phase === "connected" ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={deviceBusy}
                  onClick={() => void deviceAction(device.disconnect)}
                >
                  {t("Disconnect USB device")}
                </Button>
              ) : (
                device.status.phase !== "waiting_approval" &&
                device.status.phase !== "waiting_device" && (
                  <div className="usb-connect">
                    <Label htmlFor="usb-port">
                      {t("Available USB serial ports")}
                    </Label>
                    <select
                      id="usb-port"
                      value={selectedPort || device.ports[0]?.id || ""}
                      onChange={(event) => setSelectedPort(event.target.value)}
                      disabled={!device.ports.length || deviceBusy}
                    >
                      {!device.ports.length && (
                        <option value="">
                          {t("No USB serial device found")}
                        </option>
                      )}
                      {device.ports.map((port) => (
                        <option key={port.id} value={port.id}>
                          {port.label}
                        </option>
                      ))}
                    </select>
                    {device.ports.length > 0 && (
                      <p className="usb-available">
                        <Cpu size={16} aria-hidden="true" />
                        {t("USB peripheral available")}
                      </p>
                    )}
                    <div className="usb-actions">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={deviceBusy}
                        onClick={() => void deviceAction(device.refreshPorts)}
                      >
                        <Usb size={17} aria-hidden="true" />
                        {t("Scan USB ports")}
                      </Button>
                      <Button
                        type="button"
                        disabled={
                          deviceBusy ||
                          !device.ports.length ||
                          device.status.phase === "in_use"
                        }
                        onClick={() =>
                          void deviceAction(() =>
                            device.requestConnection(
                              selectedPort || device.ports[0]!.id,
                            ),
                          )
                        }
                      >
                        {t("Request connection")}
                      </Button>
                    </div>
                  </div>
                )
              )}
              {device.error && (
                <p className="error-message" role="alert">
                  {t(device.error)}
                </p>
              )}
              {device.claimError && (
                <p className="error-message" role="alert">
                  {t(device.claimError)}
                </p>
              )}
            </div>
            {settings.devices.map((device) => (
              <div className="device-line" key={device.device_id}>
                <div>
                  <strong>
                    {device.serial_number.startsWith("VIRTUAL")
                      ? t("Virtual Braille device")
                      : device.serial_number}
                  </strong>
                  <small>{device.firmware_version}</small>
                </div>
                <span>
                  {t(
                    device.serial_number.startsWith("VIRTUAL")
                      ? "Available"
                      : "Saved device",
                  )}
                </span>
              </div>
            ))}
            <div
              className="device-test"
              aria-label={t("Test six-button device")}
            >
              <strong>{t("Test your input")}</strong>
              <p>
                {t(
                  "Press the dots below or on your connected Nano to check input before a lesson.",
                )}
              </p>
              <div
                className="device-test-grid"
                role="group"
                aria-label={t("Test Braille dots")}
              >
                {[1, 4, 2, 5, 3, 6].map((dot) => (
                  <button
                    type="button"
                    key={dot}
                    aria-label={t("Test dot {dot}", { dot })}
                    aria-pressed={Boolean(testMask & (1 << (dot - 1)))}
                    className={testMask & (1 << (dot - 1)) ? "is-raised" : ""}
                    onClick={() =>
                      setTestMask((value) =>
                        virtualBrailleDevice.toggle(value, dot),
                      )
                    }
                  >
                    {dot}
                  </button>
                ))}
              </div>
              <div className="device-test-result" role="status">
                {testMask
                  ? t("Raised dots: {dots}", {
                      dots: dotNumbers(testMask).join(", "),
                    })
                  : t("No dots raised")}
              </div>
              <Button
                variant="outline"
                type="button"
                onClick={() => setTestMask(virtualBrailleDevice.clear())}
              >
                {t("Clear test")}
              </Button>
            </div>
            <div className="device-note">
              <RotateCcw size={17} aria-hidden="true" />{" "}
              {t(
                "You can use keyboard keys 1 to 6 as an alternative input in lessons.",
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
