import g1 from "@/assets/gallery-1.jpg";
import g2 from "@/assets/gallery-2.jpg";
import g3 from "@/assets/gallery-3.jpg";
import g4 from "@/assets/gallery-4.jpg";
import g5 from "@/assets/gallery-5.jpg";
import g6 from "@/assets/gallery-6.jpg";
import g7 from "@/assets/gallery-7.jpg";
import g8 from "@/assets/gallery-8.jpg";
import { useLanguage } from "@/i18n/LanguageContext";

const images = [g1, g2, g3, g4, g5, g6, g7, g8];
const shapes = ["aspect-[4/5]", "aspect-square", "aspect-square", "aspect-[4/5]", "aspect-[3/4]", "aspect-square", "aspect-[4/5]", "aspect-square"];

const GallerySection = () => {
  const { t } = useLanguage();

  return (
    <section id="gallery" className="py-16 md:py-20 section-padding border-b border-border">
      <div className="max-w-[1120px] mx-auto">
        <h2 className="section-title">
          {t.gallery.title}
        </h2>
        <p className="font-body text-muted-foreground mt-4">{t.gallery.subtitle}</p>

        <div className="columns-2 md:columns-4 gap-3 md:gap-4 mt-10">
          {images.map((src, i) => (
            <div key={i} className={`overflow-hidden mb-3 md:mb-4 break-inside-avoid ${shapes[i % shapes.length]}`}>
              <img
                src={src}
                alt={`${t.gallery.alt} ${i + 1}`}
                className="w-full h-full object-cover "
                loading="lazy"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default GallerySection;
