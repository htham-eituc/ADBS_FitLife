import type { ChangeEvent } from "react";
import { FormInput, SelectField } from "@/components/shared/StaffPage";
import { isoDate } from "@/data/member";
import { MEMBER_GENDERS, type MemberGender, type MemberInput } from "@/api/members";

// Các ô nhập hồ sơ hội viên, dùng chung cho form đăng ký và form sửa.
export default function MemberFields({
  prefix,
  form,
  onChange,
}: {
  prefix: string;
  form: MemberInput;
  onChange: (form: MemberInput) => void;
}) {
  const set = (key: keyof MemberInput) => (event: ChangeEvent<HTMLInputElement>) =>
    onChange({ ...form, [key]: event.target.value });

  return (
    <>
      <FormInput id={`${prefix}-name`} label="Họ tên" autoComplete="off" maxLength={150}
        value={form.full_name} onChange={set("full_name")} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormInput id={`${prefix}-phone`} label="Số điện thoại" type="tel" maxLength={20}
          value={form.phone} onChange={set("phone")} />
        <FormInput id={`${prefix}-email`} label="Email" type="email" maxLength={254}
          value={form.email} onChange={set("email")} />
        <FormInput id={`${prefix}-idcard`} label="Số CCCD" inputMode="numeric" maxLength={12}
          value={form.national_id} onChange={set("national_id")} />
        <SelectField label="Giới tính" value={form.gender} options={[...MEMBER_GENDERS]}
          onChange={(gender) => onChange({ ...form, gender: gender as MemberGender })} />
        <FormInput id={`${prefix}-birthday`} label="Ngày sinh" type="date" max={isoDate(0)}
          description="Hội viên phải đủ 16 tuổi."
          value={form.dob} onChange={set("dob")} />
      </div>
    </>
  );
}
