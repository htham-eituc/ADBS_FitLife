const fs=require('node:fs/promises');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
const AppError=require('../errors/AppError');
const {validateProductImage}=require('../validators/productValidator');
const {SERVICE_IMAGE_DIRECTORY}=require('../config/storage');
async function uploadServiceImage(buffer) {
  const {error,extension}=validateProductImage(buffer);
  if(error)throw new AppError(415,error);
  const filename=randomUUID()+'.'+extension;
  try {
    await fs.mkdir(SERVICE_IMAGE_DIRECTORY,{recursive:true});
    await fs.writeFile(path.join(SERVICE_IMAGE_DIRECTORY,filename),buffer,{flag:'wx'});
  } catch(cause) { throw new AppError(500,'Không lưu được ảnh dịch vụ. Vui lòng thử lại.',{cause}); }
  return {image_url:'/uploads/services/'+filename};
}
module.exports={uploadServiceImage};
