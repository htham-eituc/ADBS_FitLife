import { Toast } from "@base-ui/react/toast";
import InfoList from "@/components/shared/InfoList";
import { TierIcon } from "@/icons/tier";
import { UsersIcon } from "@/icons/users";
import { CalendarIcon } from "@/icons/calendar";
import { HeartIcon } from "@/icons/heart";
import { StatCard, StatusBadge } from "@/components/shared/StaffPage";
import { useEffect, useState } from "react";
import DataTable from "@/components/shared/data-table";
import InfoField from "@/components/shared/InfoField";
import { PageHeading } from "@/components/shared/MemberPage";
import SketchDialog from "@/components/shared/SketchDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { TableCell, TableRow } from "@/components/ui/table";
import { HorizontalDotsIcon } from "@/icons/horizontal-dots";
import { UserIcon } from "@/icons/user";
import { tierColor, tierDiscount } from "@/data/front-desk";
import { formatDate, isoDate, money } from "@/data/member";
import { useResource } from "@/hooks/use-resource";
import {
  emptyMemberForm,
  memberApi,
  memberCode,
  toMemberForm,
  type Member,
  type MemberInput,
} from "@/api/members";
import MemberFields from "./members/MemberFields";
import MemberPlans from "./members/MemberPlans";

const cell = "px-4 py-3 text-start text-sm whitespace-nowrap text-gray-700";

const errorMessage = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback;

export default function Members() {
  const members = useResource<Member[]>("/members");
  // DataTable cần khóa id dạng chuỗi cho mỗi dòng
  const rows = (members.data ?? []).map((item) => ({ ...item, id: memberCode(item.member_id) }));

  const [registerOpen, setRegisterOpen] = useState(false);
  const [registerForm, setRegisterForm] = useState<MemberInput>(emptyMemberForm);
  const [registerError, setRegisterError] = useState("");

  const [selected, setSelected] = useState<Member | null>(null);
  const [editForm, setEditForm] = useState<MemberInput>(emptyMemberForm);
  const [editError, setEditError] = useState("");

  const [saving, setSaving] = useState(false);
  const toast = Toast.useToastManager();
  const notify = (description: string) => { toast.add({ title: "Thành công", description }); };

  useEffect(() => {
    window.addEventListener("fitlife:members-changed", members.reload);
    return () => window.removeEventListener("fitlife:members-changed", members.reload);
  }, [members.reload]);

  const newThisMonth = rows.filter(
    (item) => item.reg_date.slice(0, 7) === isoDate(0).slice(0, 7),
  ).length;

  const openRegister = () => {
    setRegisterForm(emptyMemberForm);
    setRegisterError("");
    setRegisterOpen(true);
  };

  const openProfile = (member: Member) => {
    setSelected(member);
    setEditForm(toMemberForm(member));
    setEditError("");
  };

  const register = async () => {
    setSaving(true);
    setRegisterError("");
    try {
      const created = await memberApi.create(registerForm);
      setRegisterOpen(false);
      notify(`Đã tạo hồ sơ ${memberCode(created.member_id)} - ${created.full_name}, mã thẻ ${created.card_code}.`);
    } catch (cause) {
      setRegisterError(errorMessage(cause, "Không tạo được hồ sơ hội viên."));
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    setEditError("");
    try {
      const updated = await memberApi.update(selected.member_id, editForm);
      setSelected(updated);
      setEditForm(toMemberForm(updated));
      notify(`Đã lưu hồ sơ ${memberCode(updated.member_id)}.`);
    } catch (cause) {
      setEditError(errorMessage(cause, "Không lưu được hồ sơ hội viên."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!selected) return;
    if (!window.confirm(`Xóa hồ sơ ${memberCode(selected.member_id)} - ${selected.full_name}?`)) return;
    setSaving(true);
    setEditError("");
    try {
      await memberApi.remove(selected.member_id);
      notify(`Đã xóa hồ sơ ${memberCode(selected.member_id)}.`);
      setSelected(null);
    } catch (cause) {
      setEditError(errorMessage(cause, "Không xóa được hồ sơ hội viên."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Hội viên"
        description="Tra cứu, đăng ký và cập nhật hồ sơ hội viên của FitLife."
        action={
          <Button onClick={openRegister}>
            <UserIcon className="size-5" />
            Đăng ký hội viên
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={<UsersIcon />} tone="primary" label="Tổng hội viên" value={rows.length} />
        <StatCard icon={<CalendarIcon />} tone="info" label="Đăng ký trong tháng" value={newThisMonth} />
        <StatCard
          icon={<HeartIcon />}
          tone="warning"
          label="Cần chăm sóc"
          value={rows.filter((item) => item.status !== "Còn hiệu lực").length}
          hintInTooltip
          hint="Sắp hết hạn, hết hạn hoặc chưa có gói"
        />
      </div>


      {members.loading ? (
        <p role="status" className="py-6 text-sm text-gray-500">Đang tải danh sách hội viên…</p>
      ) : members.error ? (
        <div className="flex items-center gap-3 py-6">
          <p role="alert" className="text-sm text-red-600">{members.error}</p>
          <Button size="sm" variant="outline" onClick={members.reload}>Thử lại</Button>
        </div>
      ) : (
        <DataTable
          title="Danh sách hội viên"
          data={rows}
          columns={["Hội viên", "Số điện thoại", "Hạng", "Gói hiện có", "Trạng thái"]}
          searchLabel="Tìm theo mã, họ tên, SĐT, email hoặc CCCD"
          emptyTitle="Không tìm thấy hội viên"
          emptyDescription="Thử tìm theo số điện thoại, email hoặc CCCD."
          emptyDateLabel="Chưa có hội viên"
          getDate={(item) => item.reg_date}
          getSearchText={(item) =>
            [
              memberCode(item.member_id),
              item.full_name,
              item.phone,
              item.email,
              item.national_id,
              item.card_code,
              item.tier_name,
            ].join(" ")
          }
          renderRow={(item) => (
            <TableRow className="h-16 border-b border-gray-100">
              <TableCell className="min-w-44 py-3 ps-5 text-start sm:ps-6">
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-gray-800">{item.full_name}</span>
                  <span className="text-xs text-gray-500">{memberCode(item.member_id)}</span>
                </div>
              </TableCell>
              <TableCell className={cell}>{item.phone}</TableCell>
              <TableCell className={cell}>
                <Badge size="sm" color={tierColor(item.tier_name)}>
                  <TierIcon tier={item.tier_name} />
                  {item.tier_name}
                </Badge>
              </TableCell>
              <TableCell className={cell}>{item.active_plan_names ?? "—"}</TableCell>
              <TableCell className={cell}>
                <StatusBadge size="sm" status={item.status} />
              </TableCell>
              <TableCell className="min-w-16 py-3 pe-5 text-end whitespace-nowrap sm:pe-6">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Xem hồ sơ ${memberCode(item.member_id)}`}
                  onClick={() => openProfile(item)}
                >
                  <HorizontalDotsIcon className="size-5" />
                </Button>
              </TableCell>
            </TableRow>
          )}
        />
      )}

      <SketchDialog
        open={registerOpen}
        onOpenChange={setRegisterOpen}
        title="Đăng ký hội viên"
        actionLabel={saving ? "Đang tạo…" : "Tạo hồ sơ và cấp thẻ"}
        onAction={register}
        actionDisabled={saving}
      >
        <MemberFields prefix="reg" form={registerForm} onChange={setRegisterForm} />
        <CardDescription>
          Số điện thoại, email và CCCD không được trùng. Mã hội viên và mã thẻ do hệ thống tự cấp.
        </CardDescription>
        {registerError && <p role="alert" className="text-sm text-red-600">{registerError}</p>}
      </SketchDialog>

      <SketchDialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected ? `Hồ sơ ${memberCode(selected.member_id)}` : "Hồ sơ hội viên"}
        actionLabel={saving ? "Đang lưu…" : "Lưu thay đổi"}
        onAction={save}
        actionDisabled={saving}
      >
        {selected && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold text-gray-800">{selected.full_name}</span>
              <Badge color={tierColor(selected.tier_name)}>
                <TierIcon tier={selected.tier_name} />
                {selected.tier_name}
              </Badge>
              <StatusBadge status={selected.status} />
            </div>
            <InfoList>
              <InfoField label="Mã thẻ/QR" value={selected.card_code} />
              <InfoField label="Ngày đăng ký" value={formatDate(selected.reg_date)} />
              <InfoField label="Chi tiêu năm" value={money(selected.year_spending)} />
              <InfoField label="Ưu đãi hiện tại" value={`${tierDiscount(selected.tier_name)}%`} />
            </InfoList>
            <Separator />
            <span className="text-sm font-semibold text-gray-800">Gói của hội viên</span>
            <MemberPlans memberId={selected.member_id} />
            <Separator />
            <MemberFields prefix="edit" form={editForm} onChange={setEditForm} />
            {editError && <p role="alert" className="text-sm text-red-600">{editError}</p>}
            <div>
              <Button size="sm" variant="outline" disabled={saving} onClick={remove}>
                Xóa hồ sơ
              </Button>
              <CardDescription className="mt-2">
                Chỉ xóa được hồ sơ chưa có gói, hóa đơn hoặc lịch sử ra vào.
              </CardDescription>
            </div>
          </>
        )}
      </SketchDialog>
    </div>
  );
}
