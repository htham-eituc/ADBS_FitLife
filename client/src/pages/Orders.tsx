import { invoiceApi, type Invoice, type InvoiceMember } from '@/api/invoices';
import {useResource} from '@/hooks/use-resource';
import {useActiveBranch,selectBranch} from '@/data/active-branch';
import type {Plan,Service,Options} from '@/api/catalog';
import {BranchSelect} from '@/components/shared/CatalogForm';
import { useProducts } from "@/hooks/use-products";
import { storefrontProduct, storefrontPlan } from "@/data/storefront-products";
import { useActiveMember } from "@/data/member-characters";
import { Toast } from "@base-ui/react/toast";
import ProductCatalog, { type CatalogProduct } from "./orders/ProductCatalog";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { BoxIcon } from "@/icons/box";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { useMemberOrders, type CartLine, type Order } from "@/data/member-orders";
import DataTable from "@/components/shared/data-table";
import EmptyState from "@/components/shared/data-table/empty-state";
import InfoField from "@/components/shared/InfoField";
import {
  InfoCell,
  InfoTable,
  PageHeading,
} from "@/components/shared/MemberPage";
import SketchDialog from "@/components/shared/SketchDialog";
import {
  SectionCard,
  StatusBadge,
} from "@/components/shared/StaffPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CartIcon } from "@/icons/cart";
import { XIcon } from "@/icons/x";
import { formatDate, money } from "@/data/member";

export default function Orders() {
  const member = useActiveMember()!;
  const { cart: storedCart, setCart, count } = useMemberOrders();
  const branchId=useActiveBranch();
  const options=useResource<Options>('/catalog/options');
  const plans=useResource<Plan[]>('/service-plans'),services=useResource<Service[]>('/services');
  const branchName=options.data?.branches.find(b=>b.branch_id===branchId)?.name??'Chi nhánh';
  const {products:databaseProducts,loading:listLoading,error:listError,reload:reloadList}=useProducts(branchId);
  const productsLoading=listLoading||plans.loading||services.loading||options.loading;
  const productsError=listError||plans.error||services.error||options.error;
  const reloadProducts=()=>{reloadList();plans.reload();services.reload();options.reload();};
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const tab = requestedTab === "cart" || requestedTab === "orders"
    ? requestedTab
    : "products";
  const setTab = (value: string) => {
    const nextParams = new URLSearchParams(searchParams);
    if (value === "products") nextParams.delete("tab");
    else nextParams.set("tab", value);
    setSearchParams(nextParams);
  };
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selected, setSelected] = useState<Order | null>(null);
  const [placing,setPlacing] = useState(false);
  const [orderError,setOrderError] = useState('');
  const memberPhone=member.phone.replace(/[\s.-]/g,'');
  const account=useResource<InvoiceMember[]>('/invoice-members?member_phone='+encodeURIComponent(memberPhone));
  const orderResource=useResource<Invoice[]>('/invoices?member_phone='+encodeURIComponent(memberPhone));
  const orders:Order[]=(orderResource.data??[]).map(invoice=>({
    id:'HD'+invoice.invoice_id,date:invoice.created_at,branch:invoice.branch_name,branchId:invoice.branch_id,
    receiver:invoice.member_name,phone:invoice.phone,note:'',subtotal:invoice.subtotal,
    discount:invoice.discount,total:invoice.total,status:invoice.status,
    lines:invoice.lines.map(line=>({productId:line.product_id?'SP'+String(line.product_id).padStart(2,'0'):line.plan_code!,name:line.name,price:line.unit_price,quantity:line.quantity})),
  }));
  const receiver=account.data?.[0]?.full_name??member.name;
  const phone=account.data?.[0]?.phone??member.phone;
  const discountPercent=account.data?.[0]?.discount_pct??0;
  const branchOpen=options.data?.branches.some(branch=>branch.branch_id===branchId&&branch.status==='Mở cửa')??false;
  const toast = Toast.useToastManager();
  const notify = (description: string) => {
    toast.add({ title: "Đặt hàng", description });
  };
  const catalog: CatalogProduct[] = [
    ...(plans.data??[])
      .filter(plan=>plan.status==='Đang bán'&&services.data?.some(service=>service.service_id===plan.service_id&&service.branch_ids.includes(branchId)))
      .map(plan=>({...storefrontPlan(plan),available:branchOpen,stockLabel:branchOpen?undefined:'Tạm đóng'})),
    ...databaseProducts
      .filter((product) => product.status === "Đang bán")
      .map(storefrontProduct),
  ];
  const cart = storedCart.map((line) => {
    const product = catalog.find((item) => item.id === line.productId);
    return product ? { ...line, name: product.name, price: product.price } : line;
  });
  const quantityInCart = (id: string) =>
    cart.find((line) => line.productId === id)?.quantity ?? 0;
  const validQuantity = (line: CartLine) => {
    const product = catalog.find((item) => item.id === line.productId);
    return !!product && product.available!==false && Number.isInteger(line.quantity) && line.quantity > 0 &&
      (product.stock === undefined || line.quantity <= product.stock);
  };
  const unavailableCart = cart.some((line) => !catalog.some((product) => product.id === line.productId));
  const invalidCart = !productsLoading && cart.some((line) => !validQuantity(line));
  const subtotal = cart.reduce(
    (sum, line) => sum + (validQuantity(line) ? line.price * line.quantity : 0),
    0,
  );
  const discount = Math.round(subtotal*discountPercent)/100;
  const total = subtotal - discount;
  const canOrder =
    cart.length > 0 && !productsLoading && !productsError && !invalidCart && !placing && branchOpen && !!account.data?.length;

  const canAddProduct = (product: CatalogProduct) =>
    !productsLoading && !productsError && branchOpen && product.available!==false && (product.stock === undefined || quantityInCart(product.id) < product.stock) &&
    !invalidCart;
  const getAvailableQuantity = (product: CatalogProduct) =>
    product.stock === undefined
      ? Number.POSITIVE_INFINITY
      : Math.max(0, product.stock - quantityInCart(product.id));
  const addProduct = (product: CatalogProduct, quantity: number) => {
    if (
      !canAddProduct(product) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > getAvailableQuantity(product)
    )
      return;
    setCart((current) =>
      current.some((line) => line.productId === product.id)
        ? current.map((line) =>
            line.productId === product.id
              ? { ...line, name: product.name, price: product.price, quantity: line.quantity + quantity }
              : line,
          )
        : [
            ...current,
            {
              productId: product.id,
              name: product.name,
              price: product.price,
              quantity,
            },
          ],
    );
    notify(`Đã thêm ${quantity} ${product.name} vào giỏ hàng.`);
  };

  const placeOrder = async () => {
    if(!canOrder)return;setPlacing(true);setOrderError('');
    try {
      const invoice=await invoiceApi.create({branch_id:branchId,member_phone:memberPhone,
        lines:cart.map(line=>databaseProducts.some(product=>'SP'+String(product.product_id).padStart(2,'0')===line.productId)
          ? {product_id:Number(line.productId.slice(2)),quantity:line.quantity}
          : {plan_code:line.productId,quantity:line.quantity})});
      setCart([]);setConfirmOpen(false);setTab('orders');
      notify(`Đã lưu hóa đơn HD${invoice.invoice_id}. Đến ${invoice.branch_name} để thanh toán và nhận hàng.`);
    } catch(cause){setOrderError(cause instanceof Error?cause.message:'Không đặt được hàng.');reloadProducts();}
    finally{setPlacing(false);}
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Đặt hàng"
        description="Chọn sản phẩm và nhận hàng tại chi nhánh."
        action={
          <Button variant="outline" onClick={() => setTab("cart")}>
            <CartIcon />
            Giỏ hàng ({count})
          </Button>
        }
      />
          {productsLoading && <p role="status" className="mb-4 text-sm text-black/60">Đang tải sản phẩm…</p>}
          {productsError && <div role="alert" className="mb-4 flex items-center gap-3 text-sm text-red-600">
            <span>{productsError}</span><Button variant="outline" size="sm" onClick={reloadProducts}>Thử lại</Button>
          </div>}
      <BranchSelect branches={(options.data?.branches??[]).filter(b=>b.status==='Mở cửa')} value={branchId} onChange={selectBranch} id="shop-branch"/>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="products">Sản phẩm</TabsTrigger>
          <TabsTrigger value="cart">Giỏ hàng</TabsTrigger>
          <TabsTrigger value="orders">Đơn đã đặt</TabsTrigger>
        </TabsList>
        <TabsContent value="products">
          <ProductCatalog
            products={catalog}
            branchName={branchName}
            discountPercent={discountPercent}
            tier={account.data?.[0]?.tier_name??'Silver'}
            canAdd={canAddProduct}
            getAvailableQuantity={getAvailableQuantity}
            onAdd={addProduct}
          />
        </TabsContent>
        <TabsContent value="cart">
          {!options.loading&&!branchOpen&&<p role="alert" className="mb-4 text-sm text-red-600">Chi nhánh đang tạm đóng. Hãy chọn chi nhánh đang mở cửa.</p>}
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-4">
              <SectionCard
                title="Giỏ hàng"
                action={
                  <Badge size="sm" color="primary">
                    {count} sản phẩm
                  </Badge>
                }
              >
                <InfoTable
                  headers={[
                    "Sản phẩm",
                    "Đơn giá",
                    "Số lượng",
                    "Thành tiền",
                    "",
                  ]}
                >
                  {cart.length ? (
                    cart.map((line) => (
                      <TableRow key={line.productId}>
                        <InfoCell>
                          <div className="flex items-center gap-3">
                            <Avatar size="lg" className="rounded-lg">
                              <AvatarImage
                                src={catalog.find((product) => product.id === line.productId)?.image || undefined}
                                alt={line.name}
                                className="rounded-lg object-contain"
                              />
                              <AvatarFallback>
                                <BoxIcon />
                              </AvatarFallback>
                            </Avatar>
                            <span>{line.name}</span>
                          </div>
                        </InfoCell>
                        <InfoCell>{money(line.price)}</InfoCell>
                        <InfoCell>
                          <Input
                            type="number"
                            min={1}
                            max={
                              catalog.find(
                                (product) => product.id === line.productId,
                              )?.stock
                            }
                            step={1}
                            value={line.quantity}
                            aria-label={`Số lượng ${line.name}`}
                            aria-invalid={!validQuantity(line)}
                            className="mx-auto w-24 text-center"
                            onChange={(event) =>
                              setCart((current) =>
                                current.map((row) =>
                                  row.productId === line.productId
                                    ? {
                                        ...row,
                                        quantity: Number(event.target.value),
                                      }
                                    : row,
                                ),
                              )
                            }
                          />
                        </InfoCell>
                        <InfoCell>
                          {validQuantity(line)
                            ? money(line.price * line.quantity)
                            : "-"}
                        </InfoCell>
                        <InfoCell>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`Bỏ ${line.name}`}
                            onClick={() => {
                              setCart((current) =>
                                current.filter(
                                  (row) => row.productId !== line.productId,
                                ),
                              );
                            }}
                          >
                            <XIcon />
                          </Button>
                        </InfoCell>
                      </TableRow>
                    ))
                  ) : (
                    <EmptyState
                      colSpan={5}
                      title="Giỏ hàng đang trống"
                      description="Chọn sản phẩm để bắt đầu đặt hàng."
                    />
                  )}
                </InfoTable>
                {invalidCart && !productsError && (
                  <CardDescription role="alert">
                    {unavailableCart
                      ? "Có sản phẩm không còn bán hoặc đã bị xóa. Hãy bỏ sản phẩm đó khỏi giỏ hàng."
                      : "Số lượng phải là số nguyên từ 1 đến số tồn kho hiện có."}
                  </CardDescription>
                )}
              </SectionCard>
              {cart.length > 0 && (
                <SectionCard title="Thông tin nhận hàng">
                  <InfoField label="Hội viên" value={receiver}/>
                  <InfoField label="Số điện thoại" value={phone}/>
                  <InfoField label="Chi nhánh nhận hàng" value={branchName}/>
                  <p className="text-sm text-black/60">Thanh toán tại chi nhánh. Hàng chỉ được trừ kho sau khi nhân viên xác nhận đã thanh toán.</p>
                  {account.loading&&<p role="status">Đang kiểm tra hồ sơ hội viên…</p>}
                  {(account.error||(!account.loading&&!account.data?.length))&&<p role="alert" className="text-sm text-red-600">{account.error||'Hội viên chưa có hồ sơ trong database. Nhờ lễ tân tạo hồ sơ trước khi đặt hàng.'}</p>}
                </SectionCard>
              )}
            </div>
            <SectionCard
              title="Tổng đơn hàng"
              titleClassName="font-bold text-brand-700"
              className="border-brand-200 bg-brand-50"
              action={
                <Badge size="sm" color="primary">
                  {count} sản phẩm
                </Badge>
              }
            >
              <div className="space-y-4">
                <InfoField label="Tổng tiền hàng" value={money(subtotal)} />
                <InfoField
                  label={`Ưu đãi ${account.data?.[0]?.tier_name??'Silver'} (${discountPercent}%)`}
                  value={money(discount)}
                />
                <InfoField
                  label="Dự kiến thanh toán"
                  value={
                    <span className="font-heading text-3xl font-bold text-brand-600 tabular-nums">
                      {money(total)}
                    </span>
                  }
                />
              </div>
              <Separator />
              <InfoField label="Thanh toán" value="Tại quầy khi nhận hàng" />
              <div className="flex flex-col gap-3">
                <Button variant="outline" onClick={() => setTab("products")}>
                  Tiếp tục chọn sản phẩm
                </Button>
                <Button
                  disabled={!canOrder}
                  onClick={() => setConfirmOpen(true)}
                >
                  Đặt hàng
                </Button>
              </div>
            </SectionCard>
          </div>
        </TabsContent>
        <TabsContent value="orders">
          {orderResource.loading&&<p role="status">Đang tải đơn hàng…</p>}
          {orderResource.error&&<p role="alert">{orderResource.error} <Button variant="outline" onClick={orderResource.reload}>Thử lại</Button></p>}
          <DataTable
            title="Đơn hàng của bạn"
            data={orders}
            columns={[
              "Đơn hàng",
              "Ngày đặt",
              "Số lượng",
              "Tổng tiền",
              "Trạng thái",
            ]}
            getDate={(order) => order.date}
            getSearchText={(order) =>
              [
                order.id,
                order.status,
                ...order.lines.map((line) => line.name),
              ].join(" ")
            }
            searchLabel="Tìm đơn hàng"
            emptyDateLabel="Chưa có đơn hàng"
            emptyTitle="Chưa có đơn hàng"
            emptyDescription="Đơn hàng sẽ xuất hiện sau khi bạn xác nhận đặt hàng."
            renderRow={(order) => (
              <TableRow>
                <InfoCell>
                  <span className="font-medium">{order.id}</span>
                </InfoCell>
                <InfoCell>{formatDate(order.date)}</InfoCell>
                <InfoCell>
                  {order.lines.reduce((sum, line) => sum + line.quantity, 0)}
                </InfoCell>
                <InfoCell>{money(order.total)}</InfoCell>
                <InfoCell>
                  <StatusBadge status={order.status} />
                </InfoCell>
                <InfoCell>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelected(order)}
                  >
                    Xem
                  </Button>
                </InfoCell>
              </TableRow>
            )}
          />
        </TabsContent>
      </Tabs>
      <SketchDialog
        open={confirmOpen}
        onOpenChange={open=>{if(!placing)setConfirmOpen(open);}}
        title="Xác nhận đặt hàng"
        actionLabel="Xác nhận đặt hàng"
        onAction={placeOrder}
        actionDisabled={!canOrder}
      >
        {orderError&&<p role="alert" className="text-sm text-red-600">{orderError}</p>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InfoField label="Người nhận" value={receiver} />
          <InfoField label="Số điện thoại" value={phone} />
          <InfoField label="Nhận tại" value={branchName} />
          <InfoField label="Số lượng" value={`${count} sản phẩm`} />
        </div>
        <InfoField
          label="Dự kiến thanh toán tại quầy"
          value={
            <span className="font-semibold text-brand-600">{money(total)}</span>
          }
        />
      </SketchDialog>
      <SketchDialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected ? `Đơn hàng ${selected.id}` : "Chi tiết đơn hàng"}
      >
        {selected && (
          <>
            <StatusBadge status={selected.status} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoField label="Người nhận" value={selected.receiver} />
              <InfoField label="Số điện thoại" value={selected.phone} />
              <InfoField label="Chi nhánh nhận hàng" value={selected.branch} />
              <InfoField label="Ngày đặt" value={formatDate(selected.date)} />
            </div>
            <InfoTable headers={["Sản phẩm", "Số lượng", "Thành tiền"]}>
              {selected.lines.map((line) => (
                <TableRow key={line.productId}>
                  <InfoCell>{line.name}</InfoCell>
                  <InfoCell>{line.quantity}</InfoCell>
                  <InfoCell>{money(line.price * line.quantity)}</InfoCell>
                </TableRow>
              ))}
            </InfoTable>
            <InfoField label="Ưu đãi" value={money(selected.discount)} />
            <InfoField
              label="Dự kiến thanh toán tại quầy"
              value={
                <span className="font-semibold text-brand-600">
                  {money(selected.total)}
                </span>
              }
            />
            {selected.note && (
              <InfoField label="Ghi chú" value={selected.note} />
            )}
          </>
        )}
      </SketchDialog>

    </div>
  );
}
