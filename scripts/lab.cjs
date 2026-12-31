// Disposable fault-injection package, separate from both release targets.
const {build}=require('../package.json');
module.exports={...build,files:build.files.filter(path=>path!=='!desktop/exercise.mjs'),
  extraMetadata:{tilLab:true},directories:{output:'dist/lab'}};
