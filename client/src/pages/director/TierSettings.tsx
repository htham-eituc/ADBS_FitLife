import { useResource } from '@/hooks/use-resource';
import type { FinanceReport } from '@/api/reports';
import { PageHeading,InfoTable,InfoCell } from '@/components/shared/MemberPage';
import { ResourceState } from '@/components/shared/CatalogForm';
import { money } from '@/data/member';
export default function TierSettings(){
 const data=useResource<FinanceReport>('/reports/finance');
 return <div className="space-y-6"><PageHeading title="Membership tiers" description="Annual spending thresholds, discounts and membership distribution."/><ResourceState loading={data.loading} error={data.error} onRetry={data.reload}/><InfoTable headers={['Tier','Annual spending','Discount','Members']}>{data.data?.tiers.map(t=><tr key={t.tier_id}><InfoCell>{t.tier_name}</InfoCell><InfoCell>{money(t.min_annual_spend)}</InfoCell><InfoCell>{t.discount_pct}%</InfoCell><InfoCell>{t.members}</InfoCell></tr>)}</InfoTable></div>;
}
