import {readFile,writeFile} from "node:fs/promises";
const root=new URL("../",import.meta.url);
const load=path=>readFile(new URL(path,root),"utf8");
const modules=await Promise.all(["globe","terrain","camera"].map(name=>load("src/"+name+".mjs")));
const app=await load("src/app.mjs");
const html=await load("index.html");
const bundle=modules.map(s=>s.replace(/^export function/gm,"function")).join("\n")+"\n"+app.replace(/^import .*;\n/gm,"");
const marker='<script type="module" src="./src/app.mjs"></script>';
if(!html.includes(marker))throw new Error("Missing module entry point");
new Function(bundle); // Syntax check, not a real browser test.
const result=html.replace(marker,()=>'<script type="module">\n'+bundle+'\n</script>');
await writeFile(new URL("preview.html",root),result);
console.log("Rebuilt offline preview.");
