import { CircleHelp } from "lucide-react";
import { dotNumbers } from "@/lib/device";
import { useLanguage } from "@/lib/language-context";

export function PageError({ message }: { message: string }) {
  const { t } = useLanguage();
  return (
    <div className="error-message" role="alert">
      <CircleHelp size={18} aria-hidden="true" /> {t(message)}
    </div>
  );
}
export function Loading() {
  const { t } = useLanguage();
  return (
    <div className="page-loading" role="status">
      {t("Loading your learning space…")}
    </div>
  );
}

export function BrailleGlyph({ mask, letter }: { mask: number; letter: string }) {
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

