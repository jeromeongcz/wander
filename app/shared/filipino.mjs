/** A description written in Filipino or Cebuano, with the words the drawings look for in English; other words stay as they are.
 * shortcut: a word list, so a word missing here is not seen; add it when a person is drawn wrong. */
const words=Object.entries({
  // Tied hair is drawn tied, however long it is.
  'mahabang ([^,.;]*?)buhok na (?:nakatali|nakapusod|nakatirintas)':'$1hair in a ponytail',
  'wala|walang|walay':'no','ngunit|pero|kundi|apan':'but','ug':'and',
  'buhok':'hair','maikli|maikling|maiksi|maiksing':'short','mubo nga buhok':'short hair','taas nga ([^,.;]*?)buhok':'long $1hair','mahaba|mahabang':'long',
  'kulot|kulot na':'curly','kalbo':'bald','pusod|nakapusod':'bun','nakatali|tirintas|nakatirintas':'ponytail','hanggang balikat':'shoulder length','ubanin|uban':'gray',
  'balat|panit':'skin','balbas|bungot':'beard','bigote':'mustache','nakasalamin|may salamin|may antipara':'glasses','nunal':'mole',
  'payat':'slim','mataba|matabang|tambok':'chubby','matipuno|matipunong|maskulado':'strong',
  'kamiseta|sinina':'shirt','blusa':'blouse','palda':'skirt','bestida|daster':'dress','pantalon':'trousers','maong':'jeans','manggas':'sleeve','dyaket':'jacket','panlamig':'sweater','uniporme|uniporming':'uniform',
  'tsinelas':'slippers','sapatos':'shoes','sandalyas':'sandals','bota':'boots','sumbrero|salakot|kalo':'hat',
  'madilim na asul':'dark blue','asul':'blue','dilaw|dilaw na|dalag':'yellow','berde|berdeng|luntian|luntiang':'green','pula|pulang':'red','puti|puting':'white','itim|itom':'black',
  'kahel':'orange','lila|ube':'purple','rosas':'pink','abuhin|abuhing|kulay-abo':'gray','kayumanggi|kayumangging':'kayumanggi brown','ginto|gintong':'gold','krema':'cream',
  'ina|inay|nanay|inahan':'mother','babae|babaeng|babaye|babayeng|dalaga|dalagang':'woman','ginang':'lady','tiya|tiyahin':'aunt',
  'ama|itay|tatay|amahan':'father','lalaki|lalaking|binata|binatang':'man','ginoo|ginoong':'sir','tiyo|tiyuhin':'uncle','bata|batang':'child','matanda|matandang':'elderly',
}).map(([from,to])=>[new RegExp('\\b(?:'+from+')\\b','gi'),to]);
// "at" means "and" only in a Filipino sentence; English has the same word.
const filipino=/\b(?:na|ng|ni|nina|mga|sa)\b/i;
export const inEnglish=text=>{const own=String(text??'');return words.reduce((out,[from,to])=>out.replace(from,to),filipino.test(own)?own.replace(/\bat\b/gi,'and'):own);};
