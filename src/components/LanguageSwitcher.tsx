import { useLanguage } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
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
        <Button variant="ghost" size="sm"
          key={o.code}
          onClick={() => setLang(o.code)}
          aria-pressed={lang === o.code}
          className={`font-body text-xs rounded-none px-2.5 h-8 ${
            lang === o.code
              ? "bg-accent text-accent-foreground"
              : "text-primary-foreground/60 hover:text-primary-foreground hover:bg-transparent"
          }`}
        >
          {o.short}
        </Button>
      ))}
    </div>
  );
};

export default LanguageSwitcher;
