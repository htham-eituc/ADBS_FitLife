import { StatusBadge } from "@/components/shared/StaffPage";
import { CardDescription } from "@/components/ui/card";
import { formatDate } from "@/data/member";
import { useResource } from "@/hooks/use-resource";
import type { MemberPlan } from "@/api/members";

// Danh sách gói hội viên đã mua; server cập nhật trạng thái hết hạn trước khi trả về.
export default function MemberPlans({ memberId }: { memberId: number }) {
  const plans = useResource<MemberPlan[]>(`/members/${memberId}/plans`);

  if (plans.loading) return <CardDescription>Đang tải gói của hội viên…</CardDescription>;
  if (plans.error) return <p role="alert" className="text-sm text-red-600">{plans.error}</p>;
  if (!plans.data?.length) return <CardDescription>Hội viên chưa mua gói nào.</CardDescription>;

  return (
    <ul className="space-y-2">
      {plans.data.map((plan) => (
        <li key={plan.member_plan_id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 px-4 py-3">
          <div className="flex flex-col">
            <span className="text-sm font-medium text-gray-800">{plan.plan_name}</span>
            <span className="text-xs text-gray-500">
              {plan.plan_type} · Từ {formatDate(plan.start_date)}
              {plan.end_date ? ` đến ${formatDate(plan.end_date)}` : ""}
              {plan.remaining_sessions !== null ? ` · Còn ${plan.remaining_sessions} buổi` : ""}
            </span>
          </div>
          <StatusBadge size="sm" status={plan.status} />
        </li>
      ))}
    </ul>
  );
}
