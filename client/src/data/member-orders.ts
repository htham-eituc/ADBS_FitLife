import { getActiveMember, useActiveMember } from "./member-characters";
import { useSyncExternalStore, type SetStateAction } from "react";

export type CartLine = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
};
export type Order = {
  id: string;
  date: string;
  branch: string;
  branchId?: number;
  receiver: string;
  phone: string;
  note: string;
  lines: CartLine[];
  subtotal: number;
  discount: number;
  total: number;
  status: "Chờ thanh toán" | "Đã thanh toán";
};

// Only the cart is local. Submitted orders are persisted as invoices by the API.
type MemberOrders = { cart: CartLine[] };
const states = new Map<string, MemberOrders>();
const memberKey = () => getActiveMember()?.id ?? "guest";
const getState = () => {
  const key = memberKey();
  if (!states.has(key)) states.set(key, { cart: [] });
  return states.get(key)!;
};
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const getSnapshot = getState;

function setCart(update: SetStateAction<CartLine[]>) {
  const state = getState();
  states.set(memberKey(), {
    ...state,
    cart: typeof update === "function" ? update(state.cart) : update,
  });
  listeners.forEach((listener) => listener());
}

export function useMemberOrders() {
  useActiveMember();
  const snapshot = useSyncExternalStore(subscribe, getSnapshot);
  const count = snapshot.cart.reduce(
    (sum, line) =>
      sum + (Number.isInteger(line.quantity) && line.quantity > 0 ? line.quantity : 0),
    0,
  );
  return { ...snapshot, count, setCart };
}
