import fs from 'node:fs'
import {Wild,cpu} from './model.mjs'
const model=new Wild(new Uint8Array(fs.readFileSync('dist/wild.mesh')).buffer),render=cpu(model)
for(let i=0;i<2;i++){
 model.pose(i?.27:-.08,.008,i?.065:.028,i?.95:0,0,0)
 console.time('pose');fs.writeFileSync('/tmp/wild'+i+'.rgba',render(1600,1800,368,716));console.timeEnd('pose')
}
