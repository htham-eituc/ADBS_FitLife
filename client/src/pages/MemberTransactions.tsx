import { useState } from "react";
import { InfoCell, InfoTable } from "@/components/shared/MemberPage";
import { ResourceState } from "@/components/shared/CatalogForm";
import SavedInvoiceDetails from "@/components/shared/SavedInvoiceDetails";
import { Button } from "@/components/ui/button";
import { Card, CardDescription } from "@/components/ui/card";
import { TableRow } from "@/components/ui/table";
import type { Invoice } from "@/api/invoices";
import { formatDate, money } from "@/data/member";
import { useResource } from "@/hooks/use-resource";

// Hóa đơn đã thanh toán của hội viên đang chọn, mới nhất trước.
export default function MemberTransactions({ phone }: { phone: string }) {
  const query = new URLSearchParams({ member_phone: phone.replace(/[\s.-]/g, ""), status: "Đã thanh toán" });
  const invoices = useResource<Invoice[]>(`/invoices?${query}`);
  const [selected, setSelected] = useState<Invoice | null>(null);

  return (
    <Card>
      <ResourceState loading={invoices.loading} error={invoices.error} onRetry={invoices.reload} />
      {invoices.data && (invoices.data.length ? (
        <InfoTable headers={["Hóa đơn", "Ngày thanh toán", "Chi nhánh", "Nội dung", "Số tiền", "Hình thức", ""]}>
          {invoices.data.map((invoice) => (
            <TableRow key={invoice.invoice_id}>
              <InfoCell>HD{invoice.invoice_id}</InfoCell>
              <InfoCell>{formatDate(invoice.paid_at ?? invoice.created_at)}</InfoCell>
              <InfoCell>{invoice.branch_name}</InfoCell>
              <InfoCell>{invoice.lines.map((line) => `${line.name} × ${line.quantity}`).join(", ")}</InfoCell>
              <InfoCell>{money(invoice.total)}</InfoCell>
              <InfoCell>{invoice.payment_method ?? "—"}</InfoCell>
              <InfoCell>
                <Button size="sm" variant="outline" onClick={() => setSelected(invoice)}>Chi tiết</Button>
              </InfoCell>
            </TableRow>
          ))}
        </InfoTable>
      ) : <CardDescription>Chưa có giao dịch nào.</CardDescription>)}
      <SavedInvoiceDetails invoice={selected} onClose={() => setSelected(null)} />
    </Card>
  );
}
