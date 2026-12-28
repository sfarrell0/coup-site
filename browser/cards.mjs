// Each role is built from flat paths in the same 100 × 110 coordinate system.
const gold='#ffdb8d', ink='#171525'
const path=(fill,d)=>`<path fill="${fill}" d="${d}"/>`
const pair=shape=>shape+`<g transform="translate(100 0) scale(-1 1)">${shape}</g>`
const gem=(x,y,c)=>`<g transform="translate(${x} ${y})">${path(gold,'M0-7 5 0 0 7-5 0Z')}${path(c,'M0-4 3 0 0 4-3 0Z')}</g>`
const roles={
 duke:{
  light:'#deb2ff',base:'#792eb1',skin:'#e7ad83',
  behind:pair(path('#481367','M0 49 30 65 50 108 12 91Z')+path(gold,'M0 49 30 65 40 85 27 68Z')),
  detail:path('#ece2da','M22 56 18 32 10 18 31 20 20 9 52 14 75 5 70 17 88 15 78 36 75 56 66 34 50 40 34 33Z')+
    path('#9985a8','M15 21 49 30 79 20 65 32 50 37 30 30ZM23 33 31 37 26 54Z')+
    path('#fff4df','M29 55 40 65 50 61 60 65 71 55 65 76 50 90 35 76Z')+
    path('#ac9ca9','M31 61 43 74 50 87 36 74ZM69 61 57 74 50 87 64 74Z')+
    path(ink,'M42 68 50 66 58 68 50 70Z')+gem(50,97,'#932bd8')
 },
 assassin:{
  light:'#c5cad3',base:'#282932',skin:'#c89778',
  behind:path('#080912','M0 110 7 49 23 18 50 4 77 18 93 49 100 110Z'),
  detail:pair(path('#10111a','M2 106 10 46 26 21 50 6 50 32 26 47 34 74Z')+
    path('#383946','M7 81 12 44 30 19 48 10 27 35Z')+
    path('#747889','M15 55 28 37 50 27 50 30 29 40Z'))+
    path('#060712','M24 55 39 58 50 55 61 58 76 55 66 79 50 90 34 79Z')+
    pair(path('#424654','M27 57 48 62 50 86 36 75Z')+path('#929bad','M25 55 39 58 50 55 50 60 39 61Z')+
      path('#131622','M31 63 44 67 45 70ZM34 69 45 73 46 76Z'))+
    path('#eff6ff','M67 110 94 47 91 72 76 110Z')+path('#82889b','M94 47 91 72 76 110 73 110Z')
 },
 captain:{
  light:'#92ceff',base:'#1257ad',skin:'#bd8055',
  behind:pair(path('#0c2a52','M5 110 9 81 32 71 50 109Z')),
  detail:path('#102744','M10 25 25 12 50 6 75 12 90 25 74 39 26 39Z')+
    path('#2462a5','M13 25 29 15 50 10 71 15 87 25 71 30 29 30Z')+
    path(gold,'M23 29 50 32 77 29 75 34 50 36 25 34Z')+gem(50,23,'#15438e')+
    path('#0b162c','M24 34 50 37 76 34 69 43 50 46 31 43Z')+
    path('#36232c','M29 55 41 67 50 63 59 67 71 55 65 74 50 83 35 74Z')+
    path('#e8ae82','M43 69H57L50 71Z')+
    pair(path(gold,'M1 91 24 83 30 88 3 98ZM4 101 22 94 6 104Z'))+
    path('#fff1cb','M43 84H57L50 106Z')+path('#153163','M46 88H54L52 92 54 101 50 108 46 101 48 92Z')
 },
 ambassador:{
  light:'#91e6a2',base:'#11713f',skin:'#925439',
  behind:pair(path('#09402e','M10 53 35 68 50 106 3 93Z')+path(gold,'M10 53 35 68 39 78 32 70Z')),
  detail:path('#b3734d','M27 44 28 29 37 19 50 15 63 19 72 29 73 44 50 41Z')+
    path('#84422e','M50 15 63 19 72 29 73 44 50 41Z')+
    path('#e9ae76','M31 34 36 23 46 20 37 27Z')+
    pair(path('#e5e3cd','M26 35 32 40 28 58 23 47Z'))+
    `<g fill="none" stroke="${gold}" stroke-width="2"><path d="M26 49H32M46 50H54M68 49H74"/><ellipse cx="39" cy="52" rx="8" ry="6"/><ellipse cx="61" cy="52" rx="8" ry="6"/></g>`+
    path('#dfd6bd','M37 66 45 62H55L63 66 50 65ZM45 72H55L50 81Z')+
    pair(path(gold,'M23 79 34 81 46 104ZM15 87 26 94 27 98 18 95Z'))+gem(50,92,'#108454')
 },
 contessa:{
  light:'#ff9aa4',base:'#b10f2b',skin:'#f2b895',
  behind:path('#241626','M18 90 22 34 31 21 33 11 50 3 67 11 69 21 78 34 82 90Z')+
    pair(path('#800d2b','M0 38 30 61 50 107 8 82Z')+path('#ff4454','M0 38 23 73 8 65ZM6 64 37 88 17 82Z')),
  detail:path('#201322','M20 59 17 34 25 22 46 12 66 17 81 32 77 59 67 42 48 28 32 44 30 59Z')+
    path('#59273e','M23 38 28 25 51 15 37 27ZM53 19 70 24 76 37Z')+
    path('#ae1532','M41 67 47 65 50 66 53 65 59 67 50 71Z')+
    gem(24,63,'#e01438')+gem(76,63,'#e01438')+gem(50,91,'#cf1131')+
    pair(path('#f12642','M4 88 32 79 46 106Z'))
 }
}
function portrait({light,base,skin,behind,detail}){
 return `<circle cx="50" cy="45" r="38" fill="${light}"/>
 <circle cx="50" cy="45" r="43" fill="none" stroke="${light}" stroke-dasharray="1 3" stroke-width="2"/>
 <path d="M4 26V4H26M74 4H96V26" fill="none" stroke="${light}"/>`+
 behind+path(ink,'M0 110V96L36 75H64L100 96V110Z')+
 pair(path(base,'M0 91 35 76 50 110H0Z')+path(light,'M6 89 33 77 45 102Z')+
 path(gold,'M3 99 29 89 40 110 27 92Z'))+
 path(skin,'M27 36 50 22 73 36 68 62 50 79 32 62Z')+
 path('#48173755','M50 25 73 36 68 62 50 79 50 62 44 62 50 49Z')+
 pair(path(ink,'M31 45 46 49 45 52 32 48ZM34 52H44L40 55Z')+
 path('#fff3df','M38 52H41L40 53Z'))+detail
}
const back='<g stroke="#c4a9ec" fill="none"><path d="M50 6 94 56 50 106 6 56Z M50 14 86 56 50 98 14 56Z M5 12 95 100M95 12 5 100"/><circle cx="50" cy="56" r="26" fill="#302442"/></g><path fill="#dac6ff" d="m31 46 12 7 7-13 7 13 12-7-6 20H37Zm6 23h26v3H37Z"/>'
export function card(r,dead=false){
 const role=roles[r]
 if(!role)return `<div class="card back" role="img" aria-label="Face-down card"><svg viewBox="0 -13 100 136" aria-hidden="true">${back}</svg></div>`
 const {light,base}=role||{light:'#b7a3de',base:'#473361'}
 return `<div class="card ${dead?'dead':''}" style="--light:${light};--base:${base}"><svg viewBox="0 0 100 110" aria-hidden="true">${portrait(role)}</svg><b>${dead?'× ':''}${r}</b></div>`
}
