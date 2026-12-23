/* Hublot_Cheung */
const paths:Record<string,string>={
 pause:'M8 5v14 M16 5v14',
 create:'M4 18 14 8l2 2L6 20H4z M17 3v4 M15 5h4 M20 10v3 M18.5 11.5h3',
 studio:'M3 5h18 M3 12h18 M3 19h18 M8 3v4 M16 10v4 M10 17v4',
 takes:'M4 5h12v12H4z M8 20h12V8',tools:'M4 17V7 M9 20V4 M14 15V9 M19 18V6',
 library:'M4 4h4v16H4z M11 4v16 M15 5l4-1 3 15-4 1z',packs:'m3 7 9-4 9 4-9 4z M4 8v9l8 4 8-4V8 M12 11v10',
 projects:'M3 7V5h7l2 2h9v12H3z',settings:'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M9 16v4',arrow:'M5 12h14 M13 6l6 6-6 6',
 play:'m8 5 11 7-11 7z',stop:'M6 6h12v12H6z',star:'m12 3 2.8 5.8 6.3.9-4.5 4.4 1 6.2-5.6-3-5.6 3 1-6.2L3 9.7l6.2-.9z',
 note:'M9 17V6l11-2v11 M9 8l11-2 M9 17c0 3-6 5-6 1 0-2 4-4 6-2 M20 15c0 3-6 5-6 1 0-2 4-4 6-2',clock:'M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2',
 wave:'M2 12h3l2-7 3 14 3-17 3 18 2-8h4',chevron:'m9 5 7 7-7 7',save:'M5 3h14v18l-7-4-7 4z',close:'M5 5l14 14 M19 5 5 19'
};
export function DeskIcon({name,size=18}:{name:string;size?:number}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]??paths.wave}/></svg>;}
