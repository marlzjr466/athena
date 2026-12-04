const words:Record<string,number>={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
  eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,
  twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,
  isa:1,dalawa:2,tatlo:3,apat:4,lima:5,anim:6,pito:7,walo:8,siyam:9,sampu:10}
const numberWord=Object.keys(words).join('|')+'|hundred|thousand'
const integer='(?:'+numberWord+')(?:[ -]+(?:'+numberWord+'))*'
const number='(?:(?:[0-9]{1,3}(?:,[0-9]{3}){1,3}|[0-9]{1,12})(?:[.][0-9]{1,8})?|'+integer+')'
const operation='plus|add(?:ed to)?|minus|less|times|multipl(?:ied|y)(?: by)?|divide[d]?(?: by)?|over|dagdag|bawas|[+−×÷*/-]'
const expression=new RegExp('(?<![\\p{L}\\p{N}.])('+number+')\\s*('+operation+')\\s*('+number+')(?![\\p{L}\\p{N}])','giu')
function digits(value:string){
  if(/^\d/.test(value))return value.replaceAll(',','')
  let total=0,group=0
  for(const word of value.toLowerCase().split(/[ -]+/)){
    if(word==='thousand'){total+=(group||1)*1000;group=0}
    else if(word==='hundred')group=(group||1)*100
    else group+=words[word]
  }
  return String(total+group)
}
/** Resolve ordinary binary expressions locally so each press can be verified
 * within one authorized tool call. Other mathematics can use observed keys. */
export function calculatorRequest(speech:string,continuing=false){
  const named=/\b(?:calculator|kalkulator)\b/i.test(speech)
  if(!named && (!continuing && !/\b(?:calculate|compute)\b/i.test(speech) ||
      /\b(?:excel|sheets?|spreadsheet|python|javascript|terminal|code|browser|chrome|word|textedit)\b/i.test(speech)))return
  if(/\b(?:do not|don['’]t|no need|never mind|cancel|how (?:do|would|can) I|what if|if I|just tell me|without (?:opening|using)|I (?:already )?(?:solved|calculated))\b/i.test(speech))return
  const matches=[...speech.matchAll(expression)]
  if(matches.length!==1)return
  const [whole,left,op,right]=matches[0],start=matches[0].index!,tail=speech.slice(start+whole.length)
  // Leave signed, spoken-decimal, malformed grouping and compound expressions to the
  // individual-key tool when this compact parser cannot consume them whole.
  if(/(?:[-−]|\b(?:minus|negative|point|decimal)|\d[,])\s*$/i.test(speech.slice(0,start)) ||
     /^\s*(?:point\b|decimal\b|[.,]\d|percent\b|squared\b|cubed\b)/i.test(tail))return
  if(new RegExp('^\\s*(?:'+operation+')\\s*'+number,'i').test(tail))return
  const key=/^(?:plus|add|dagdag|\+)/i.test(op)?'Add':/^(?:minus|less|bawas|[-−])/i.test(op)?'Subtract':/^(?:times|multipl|[×*])/i.test(op)?'Multiply':'Divide'
  return {left:digits(left),key,right:digits(right)}
}
