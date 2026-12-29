const { sql, poolPromise } = require('../config/database');
const { transaction } = require('./transaction');
const inventoryRepository = require('./inventoryRepository');

function invoiceDataError(number, message) {
  const error = new Error(message);
  error.number = number;
  return error;
}

async function getMembers(phone = null) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('phone', sql.VarChar(20), phone)
    .query(`
      SELECT m.member_id, m.full_name, m.phone, m.email, t.tier_name, t.discount_pct
      FROM dbo.MEMBER m
      CROSS APPLY (
        SELECT TOP (1) tier_name, discount_pct
        FROM dbo.TIER
        WHERE min_annual_spend <= COALESCE((
          SELECT spending FROM dbo.MEMBER_YEAR_STAT
          WHERE member_id = m.member_id AND [year] = YEAR(GETDATE())
        ), 0)
        ORDER BY min_annual_spend DESC
      ) t
      WHERE @phone IS NULL OR m.phone = @phone
      ORDER BY m.member_id;
    `);

  return result.recordset;
}

async function getInvoices({ branchId = null, memberPhone = null, invoiceId = null, from = null, to = null, status = null, limit = null } = {}) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branch', sql.Int, branchId)
    .input('phone', sql.VarChar(20), memberPhone)
    .input('id', sql.Int, invoiceId)
    .input('limit', sql.Int, limit ?? 2147483647)
    .input('from', sql.Date, from).input('to', sql.Date, to).input('status', sql.NVarChar(20), status)
    .query(`
      SELECT TOP (@limit)
        i.invoice_id, i.member_id, i.branch_id, i.staff_id, i.applied_tier_id,
        i.status, i.payment_method, i.discount,
        m.full_name AS member_name, m.phone, m.email,
        b.name AS branch_name, s.full_name AS staff_name, t.tier_name,
        CONVERT(VARCHAR(19), i.created_at, 126) AS created_at,
        CONVERT(VARCHAR(19), i.paid_at, 126) AS paid_at,
        totals.subtotal, totals.subtotal - i.discount AS total
      INTO #invoices
      FROM dbo.INVOICE i
      JOIN dbo.MEMBER m ON m.member_id = i.member_id
      JOIN dbo.BRANCH b ON b.branch_id = i.branch_id
      JOIN dbo.STAFF s ON s.staff_id = i.staff_id
      JOIN dbo.TIER t ON t.tier_id = i.applied_tier_id
      CROSS APPLY (
        SELECT COALESCE(SUM(CONVERT(DECIMAL(19,2), quantity) * unit_price), 0) AS subtotal
        FROM dbo.INVOICE_LINE WHERE invoice_id = i.invoice_id
      ) totals
      WHERE (@branch IS NULL OR i.branch_id = @branch)
        AND (@phone IS NULL OR m.phone = @phone)
        AND (@id IS NULL OR i.invoice_id = @id)
        AND (@from IS NULL OR i.created_at >= @from)
        AND (@to IS NULL OR i.created_at < DATEADD(day,1,@to))
        AND (@status IS NULL OR i.status = @status)
      ORDER BY i.created_at DESC, i.invoice_id DESC;

      SELECT * FROM #invoices ORDER BY created_at DESC, invoice_id DESC;

      SELECT l.*, p.product_id, pl.plan_code, COALESCE(p.name, sp.name) AS name
      FROM dbo.INVOICE_LINE l
      LEFT JOIN dbo.PRODUCT_LINE productLine
        ON productLine.invoice_id = l.invoice_id AND productLine.line_no = l.line_no
      LEFT JOIN dbo.PRODUCT p ON p.product_id = productLine.product_id
      LEFT JOIN dbo.PLAN_LINE pl ON pl.invoice_id = l.invoice_id AND pl.line_no = l.line_no
      LEFT JOIN dbo.SERVICE_PLAN sp ON sp.plan_code = pl.plan_code
      WHERE l.invoice_id IN (SELECT invoice_id FROM #invoices)
      ORDER BY l.line_no;

      SELECT * FROM dbo.PAYMENT_TXN
      WHERE invoice_id IN (SELECT invoice_id FROM #invoices)
      ORDER BY txn_id;

      DROP TABLE #invoices;
    `);

  const [invoices, lines, payments] = result.recordsets;
  return invoices.map(invoice => ({
    ...invoice,
    lines: lines.filter(line => line.invoice_id === invoice.invoice_id),
    payments: payments.filter(payment => payment.invoice_id === invoice.invoice_id),
  }));
}

async function checkBranch(databaseTransaction, branchId) {
  const result = await new sql.Request(databaseTransaction)
    .input('branch', sql.Int, branchId)
    .query('SELECT status FROM dbo.BRANCH WITH (HOLDLOCK) WHERE branch_id = @branch;');

  const branch = result.recordset[0];
  if (!branch || branch.status !== 'Mở cửa') {
    throw invoiceDataError(50002, 'Chi nhánh không mở cửa để bán hàng.');
  }
}

async function getPlanForSale(databaseTransaction, branchId, planCode) {
  const result = await new sql.Request(databaseTransaction)
    .input('branch', sql.Int, branchId)
    .input('plan', sql.VarChar(30), planCode)
    .query(`
      SELECT p.price, p.status, p.name, pt.session_count,
        CASE WHEN spa.plan_code IS NOT NULL THEN 1 ELSE 0 END AS spa,
        CASE WHEN bs.branch_id IS NOT NULL THEN 1 ELSE 0 END AS offered
      FROM dbo.SERVICE_PLAN p WITH (HOLDLOCK)
      LEFT JOIN dbo.BRANCH_SERVICE bs ON bs.service_id = p.service_id AND bs.branch_id = @branch
      LEFT JOIN dbo.PT_PLAN pt ON pt.plan_code = p.plan_code
      LEFT JOIN dbo.SPA_TICKET spa ON spa.plan_code = p.plan_code
      WHERE p.plan_code = @plan;
    `);

  return result.recordset[0];
}

// Product and stock locks are held until the invoice transaction commits.
async function priceLines(databaseTransaction, branchId, lines) {
  const sortedLines = [...lines].sort((first, second) =>
    String(first.product_id ?? first.plan_code).localeCompare(String(second.product_id ?? second.plan_code))
  );
  const pricedLines = [];

  for (const line of sortedLines) {
    let item;
    if (line.product_id) {
      item = await inventoryRepository.getProductForSale(databaseTransaction, branchId, line.product_id);
      if (item && (item.stock ?? 0) < line.quantity) {
        throw invoiceDataError(50002, `${item.name}: không đủ tồn tại chi nhánh đã chọn.`);
      }
    } else {
      item = await getPlanForSale(databaseTransaction, branchId, line.plan_code);
      if (item && !item.offered) {
        throw invoiceDataError(50002, `${item.name}: chi nhánh không cung cấp dịch vụ này.`);
      }
    }

    if (!item) {
      throw invoiceDataError(50004, 'Mặt hàng không còn tồn tại.');
    }
    if (item.status !== 'Đang bán') {
      throw invoiceDataError(50002, `${item.name}: đã ngừng bán.`);
    }

    pricedLines.push({
      ...line,
      unit_price: item.price,
      sessions: item.spa ? 1 : item.session_count ?? null,
    });
  }

  const cents = pricedLines.reduce((sum, line) => sum + Math.round(line.unit_price * 100) * line.quantity, 0);
  if (!Number.isSafeInteger(cents) || cents > 100000000000000) {
    throw invoiceDataError(50001, 'Tổng hóa đơn vượt giới hạn cho phép.');
  }

  return { lines: pricedLines, subtotal: cents / 100 };
}

async function getInvoiceContext(databaseTransaction, invoice) {
  const result = await new sql.Request(databaseTransaction)
    .input('member', sql.Int, invoice.member_id ?? null)
    .input('phone', sql.VarChar(20), invoice.member_phone)
    .input('branch', sql.Int, invoice.branch_id)
    .query(`
      SELECT m.member_id, t.tier_id, t.discount_pct FROM dbo.MEMBER m
      CROSS APPLY (
        SELECT TOP (1) tier_id, discount_pct FROM dbo.TIER
        WHERE min_annual_spend <= COALESCE((
          SELECT spending FROM dbo.MEMBER_YEAR_STAT
          WHERE member_id = m.member_id AND [year] = YEAR(GETDATE())
        ), 0)
        ORDER BY min_annual_spend DESC
      ) t
      WHERE (@member IS NOT NULL AND m.member_id = @member)
        OR (@member IS NULL AND m.phone = @phone);

      SELECT TOP (1) staff_id FROM dbo.WORK_ASSIGNMENT
      WHERE branch_id = @branch AND start_date <= CAST(GETDATE() AS DATE)
        AND (end_date IS NULL OR end_date >= CAST(GETDATE() AS DATE))
        AND position IN (N'Nhân viên bán hàng', N'Lễ tân', N'Quản lý chi nhánh')
      ORDER BY CASE WHEN position = N'Nhân viên bán hàng' THEN 0 ELSE 1 END, staff_id;
    `);

  const member = result.recordsets[0][0];
  const staff = result.recordsets[1][0];
  if (!member) {
    throw invoiceDataError(50001, 'Hội viên chưa có hồ sơ trong database. Nhờ lễ tân tạo hồ sơ trước khi đặt hàng.');
  }
  if (!staff) {
    throw invoiceDataError(50001, 'Chi nhánh chưa có nhân viên phù hợp để lập hóa đơn.');
  }

  return { member, staff };
}

async function insertInvoiceLines(databaseTransaction, invoiceId, lines) {
  for (const line of lines) {
    await new sql.Request(databaseTransaction)
      .input('id', sql.Int, invoiceId)
      .input('line', sql.Int, line.line_no)
      .input('quantity', sql.Int, line.quantity)
      .input('price', sql.Decimal(19, 2), line.unit_price)
      .input('product', sql.Int, line.product_id ?? null)
      .input('plan', sql.VarChar(30), line.plan_code ?? null)
      .query(`
        INSERT dbo.INVOICE_LINE(invoice_id, line_no, quantity, unit_price, invoice_line_type)
        VALUES(@id, @line, @quantity, @price, CASE WHEN @product IS NOT NULL THEN 'PRODUCT_LINE' ELSE 'PLAN_LINE' END);

        IF @product IS NOT NULL INSERT dbo.PRODUCT_LINE VALUES(@id, @line, @product);
        ELSE INSERT dbo.PLAN_LINE VALUES(@id, @line, @plan);
      `);
  }
}

async function createInvoice(invoice) {
  const invoiceId = await transaction(async databaseTransaction => {
    await checkBranch(databaseTransaction, invoice.branch_id);
    const { member, staff } = await getInvoiceContext(databaseTransaction, invoice);
    const lines = invoice.lines.map((line, index) => ({ ...line, line_no: index + 1 }));
    const priced = await priceLines(databaseTransaction, invoice.branch_id, lines);
    const discount = Math.round(priced.subtotal * member.discount_pct) / 100;

    const result = await new sql.Request(databaseTransaction)
      .input('member', sql.Int, member.member_id)
      .input('branch', sql.Int, invoice.branch_id)
      .input('staff', sql.Int, staff.staff_id)
      .input('tier', sql.Int, member.tier_id)
      .input('discount', sql.Decimal(19, 2), discount)
      .query(`
        DECLARE @ids TABLE(id INT);
        INSERT dbo.INVOICE(member_id, branch_id, staff_id, applied_tier_id, created_at, status, discount)
        OUTPUT INSERTED.invoice_id INTO @ids
        VALUES(@member, @branch, @staff, @tier, SYSDATETIME(), N'Chờ thanh toán', @discount);
        SELECT id FROM @ids;
      `);

    const id = result.recordset[0].id;
    await insertInvoiceLines(databaseTransaction, id, priced.lines);
    return id;
  });

  return (await getInvoices({ invoiceId }))[0];
}

async function getInvoiceForPayment(databaseTransaction, invoiceId) {
  const result = await new sql.Request(databaseTransaction)
    .input('id', sql.Int, invoiceId)
    .query(`
      SELECT i.*, t.discount_pct FROM dbo.INVOICE i WITH (UPDLOCK, HOLDLOCK)
      JOIN dbo.TIER t ON t.tier_id = i.applied_tier_id WHERE i.invoice_id = @id;

      SELECT l.*, p.product_id, pl.plan_code FROM dbo.INVOICE_LINE l
      LEFT JOIN dbo.PRODUCT_LINE p ON p.invoice_id = l.invoice_id AND p.line_no = l.line_no
      LEFT JOIN dbo.PLAN_LINE pl ON pl.invoice_id = l.invoice_id AND pl.line_no = l.line_no
      WHERE l.invoice_id = @id;
    `);

  return { invoice: result.recordsets[0][0], lines: result.recordsets[1] };
}

async function updateInvoicePrices(databaseTransaction, invoiceId, pricedLines, discount) {
  for (const line of pricedLines) {
    await new sql.Request(databaseTransaction)
      .input('id', sql.Int, invoiceId)
      .input('line', sql.Int, line.line_no)
      .input('price', sql.Decimal(19, 2), line.unit_price)
      .query('UPDATE dbo.INVOICE_LINE SET unit_price = @price WHERE invoice_id = @id AND line_no = @line;');
  }

  await new sql.Request(databaseTransaction)
    .input('id', sql.Int, invoiceId)
    .input('discount', sql.Decimal(19, 2), discount)
    .query('UPDATE dbo.INVOICE SET discount = @discount WHERE invoice_id = @id;');
}

function hasAcceptedPrices(payment, total, lines) {
  return Math.round(payment.expected_total * 100) === Math.round(total * 100)
    && payment.expected_prices.length === lines.length
    && lines.every(line => payment.expected_prices.some(expected =>
      expected.line_no === line.line_no && Math.round(expected.unit_price * 100) === Math.round(line.unit_price * 100)
    ));
}

async function applyPurchasedLines(databaseTransaction, invoice, lines) {
  // Serialize plan renewals for the same member across different invoices.
  await new sql.Request(databaseTransaction).input('member',sql.Int,invoice.member_id)
    .query('SELECT member_id FROM dbo.MEMBER WITH(UPDLOCK,HOLDLOCK) WHERE member_id=@member;');
  for (const line of lines) {
    if (line.product_id) {
      await inventoryRepository.deductStockInTransaction(
        databaseTransaction, invoice.branch_id, line.product_id, line.quantity
      );
    } else {
      await new sql.Request(databaseTransaction)
        .input('member', sql.Int, invoice.member_id)
        .input('plan', sql.VarChar(30), line.plan_code)
        .input('sessions', sql.Int, line.sessions)
        .input('quantity', sql.Int, line.quantity)
        .query(`
          DECLARE @n INT = 0,@start DATE,@service INT;
          SELECT @service=service_id FROM dbo.SERVICE_PLAN WHERE plan_code=@plan;
          WHILE @n < @quantity BEGIN
            SET @start=CAST(GETDATE() AS DATE);
            IF EXISTS(SELECT 1 FROM dbo.TERM_PLAN WHERE plan_code=@plan)
            BEGIN
              DECLARE @last_end DATE;
              SET @last_end=NULL;
              SELECT @last_end=MAX(DATEADD(month,t.duration_months,mp.start_date))
              FROM dbo.MEMBER_PLAN mp WITH(UPDLOCK,HOLDLOCK)
              JOIN dbo.TERM_PLAN t ON t.plan_code=mp.plan_code JOIN dbo.SERVICE_PLAN sp ON sp.plan_code=mp.plan_code
              WHERE mp.member_id=@member AND sp.service_id=@service AND mp.status=N'Còn hiệu lực';
              IF @last_end>@start SET @start=@last_end;
            END;
            INSERT dbo.MEMBER_PLAN(member_id, plan_code, start_date, remaining_sessions, status)
            VALUES(@member, @plan, @start, @sessions, N'Còn hiệu lực');
            SET @n = @n + 1;
          END;
        `);
    }
  }
}

async function recordPayment(databaseTransaction, invoice, payment, total, lines) {
  await new sql.Request(databaseTransaction)
    .input('id', sql.Int, invoice.invoice_id)
    .input('amount', sql.Decimal(19, 2), total)
    .query(`
      INSERT dbo.PAYMENT_TXN(invoice_id, amount, result, txn_time)
      VALUES(@id, @amount, N'Thành công', SYSDATETIME());
    `);

  await applyPurchasedLines(databaseTransaction, invoice, lines);

  await new sql.Request(databaseTransaction)
    .input('id', sql.Int, invoice.invoice_id)
    .input('member', sql.Int, invoice.member_id)
    .input('method', sql.NVarChar(20), payment.method)
    .input('total', sql.Decimal(19, 2), total)
    .input('points', sql.BigInt, Math.floor(total / 100000))
    .query(`
      UPDATE dbo.INVOICE
      SET status = N'Đã thanh toán', payment_method = @method, paid_at = SYSDATETIME()
      WHERE invoice_id = @id;

      INSERT dbo.POINT_TRANSACTION(invoice_id, points, created_at)
      VALUES(@id, @points, SYSDATETIME());

      UPDATE dbo.MEMBER_YEAR_STAT WITH (UPDLOCK, HOLDLOCK)
      SET points = points + @points, spending = spending + @total
      WHERE member_id = @member AND [year] = YEAR(GETDATE());

      IF @@ROWCOUNT = 0
        INSERT dbo.MEMBER_YEAR_STAT(member_id, [year], points, spending)
        VALUES(@member, YEAR(GETDATE()), @points, @total);
    `);
}

async function confirmPayment(invoiceId, payment) {
  const outcome = await transaction(async databaseTransaction => {
    const { invoice, lines } = await getInvoiceForPayment(databaseTransaction, invoiceId);
    if (!invoice) {
      throw invoiceDataError(50004, 'Không tìm thấy hóa đơn.');
    }
    if (invoice.status === 'Đã thanh toán') {
      return 'already_paid';
    }
    if (invoice.status !== 'Chờ thanh toán') {
      throw invoiceDataError(50002, 'Hóa đơn không còn chờ thanh toán.');
    }

    await checkBranch(databaseTransaction, invoice.branch_id);
    if (!lines.length) {
      throw invoiceDataError(50001, 'Hóa đơn không có mặt hàng.');
    }

    const priced = await priceLines(databaseTransaction, invoice.branch_id, lines);
    const discount = Math.round(priced.subtotal * invoice.discount_pct) / 100;
    const total = Math.round((priced.subtotal - discount) * 100) / 100;
    await updateInvoicePrices(databaseTransaction, invoiceId, priced.lines, discount);
    if (!hasAcceptedPrices(payment, total, priced.lines)) {
      return 'price_changed';
    }

    if ((payment.method === 'Tiền mặt' && payment.cash_received < total) ||
        (payment.method === 'Mô phỏng' && payment.simulated_result === 'failure')) {
      await new sql.Request(databaseTransaction)
        .input('id', sql.Int, invoiceId)
        .input('amount', sql.Decimal(19, 2), payment.method === 'Tiền mặt' ? payment.cash_received : total)
        .query("INSERT dbo.PAYMENT_TXN(invoice_id, amount, result, txn_time) VALUES(@id, @amount, N'Thất bại', SYSDATETIME());");
      return 'failed';
    }

    const before = await new sql.Request(databaseTransaction).input('member', sql.Int, invoice.member_id).query(`
      SELECT COALESCE((SELECT spending FROM dbo.MEMBER_YEAR_STAT WITH (UPDLOCK,HOLDLOCK)
        WHERE member_id=@member AND [year]=YEAR(GETDATE())),0) AS spending;
    `);
    const spending = before.recordset[0].spending;

    await recordPayment(databaseTransaction, invoice, payment, total, priced.lines);
    const tiers = await new sql.Request(databaseTransaction)
      .input('before', sql.Decimal(19,2), spending).input('after', sql.Decimal(19,2), spending + total)
      .query(`SELECT (SELECT TOP (1) tier_name FROM dbo.TIER WHERE min_annual_spend<=@before ORDER BY min_annual_spend DESC) AS old_tier,
        (SELECT TOP (1) tier_name FROM dbo.TIER WHERE min_annual_spend<=@after ORDER BY min_annual_spend DESC) AS new_tier;`);
    return { status: 'paid', tier: tiers.recordset[0] };
  });

  return { outcome: typeof outcome === 'string' ? outcome : outcome.status,
    tier_upgrade: typeof outcome === 'object' && outcome.tier.old_tier !== outcome.tier.new_tier ? outcome.tier : null,
    invoice: (await getInvoices({ invoiceId }))[0] };
}

module.exports = { getMembers, getInvoices, createInvoice, confirmPayment };
