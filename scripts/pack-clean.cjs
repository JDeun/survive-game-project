const {rmSync}=require('node:fs');
const {join}=require('node:path');

module.exports=({appOutDir,electronPlatformName,packager})=>{
  const resources=electronPlatformName==='darwin'?
    join(appOutDir,packager.appInfo.productFilename+'.app','Contents','Resources'):join(appOutDir,'resources');
  rmSync(join(resources,'default_app.asar'),{force:true});
};
