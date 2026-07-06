import { Card } from "./types";
import { ROUTES } from "./urls";

/** Centralized business contact details — single source of truth */
export const BUSINESS = {
  name: "Sanu AS",
  orgNumber: "936 706 525",
  email: "sanu.as.no@gmail.com",
  senderEmail: "hei@sanu.no",
  phone: "+4792253060",
  country: "Norge",
  instagram: "https://www.instagram.com/sanu.nor?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw==",
  website: "https://sanu.no",
} as const;

//components/BrandStrip
export const CARDS: Card[] = [
  { key: "story", to: ROUTES.about.story },
  { key: "ourCraft", to: ROUTES.about.craft },
];

//Headers
export const indexPaths = ["/", "/baby-produkter", "/hunde-produkter", "/historien"];

export const ABOUT_NAV_ITEMS = [
  {
    label: "about.story.title",
    href: ROUTES.about.story,
  },
  {
    label: "about.ourCraft.title",
    href: ROUTES.about.craft,
  },
];
