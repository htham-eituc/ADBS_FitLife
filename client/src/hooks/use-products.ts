import { useCallback, useEffect, useState } from "react";
import { productApi, type Product } from "@/api/products";

export function useProducts(branchId?: number) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ products: Product[]; loading: boolean; error: string; branchId?: number }>({
    products: [], loading: true, error: "", branchId,
  });
  const reload = useCallback(() => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    setRevision((current) => current + 1);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    productApi.list(controller.signal, branchId).then((products) => {
      if (!controller.signal.aborted) setState({ products, loading: false, error: "", branchId });
    }).catch((cause) => {
      if (!controller.signal.aborted) setState({ products: [], loading: false,
        error: cause instanceof Error ? cause.message : "Không tải được sản phẩm.", branchId });
    });
    return () => controller.abort();
  }, [revision, branchId]);
  useEffect(() => {
    window.addEventListener("fitlife:products-changed", reload);
    window.addEventListener("focus", reload);
    return () => {
      window.removeEventListener("fitlife:products-changed", reload);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);
  return state.branchId === branchId ? { ...state, reload } : { products: [], loading: true, error: "", reload };
}
