/** Technical safety ceiling, not a recommended creative description length.
 * Keep descriptions as detailed as the shot requires; provider budgets are separate. */
export const creativeTextSafetyMax=4000;
/** The AI is asked for 600 characters for a character, place or prop; twice that is still kept, so a few words too many do not lose a story. */
export const identityDescriptionMax=1200;
/** Why a text was refused, for the user and for the AI that writes it again. */
export const invalidText=(value:unknown,max:number,label:string)=>'Invalid '+label+(typeof value==='string'&&value.length>max?': it has '+value.length+' characters; at most '+max+' fit.':'.');
export function creativeTextProblem(value:unknown,label:string,required=true,max=creativeTextSafetyMax):string|null {
 if(typeof value!=='string')return label+' must be text.';
 if(value.includes('\0'))return label+' contains a null character.';
 if(required&&!value.trim())return label+' is required.';
 const length=value.length;
 if(length>max)return label+' is '+length+' characters; maximum is '+max+' (technical safety limit).';
 return null;
}
