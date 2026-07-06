import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminSupabase as supabase } from "@/integrations/supabase/admin-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { nb } from "date-fns/locale";
import { Mail, Check, Copy, X, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

type ContactMessage = {
  id: string;
  name: string;
  email: string;
  message: string;
  read: boolean;
  created_at: string;
};

const ContactReplyComposer = ({
  message,
  onClose,
  onSent,
}: {
  message: ContactMessage;
  onClose: () => void;
  onSent: () => void;
}) => {
  const { t } = useTranslation();
  const [text, setText] = useState(t("admin.contact.replyTemplate", { name: message.name }));
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(t("admin.contact.copied"));
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSend = async () => {
    const trimmedText = text.trim();
    if (!trimmedText) {
      toast.error(t("admin.contact.emptyReply"));
      return;
    }

    setSending(true);
    try {
      const { error } = await supabase.functions.invoke("send-contact-reply", {
        body: { contactMessageId: message.id, message: trimmedText },
      });

      if (error) throw error;

      toast.success(t("admin.contact.emailSent", { email: message.email }));
      onSent();
      onClose();
    } catch (error) {
      console.error("Contact reply send failed:", error);
      toast.error(t("admin.contact.emailSendFailed"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-4 rounded-lg border border-border bg-muted/30 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">
          {t("admin.contact.replyTo")} <span className="font-bold">{message.email}</span>
        </p>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} className="text-sm" />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={handleSend} disabled={sending}>
          {sending ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Mail className="mr-1 h-3 w-3" />}
          {t("admin.contact.sendEmail")}
        </Button>
        <Button size="sm" variant="outline" onClick={handleCopy}>
          {copied ? <Check className="mr-1 h-3 w-3" /> : <Copy className="mr-1 h-3 w-3" />}
          {copied ? t("admin.contact.copiedShort") : t("admin.contact.copyText")}
        </Button>
      </div>
    </div>
  );
};

const AdminContactMessages = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [composingId, setComposingId] = useState<string | null>(null);

  const { data: messages, isLoading } = useQuery({
    queryKey: ["contact-messages"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("contact_messages")
        .update({ read: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["contact-messages"] }),
  });

  if (isLoading) return <p className="text-muted-foreground">{t("admin.contact.loading")}</p>;

  const unreadCount = messages?.filter((m) => !m.read).length ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Mail className="h-5 w-5" />
        <h2 className="text-lg font-semibold">{t("admin.contact.title")}</h2>
        {unreadCount > 0 && (
          <Badge variant="destructive">{t("admin.contact.unread", { count: unreadCount })}</Badge>
        )}
      </div>

      {!messages?.length && (
        <p className="text-sm text-muted-foreground">{t("admin.contact.empty")}</p>
      )}

      {messages?.map((msg) => (
        <Card key={msg.id} className={msg.read ? "opacity-60" : ""}>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base">{msg.name}</CardTitle>
                <a href={`mailto:${msg.email}`} className="text-sm text-muted-foreground hover:underline">
                  {msg.email}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {format(new Date(msg.created_at), "dd. MMM yyyy HH:mm", { locale: nb })}
                </span>
                {!msg.read && (
                  <Button size="sm" variant="ghost" onClick={() => markRead.mutate(msg.id)}>
                    <Check className="h-4 w-4" /> {t("admin.contact.markRead")}
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">{msg.message}</p>
            <div className="mt-4">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setComposingId(composingId === msg.id ? null : msg.id)}
              >
                <Mail className="mr-1 h-3 w-3" />
                {t("admin.contact.writeReply")}
              </Button>
            </div>
            {composingId === msg.id && (
              <ContactReplyComposer
                message={msg as ContactMessage}
                onClose={() => setComposingId(null)}
                onSent={() => queryClient.invalidateQueries({ queryKey: ["contact-messages"] })}
              />
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default AdminContactMessages;
