// hooks/useNewsletter.ts
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function useNewsletter(t: (key: string) => string) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmed = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error(t("newsletter.invalidEmail"));
      return;
    }

    setSubmitting(true);

    try {
      const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string }>(
        "subscribe-newsletter",
        { body: { email: trimmed, source: "footer" } },
      );

      if (error || !data?.ok) {
        throw error ?? new Error(data?.error ?? "subscribe_failed");
      }

      toast.success(t("newsletter.subscribed"));
      setEmail("");
    } catch (err) {
      console.error("Newsletter subscribe error:", err);
      toast.error(t("newsletter.error"));
    } finally {
      setSubmitting(false);
    }
  };

  return {
    email,
    setEmail,
    submitting,
    handleNewsletter,
  };
}
