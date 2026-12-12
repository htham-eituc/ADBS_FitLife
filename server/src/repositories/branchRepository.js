const { sql, poolPromise } = require('../config/database');
async function getBranches(branchId = null) {
  const pool = await poolPromise;
  const result = await pool.request().input('id', sql.Int, branchId).query(`
    SELECT b.branch_id,b.name,b.street,b.ward,b.city,
      CONVERT(CHAR(8),b.open_time,108) AS open_time,CONVERT(CHAR(8),b.close_time,108) AS close_time,
      b.capacity,b.status,
      (SELECT COUNT(*) FROM dbo.ACCESS_GATE g WHERE g.branch_id=b.branch_id) AS gate_count,
      (SELECT COUNT(*) FROM dbo.WORK_ASSIGNMENT w WHERE w.branch_id=b.branch_id AND w.position=N'Quản lý chi nhánh'
        AND w.start_date<=CAST(GETDATE() AS DATE) AND (w.end_date IS NULL OR w.end_date>=CAST(GETDATE() AS DATE))) AS manager_count,
      (SELECT STRING_AGG(s.full_name,N', ') FROM dbo.WORK_ASSIGNMENT w JOIN dbo.STAFF s ON s.staff_id=w.staff_id
        WHERE w.branch_id=b.branch_id AND w.position=N'Quản lý chi nhánh' AND w.start_date<=CAST(GETDATE() AS DATE)
        AND (w.end_date IS NULL OR w.end_date>=CAST(GETDATE() AS DATE))) AS manager_names,
      (SELECT COUNT(*) FROM dbo.WORK_ASSIGNMENT w WHERE w.branch_id=b.branch_id AND (w.end_date IS NULL OR w.end_date>=CAST(GETDATE() AS DATE))) AS assigned_staff_count,
      (SELECT COUNT(*) FROM dbo.PT_APPOINTMENT a WHERE a.branch_id=b.branch_id AND a.status=N'Đã đặt') AS booked_pt_count,
      (SELECT COUNT(*) FROM dbo.CHECKIN c WHERE c.branch_id=b.branch_id AND c.check_out_time IS NULL) AS present_count
    FROM dbo.BRANCH b WHERE @id IS NULL OR b.branch_id=@id ORDER BY b.branch_id DESC;
    SELECT branch_id,phone FROM dbo.BRANCH_PHONE WHERE @id IS NULL OR branch_id=@id ORDER BY branch_id,phone;
    SELECT bs.branch_id,bs.service_id,s.name FROM dbo.BRANCH_SERVICE bs JOIN dbo.SERVICE s ON s.service_id=bs.service_id
    WHERE @id IS NULL OR bs.branch_id=@id ORDER BY bs.branch_id,bs.service_id;
    SELECT ba.branch_id,ba.amenity_id,ba.quantity,a.name FROM dbo.BRANCH_AMENITY ba JOIN dbo.AMENITY a ON a.amenity_id=ba.amenity_id
    WHERE @id IS NULL OR ba.branch_id=@id ORDER BY ba.branch_id,ba.amenity_id;
  `);
  const [branches, phones, services, amenities] = result.recordsets;
  return branches.map(branch => ({ ...branch,
    phones: phones.filter(row => row.branch_id === branch.branch_id).map(row => row.phone),
    services: services.filter(row => row.branch_id === branch.branch_id),
    service_ids: services.filter(row => row.branch_id === branch.branch_id).map(row => row.service_id),
    amenities: amenities.filter(row => row.branch_id === branch.branch_id),
  }));
}
async function saveBranch(id, input) {
  const pool = await poolPromise;
  const result = await pool.request().input('branch_id',sql.Int,id)
    .input('payload',sql.NVarChar(sql.MAX),JSON.stringify(input)).execute('dbo.usp_SaveBranch');
  return (await getBranches(result.recordset[0].branch_id))[0];
}
async function deleteBranch(id) {
  const pool = await poolPromise;
  await pool.request().input('branch_id',sql.Int,id).execute('dbo.usp_DeleteBranch');
}
module.exports = { getBranches, saveBranch, deleteBranch };
