// Copy only public assets, using the same allowlist as the offline app.
import {readFileSync,mkdirSync,copyFileSync,existsSync} from "node:fs"
import {dirname,resolve} from "node:path"
import {fileURLToPath} from "node:url"
const base=dirname(fileURLToPath(import.meta.url))
const to=resolve(base,"site")
if(existsSync(to))throw Error("Use a fresh build directory. Move the existing site folder out before rebuilding.")
const sw=readFileSync(resolve(base,"sw.js"),"utf8")
const files=[...sw.match(/const assets = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1].split("?")[0]).filter(v=>v!=="./")
for(const f of [...files,"sw.js","vendor/jsQR-LICENSE.txt"]){
 const target=resolve(to,f)
 mkdirSync(dirname(target),{recursive:true});copyFileSync(resolve(base,f),target)
}
console.log("Public site prepared in",to)
