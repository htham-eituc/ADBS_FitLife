const { sql, poolPromise } = require('../config/database');
const { transaction } = require('./transaction');

function catalogDataError(number, message) {
  const error = new Error(message);
  error.number = number;
  return error;
}

async function getServices() {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT s.*,
      (SELECT COUNT(*) FROM dbo.SERVICE_PLAN p WHERE p.service_id = s.service_id) AS plan_count
    FROM dbo.SERVICE s ORDER BY s.service_id;
    SELECT branch_id, service_id FROM dbo.BRANCH_SERVICE;
  `);
  const [services, branches] = result.recordsets;
  return services.map(service => ({
    ...service,
    branch_ids: branches.filter(branch => branch.service_id === service.service_id).map(branch => branch.branch_id),
  }));
}

async function saveService(id, service) {
  const savedId = await transaction(async databaseTransaction => {
    let serviceId = id;
    const request = new sql.Request(databaseTransaction)
      .input('name', sql.NVarChar(30), service.name)
      .input('desc', sql.NVarChar(300), service.description?.trim() || null)
      .input('image', sql.NVarChar(2048), service.image_url || null);

    if (id) {
      const existing = await new sql.Request(databaseTransaction)
        .input('id', sql.Int, id)
        .query('SELECT name FROM dbo.SERVICE WITH (UPDLOCK, HOLDLOCK) WHERE service_id = @id;');
      const previous = existing.recordset[0];
      if (!previous) {
        throw catalogDataError(50004, 'Không tìm thấy dịch vụ.');
      }
      if (previous.name !== service.name) {
        const plans = await new sql.Request(databaseTransaction)
          .input('id', sql.Int, id)
          .query('SELECT 1 FROM dbo.SERVICE_PLAN WHERE service_id = @id;');
        if (plans.recordset.length) {
          throw catalogDataError(50002, 'Dịch vụ đã có gói, không thể đổi loại.');
        }
      }

      await request.input('id', sql.Int, id).query(`
        UPDATE dbo.SERVICE SET name = @name, description = @desc, image_url = @image WHERE service_id = @id;
        DELETE FROM dbo.BRANCH_SERVICE WHERE service_id = @id;
      `);
    } else {
      const result = await request.query(`
        INSERT INTO dbo.SERVICE(name, description, image_url)
        OUTPUT INSERTED.service_id VALUES(@name, @desc, @image);
      `);
      serviceId = result.recordset[0].service_id;
    }

    for (const branchId of service.branch_ids) {
      await new sql.Request(databaseTransaction)
        .input('branch', sql.Int, branchId)
        .input('service', sql.Int, serviceId)
        .query('INSERT INTO dbo.BRANCH_SERVICE(branch_id, service_id) VALUES(@branch, @service);');
    }
    return serviceId;
  });

  return (await getServices()).find(service => service.service_id === savedId);
}

async function deleteService(id) {
  return transaction(async databaseTransaction => {
    const result = await new sql.Request(databaseTransaction)
      .input('id', sql.Int, id)
      .query(`
        DELETE FROM dbo.BRANCH_SERVICE WHERE service_id = @id;
        DELETE FROM dbo.SERVICE OUTPUT DELETED.service_id WHERE service_id = @id;
      `);
    if (!result.recordset?.length) {
      throw catalogDataError(50004, 'Không tìm thấy dịch vụ.');
    }
  });
}

async function getPlans() {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT p.*, s.name AS service_name,
      COALESCE(t.duration_months, pt.duration_months) AS duration_months, pt.session_count,
      (SELECT COUNT(*) FROM dbo.MEMBER_PLAN m WHERE m.plan_code = p.plan_code)
        + (SELECT COUNT(*) FROM dbo.PLAN_LINE l WHERE l.plan_code = p.plan_code) AS usage_count
    FROM dbo.SERVICE_PLAN p
    JOIN dbo.SERVICE s ON s.service_id = p.service_id
    LEFT JOIN dbo.TERM_PLAN t ON t.plan_code = p.plan_code
    LEFT JOIN dbo.PT_PLAN pt ON pt.plan_code = p.plan_code
    ORDER BY CASE WHEN p.plan_code LIKE 'PLAN-%' THEN 0 ELSE 1 END,
      TRY_CONVERT(BIGINT, SUBSTRING(p.plan_code, 6, 25)) DESC, p.plan_code DESC;
  `);
  return result.recordset;
}

function validatePlanType(service, plan) {
  if (service.name === 'Spa' && (plan.duration_months != null || plan.session_count != null)) {
    throw catalogDataError(50001, 'Vé Spa không có thời hạn hay số buổi PT.');
  }
  if (service.name === 'PT' && (![3, 6, 12].includes(plan.duration_months) || !plan.session_count)) {
    throw catalogDataError(50001, 'Gói PT cần thời hạn và số buổi.');
  }
  if (!['Spa', 'PT'].includes(service.name) && (![3, 6, 12].includes(plan.duration_months) || plan.session_count != null)) {
    throw catalogDataError(50001, 'Gói tập cần thời hạn 3, 6 hoặc 12 tháng và không có số buổi PT.');
  }
}

async function getPlanInTransaction(databaseTransaction, code) {
  const result = await new sql.Request(databaseTransaction)
    .input('code', sql.VarChar(30), code)
    .query(`
      SELECT p.service_id, t.duration_months AS term_months,
        COALESCE(t.duration_months, pt.duration_months) AS duration_months, pt.session_count,
        (SELECT COUNT(*) FROM dbo.MEMBER_PLAN m WHERE m.plan_code = p.plan_code)
          + (SELECT COUNT(*) FROM dbo.PLAN_LINE l WHERE l.plan_code = p.plan_code) AS usage_count
      FROM dbo.SERVICE_PLAN p WITH (UPDLOCK, HOLDLOCK)
      LEFT JOIN dbo.TERM_PLAN t ON t.plan_code = p.plan_code
      LEFT JOIN dbo.PT_PLAN pt ON pt.plan_code = p.plan_code
      WHERE p.plan_code = @code;
    `);
  return result.recordset[0];
}

async function savePlan(code, plan) {
  const savedCode = await transaction(async databaseTransaction => {
    const result = await new sql.Request(databaseTransaction)
      .input('id', sql.Int, plan.service_id)
      .query('SELECT name FROM dbo.SERVICE WITH (UPDLOCK, HOLDLOCK) WHERE service_id = @id;');
    const service = result.recordset[0];
    if (!service) {
      throw catalogDataError(50001, 'Loại dịch vụ không tồn tại.');
    }
    validatePlanType(service, plan);

    let planCode = code;
    let keepSubtype = false;
    if (code) {
      const previous = await getPlanInTransaction(databaseTransaction, code);
      if (!previous) {
        throw catalogDataError(50004, 'Không tìm thấy gói.');
      }
      const subtypeChanged = previous.service_id !== plan.service_id
        || previous.duration_months !== (plan.duration_months ?? null)
        || previous.session_count !== (plan.session_count ?? null);
      if (previous.usage_count > 0 && subtypeChanged) {
        throw catalogDataError(50002, 'Gói đã được mua; chỉ sửa tên, giá, ảnh hoặc trạng thái.');
      }
      keepSubtype = previous.usage_count > 0;
      if (!keepSubtype) {
        await new sql.Request(databaseTransaction).input('code', sql.VarChar(30), code).query(`
          DELETE FROM dbo.TERM_PLAN WHERE plan_code = @code;
          DELETE FROM dbo.PT_PLAN WHERE plan_code = @code;
          DELETE FROM dbo.SPA_TICKET WHERE plan_code = @code;
        `);
      }
    }

    const request = new sql.Request(databaseTransaction)
      .input('service', sql.Int, plan.service_id)
      .input('name', sql.NVarChar(150), plan.name.trim())
      .input('price', sql.Decimal(19, 2), plan.price)
      .input('status', sql.NVarChar(20), plan.status)
      .input('image', sql.NVarChar(2048), plan.image_url || null);
    if (code) {
      await request.input('code', sql.VarChar(30), code).query(`
        UPDATE dbo.SERVICE_PLAN
        SET service_id = @service, name = @name, price = @price, status = @status, image_url = @image
        WHERE plan_code = @code;
      `);
    } else {
      const created = await request.query(`
        INSERT INTO dbo.SERVICE_PLAN(service_id, name, price, status, image_url)
        OUTPUT INSERTED.plan_code VALUES(@service, @name, @price, @status, @image);
      `);
      planCode = created.recordset[0].plan_code;
    }

    if (!keepSubtype) {
      const subtype = new sql.Request(databaseTransaction)
        .input('code', sql.VarChar(30), planCode)
        .input('months', sql.Int, plan.duration_months ?? null)
        .input('sessions', sql.Int, plan.session_count ?? null);
      if (service.name === 'Spa') {
        await subtype.query('INSERT INTO dbo.SPA_TICKET(plan_code) VALUES(@code);');
      } else if (service.name === 'PT') {
        await subtype.query('INSERT INTO dbo.PT_PLAN(plan_code, duration_months, session_count) VALUES(@code, @months, @sessions);');
      } else {
        await subtype.query('INSERT INTO dbo.TERM_PLAN(plan_code, duration_months) VALUES(@code, @months);');
      }
    }
    return planCode;
  });

  return (await getPlans()).find(plan => plan.plan_code === savedCode);
}

async function deletePlan(code) {
  return transaction(async databaseTransaction => {
    const result = await new sql.Request(databaseTransaction)
      .input('code', sql.VarChar(30), code)
      .query(`
        DELETE FROM dbo.TERM_PLAN WHERE plan_code = @code;
        DELETE FROM dbo.PT_PLAN WHERE plan_code = @code;
        DELETE FROM dbo.SPA_TICKET WHERE plan_code = @code;
        DELETE FROM dbo.SERVICE_PLAN OUTPUT DELETED.plan_code WHERE plan_code = @code;
      `);
    if (!result.recordset?.length) {
      throw catalogDataError(50004, 'Không tìm thấy gói.');
    }
  });
}

async function getAmenities() {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT * FROM dbo.AMENITY ORDER BY amenity_id DESC;
    SELECT a.branch_id, a.amenity_id, a.quantity, b.name AS branch_name
    FROM dbo.BRANCH_AMENITY a JOIN dbo.BRANCH b ON b.branch_id = a.branch_id;
  `);
  const [amenities, branches] = result.recordsets;
  return amenities.map(amenity => ({
    ...amenity,
    branches: branches.filter(branch => branch.amenity_id === amenity.amenity_id),
  }));
}

async function saveAmenity(id, amenity) {
  const savedId = await transaction(async databaseTransaction => {
    const request = new sql.Request(databaseTransaction)
      .input('name', sql.NVarChar(150), amenity.name.trim())
      .input('desc', sql.NVarChar(300), amenity.description?.trim() || null);
    let amenityId = id;
    if (id) {
      const result = await request.input('id', sql.Int, id).query(`
        UPDATE dbo.AMENITY SET name = @name, description = @desc
        OUTPUT INSERTED.amenity_id WHERE amenity_id = @id;
        DELETE FROM dbo.BRANCH_AMENITY WHERE amenity_id = @id;
      `);
      if (!result.recordset.length) {
        throw catalogDataError(50004, 'Không tìm thấy tiện ích.');
      }
    } else {
      const result = await request.query(`
        INSERT INTO dbo.AMENITY(name, description)
        OUTPUT INSERTED.amenity_id VALUES(@name, @desc);
      `);
      amenityId = result.recordset[0].amenity_id;
    }

    for (const branch of amenity.branches) {
      await new sql.Request(databaseTransaction)
        .input('id', sql.Int, amenityId)
        .input('branch', sql.Int, branch.branch_id)
        .input('quantity', sql.Int, branch.quantity)
        .query('INSERT INTO dbo.BRANCH_AMENITY(branch_id, amenity_id, quantity) VALUES(@branch, @id, @quantity);');
    }
    return amenityId;
  });

  return (await getAmenities()).find(amenity => amenity.amenity_id === savedId);
}

async function deleteAmenity(id) {
  return transaction(async databaseTransaction => {
    const result = await new sql.Request(databaseTransaction)
      .input('id', sql.Int, id)
      .query(`
        DELETE FROM dbo.BRANCH_AMENITY WHERE amenity_id = @id;
        DELETE FROM dbo.AMENITY OUTPUT DELETED.amenity_id WHERE amenity_id = @id;
      `);
    if (!result.recordset?.length) {
      throw catalogDataError(50004, 'Không tìm thấy tiện ích.');
    }
  });
}

module.exports = {
  getServices,
  saveService,
  deleteService,
  getPlans,
  savePlan,
  deletePlan,
  getAmenities,
  saveAmenity,
  deleteAmenity,
};
