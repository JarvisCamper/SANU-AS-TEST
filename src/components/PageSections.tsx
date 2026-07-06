import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";

interface PageSection {
  id: string;
  key: string;
  title_no: string;
  title_en: string;
  sort: number;
}

interface PageSectionItem {
  id: string;
  section_id: string;
  image_url: string;
  link_url: string | null;
  alt: string;
  sort: number;
}

const PageSections = () => {
  const { i18n } = useTranslation();
  const [sections, setSections] = useState<PageSection[]>([]);
  const [items, setItems] = useState<PageSectionItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = async () => {
      const [{ data: secs }, { data: its }] = await Promise.all([
        supabase.from("page_sections").select("*").order("sort"),
        supabase.from("page_section_items").select("*").order("sort"),
      ]);
      setSections((secs ?? []) as PageSection[]);
      setItems((its ?? []) as PageSectionItem[]);
      setLoaded(true);
    };
    void load();
  }, []);

  if (!loaded || sections.length === 0) return null;

  const visible = sections.filter((section) =>
    items.some((item) =>
      item.section_id === section.id &&
      (item.image_url || (section.key === "find_us" && item.alt.trim() && item.link_url)),
    ),
  );
  if (visible.length === 0) return null;

  return (
    <section className="w-full bg-plaid-soft pb-12 pt-4 sm:pb-16 sm:pt-6 md:pb-20 md:pt-8">
      <div className="container">
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-2">
          {visible.map((section) => {
            const isFindUs = section.key === "find_us";
            const groupItems = items
              .filter((item) =>
                item.section_id === section.id &&
                Boolean(item.image_url || (isFindUs && item.alt.trim() && item.link_url)),
              )
              .sort((a, b) => a.sort - b.sort);
            const title =
              i18n.language === "en"
                ? section.title_en || section.title_no
                : section.title_no || section.title_en;

            return (
              <article
                key={section.id}
                className="flex h-full flex-col rounded-2xl bg-card/95 p-5 text-center shadow-[0_2px_12px_rgba(0,0,0,0.04)] ring-1 ring-border/40 sm:p-6"
              >
                {title && <h2 className="text-xl font-black text-foreground sm:text-2xl">{title}</h2>}
                <div className="mt-5 grid flex-1 grid-cols-2 gap-4 sm:mt-6">
                  {groupItems.map((item) => {
                    const cellClass =
                      "flex min-h-32 items-center justify-center rounded-2xl border border-border/60 bg-background p-5 shadow-[0_2px_10px_rgba(0,0,0,0.035)] transition-colors duration-200 hover:border-primary/60 hover:bg-background/80 sm:min-h-40 sm:p-6";
                    const content = item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.alt || ""}
                        loading="lazy"
                        className="max-h-20 w-auto max-w-full object-contain sm:max-h-24"
                      />
                    ) : (
                      <span className="text-center text-sm font-black text-foreground underline decoration-primary/70 decoration-2 underline-offset-4 sm:text-base">
                        {item.alt}
                      </span>
                    );

                    return item.link_url ? (
                      <a
                        key={item.id}
                        href={item.link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cellClass}
                        aria-label={item.alt || undefined}
                      >
                        {content}
                      </a>
                    ) : (
                      <div key={item.id} className={cellClass}>
                        {content}
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default PageSections;
