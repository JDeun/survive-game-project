// Portable inspection build. A Windows Store package needs a separate signed identity.
const {electronDist,mac,...base}=require('../package.json').build;
module.exports={...base,win:{target:'zip',signAndEditExecutable:false},directories:{output:'dist/windows'}};
