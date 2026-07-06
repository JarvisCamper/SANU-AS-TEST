import { useEffect, useState } from "react";

export const OPEN_CART_EVENT = "sanu:open-cart-drawer";

export const openCartDrawer = () => {
  window.dispatchEvent(new Event(OPEN_CART_EVENT));
};

export const useCartDrawer = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener(OPEN_CART_EVENT, handler);
    return () => window.removeEventListener(OPEN_CART_EVENT, handler);
  }, []);
  return [open, setOpen] as const;
};
