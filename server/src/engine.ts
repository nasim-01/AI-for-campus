import {db,event,notify,haversine,normalize,pname,place,uid,now,type InternalLost,type InternalFound} from './data'
import {localized,trText,type Lang} from './i18n'
import {scoreCandidates,ruleVisual} from './tasks'
import type {MatchBreakdown,ItemAnalysis,Match} from './types'
export const compatible=(a:ItemAnalysis,b:ItemAnalysis)=>a.category===b.category||a.category==='other'||b.category==='other'
export const liveLost=(l:InternalLost)=>!l.synthetic&&['open','matched'].includes(l.status)
function color(s:string){return normalize(localized(s,'en')).replace(/navy(?: blue)?|mavi|lacivert/g,'blue').replace('gray','grey')}
export function compare(l:InternalLost,f:InternalFound,visual=ruleVisual(l.analysis,f.analysis)){
 const a=l.analysis,b=f.analysis,p=place(f.foundPlaceId),origin=place(l.lastSeenPlaceId??l.likelyPlaceIds[0])
 const index=l.likelyPlaceIds.indexOf(f.foundPlaceId)
 const location=f.foundPlaceId===l.lastSeenPlaceId?100:index>=0&&index<3?[100,75,55][index]:p&&origin?Math.round(100*Math.exp(-haversine(p,origin)/400)):50
 const hours=l.lastSeenAt?(Date.parse(f.foundAt)-Date.parse(l.lastSeenAt))/36e5:null
 const time=hours===null?50:hours<0?0:hours<=6?100:Math.max(30,Math.round(100-70*(hours-6)/66))
 const attributes=(a.category===b.category?40:0)+(a.color&&b.color&&color(a.color)===color(b.color)?30:0)+(!a.brand||!b.brand?15:normalize(a.brand)===normalize(b.brand)?30:0)
 const breakdown:MatchBreakdown={visual:Math.round(visual),attributes,location,time}
 let probability=Math.round(.50*visual+.20*location+.15*time+.15*attributes)
 if(!time)probability=Math.min(probability,20)
 if(!compatible(a,b))probability=Math.min(probability,25)
 return {probability,breakdown}
}
type Job={type:'lost'|'found',id:string,lang:Lang,revision:number,sweep?:boolean}
type Visual={visual:number,reason:string,provider:string}
const queue:Job[]=[]
const scores=new Map<string,Visual>()
let busy=false
export function resetEngine(){queue.length=0;scores.clear()}
export function enqueue(type:Job['type'],id:string,lang:Lang,sweep=false){
 if(queue.some(j=>j.type===type&&j.id===id&&j.revision===db.revision))return
 queue.push({type,id,lang,revision:db.revision,sweep});setImmediate(drain)
}
async function drain(){
 if(busy)return
 busy=true
 try{while(queue.length){const j=queue.shift()!;if(j.revision!==db.revision)continue
 try{await run(j)}catch{if(j.revision===db.revision)event('provider_fallback','Eşleştirme tamamlanamadı · Matching will retry during the next sweep')}}}
 finally{busy=false}
}
function record(l:InternalLost,f:InternalFound,s:Visual,lang:Lang){
 if(!liveLost(l)||f.status!=='open')return 0
 const {probability,breakdown}=compare(l,f,s.visual)
 if(probability<50)return probability
 let m=db.matches.find(x=>x.lostId===l.id&&x.foundId===f.id)
 if(m&&['dismissed','confirmed'].includes(m.status))return probability
 if(!m){m={id:uid('m'),lostId:l.id,foundId:f.id,probability,breakdown,reason:s.reason,status:'suggested',createdAt:now()};db.matches.unshift(m)}
 else if(probability>=m.probability)Object.assign(m,{probability,breakdown,reason:s.reason})
 if(m.probability>=70&&m.status==='suggested'){
   m.status='notified';l.status='matched'
   const title=localized(l.analysis.title,lang),where=pname(f.foundPlaceId,lang),desk=pname(f.heldAtPlaceId,lang),floor=f.metadata.floorEstimate
   const details=trText(lang,`%${probability} · ${where}${floor==null?'':', '+floor+'. kat'} · Teslim yeri: ${desk}`,`${probability}% · ${where}${floor==null?'':', floor '+floor} · Held at ${desk}`)
   notify(l.ownerId,'match',trText(lang,'Olası eşleşme: '+title,'Possible match for '+title),details,{foundId:f.id,lostId:l.id})
   event('notified',trText(lang,`%${probability} eşleşme için öğrenciye bildirim gönderildi.`,`Owner notified of a ${probability}% match.`))
 }
 return probability
}
async function run(j:Job){
 const start=Date.now()
 const isFound=j.type==='found'
 const subject=isFound?db.found.find(f=>f.id===j.id&&f.status==='open'):db.lost.find(l=>l.id===j.id&&liveLost(l))
 if(!subject||subject.synthetic)return
 const candidates=(isFound?db.lost.filter(l=>liveLost(l)&&l.ownerId!==(subject as InternalFound).finderId):db.found.filter(f=>!f.synthetic&&f.status==='open'&&f.finderId!==(subject as InternalLost).ownerId&&(!j.sweep||Date.parse(f.foundAt)>=Date.now()-72*36e5)))
 .filter(c=>compatible(c.analysis,subject.analysis)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,25)
 const key=(id:string)=>isFound?j.id+'/'+id:id+'/'+j.id
 const fresh=candidates.filter(c=>!scores.has(key(c.id)))
 if(fresh.length){
  const results=await scoreCandidates(subject,fresh,j.lang)
  if(j.revision!==db.revision)return
  for(const r of results)scores.set(key(r.id),r)
 }
 let best=0,provider='fallback'
 for(const c of candidates){
  const s=scores.get(key(c.id));if(!s)continue;provider=s.provider
  const l=(isFound?c:subject) as InternalLost,f=(isFound?subject:c) as InternalFound
  best=Math.max(best,record(l,f,s,j.lang))
 }
 if(!j.sweep||fresh.length)event('scored',trText(j.lang,`${candidates.length} aday değerlendirildi · en yüksek %${best}`,`Scored ${candidates.length} candidates · best ${best}%`),{provider,ms:Date.now()-start})
}
export function sweep(){
 const active=db.lost.filter(liveLost);for(const l of active)enqueue('lost',l.id,'tr',true)
 event('sweep',`Periyodik kontrol · ${active.length} / scheduled sweep`)
}
export function visibleMatches(userId:string,staff:boolean){
 return db.matches.filter(m=>{const l=db.lost.find(r=>r.id===m.lostId),f=db.found.find(r=>r.id===m.foundId)
  return f&&l&&(staff||l.ownerId===userId||f.finderId===userId)})
}
export function finishMatches(chosen:Match|undefined,f:InternalFound){
 for(const m of db.matches){
  if(m===chosen)m.status='confirmed'
  else if(m.foundId===f.id||chosen&&m.lostId===chosen.lostId)m.status='dismissed'
 }
 for(const l of db.lost.filter(r=>r.status==='matched')){
  if(!db.matches.some(m=>m.lostId===l.id&&m.status==='notified'))l.status='open'
 }
}

