export type Look={style?:string;hair?:string;trousers?:string};
export function castHints(characters:readonly {identity?:{id:string;fields?:Record<string,string>}|null}[]|undefined):Record<string,Look>;
export function peopleOf(style:string|undefined,characters:readonly {identity?:{id:string;fields?:Record<string,string>}|null}[]|undefined):Record<string,object>;
export function storyPeople(characters:readonly {identity?:{id:string;fields?:Record<string,string>}|null}[]|undefined):Record<string,object>;
export function storyLook(character:{name:string;identity?:object|null},place?:number):object;
