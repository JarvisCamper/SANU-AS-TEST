import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import SEO from "@/components/SEO";

const EmailVerified = () => {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <SEO
        title={t("emailVerified.seoTitle", "E-post bekreftet | Sanu")}
        description={t("emailVerified.subtitle", "E-posten din er bekreftet.")}
        path="/email-verified"
        noindex
      />
      <Card className="w-full max-w-md text-center">
        <CardHeader className="items-center">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <CheckCircle2 className="h-8 w-8 text-primary" />
          </div>
          <CardTitle>{t("emailVerified.title", "E-posten din er bekreftet")}</CardTitle>
          <CardDescription>
            {t("emailVerified.subtitle", "Takk! Du kan nå handle hos Sanu.")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="w-full">
            <Link to="/">{t("emailVerified.cta", "Gå til sanu.no")}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default EmailVerified;
