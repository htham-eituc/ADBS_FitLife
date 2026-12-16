import { useEffect, useState, type FormEvent } from 'react';
import { catalogApi, type Service, type ServiceInput, type Options } from '@/api/catalog';
import { BranchAssignments, ImageUploadField } from '@/components/shared/CatalogForm';
import { FlowbiteForm, FlowbiteField, FlowbiteInput, FlowbiteSelect } from '@/components/shared/FlowbiteForm';

export default function ServiceEditor({ item, services, options, types, onClose }: {
  item: Service | null;
  services: Service[];
  options: Options;
  types: string[];
  onClose: () => void;
}) {
  const available = types.filter(name => name === item?.name || !services.some(s => s.name === name));
  const [draft, setDraft] = useState<ServiceInput>({
    name: item?.name ?? available[0] ?? 'Gym',
    description: item?.description ?? '',
    image_url: item?.image_url ?? null,
    branch_ids: item?.branch_ids ?? [],
  });
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const removedBranches = (item?.branch_ids ?? []).filter(id => !draft.branch_ids.includes(id));
  const warn = removedBranches.length > 0 && (item?.active_member_count ?? 0) > 0;
  const preview = previewUrl || draft.image_url?.trim() || null;

  const chooseFile = (selected: File | undefined) => {
    if (!selected || busy) return;
    setError('');
    if (selected.size > 5 * 1024 * 1024) { setError('Ảnh tối đa 5 MB.'); return; }
    if ((selected.type && !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) ||
      (!selected.type && !/\.(jpe?g|png|webp)$/i.test(selected.name))) {
      setError('Chọn ảnh JPG, PNG hoặc WebP.'); return;
    }
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };
  const clearImage = () => {
    setFile(null);
    setPreviewUrl(null);
    setDraft(current => ({ ...current, image_url: null }));
    setError('');
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !available.length) return;
    if (warn && !draft.confirm_service_removal) {
      setError('Vui lòng xác nhận cảnh báo trước khi gỡ dịch vụ khỏi chi nhánh.'); return;
    }
    setBusy(true);
    setError('');
    try {
      let imageUrl = draft.image_url?.trim() || null;
      if (file) {
        imageUrl = (await catalogApi.uploadServiceImage(file)).image_url;
        setDraft(current => ({ ...current, image_url: imageUrl }));
        setFile(null);
        setPreviewUrl(null);
      }
      await catalogApi.saveService(item?.service_id ?? null, { ...draft, image_url: imageUrl });
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lưu được dịch vụ.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FlowbiteForm title={item ? 'Chỉnh sửa loại dịch vụ' : 'Thêm loại dịch vụ'}
      description="Cập nhật thông tin, hình ảnh và chọn các chi nhánh cung cấp dịch vụ."
      busy={busy} error={error} disabled={!available.length} actionLabel="Lưu dịch vụ" onClose={onClose} onSubmit={save}>
      <FlowbiteField label="Loại dịch vụ" id="service-name">
        <FlowbiteSelect id="service-name" required disabled={!!item?.plan_count} value={draft.name}
          onChange={event => setDraft({ ...draft, name: event.target.value })}>
          {available.map(name => <option key={name} value={name}>{name}</option>)}
        </FlowbiteSelect>
      </FlowbiteField>
      <FlowbiteField label="Mô tả" id="service-description">
        <FlowbiteInput id="service-description" maxLength={300} placeholder="Nhập mô tả dịch vụ"
          value={draft.description ?? ''} onChange={event => setDraft({ ...draft, description: event.target.value })} />
      </FlowbiteField>
      <div className="lg:col-span-2"><ImageUploadField label="Hình ảnh dịch vụ" id="service-image-file" file={file} previewUrl={preview} disabled={busy} onChoose={chooseFile} onRemove={clearImage}/></div>
      <FlowbiteField label="Đường dẫn ảnh (tùy chọn)" id="service-image-url" className="lg:col-span-2">
        <FlowbiteInput id="service-image-url" maxLength={2048} placeholder="Nhập URL ảnh hoặc chọn ảnh ở trên"
          value={draft.image_url ?? ''} onChange={event => {setFile(null);setPreviewUrl(null);setDraft({ ...draft, image_url: event.target.value || null });}} />
      </FlowbiteField>
      {warn && <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm lg:col-span-2">
        <p>Dịch vụ đang có {item?.active_member_count} hội viên có gói còn hiệu lực. Gỡ khỏi {removedBranches.length} chi nhánh không hủy gói của hội viên.</p>
        <label className="flex items-start gap-2">
          <input type="checkbox" required checked={!!draft.confirm_service_removal}
            onChange={event => setDraft({ ...draft, confirm_service_removal: event.target.checked })} />
          Tôi đã đọc cảnh báo và xác nhận gỡ dịch vụ.
        </label>
      </div>}
      <div className="lg:col-span-2">
        <BranchAssignments branches={options.branches} value={draft.branch_ids.map(branch_id => ({ branch_id, quantity: 1 }))}
          onChange={values => setDraft({ ...draft, confirm_service_removal: false, branch_ids: values.map(value => value.branch_id) })} />
      </div>
    </FlowbiteForm>
  );
}
