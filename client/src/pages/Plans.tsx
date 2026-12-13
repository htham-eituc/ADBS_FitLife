import PlanTable from "./plans/plan-table";
import { useEffect, useState } from "react";
import { PageHeading } from "@/components/shared/MemberPage";
import { ResourceState } from "@/components/shared/CatalogForm";
import SketchDialog from "@/components/shared/SketchDialog";
import InfoField from "@/components/shared/InfoField";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate, type ServicePlan } from "@/data/member";
import { useActiveMember } from "@/data/member-characters";
import { useResource } from "@/hooks/use-resource";
import { memberIdFromCode, type MemberPlan } from "@/api/members";

type PlanRow = ServicePlan & { code: string; planType: string };

function remainingText(plan: MemberPlan) {
  if (plan.remaining_sessions === null) {
    return plan.plan_type === "Vé Spa" && plan.status !== "Còn hiệu lực" ? "0 lượt" : "Không giới hạn";
  }
  return plan.plan_type === "Vé Spa" ? `Còn ${plan.remaining_sessions} lượt` : `Còn ${plan.remaining_sessions} buổi`;
}

const toRow = (plan: MemberPlan): PlanRow => ({
  id: String(plan.member_plan_id),
  code: plan.plan_code,
  name: plan.plan_name,
  service: plan.service_name,
  planType: plan.plan_type,
  start: plan.start_date,
  end: plan.end_date,
  remaining: remainingText(plan),
  status: plan.status,
});

// Gói của hội viên đang chọn, lấy từ GET /members/:id/plans; server cập nhật trạng thái hết hạn trước khi trả về.
function MemberPlanList({ memberId }: { memberId: number }) {
  const plans = useResource<MemberPlan[]>(`/members/${memberId}/plans`);
  const rows = (plans.data ?? []).map(toRow);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = rows.find((row) => row.id === selectedId) ?? null;
  const { reload } = plans;

  useEffect(() => {
    window.addEventListener("fitlife:members-changed", reload);
    return () => window.removeEventListener("fitlife:members-changed", reload);
  }, [reload]);

  return (
    <>
      <ResourceState loading={plans.loading} error={plans.error} onRetry={reload} />
      {plans.data && (
        <PlanTable
          title="Gói dịch vụ của bạn"
          data={rows}
          onView={(plan) => setSelectedId(plan.id)}
        />
      )}
      <SketchDialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        title={selected?.name || "Chi tiết gói"}
      >
        {selected && (
          <>
            <Card size="sm" className="bg-gray-50">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
                <Badge color="primary">{selected.service}</Badge>
                <Badge color={selected.status === "Còn hiệu lực" ? "success" : "gray"}>
                  {selected.status}
                </Badge>
              </CardHeader>
              <CardTitle className="text-2xl font-semibold text-brand-600">
                {selected.remaining}
              </CardTitle>
              <CardDescription>Số buổi/lượt sử dụng còn lại</CardDescription>
            </Card>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoField label="Mã gói" value={selected.code} />
              <InfoField label="Loại gói" value={selected.planType} />
              <InfoField
                label="Thời hạn"
                value={
                  selected.end
                    ? formatDate(selected.start) + " – " + formatDate(selected.end)
                    : "Từ " + formatDate(selected.start) + ", không giới hạn"
                }
              />
            </div>
            <Separator />
          </>
        )}
        <Button variant="outline" disabled>
          Liên hệ quầy gia hạn
        </Button>
      </SketchDialog>
    </>
  );
}

export default function Plans({ embedded = false }: { embedded?: boolean }) {
  const active = useActiveMember();
  const memberId = memberIdFromCode(active?.id);
  return (
    <div className="space-y-6">
      {embedded ? (
        <div className="space-y-1">
          <h2 className="text-2xl font-bold">Gói dịch vụ của bạn</h2>
          <CardDescription>Các gói đã mua, thời hạn và số buổi còn lại.</CardDescription>
        </div>
      ) : (
        <PageHeading
          title="Gói dịch vụ"
          description="Các gói đã mua, thời hạn và số buổi còn lại."
        />
      )}
      {memberId === null ? (
        <CardDescription>Chọn một tài khoản hội viên có trong hệ thống để xem gói đã mua.</CardDescription>
      ) : (
        <MemberPlanList key={memberId} memberId={memberId} />
      )}
      <CardDescription>
        Gói có hiệu lực sau thanh toán. Mua hoặc gia hạn được thực hiện tại
        quầy.
      </CardDescription>
    </div>
  );
}
