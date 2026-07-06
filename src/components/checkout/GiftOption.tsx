import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "react-i18next";


const GIFT_MESSAGE_MAX_LENGTH = 120;

interface Props {
  isGift: boolean;
  message: string;
  onToggle: (value: boolean) => void;
  onMessageChange: (value: string) => void;
}

const GiftOption = ({ isGift, message, onToggle, onMessageChange }: Props) => {
  const { t } = useTranslation();
  return (
    <div>
      <div className="flex items-start gap-3">
        <Checkbox
          id="is-gift"
          checked={isGift}
          onCheckedChange={(c) => onToggle(c === true)}
          className="mt-0.5"
        />
        <div className="flex-1">
          <Label htmlFor="is-gift" className="text-base font-semibold cursor-pointer">
            {t("giftOption.label")}
          </Label>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("giftOption.description")} <span className="font-semibold text-foreground">{t("giftOption.fee")}</span>
          </p>
        </div>
      </div>

      {isGift && (
        <div className="mt-4 space-y-1.5 border-t pt-4">
          <Label htmlFor="gift-message">{t("giftOption.messageLabel")}</Label>
          <Textarea
            id="gift-message"
            placeholder={t("giftOption.messagePlaceholder")}
            value={message}
            onChange={(e) => onMessageChange(e.target.value.slice(0, GIFT_MESSAGE_MAX_LENGTH))}
            maxLength={GIFT_MESSAGE_MAX_LENGTH}
            rows={3}
          />
          <p className="text-xs text-muted-foreground text-right">{message.length}/{GIFT_MESSAGE_MAX_LENGTH}</p>
        </div>
      )}
    </div>
  );
};

export default GiftOption;
