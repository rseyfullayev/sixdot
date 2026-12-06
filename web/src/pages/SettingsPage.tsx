import { useState, type FormEvent } from "react";
import { Check, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeviceSettingsPanel } from "@/components/DeviceSettingsPanel";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, type Settings } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import { useData } from "@/lib/useData";
import { Loading, PageError } from "@/components/LearningPageElements";

export function SettingsPage() {
  const { t } = useLanguage();
  const { data: settings, error, reload } = useData<Settings>("/settings");
  const [audioEnabled, setAudioEnabled] = useState<boolean | null>(null);
  const [dailyGoal, setDailyGoal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");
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
          <DeviceSettingsPanel devices={settings.devices} />
        </div>
      )}
    </div>
  );
}
