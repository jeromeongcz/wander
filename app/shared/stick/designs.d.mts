export declare function designKey(design:object):string;
export declare function settingOf(draft:object,id:string):{environment:string;place?:string};
export declare function unapprovedDesigns(designs:object,shots:{stage?:unknown}[]):string[];
export declare function inShots(draft:object,id:string):boolean;
