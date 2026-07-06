import { useState, useEffect } from "react";
import { useCartDrawer } from "@/hooks/useCartDrawer";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import CartDrawer from "@/components/CartDrawer";
import { useCart } from "@/contexts/CartContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { toast } from "sonner";
import { Mail, Phone, Instagram, MapPin } from "lucide-react";
import { BUSINESS } from "@/lib/constants";
import { useNewsletter } from "@/hooks/useNewsletter";

const Contact = () => {
  const { totalItems } = useCart();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [cartOpen, setCartOpen] = useCartDrawer();
  const [submitting, setSubmitting] = useState(false);
  const { email, setEmail, submitting: newsletterSubmitting, handleNewsletter } = useNewsletter(t);

  // Scroll to top when this page mounts so navigation lands at the top
  useEffect(() => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    } catch (e) {
      // noop for environments without window
    }
  }, []);

  const contactSchema = z.object({
    name: z.string().trim().min(1, t("contact.validation.nameRequired")).max(100, t("contact.validation.nameMax")),
    email: z.string().trim().email(t("contact.validation.emailInvalid")).max(255, t("contact.validation.emailMax")),
    message: z.string().trim().min(1, t("contact.validation.messageRequired")).max(2000, t("contact.validation.messageMax")),
  });

  type ContactFormValues = z.infer<typeof contactSchema>;

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", message: "" },
  });

  const onSubmit = async (values: ContactFormValues) => {
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("submit-contact", {
        body: { name: values.name, email: values.email, message: values.message },
      });
      if (error || (data as { error?: string } | null)?.error) throw error ?? new Error("submit_failed");
      toast.success(t("contact.success"));
      form.reset();
    } catch {
      toast.error(t("contact.error"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Kontakt Sanu - vi svarer gjerne på dine spørsmål"
        description="Kontakt Sanu om kosedyr, bestillinger eller samarbeid. Send oss en melding, ring eller besøk oss i Geitmyrsveien 73D, Oslo."
        path="/kontakt"
        image="/images/sanu-logo.png"
        structuredData={[
          {
            "@context": "https://schema.org",
            "@type": "ContactPage",
            name: "Kontakt Sanu",
            url: "https://sanu.no/kontakt",
          },
          {
            "@context": "https://schema.org",
            "@type": "LocalBusiness",
            "@id": "https://sanu.no/#business",
            name: BUSINESS.name,
            url: BUSINESS.website,
            email: BUSINESS.email,
            telephone: BUSINESS.phone,
            image: "https://sanu.no/images/sanu-logo.png",
            address: {
              "@type": "PostalAddress",
              streetAddress: "Geitmyrsveien 73D",
              postalCode: "0455",
              addressLocality: "Oslo",
              addressCountry: "NO",
            },
            sameAs: [BUSINESS.instagram],
          },
        ]}
      />
      <Header cartItemCount={totalItems} onCartClick={() => setCartOpen(true)} />
      <main className="container max-w-2xl py-16 md:py-24">
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
          {t("contact.title")}
        </h1>
        <p className="mb-10 text-muted-foreground">{t("contact.intro")}</p>

        <div className="grid gap-10 md:grid-cols-[1fr,auto]">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("contact.name")}</FormLabel>
                    <FormControl>
                      <Input placeholder={t("contact.namePlaceholder")} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("contact.email")}</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder={t("contact.emailPlaceholder")} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("contact.message")}</FormLabel>
                    <FormControl>
                      <Textarea placeholder={t("contact.messagePlaceholder")} rows={5} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" disabled={submitting} className="w-full rounded-full">
                {submitting ? t("contact.sending") : t("contact.send")}
              </Button>
            </form>
          </Form>

          <aside className="space-y-4 text-sm text-muted-foreground">
            <h2 className="text-xs font-bold uppercase tracking-wider">{t("contact.infoTitle")}</h2>
            <a href={`mailto:${BUSINESS.email}`} className="flex items-center gap-2 hover:text-foreground">
              <Mail className="h-4 w-4" /> {BUSINESS.email}
            </a>
            <a href={`tel:${BUSINESS.phone}`} className="flex items-center gap-2 hover:text-foreground">
              <Phone className="h-4 w-4" /> {BUSINESS.phone}
            </a>
            <a href={BUSINESS.instagram} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-foreground">
              <Instagram className="h-4 w-4" /> @sanu_norway
            </a>
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
              <span>Geitmyrsveien 73D, 0455 Oslo</span>
            </div>
          </aside>
        </div>
      </main>
<Footer
        email={email}
        submitting={submitting}
        onEmailChange={setEmail}
        onSubmit={handleNewsletter}
        onNavigate={(path) => navigate(path, { state: { scrollTo: "baby-produkter" } })}
        onScrollTo={(id) => navigate("/", { state: { scrollTo: id } })}
      />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onNavigate={navigate}/>
    </div>
  );
};

export default Contact;
