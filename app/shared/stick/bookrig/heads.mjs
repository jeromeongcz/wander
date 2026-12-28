/** The three heads of the family from the front, both sides and the back, drawn after the owner's face sheets.
 * Each head has one set of heights: the shapes seen from the side are fitted to the heights of the front, so crown, eyes, nose, mouth, ears and chin agree in every view. */
import {light,blend} from '../paint.mjs';
import {INK,W,GOLD,P,E,L,glow,map,n} from './shapes.mjs';
import {people} from './people.mjs';

const HAIR='#2a1a12';
/** Drawn in the units of the sheets: `k` makes them units of the rig, `x` is the middle of the face or the place above the neck, `ys` pairs heights of the side with those of the front. */
export const HEADS={
  father:{k:.381,neck:106,chin:657,x:316,sx:918,ys:[[130,130],[425,435],[547,552],[655,657]],
    face:'M160 330 L160 440 C162 520 190 590 232 625 C262 650 290 657 316 657 C344 657 374 648 402 622 C444 586 470 520 472 440 L472 340 C470 270 430 220 316 220 C210 220 164 270 160 330 Z',
    hair:'M155 478 C130 462 96 440 84 400 C76 372 78 356 84 340 C72 342 60 348 52 356 C50 322 72 286 112 256 C96 246 80 246 66 252 C84 226 122 206 172 204 C162 194 150 190 138 188 C164 160 206 150 246 156 C242 146 234 138 226 134 C274 126 330 136 372 164 C384 172 394 178 404 182 C410 168 406 152 394 138 C420 144 438 166 434 198 C460 188 494 196 516 222 C500 218 484 220 470 228 C508 246 540 282 542 322 C538 314 532 308 524 304 C536 342 538 380 524 416 C514 442 496 462 477 478',
    fringe:' C478 430 474 380 462 338 C450 298 424 264 384 244 C356 258 318 282 274 290 C286 282 294 272 298 262 C266 274 222 294 190 320 C188 310 190 300 194 290 C170 312 158 346 157 380 Z',
    tufts:['M84 340 C72 342 60 348 52 356 C50 322 72 286 112 256 C124 252 134 248 146 246 C118 272 98 304 84 340 Z','M112 256 C96 246 80 246 66 252 C84 226 122 206 172 204 C188 204 204 206 222 204 C180 216 144 234 112 256 Z','M172 204 C162 194 150 190 138 188 C164 160 206 150 246 156 C270 160 292 166 312 172 C258 172 212 184 172 204 Z','M246 156 C242 146 234 138 226 134 C274 126 330 136 372 164 C384 172 394 178 404 184 C352 170 300 164 246 156 Z','M404 182 C410 168 406 152 394 138 C420 144 438 166 434 198 C426 206 416 210 404 212 Z','M434 198 C460 188 494 196 516 222 C500 218 484 220 470 228 C452 222 432 216 404 214 Z'],
    strands:['M98 398 C98 362 112 322 138 290','M508 408 C516 368 506 322 478 288','M210 268 C250 256 300 236 346 206','M150 290 C174 268 206 252 240 242','M480 320 C468 284 448 256 424 238','M240 236 C286 224 330 210 372 194'],
    ear:'M164 462 C152 440 128 434 110 446 C86 462 84 502 102 530 C120 554 146 558 168 550 Z',fold:'M150 486 C138 466 118 464 110 474 C122 480 138 490 134 502 C130 512 126 520 138 530 C146 534 154 532 158 526 Z',
    eyes:[[232,40,41,11,25,31]],eye:436,brow:'M180 382 C186 348 212 326 248 329 C264 331 270 341 264 351 C238 345 208 354 180 382 Z',nose:[492,1.12],mouth:'M258 550 C296 562 338 562 374 550',
    nape:'M155 478 C138 520 170 560 204 590 L212 576 C222 594 238 604 254 610 L262 594 C276 608 294 614 312 616 L322 600 C336 614 354 614 372 606 L380 592 C394 600 408 598 420 588 C452 560 488 520 477 478',under:' L460 440 L170 440 Z',
    side:{face:'M1100 236 C1124 280 1134 340 1136 380 C1138 420 1146 446 1166 456 C1190 462 1196 478 1188 494 C1182 506 1172 512 1166 514 C1172 524 1176 532 1168 544 C1168 552 1170 558 1166 568 C1162 584 1164 602 1152 626 C1140 650 1110 657 1080 655 C1050 651 1020 636 1000 618 C970 600 930 580 910 540 L880 440 L900 280 L1000 220 Z',jaw:'M1100 236 C1124 280 1134 340 1136 380 C1138 420 1146 446 1166 456 C1190 462 1196 478 1188 494 C1182 506 1172 512 1166 514 C1172 524 1176 532 1168 544 C1168 552 1170 558 1166 568 C1162 584 1164 602 1152 626 C1140 650 1110 657 1080 655 C1050 651 1020 636 1000 618 C985 609 972 601 960 593',
      hair:'M978 468 C974 430 972 380 982 336 C988 322 994 308 1004 292 C1008 302 1010 308 1010 314 C1024 296 1034 280 1042 262 C1070 262 1100 268 1118 280 C1130 288 1138 294 1144 302 C1156 264 1140 232 1112 212 L1130 216 C1116 186 1084 168 1038 170 L1056 160 C1010 142 950 142 900 162 C908 150 920 140 936 134 C880 130 838 156 816 196 C810 180 814 164 826 152 C784 160 760 194 766 240 C736 232 702 244 678 280 C692 272 706 270 718 274 C680 302 654 352 660 412 C668 402 676 396 686 392 C680 436 694 484 732 516 C734 506 736 500 740 494 C752 530 774 556 800 572 L798 560 C812 584 832 598 858 606 C860 596 864 590 870 584 L878 594 C900 580 910 560 914 540 L934 436 C948 452 962 466 978 468 Z',
      tufts:['M686 392 C676 396 668 402 660 412 C654 352 680 302 718 274 C736 268 756 264 776 262 C730 296 702 340 686 392 Z','M718 274 C706 270 692 272 678 280 C702 244 736 232 766 240 C782 246 796 254 806 264 C776 262 746 264 718 274 Z','M766 240 C760 194 784 160 826 152 C814 164 810 180 816 196 C806 218 802 242 806 264 C796 254 782 246 766 240 Z','M816 196 C838 156 880 130 936 134 C920 140 908 150 900 162 C868 184 836 220 806 264 C802 242 806 218 816 196 Z','M900 162 C950 142 1010 142 1056 160 L1038 170 C972 172 900 196 836 236 C856 206 878 180 900 162 Z','M1038 170 C1084 168 1116 186 1130 216 L1112 212 C1070 190 1012 184 950 194 C980 182 1010 174 1038 170 Z'],
      strands:['M810 268 C770 320 756 400 776 480','M822 270 C800 340 800 420 830 500','M836 262 C850 320 866 370 902 420','M846 250 C890 270 930 300 960 350','M850 238 C920 226 1000 226 1066 246','M740 330 C722 390 730 450 756 500'],
      ear:'M938 462 C926 434 902 424 882 431 C856 440 849 470 861 504 C873 536 906 550 938 540 C946 518 946 488 938 462 Z',fold:'M868 466 C882 444 912 450 928 478 C916 470 904 471 899 476 C892 488 908 498 906 512 C900 522 880 500 868 466 Z',
      eye:[1118,427,54,36,10.5,28],brow:'M1036 366 C1042 336 1064 314 1096 312 C1108 314 1110 324 1106 334 C1080 332 1054 344 1036 366 Z',mouth:'M1102 537 C1120 546 1146 550 1167 546',nose:[1168,488],cheek:[1040,500]}},
  mother:{k:.394,neck:70,chin:1467,x:299,sx:940,ys:[[972,972],[1240,1252],[1360,1376],[1447,1467]],
    face:'M138 1240 C134 1330 168 1400 220 1440 C250 1460 276 1467 299 1467 C324 1467 350 1460 378 1440 C430 1400 464 1330 460 1240 C456 1150 410 1060 345 1055 C250 1055 150 1130 138 1240 Z',
    hair:'M112 1356 C56 1322 32 1244 40 1180 C50 1080 130 985 250 973 C300 968 340 976 366 996 C440 1000 500 1060 520 1140 C536 1200 534 1240 520 1280 C510 1310 498 1330 484 1350',
    fringe:' C476 1330 468 1310 462 1290 C462 1240 456 1190 440 1150 C420 1110 390 1074 346 1058 C280 1066 210 1120 160 1180 C142 1210 134 1240 136 1290 C130 1316 122 1336 112 1356 Z',
    tufts:['M54 1240 C48 1130 130 1008 250 986 C300 978 335 984 358 1002 C300 998 246 1008 196 1040 C122 1088 72 1160 54 1240 Z','M372 1006 C426 1014 474 1056 496 1110 C462 1066 420 1034 372 1006 Z'],
    strands:['M74 1286 C80 1200 130 1110 220 1054','M98 1300 C104 1230 140 1150 216 1090','M128 1190 C180 1110 260 1060 350 1030','M368 996 C362 1014 352 1040 344 1058','M372 1036 C430 1070 468 1130 480 1200','M384 1070 C440 1116 474 1190 478 1270'],
    ear:'M142 1276 C132 1254 112 1248 100 1260 C84 1282 94 1332 114 1360 C128 1378 146 1382 160 1374 Z',fold:'M134 1302 C126 1284 112 1280 106 1288 C114 1296 126 1306 124 1318 C122 1330 126 1342 136 1348 C144 1350 148 1346 148 1340 Z',
    eyes:[[213,38,41,12,25,31]],eye:1253,brow:'M168 1192 C176 1162 204 1146 236 1150 C250 1152 252 1161 246 1167 C216 1162 190 1170 168 1192 Z',nose:[1317,.95],mouth:'M248 1372 C272 1392 326 1392 350 1372',lash:true,
    side:{face:'M1085 1040 C1118 1120 1140 1170 1142 1220 C1144 1246 1152 1262 1168 1268 C1190 1274 1194 1288 1186 1302 C1180 1312 1170 1316 1166 1320 C1172 1334 1174 1342 1168 1352 C1172 1360 1172 1372 1164 1380 C1166 1400 1160 1424 1140 1440 C1110 1452 1060 1446 1020 1426 C980 1404 950 1384 920 1345 L880 1260 L960 1080 Z',jaw:'M1085 1040 C1118 1120 1140 1170 1142 1220 C1144 1246 1152 1262 1168 1268 C1190 1274 1194 1288 1186 1302 C1180 1312 1170 1316 1166 1320 C1172 1334 1174 1342 1168 1352 C1172 1360 1172 1372 1164 1380 C1166 1400 1160 1424 1140 1440 C1110 1452 1060 1446 1020 1426 C1000 1415 983 1405 966 1392',
      hair:'M966 1272 C950 1270 944 1252 940 1250 L934 1350 C930 1376 910 1396 880 1396 C850 1396 800 1352 762 1326 C740 1316 720 1316 706 1318 C680 1260 676 1180 700 1110 C740 1010 840 970 950 974 C1000 976 1030 984 1046 992 C1066 992 1082 1006 1088 1020 C1120 1036 1146 1070 1140 1116 C1124 1092 1106 1070 1088 1060 C1070 1120 1030 1180 980 1206 C970 1224 968 1250 966 1272 Z',
      tufts:['M700 1210 C700 1130 750 1030 860 996 C930 976 1000 982 1040 1000 C960 996 880 1014 820 1060 C770 1100 730 1150 700 1210 Z','M1052 998 C1068 1000 1078 1008 1082 1022 C1072 1014 1062 1006 1052 998 Z'],
      strands:['M762 1326 C780 1230 850 1130 960 1060','M776 1330 C820 1240 900 1170 990 1120','M740 1310 C740 1210 780 1110 870 1050','M800 1346 C840 1300 880 1270 900 1240','M1088 1022 C1080 1050 1060 1100 1030 1140','M1046 992 C1010 1020 960 1056 900 1090'],
      ear:'M948 1272 C936 1244 908 1234 884 1244 C858 1256 854 1292 868 1324 C882 1354 914 1367 944 1357 C952 1340 956 1300 948 1272 Z',fold:'M876 1284 C890 1262 920 1268 936 1294 C924 1288 912 1289 908 1294 C902 1306 916 1314 914 1328 C908 1338 888 1318 876 1284 Z',
      eye:[1126,1242,52,35,10,27],brow:'M1054 1186 C1062 1156 1086 1137 1110 1139 C1118 1143 1116 1151 1108 1154 C1088 1156 1070 1166 1054 1186 Z',mouth:'M1112 1356 C1130 1366 1150 1368 1169 1362',nose:[1168,1296],cheek:[1040,1316]},
    // One bun, given once: low behind the left ear. `x` is towards the mother's left and `z` is behind the middle of the head; every view is worked out from this.
    bun:{x:186,y:1404,z:158,rx:84,ry:98,rz:124}},
  child:{k:.372,neck:74,chin:2366,x:428,sx:972,ys:[[1840,1837],[2130,2168],[2248,2280],[2341,2366]],
    face:'M268 2120 C264 2160 264 2200 274 2236 C290 2310 350 2366 428 2366 C506 2366 566 2310 582 2236 C592 2200 592 2160 588 2120 C574 2030 530 1985 490 1980 C400 1980 280 1990 268 2120 Z',
    hair:'M262 2196 C232 2184 196 2160 188 2130 C160 2100 160 2060 176 2022 C160 2032 150 2046 146 2062 C136 2010 180 1955 250 1932 C232 1922 210 1924 190 1934 C208 1904 256 1888 320 1902 C296 1868 320 1840 376 1838 C362 1850 356 1866 358 1886 C400 1856 460 1852 512 1866 C500 1876 490 1884 484 1892 C548 1892 602 1916 628 1954 C610 1950 600 1950 590 1952 C640 1984 668 2024 660 2066 C654 2052 648 2044 640 2038 C660 2090 652 2150 594 2196',
    fringe:' C596 2140 590 2090 570 2050 C550 2012 530 1994 500 1978 C476 2000 430 2036 376 2044 C388 2036 396 2026 400 2012 C370 2026 320 2036 290 2052 C264 2078 262 2130 262 2196 Z',
    tufts:['M176 2022 C160 2032 150 2046 146 2062 C136 2010 180 1955 250 1932 C300 1938 335 1948 360 1956 C290 1956 224 1980 176 2022 Z','M250 1932 C232 1922 210 1924 190 1934 C208 1904 256 1888 320 1902 C340 1920 352 1940 360 1956 C330 1944 290 1932 250 1932 Z','M320 1902 C296 1868 320 1840 376 1838 C362 1850 356 1866 358 1886 C350 1910 352 1935 360 1956 C350 1936 336 1918 320 1902 Z','M358 1886 C400 1856 460 1852 512 1866 C500 1876 490 1884 484 1892 C440 1900 390 1924 360 1956 C350 1930 350 1905 358 1886 Z','M484 1892 C548 1892 602 1916 628 1954 C610 1950 600 1950 590 1952 C540 1930 460 1924 400 1930 C426 1912 456 1898 484 1892 Z'],
    strands:['M206 2120 C200 2080 214 2040 246 2010','M640 2110 C648 2070 636 2030 606 2000','M364 1964 C330 1974 290 1990 262 2016','M372 1960 C420 1960 460 1964 490 1976','M560 2030 C552 2010 540 1994 520 1980','M300 2030 C330 2012 370 2000 410 1990'],
    ear:'M272 2204 C256 2184 228 2182 208 2194 C184 2210 184 2246 202 2272 C220 2294 250 2298 284 2288 Z',fold:'M260 2226 C244 2208 222 2208 214 2218 C230 2222 246 2232 242 2244 C238 2256 234 2262 246 2272 C256 2276 264 2272 268 2266 Z',
    eyes:[[342,42,47,13,27,34]],eye:2169,brow:'M294 2106 C302 2074 330 2054 364 2060 C376 2064 376 2074 366 2080 C340 2076 314 2086 294 2106 Z',nose:[2228,.82],mouth:'M370 2272 C396 2294 460 2294 486 2272',
    nape:'M262 2196 C240 2230 264 2270 296 2296 L304 2284 C316 2300 332 2310 350 2314 L358 2300 C374 2316 396 2322 416 2322 L426 2306 C442 2320 466 2320 486 2312 L494 2298 C510 2308 528 2304 542 2292 C580 2264 612 2230 594 2196',under:' L580 2150 L276 2150 Z',
    side:{face:'M1176 1990 C1186 2060 1186 2100 1190 2130 C1192 2150 1200 2164 1212 2166 C1232 2170 1234 2186 1226 2200 C1220 2210 1214 2212 1212 2216 C1218 2228 1218 2240 1210 2250 C1210 2280 1196 2310 1170 2328 C1136 2346 1080 2341 1040 2318 C1010 2300 980 2280 960 2245 L920 2160 L1010 2000 L1100 1970 Z',jaw:'M1176 1990 C1186 2060 1186 2100 1190 2130 C1192 2150 1200 2164 1212 2166 C1232 2170 1234 2186 1226 2200 C1220 2210 1214 2212 1212 2216 C1218 2228 1218 2240 1210 2250 C1210 2280 1196 2310 1170 2328 C1136 2346 1080 2341 1040 2318 C1022 2307 1005 2296 990 2282',
      hair:'M1024 2172 C1008 2172 994 2160 986 2152 L968 2250 C968 2270 956 2290 930 2312 C912 2312 880 2300 862 2280 L856 2284 C820 2268 790 2240 784 2206 C764 2190 744 2160 738 2134 C726 2142 722 2156 722 2168 C710 2130 718 2080 752 2042 C736 2046 720 2052 706 2064 C712 2004 758 1954 818 1944 C796 1934 772 1936 750 1942 C776 1904 832 1890 890 1908 C876 1874 896 1844 942 1840 C928 1856 924 1876 930 1892 C970 1858 1026 1850 1076 1862 C1066 1870 1056 1876 1050 1884 C1110 1884 1168 1906 1194 1940 C1180 1938 1170 1940 1160 1942 C1200 1970 1214 2010 1192 2048 C1180 2020 1150 1994 1106 1978 C1090 2010 1050 2040 1030 2046 C1010 2080 1008 2110 1020 2140 C1026 2152 1028 2164 1024 2172 Z',
      tufts:['M738 2134 C726 2142 722 2156 722 2168 C710 2130 718 2080 752 2042 C776 2020 800 2004 826 1992 C782 2030 752 2080 738 2134 Z','M752 2042 C736 2046 720 2052 706 2064 C712 2004 758 1954 818 1944 C864 1944 900 1950 938 1956 C866 1962 800 1996 752 2042 Z','M818 1944 C796 1934 772 1936 750 1942 C776 1904 832 1890 890 1908 C910 1922 926 1940 938 1956 C900 1946 860 1940 818 1944 Z','M890 1908 C876 1874 896 1844 942 1840 C928 1856 924 1876 930 1892 C924 1914 928 1936 938 1956 C926 1940 910 1922 890 1908 Z','M930 1892 C970 1858 1026 1850 1076 1862 C1066 1870 1056 1876 1050 1884 C1006 1896 966 1922 938 1956 C928 1936 924 1914 930 1892 Z','M1050 1884 C1110 1884 1168 1906 1194 1940 C1180 1938 1170 1940 1160 1942 C1110 1924 1040 1920 976 1930 C998 1908 1024 1892 1050 1884 Z'],
      strands:['M934 1964 C860 1990 800 2050 790 2130','M940 1966 C880 2010 850 2080 870 2160','M950 1964 C1000 1960 1060 1960 1100 1974','M944 1974 C930 2030 940 2080 980 2120','M812 2200 C830 2240 860 2270 900 2286','M1150 1960 C1176 1980 1190 2004 1194 2030'],
      ear:'M992 2186 C980 2156 950 2146 926 2154 C900 2164 894 2196 906 2226 C918 2254 954 2268 986 2254 C996 2236 998 2208 992 2186 Z',fold:'M914 2192 C928 2168 960 2172 978 2198 C966 2192 954 2194 950 2200 C944 2212 960 2220 956 2234 C950 2242 928 2226 914 2192 Z',
      eye:[1168,2131,68,42,12,32],brow:'M1074 2072 C1082 2042 1104 2022 1134 2022 C1147 2026 1149 2034 1142 2040 C1114 2040 1092 2052 1074 2072 Z',mouth:'M1136 2238 C1156 2252 1184 2256 1209 2251',nose:[1210,2196],cheek:[1076,2210]}},
  // These have their hair in wigs.mjs.
  ...Object.fromEntries(Object.entries(people).map(([id,p])=>[id,p.head]))
};
export const between=(ys,y)=>{let i=0;while(i<ys.length-2&&y>ys[i+1][0])i++;const [a,b]=ys[i],[c,d]=ys[i+1];return b+(y-a)*(d-b)/(c-a);};
/** Hair: dark, gold where the light from the upper left meets it, thin strands, and tufts with gold tips. */
function lock(d,line,{tufts=[],strands=[],from,to,hair=HAIR,old=false}){
  const g=L(from[0],from[1],to[0],to[1],[0,old?'#ffffff':GOLD,.95],[.45,old?'#ffffff':'#e8943c',.55],[.8,old?'#ffffff':'#e8943c',0]),strand=blend(hair,old?'#ffffff':'#a8683a',.4),v=t=>{const q=t.match(/-?\d*\.?\d+/g).map(Number);return [Math.min(...q.filter((_,i)=>i%2===0)),Math.min(...q.filter((_,i)=>i%2)),Math.max(...q.filter((_,i)=>i%2===0)),Math.max(...q.filter((_,i)=>i%2))];};
  return [P(d,hair,INK,line),{clip:d,g:[strands.map(s=>P(s,undefined,strand,line*.42,.8)),{m:[1,0,0,1,line*.75,line*.75],g:[P(d,undefined,g,line*1.5)]}]},
    tufts.map(t=>{const [x1,y1,x2,y2]=v(t);return [P(t,L(x1,y1,x2,y2,...(old?[[0,'#ffffff'],[.4,light(hair,.6)],[.8,light(hair,.2)],[1,hair]]:[[0,'#ffc05e'],[.4,'#ea9a44'],[.8,blend('#8a5426',hair,.3)],[1,hair]]))),P(t,undefined,INK,line*.32,.85)];}),P(d,undefined,INK,line)];
}
const skinned=(d,edge,S,line)=>[P(d,S),{clip:d,g:[{m:[1,0,0,1,-line*.9,-line*.8],g:[P(edge,undefined,blend(S,'#a0461a',.6),line*2.6,.3)]},{m:[1,0,0,1,line*.6,line*.4],g:[P(edge,undefined,light(S,.45),line*1.1,.5)]}]},P(edge,undefined,INK,line)];
/** `open` leaves the ink away where an ear grows out of the cheek. */
const earOf=(d,fold,S,line,inside,open)=>!fold?[P(d,S),P(open?d.replace(/ C[^C]*Z$/,''):d,undefined,INK,line)]:[P(d,S),P(open?d.replace(/ C[^C]*Z$/,''):d,undefined,INK,line),{clip:d,g:[{m:[1,0,0,1,-line*.6,-line*.6],g:[P(d,undefined,blend(S,'#a0461a',.5),line*1.8,.35)]},inside&&P(fold,blend(S,'#b04a18',.5))]},inside&&P(fold.replace(/ Z$/,''),undefined,blend(S,'#5a1c08',.75),line*.38),P(open?d.replace(/ C[^C]*Z$/,''):d,undefined,INK,line)];
/** A round gold earring at the end of a path that holds one point. */
const ringOf=(d,line)=>{const [x,y]=d.slice(1).split(' ').map(Number);return E(x,y,20,20,'#f2bd2e',INK,line*.8);};
/** The small dark eye of the cinematic sheets. */
export const dotEye=(x,y,rx,ry)=>[E(x,y,rx,ry,'#24110f'),E(x+rx*.12,y-ry*.42,rx*.36,ry*.3,'#fffaf0')];
/** An open eye seen from the front, with its thick upper lid. */
const openEye=(x,y,rx,ry,ix,iy,pr,ps,s,lash)=>{const p=(a,b)=>`${n(x+s*a*rx)} ${n(y+b*ry)}`;return [E(x,y,rx,ry,'#fdf3e2','#7a3210',3.4),{clip:map(`M-1 0 C-1 -1.33 1 -1.33 1 0 C1 1.33 -1 1.33 -1 0 Z`,(a,b)=>[x+a*rx,y+b*ry]),g:[E(ix,iy,pr,ps,'#2a130c'),E(ix,iy-ps*.06,pr*.84,ps*.84,'#120706'),E(ix+pr*.2,iy-ps*.42,pr*.32,ps*.26,'#fffaf0')]},P(`M${p(1.02,.3)} C${p(1.14,-.55)} ${p(.66,-1.2)} ${p(0,-1.2)} C${p(-.52,-1.2)} ${p(-.9,-.86)} ${p(-1,-.42)} C${p(-.7,-.8)} ${p(-.34,-.94)} ${p(0,-.94)} C${p(.5,-.94)} ${p(.9,-.5)} ${p(1.02,.3)} Z`,INK,INK,2),lash&&P(`M${p(1.02,-.36)} L${p(1.36,-.58)}`,undefined,INK,6)];};
/** The same eye from the side: straight and round in front like the ball it is, pointed at the back, with a narrow pupil at the front. */
const sideEye=(q,[x,y,w,h,pr,ps],lash)=>{const white=q(`M${x-1} ${y-h*.94} C${x+9} ${y-h*.5} ${x+9} ${y+h*.5} ${x-3} ${y+h*.92} C${x-w*.42} ${y+h} ${x-w*.8} ${y+h*.55} ${x-w} ${y+h*.06} C${x-w*.78} ${y-h*.55} ${x-w*.42} ${y-h} ${x-1} ${y-h*.94} Z`),[c]=[q(`M${x-pr*.72} ${y}`).slice(1).split(' ').map(Number)],hl=q(`M${x-pr*.6} ${y-ps*.45}`).slice(1).split(' ').map(Number);
  return [P(white,'#fdf3e2','#7a3210',3.2),{clip:white,g:[E(c[0],c[1],pr,ps,'#2a130c'),E(c[0],c[1],pr*.82,ps*.86,'#120706'),E(hl[0],hl[1],pr*.34,ps*.2,'#fffaf0')]},P(q(`M${x-w*1.06} ${y+h*.12} C${x-w*.86} ${y-h*.72} ${x-w*.4} ${y-h*1.2} ${x+4} ${y-h*1.08} L${x+5} ${y-h*.72} C${x-w*.36} ${y-h*.92} ${x-w*.76} ${y-h*.46} ${x-w*1.06} ${y+h*.12} Z`),INK,INK,2),lash&&P(q(`M${x+3} ${y-h*.94} L${x+15} ${y-h*1.16}`),undefined,INK,5.4)];};
function noseOf(S,x,y,k){const p=(a,b)=>`${n(x+a*k)} ${n(y+b*k)}`,c=blend(S,'#8a3512',.75);return [E(x,y,28*k,17*k,L(0,y-17*k,0,y+17*k,[0,light(S,.18)],[1,'#ea7636'])),P(`M${p(-29,-2)} C${p(-30,12)} ${p(-20,18)} ${p(-10,14)} C${p(-4,20)} ${p(6,20)} ${p(10,14)} C${p(22,18)} ${p(30,11)} ${p(28,-3)}`,undefined,c,4.2),E(x-8*k,y-6*k,7*k,4*k,light(S,.5),undefined,0,.8)];}

/** A grey moustache with its hairs. */
export const stacheOf=(d,hairs,line=5,c='#c9c0b8')=>[P(d,L(0,-190,0,-120,[0,light(c,.5)],[1,c]),INK,line),P(hairs,undefined,blend(c,'#5a4a40',.6),line*.55,.8)];
/** The bun in one view, from its one place in the round. */
export function bunOf(h,view,line,tint){
  const b=h.bun,side=view==='left'||view==='right',f=view==='right'?1:-1,x=side?-f*b.z:view==='front'?b.front??b.x:-b.x,rx=side?b.rz:b.rx,y=b.y-h.chin,ry=b.ry,q=d=>map(d,(u,v)=>[x+u*rx,y+v*ry]),d=q('M-1 .02 C-1.02 -.6 -.55 -1.02 .04 -1 C.62 -.98 1.02 -.56 1 .04 C.98 .62 .56 1.02 -.04 1 C-.6 .98 -.98 .58 -1 .02 Z');
  return {at:[x,y],items:lock(d,line,{strands:['M-.74 .34 C-.8 -.4 -.2 -.86 .4 -.66 C.86 -.46 .84 .3 .4 .54 C.02 .72 -.46 .5 -.42 .06 C-.38 -.36 .16 -.5 .36 -.16 C.44 .12 .16 .28 -.04 .14','M-.52 .74 C-.2 .9 .3 .88 .62 .6'].map(q),from:[x-rx,y-ry],to:[x+rx*.5,y+ry*.7],...tint})};
}
/** Where the middle of the eyes is, over the chin. */
export const eyesOver=who=>(HEADS[who].chin-HEADS[who].eye)*HEADS[who].k;
/** Heights and places of the side, fitted to the front: over the chin, y down, looking to the right. */
export const sidePoint=(who,[x,y])=>{const h=HEADS[who];return [(x-h.sx)*h.k,(between(h.ys,y)-h.chin)*h.k];};
/** The outline of the face from the side, looking to the right, around the middle of the eyes. */
export const sideFace=who=>map(HEADS[who].side.face,(x,y)=>{const [a,b]=sidePoint(who,[x,y]);return [a,b+eyesOver(who)];});
/** The parts of a head for one view: `items` drawn around the joint with the neck, which lies `above` units over the chin.
 * `lines` and `folds` are wrinkles, the folds on both sides of the face. `bare` leaves the calm face of the sheets away and gives the ears apart, for a head that acts. */
export function headParts(who,view,S,above,{hair=HAIR,old=false,bare=false}={}){
  const h=HEADS[who],k=h.k,line=W/k,put=items=>[{m:[k,0,0,k,0,above],g:items}],front=d=>map(d,(x,y)=>[x-h.x,y-h.chin]),other=d=>map(d,(x,y)=>[h.x-x,y-h.chin]),out=[];
  const browed=d=>P(d,h.brows??blend(HAIR,'#5a3018',.3),INK,h.brows?4:2),aged=d=>P(d,undefined,blend(S,'#8a3512',.6),4,.75);
  const tint={hair,old},near={from:[-300,-560],to:[60,-120],...tint};
  if(view==='front'){
    const [[ex,rx,ry,dx,pr,ps]]=h.eyes,ey=h.eye-h.chin,ny=h.nose[0]-h.chin,x=ex-h.x;
    if(h.bun)out.push({name:'hair_bun',layer:'back',...bunOf(h,view,line,tint)});
    else if(h.hair)out.push({name:'hair_back',layer:'back',items:[P(front(h.nape+h.under),hair,INK,line)]});
    const ring=q=>h.ring&&ringOf(q(`M${h.x+h.ring[0]*5} ${h.chin+h.ring[1]*5}`),line),ears=[front,other].map(q=>[earOf(q(h.ear),q(h.fold),S,line,true),ring(q)]);
    out.push({name:'head',items:[h.hair&&!h.bun&&!bare&&ears,skinned(front(h.face),front(h.face),S,line),{clip:front(h.face),g:[!h.dot&&glow(0,-470,300,'#a04a1c',.14),[-1,1].map(s=>glow(s*(-x+24),ny+16,70,'#f0653c',.3))]},...(bare?[]:[
      who==='father'&&P(Array.from({length:46},(_,i)=>{const u=i/45*2-1;return `M${n(u*132)} ${n(-22-86*u*u-13*(i%3)-(i%2)*4)} l1 5`;}).join(' '),undefined,blend(S,'#5a2408',.7),3.4,.6),
      h.dot?null:noseOf(S,0,ny,h.nose[1]),P(front(h.mouth),undefined,INK,7),P(front(h.crease??(who==='father'?'M300 580 C310 584 322 584 332 580':who==='mother'?'M286 1404 C294 1408 304 1408 312 1404':'M416 2308 C424 2312 432 2312 440 2308')),undefined,blend(S,'#a0461a',.6),4,.6),
      ...h.dot?[dotEye(x,ey,pr,ps),dotEye(-x,ey,pr,ps)]:[openEye(x,ey,rx,ry,x+dx,ey+2,pr,ps,-1,h.lash),openEye(-x,ey,rx,ry,-x-dx+6,ey+2,pr,ps,1,h.lash)],browed(front(h.brow)),browed(other(h.brow)),h.lines&&aged(front(h.lines)),h.folds&&[front,other].map(q=>aged(q(h.folds))),h.stache&&stacheOf(front(h.stache),front(h.hairs))])]});
    if(h.hair)out.push({name:'hair_front',layer:'front',items:lock(front(h.hair+h.fringe),line,{tufts:h.tufts.map(front),strands:h.strands.map(front),...near})});
    // Long hair is combed behind the ears.
    if(!h.hair||h.bun||bare)out.push({name:'ears',layer:'front',items:ears});
  }else if(view==='back'){
    // The outline of the hair is the one of the front, seen from the other side; the ears turn their backs and there is no face.
    out.push({name:'head',items:[[front,other].map(q=>[earOf(q(h.ear),q(h.fold),S,line,false),h.ring&&ringOf(q(`M${h.x+h.ring[0]*5} ${h.chin+h.ring[1]*5}`),line)]),P(other(h.face),S),// The jaw is inked beside the neck only: the neck grows out of the head here.
      [-900,h.neck].map(x0=>({clip:`M${x0} -900 h${900-h.neck} v960 h${h.neck-900} Z`,g:[P(other(h.face),undefined,INK,line)]}))]});
    if(!h.hair)return done();
    // The nape is drawn from right to left to close the outline.
    const rev=h.bun?'M484 1350 C470 1400 410 1424 330 1414 C240 1402 160 1382 112 1356':reverse(h.nape),d=other(h.hair+rev.replace(/^M\S+ \S+/,'')+' Z');
    const strands=h.bun?['M340 1004 C180 1030 90 1160 130 1290 C200 1350 320 1376 440 1372','M348 1006 C230 1070 170 1190 240 1290 C300 1340 380 1360 440 1360','M356 1008 C310 1090 290 1210 350 1290 C380 1326 420 1346 450 1350','M364 1006 C390 1090 390 1210 430 1290 C440 1312 452 1328 462 1336','M374 1004 C440 1060 480 1160 480 1280','M120 1330 C190 1376 300 1396 420 1388'].map(other):who==='father'?['M150 300 C130 380 150 480 210 560','M230 250 C200 360 220 480 260 580','M310 230 C300 350 310 480 316 590','M390 240 C410 350 400 480 370 580','M460 290 C490 380 470 480 420 560'].map(other):['M230 2010 C210 2090 240 2190 310 2270','M320 1980 C300 2080 320 2200 360 2290','M400 1970 C400 2080 410 2200 420 2300','M490 1970 C510 2080 500 2200 480 2290','M590 2010 C610 2090 590 2190 540 2270'].map(other);
    out.push({name:'hair_back',layer:'front',items:lock(d,line,{tufts:h.bun?[]:h.tufts.map(other),strands,...near})});
    if(h.bun)out.push({name:'hair_bun',layer:'front',...bunOf(h,view,line,tint)});
  }else{
    const f=view==='right'?1:-1,v=h.side,q=d=>map(d,(x,y)=>[f*(x-h.sx),between(h.ys,y)-h.chin]),pt=([x,y])=>[f*(x-h.sx),between(h.ys,y)-h.chin];
    // From the mother's left the bun is on the near side; from her right it is behind the head.
    const bun=h.bun&&{name:'hair_bun',...bunOf(h,view,line,tint)};
    if(bun&&view==='right')out.push({...bun,layer:'back'});
    const [nx,ny]=pt(v.nose),[cx,cy]=pt(v.cheek);
    out.push({name:'head',items:[skinned(q(v.face),q(v.jaw),S,line),{clip:q(v.face),g:[!h.dot&&glow(nx,ny,34,'#ea6a2c',.55),glow(cx,cy,70,'#f0653c',.3)]},...(bare?[]:[
      who==='father'&&P(Array.from({length:34},(_,i)=>{const u=i/33,[a,b]=pt([1010+u*148,604+34*Math.sin(Math.PI*(.12+u*.7))-13*(i%3)-14*u*u]);return `M${n(a)} ${n(b)} l1 5`;}).join(' '),undefined,blend(S,'#5a2408',.7),3.4,.6),
      h.dot?dotEye(...pt([v.eye[0]-v.eye[4],v.eye[1]]),v.eye[4],v.eye[5]):sideEye(q,v.eye,h.lash),browed(q(v.brow)),P(q(v.mouth),undefined,INK,7),v.wing&&P(q(v.wing),undefined,blend(S,'#8a3512',.75),5),v.folds&&aged(q(v.folds)),v.stache&&stacheOf(q(v.stache),q(v.hairs))])]});
    if(h.hair)out.push({name:'hair_front',layer:'front',items:lock(q(v.hair),line,{tufts:v.tufts.map(q),strands:v.strands.map(q),...near})});
    if(bun&&view==='left')out.push({...bun,layer:'front'});
    out.push({name:'ear',layer:'front',items:[earOf(q(v.ear),q(v.fold),S,line,true,true),h.sideRing&&ringOf(q(`M${h.sx+h.sideRing[0]*5} ${h.chin+h.sideRing[1]*5}`),line)]});
  }
  return done();
  function done(){return out.map(p=>({...p,items:put(p.items),...(p.at?{at:p.at.map((u,i)=>u*k+(i?above:0))}:{})}));}
}
/** The same open curve walked the other way. */
export function reverse(d){
  const t=d.match(/[MLC]|-?\d*\.?\d+/g);let cmd,cur;const segs=[];
  for(let i=0;i<t.length;){if(/[MLC]/.test(t[i]))cmd=t[i++];const take=c=>Array.from({length:c},()=>[+t[i++],+t[i++]]);if(cmd==='M'){[cur]=take(1);cmd='L';}else if(cmd==='L'){const [p]=take(1);segs.push([cur,null,null,p]);cur=p;}else{const [a,b,p]=take(3);segs.push([cur,a,b,p]);cur=p;}}
  const s=p=>p.join(' ');return `M${s(cur)}`+segs.reverse().map(([p,a,b])=>a?` C${s(b)} ${s(a)} ${s(p)}`:` L${s(p)}`).join('');
}
