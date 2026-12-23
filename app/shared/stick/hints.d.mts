export type Look={style?:string;hair?:string;trousers?:string};
export function castHints(characters:readonly {identity?:{id:string;fields?:Record<string,string>}|null}[]|undefined):Record<string,Look>;
export function storyPeople(characters:readonly {identity?:{id:string;fields?:Record<string,string>}|null}[]|undefined):Record<string,object>;
