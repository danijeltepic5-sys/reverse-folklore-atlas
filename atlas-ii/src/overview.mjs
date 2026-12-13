// Original Atlas I overview images; no generated replacement or altered geographic UVs.
export function overviewSize(zoom,maxTexture,deviceMemory=0,mobile=false,highPrecision=true){
 const cap=Math.min(maxTexture,highPrecision?4096:1024);
 if(cap<1024)return 0;
 if(zoom>=4&&cap>=4096&&deviceMemory>=6&&!mobile)return 4096;
 if(zoom>=1.8&&cap>=2048&&(deviceMemory===0||deviceMemory>=3))return 2048;
 return 1024;
}

export function validateOverviewRecord(record,size){
 if(!record||record.width!==size||record.height!==size/2||!Number.isInteger(record.encodedLength)||record.encodedLength<=0||record.encodedLength>2000000||!Array.isArray(record.parts)||record.parts.length<1||record.parts.length>5||!record.parts.every((p,i)=>p===size+"-"+i+".b64"))throw Error("Invalid overview manifest");
 return record;
}

export async function fetchOverview(base,size,fetcher=fetch){
 const manifestResponse=await fetcher(new URL("manifest.json",base));if(!manifestResponse.ok)throw Error("Overview manifest unavailable");
 const record=validateOverviewRecord((await manifestResponse.json())[size],size);
 let encoded="";
 for(const part of record.parts){const response=await fetcher(new URL(part,base));if(!response.ok)throw Error("Overview asset unavailable");encoded+=(await response.text()).trim();}
 if(encoded.length!==record.encodedLength||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)||encoded.length%4)throw Error("Incomplete overview asset");
 return "data:image/webp;base64,"+encoded;
}
