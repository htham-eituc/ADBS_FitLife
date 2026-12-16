const AppError=require('../errors/AppError');
const repository=require('../repositories/gateRepository');
function error(cause) {
 if(cause instanceof AppError)return cause;
 if(cause.number===50004)return new AppError(404,cause.message);
 if(cause.number===50001)return new AppError(400,cause.message);
 if(cause.number===50002)return new AppError(409,cause.message);
 if([2601,2627,1205].includes(cause.number))return new AppError(409,'Có yêu cầu đồng thời hoặc lượt đã được ghi nhận. Tải lại và kiểm tra trước khi quét lại.');
 return new AppError(500,'Không xử lý được cửa kiểm soát. Vui lòng thử lại.',{cause});
}
const service={};
for(const name of ['context','visits','scan','saveGate','useSpa'])service[name]=async(...args)=>{try{return await repository[name](...args);}catch(cause){throw error(cause);}};
module.exports=service;
