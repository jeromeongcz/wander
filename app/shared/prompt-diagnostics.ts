/** Token data is diagnostic only; no configured checkpoint tokenizer is available in this process. */
const whitespaceWords=(value:string)=>value.trim()?value.trim().split(/\s+/).length:0;
const punctuation=(value:string)=>(value.match(/[^\p{L}\p{N}\s]/gu)??[]).length;
const roughTokens=(value:string)=>{const words=whitespaceWords(value);return words?Math.ceil(words*1.3+punctuation(value)*0.35):0;};
export function promptDiagnostics(positive:string,negative='',{checkpoint=null,priorityOrder=[],omissions=[]}:{checkpoint?:string|null;priorityOrder?:string[];omissions?:{field:string;reason:string;required?:boolean}[]}={}){
 return {checkpoint,tokenizer:'unavailable',measuredTokens:null,estimatedTokens:roughTokens(positive)+roughTokens(negative),estimateMethod:'Rough lexical estimate (1.3 tokens per whitespace word plus punctuation); not measured with the selected checkpoint tokenizer.',positiveWords:whitespaceWords(positive),negativeWords:whitespaceWords(negative),positiveCharacters:positive.length,negativeCharacters:negative.length,chunking:'Not measured by the compiler; the final text is passed to the configured ComfyUI CLIP text-encode nodes.',priorityOrder,omissions};
}
