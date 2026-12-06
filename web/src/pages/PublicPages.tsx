import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Volume2, Hand, Sparkles, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";

export function LandingPage() {
  const { t } = useLanguage();
  return (
    <div className="landing-page">
      <section className="landing-hero">
        <div className="landing-copy">
          <h1>{t("Braille begins with one dot.")}</h1>
          <p>
            {t("Practice letters with touch, voice, and patient feedback.")}
          </p>
          <Link className="primary-cta landing-action" to="/register">
            {t("Start learning")} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div
          className="landing-visual"
          role="img"
          aria-label={t(
            "A six-dot Braille cell showing dot one raised for the letter A",
          )}
        >
          <div className="landing-ruler">
            <span>1</span>
            <span>4</span>
          </div>
          <div className="landing-device">
            {[1, 4, 2, 5, 3, 6].map((dot) => (
              <i key={dot} className={dot === 1 ? "raised" : ""} />
            ))}
          </div>
          <div className="landing-caption">
            <strong>A</strong>
            <span>{t("One raised dot. One new letter.")}</span>
          </div>
        </div>
      </section>
      <section className="landing-features" aria-labelledby="features-title">
        <div>
          <h2 id="features-title">{t("A clear way to begin.")}</h2>
          <p>
            {t(
              "Learn a small set of letters, repeat each pattern, and see what to review next.",
            )}
          </p>
        </div>
        <div className="feature-lines">
          <div>
            <Hand aria-hidden="true" />
            <span>
              <strong>{t("Make the pattern")}</strong>
              <small>{t("Use six virtual buttons or your keyboard.")}</small>
            </span>
          </div>
          <div>
            <Volume2 aria-hidden="true" />
            <span>
              <strong>{t("Hear the prompt")}</strong>
              <small>{t("Replay spoken guidance at your own pace.")}</small>
            </span>
          </div>
          <div>
            <Sparkles aria-hidden="true" />
            <span>
              <strong>{t("Ask the coach")}</strong>
              <small>{t("Muse Glimmer can offer a short tactile hint.")}</small>
            </span>
          </div>
        </div>
      </section>
      <section
        className="pricing-section"
        id="pricing"
        aria-labelledby="pricing-title"
      >
        <div className="pricing-intro">
          <span className="pricing-eyebrow">{t("Simple plans")}</span>
          <h2 id="pricing-title">{t("Choose how you learn.")}</h2>
          <p>
            {t(
              "Start with the full Braille learning path, then add more AI coaching when you need it.",
            )}
          </p>
        </div>
        <div className="pricing-grid">
          <Card className="pricing-card">
            <CardHeader>
              <CardTitle>{t("Free")}</CardTitle>
              <CardDescription>
                {t("Build a steady Braille practice.")}
              </CardDescription>
              <div className="pricing-amount">
                <span>$0</span>
                <small>{t("forever")}</small>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="pricing-features">
                <li>
                  <Check aria-hidden="true" />
                  {t("All beginner lessons")}
                </li>
                <li>
                  <Check aria-hidden="true" />
                  {t("Keyboard and USB Nano input")}
                </li>
                <li>
                  <Check aria-hidden="true" />
                  {t("Progress tracking")}
                </li>
                <li>
                  <Check aria-hidden="true" />
                  {t("A limited number of AI hints")}
                </li>
              </ul>
            </CardContent>
            <CardFooter>
              <Link
                className="pricing-button pricing-button-outline"
                to="/register"
              >
                {t("Start learning")} <ArrowRight aria-hidden="true" />
              </Link>
            </CardFooter>
          </Card>
          <Card className="pricing-card pricing-card-premium">
            <CardHeader>
              <div className="pricing-title-row">
                <CardTitle>{t("Premium")}</CardTitle>
                <Badge>{t("More coaching")}</Badge>
              </div>
              <CardDescription>
                {t("More room to practice with your AI coach.")}
              </CardDescription>
              <div className="pricing-amount">
                <span>$9.99</span>
                <small>{t("per month")}</small>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="pricing-features">
                <li>
                  <Check aria-hidden="true" />
                  {t("Everything in Free")}
                </li>
                <li>
                  <Check aria-hidden="true" />
                  {t("Expanded Muse Glimmer hints")}
                </li>
                <li>
                  <Check aria-hidden="true" />
                  {t("Personalized practice guidance")}
                </li>
                <li>
                  <Check aria-hidden="true" />
                  {t("Cancel any time")}
                </li>
              </ul>
            </CardContent>
            <CardFooter>
              <Link
                className="pricing-button pricing-button-premium"
                to="/register"
              >
                {t("Choose Premium")} <ArrowRight aria-hidden="true" />
              </Link>
            </CardFooter>
          </Card>
        </div>
        <p className="pricing-note">
          {t(
            "Preview pricing. Payments and premium access are not enabled yet.",
          )}
        </p>
      </section>
      <section className="landing-close">
        <h2>{t("Your next letter is waiting.")}</h2>
        <Link className="primary-cta landing-action" to="/register">
          {t("Start learning")} <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}

function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { t } = useLanguage();
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  if (user && !submitted) return <Navigate to="/dashboard" replace />;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setBusy(true);
    setError("");
    try {
      if (mode === "register") await register(name, email, password);
      else await login(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from?.startsWith("/") ? from : "/dashboard", { replace: true });
    } catch (e) {
      setSubmitted(false);
      setError(e instanceof Error ? e.message : "Could not continue.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <div className="auth-copy">
        <h1>
          {t(mode === "register" ? "Make room to learn." : "Welcome back.")}
        </h1>
        <p>
          {t(
            mode === "register"
              ? "Start with a name, then find your first Braille letter."
              : "Pick up where you left off, one pattern at a time.",
          )}
        </p>
        <div className="auth-pattern" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      <Card className="auth-card">
        <form onSubmit={submit}>
          <h2>{t(mode === "register" ? "Create an account" : "Log in")}</h2>
          <p>
            {t(
              mode === "register"
                ? "Your practice is saved on this computer."
                : "Your lessons and progress are ready.",
            )}
          </p>
          {mode === "register" && (
            <div className="field">
              <Label htmlFor="auth-name">{t("Your name")}</Label>
              <Input
                id="auth-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={100}
                autoComplete="name"
              />
            </div>
          )}
          <div className="field">
            <Label htmlFor="auth-email">{t("Email")}</Label>
            <Input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <div className="field">
            <Label htmlFor="auth-password">{t("Password")}</Label>
            <Input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={10}
              maxLength={128}
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
            />
            <small>{t("At least 10 characters.")}</small>
          </div>
          {error && (
            <p className="error-message" role="alert">
              {t(error)}
            </p>
          )}
          <Button className="primary-cta" type="submit" disabled={busy}>
            {t(
              busy
                ? "Please wait…"
                : mode === "register"
                  ? "Create account"
                  : "Log in",
            )}{" "}
            <ArrowRight aria-hidden="true" />
          </Button>
          <p className="auth-switch">
            {t(
              mode === "register"
                ? "Already have an account?"
                : "New to sixdot?",
            )}{" "}
            <Link to={mode === "register" ? "/login" : "/register"}>
              {t(mode === "register" ? "Log in" : "Create an account")}
            </Link>
          </p>
        </form>
      </Card>
    </div>
  );
}

export function LoginPage() {
  return <AuthPage mode="login" />;
}
export function RegisterPage() {
  return <AuthPage mode="register" />;
}
