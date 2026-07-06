import { motion, AnimatePresence } from "framer-motion";
import { Info } from "lucide-react";
import { Separator } from "./ui/separator";
import { useLocalizedSiteSetting, useSiteSettings } from "@/hooks/useSiteSettings";


const WelcomeBanner = () => {
  const { data: settings } = useSiteSettings();
  const intro = useLocalizedSiteSetting(settings, "banner_intro", "welcomeBanner.intro");
  const body = useLocalizedSiteSetting(settings, "banner_body", "welcomeBanner.body");
  const deal = useLocalizedSiteSetting(settings, "banner_deal", "welcomeBanner.deal");

  if (![intro, body, deal].some(Boolean)) return null;
  const marqueeContent = (
    <span className="inline-flex items-center gap-2 sm:gap-3 px-3 sm:px-5">
      <strong className="font-semibold text-foreground shrink-0 text-xs sm:text-sm">
        {intro}
      </strong>
      <Separator orientation="vertical" className="h-3 sm:h-4 bg-foreground/30 shrink-0" />
      <span className="shrink-0 text-xs sm:text-sm">{body}</span>
      <Separator orientation="vertical" className="h-3 sm:h-4 bg-foreground/30 shrink-0" />
      <span className="font-semibold text-foreground shrink-0 text-xs sm:text-sm">
        {deal}
      </span>
      <Separator orientation="vertical" className="h-3 sm:h-4 bg-foreground/30 shrink-0" />
    </span>
  );

  return (
    <AnimatePresence>
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.35, ease: "easeInOut" }}
          className="overflow-hidden border-b border-primary/30 bg-primary text-primary-foreground"
        >
          <div className="container relative flex items-center gap-2 sm:gap-3 py-2 sm:py-2.5 pr-12">
            {/* Info icon - always visible, never shrinks */}
            <Info className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-primary-foreground/90" />

            {/* Marquee container - takes remaining space, never wraps */}
            <div className="flex-1 overflow-hidden">
              <motion.div
                className="flex whitespace-nowrap"
                animate={{ x: ["0%", "-50%"] }}
                transition={{
                  x: {
                    repeat: Infinity,
                    duration: 20,
                    ease: "linear",
                  },
                }}
                style={{ willChange: "transform" }}
              >
                {/* Duplicate content 4 times for seamless loop */}
                {marqueeContent}
                {marqueeContent}
                {marqueeContent}
                {marqueeContent}
              </motion.div>
            </div>

            {/* Close button - fixed position, never interferes with text */}
            {/* <button
              onClick={dismiss}
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground transition-colors"
              aria-label={t("welcomeBanner.close")}
            >
              <X className="h-4 w-4" />
            </button> */}
          </div>
        </motion.div>
    </AnimatePresence>
  );
};

export default WelcomeBanner;
