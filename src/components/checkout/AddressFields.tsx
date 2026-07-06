import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface AddressFormValues {
  name: string;
  phone: string;
  street: string;
  streetNumber: string;
  zip: string;
  city: string;
}

interface Props {
  prefix: string;
  values: AddressFormValues;
  errors: Partial<Record<keyof AddressFormValues, string>>;
  onChange: (field: keyof AddressFormValues, value: string) => void;
  showPhone?: boolean;
  showAddress?: boolean;
}

const AddressFields = ({
  prefix,
  values,
  errors,
  onChange,
  showPhone = true,
  showAddress = true,
}: Props) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      {showAddress && (
        <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-sm">
          <span className="text-muted-foreground">{t("address.country")}</span>
          <span className="font-medium">🇳🇴 {t("address.countryName")}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-name`}>{t("address.fullName")}</Label>
        <Input
          id={`${prefix}-name`}
          placeholder={t("address.fullNamePlaceholder")}
          value={values.name}
          onChange={(e) => onChange("name", e.target.value)}
        />
        {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
      </div>

      {showPhone && (
        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-phone`}>{t("address.phone")}</Label>
          <Input
            id={`${prefix}-phone`}
            type="tel"
            placeholder={t("address.phonePlaceholder")}
            value={values.phone}
            onChange={(e) => onChange("phone", e.target.value)}
          />
          {errors.phone && <p className="text-sm text-destructive">{errors.phone}</p>}
        </div>
      )}

      {showAddress && (
        <>
          <div className="grid grid-cols-[1fr_auto] gap-4">
            <div className="space-y-1.5">
              <Label htmlFor={`${prefix}-street`}>{t("address.street")}</Label>
              <Input
                id={`${prefix}-street`}
                placeholder={t("address.streetPlaceholder")}
                value={values.street}
                onChange={(e) => onChange("street", e.target.value)}
              />
              {errors.street && <p className="text-sm text-destructive">{errors.street}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${prefix}-streetNumber`}>{t("address.streetNumber")}</Label>
              <Input
                id={`${prefix}-streetNumber`}
                placeholder={t("address.streetNumberPlaceholder")}
                className="w-24"
                value={values.streetNumber}
                onChange={(e) => onChange("streetNumber", e.target.value)}
              />
              {errors.streetNumber && <p className="text-sm text-destructive">{errors.streetNumber}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor={`${prefix}-zip`}>{t("address.zip")}</Label>
              <Input
                id={`${prefix}-zip`}
                placeholder={t("address.zipPlaceholder")}
                maxLength={4}
                inputMode="numeric"
                value={values.zip}
                onChange={(e) => onChange("zip", e.target.value.replace(/\D/g, ""))}
              />
              {errors.zip && <p className="text-sm text-destructive">{errors.zip}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${prefix}-city`}>{t("address.city")}</Label>
              <Input
                id={`${prefix}-city`}
                placeholder={t("address.cityPlaceholder")}
                value={values.city}
                onChange={(e) => onChange("city", e.target.value)}
              />
              {errors.city && <p className="text-sm text-destructive">{errors.city}</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AddressFields;
