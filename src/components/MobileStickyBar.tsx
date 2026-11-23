import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";

const MobileStickyBar = () => {
  const { t } = useLanguage();

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-primary border-t border-primary-foreground/10 p-4">
      <Button asChild variant="secondary"
        className="w-full bg-accent text-accent-foreground h-11 rounded-sm"
      >
        <a href="#booking">{t.sticky.book}</a>
      </Button>
    </div>
  );
};

export default MobileStickyBar;
