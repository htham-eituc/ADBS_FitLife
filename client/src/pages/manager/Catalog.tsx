import { useSearchParams } from 'react-router';
import { PageHeading } from '@/components/shared/MemberPage';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import ProductsPanel from './catalog/ProductsPanel';
import BranchesPanel from './catalog/BranchesPanel';
import ServicesPanel from './catalog/ServicesPanel';
import AmenitiesPanel from './catalog/AmenitiesPanel';
import PlansPanel from './catalog/PlansPanel';
const tabNames=['products','branches','services','amenities','plans'];
export default function Catalog() {
  const [params,setParams]=useSearchParams();
  const tab=tabNames.includes(params.get('tab')??'')?params.get('tab')!:'products';
  return <div className="space-y-6">
    <PageHeading title="Quản lý danh mục" description="Quản lý chi nhánh, dịch vụ, tiện ích và sản phẩm."/>
    <Tabs value={tab} onValueChange={value=>{const next=new URLSearchParams(params);next.set('tab',String(value));setParams(next);}}>
      <TabsList aria-label="Danh mục quản lý" className="overflow-y-hidden"><TabsTrigger value="products">Sản phẩm</TabsTrigger><TabsTrigger value="branches">Chi nhánh</TabsTrigger><TabsTrigger value="services">Dịch vụ</TabsTrigger><TabsTrigger value="amenities">Tiện ích</TabsTrigger><TabsTrigger value="plans">Gói dịch vụ</TabsTrigger></TabsList>
      <TabsContent value="products"><ProductsPanel/></TabsContent>
      <TabsContent value="branches"><BranchesPanel/></TabsContent>
      <TabsContent value="services"><ServicesPanel/></TabsContent>
      <TabsContent value="amenities"><AmenitiesPanel/></TabsContent><TabsContent value="plans"><PlansPanel/></TabsContent>
    </Tabs>
  </div>;
}
