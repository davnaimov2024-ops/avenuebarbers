import { useLanguage } from "@/i18n/LanguageContext";
import { Lang } from "@/i18n/translations";

const options: { code: Lang; short: string }[] = [
  { code: "tg", short: "ТҶ" },
  { code: "ru", short: "РУ" },
];

const LanguageSwitcher = ({ className = "" }: { className?: string }) => {
  const { lang, setLang } = useLanguage();

  return (
    <div className={`inline-flex border border-primary-foreground/25 ${className}`}>
      {options.map((o) => (
        <button
          key={o.code}
          onClick={() => setLang(o.code)}
          aria-pressed={lang === o.code}
          className={`font-body text-xs uppercase tracking-widest px-3 py-1.5 transition-colors duration-200 ${
            lang === o.code
              ? "bg-accent text-accent-foreground"
              : "text-primary-foreground/60 hover:text-primary-foreground"
          }`}
        >
          {o.short}
        </button>
      ))}
    </div>
  );
};

export default LanguageSwitcher;
