// BOSS Social · o tamanho da legenda em cada rede e o limite de cada uma.
//
// O MESMO ficheiro vive em dois sítios, com os mesmos casos de prova:
//   · appbossao: supabase/functions/_shared/social-limites.ts (envio automático e BOSS AI; vitest em
//     src/__tests__/social-limites.test.ts);
//   · boss-social: lib/limites.ts (o ecrã do post; node --test base-de-testes/limites.test.mjs).
// A base faz as mesmas contas em social._tamanho_rede, social._limite_rede e social._acima (migração
// 20270406090000_social_legendas_por_rede.sql). Mudar uma é mudar as três.
//
// Limites: o mais apertado entre a rede e o Buffer (notas em social_redes/limites_mapa.md, §4).
// Contagem do X: a mesma da biblioteca oficial do X (twitter-text 3.1.0), feita para nunca contar menos do que o X
// (conferida com a biblioteca em milhares de textos ao acaso; notas em social_redes/correcoes.md).
//   · depois de NFC, cada carácter conta 1 nos intervalos U+0000–U+10FF, U+2000–U+200D, U+2010–U+201F e
//     U+2032–U+2037 (o português com acentos conta 1 por letra) e 2 nos outros (emojis, CJK); um emoji conta 2 (o
//     U+FE0F e o tom de pele dentro dele não contam; soltos, contam 2) e o U+200D conta 1 (`pesoX`);
//   · um link conta 23, em qualquer ponto do texto, como o X o encontra (`LINK_X`): com ou sem http(s)://, colado a
//     um emoji ou a pontuação, entre [ ], depois de «:»; o domínio tem de acabar num domínio de topo que o X conhece
//     (`TLD_GENERICOS`, `TLD_PAISES`); o caminho e a pergunta (?x=1) acabam onde o X os acaba, ou antes (então os
//     caracteres que sobram contam à parte, o que só pode contar a mais). Não é link o que vem colado a uma letra, a
//     um algarismo, a @, $ ou #, nem, sem protocolo, depois de - _ . ou /.
// Outras redes: Instagram em UTF-16 com cada mudança de linha a contar 2 (como o Buffer); LinkedIn em UTF-16 com cada
// link a contar pelo menos 24; YouTube em bytes (UTF-8) e sem os sinais < e >; as outras em UTF-16.
//
// Lógica pura, sem dependências: corre no Deno, no Node e no navegador.

export type Rede = "instagram" | "facebook" | "tiktok" | "linkedin" | "youtube" | "x" | "threads" | "pinterest" | "google";

/** As redes pela ordem da base (social._redes()). */
export const REDES: readonly Rede[] = ["instagram", "facebook", "tiktok", "linkedin", "youtube", "x", "threads", "pinterest", "google"];

export const NOME_DA_REDE: Record<Rede, string> = {
  instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", linkedin: "LinkedIn", youtube: "YouTube",
  x: "X", threads: "Threads", pinterest: "Pinterest", google: "Google",
};

/** O limite de cada rede (o TikTok com fotos aceita 4000: ver `limite`). */
export const LIMITES: Record<Rede, number> = {
  instagram: 2196, facebook: 5000, tiktok: 2200, linkedin: 3000, youtube: 5000, x: 280, threads: 500, pinterest: 500, google: 1500,
};

/** O limite de uma rede para este post: o TikTok aceita 2200 num vídeo e 4000 em fotos. */
export function limite(rede: Rede, formato?: string | null, temVideo = false): number {
  if (rede === "tiktok") return temVideo || formato === "video" || formato === "reel" ? 2200 : 4000;
  return LIMITES[rede];
}

const ESPACO = /[ \t\n\r]/g;
const PALAVRAS = /[ \t\n\r]+/;
const ABRE = /^[({"'«“‘¿¡]+/;
const FECHA = /[.,;:!?)}"'»”’…]+$/;
const LINK = /^(https?:\/\/|www\.)/i;

// Os domínios de topo que o X conhece (twitter-text 3.1.0, com os escritos noutras escritas), pela ordem da biblioteca.
// Iguais aos de social._padrao_link_x() na base.
const TLD_GENERICOS =
  "삼성|닷컴|닷넷|香格里拉|餐厅|食品|飞利浦|電訊盈科|集团|通販|购物|谷歌|诺基亚|联通|网络|网站|网店|网址|组织机构|移动|珠宝|点看|游戏|淡马锡|机构|書籍|时尚|新闻|政府|政务|招聘|手表|手机|" +
  "我爱你|慈善|微博|广东|工行|家電|娱乐|天主教|大拿|大众汽车|在线|嘉里大酒店|嘉里|商标|商店|商城|公益|公司|八卦|健康|信息|佛山|企业|中文网|中信|世界|ポイント|ファッション|セール|ストア|コム|" +
  "グーグル|クラウド|みんな|คอม|संगठन|नेट|कॉम|همراه|موقع|موبايلي|كوم|كاثوليك|عرب|شبكة|بيتك|بازار|العليان|ارامكو|اتصالات|" +
  "ابوظبي|קום|сайт|рус|орг|онлайн|москва|ком|католик|дети|zuerich|zone|zippo|zip|zero|zara|zappos|yun|youtube|you|" +
  "yokohama|yoga|yodobashi|yandex|yamaxun|yahoo|yachts|xyz|xxx|xperia|xin|xihuan|xfinity|xerox|xbox|wtf|wtc|wow|" +
  "world|works|work|woodside|wolterskluwer|wme|winners|wine|windows|win|williamhill|wiki|wien|whoswho|weir|weibo|" +
  "wedding|wed|website|weber|webcam|weatherchannel|weather|watches|watch|warman|wanggou|wang|walter|walmart|wales|" +
  "vuelos|voyage|voto|voting|vote|volvo|volkswagen|vodka|vlaanderen|vivo|viva|vistaprint|vista|vision|visa|virgin|" +
  "vip|vin|villas|viking|vig|video|viajes|vet|versicherung|vermögensberatung|vermögensberater|verisign|ventures|" +
  "vegas|vanguard|vana|vacations|ups|uol|uno|university|unicom|uconnect|ubs|ubank|tvs|tushu|tunes|tui|tube|trv|" +
  "trust|travelersinsurance|travelers|travelchannel|travel|training|trading|trade|toys|toyota|town|tours|total|" +
  "toshiba|toray|top|tools|tokyo|today|tmall|tkmaxx|tjx|tjmaxx|tirol|tires|tips|tiffany|tienda|tickets|tiaa|" +
  "theatre|theater|thd|teva|tennis|temasek|telefonica|telecity|tel|technology|tech|team|tdk|tci|taxi|tax|tattoo|" +
  "tatar|tatamotors|target|taobao|talk|taipei|tab|systems|symantec|sydney|swiss|swiftcover|swatch|suzuki|surgery|" +
  "surf|support|supply|supplies|sucks|style|study|studio|stream|store|storage|stockholm|stcgroup|stc|statoil|" +
  "statefarm|statebank|starhub|star|staples|stada|srt|srl|spreadbetting|spot|sport|spiegel|space|soy|sony|song|" +
  "solutions|solar|sohu|software|softbank|social|soccer|sncf|smile|smart|sling|skype|sky|skin|ski|site|singles|" +
  "sina|silk|shriram|showtime|show|shouji|shopping|shop|shoes|shiksha|shia|shell|shaw|sharp|shangrila|sfr|sexy|" +
  "sex|sew|seven|ses|services|sener|select|seek|security|secure|seat|search|scot|scor|scjohnson|science|schwarz|" +
  "schule|school|scholarships|schmidt|schaeffler|scb|sca|sbs|sbi|saxo|save|sas|sarl|sapo|sap|sanofi|" +
  "sandvikcoromant|sandvik|samsung|samsclub|salon|sale|sakura|safety|safe|saarland|ryukyu|rwe|run|ruhr|rugby|rsvp|" +
  "room|rogers|rodeo|rocks|rocher|rmit|rip|rio|ril|rightathome|ricoh|richardli|rich|rexroth|reviews|review|" +
  "restaurant|rest|republican|report|repair|rentals|rent|ren|reliance|reit|reisen|reise|rehab|redumbrella|" +
  "redstone|red|recipes|realty|realtor|realestate|read|raid|radio|racing|qvc|quest|quebec|qpon|pwc|pub|prudential|" +
  "pru|protection|property|properties|promo|progressive|prof|productions|prod|pro|prime|press|praxi|pramerica|" +
  "post|porn|politie|poker|pohl|pnc|plus|plumbing|playstation|play|place|pizza|pioneer|pink|ping|pin|pid|pictures|" +
  "pictet|pics|piaget|physio|photos|photography|photo|phone|philips|phd|pharmacy|pfizer|pet|pccw|pay|passagens|" +
  "party|parts|partners|pars|paris|panerai|panasonic|pamperedchef|page|ovh|ott|otsuka|osaka|origins|orientexpress|" +
  "organic|org|orange|oracle|open|ooo|onyourside|online|onl|ong|one|omega|ollo|oldnavy|olayangroup|olayan|okinawa|" +
  "office|off|observer|obi|nyc|ntt|nrw|nra|nowtv|nowruz|now|norton|northwesternmutual|nokia|nissay|nissan|ninja|" +
  "nikon|nike|nico|nhk|ngo|nfl|nexus|nextdirect|next|news|newholland|new|neustar|network|netflix|netbank|net|nec|" +
  "nba|navy|natura|nationwide|name|nagoya|nadex|nab|mutuelle|mutual|museum|mtr|mtpc|mtn|msd|movistar|movie|mov|" +
  "motorcycles|moto|moscow|mortgage|mormon|mopar|montblanc|monster|money|monash|mom|moi|moe|moda|mobily|mobile|" +
  "mobi|mma|mls|mlb|mitsubishi|mit|mint|mini|mil|microsoft|miami|metlife|merckmsd|meo|menu|men|memorial|meme|" +
  "melbourne|meet|media|med|mckinsey|mcdonalds|mcd|mba|mattel|maserati|marshalls|marriott|markets|marketing|" +
  "market|map|mango|management|man|makeup|maison|maif|madrid|macys|luxury|luxe|lupin|lundbeck|ltda|ltd|" +
  "lplfinancial|lpl|love|lotto|lotte|london|lol|loft|locus|locker|loans|loan|llp|llc|lixil|living|live|lipsy|link|" +
  "linde|lincoln|limo|limited|lilly|like|lighting|lifestyle|lifeinsurance|life|lidl|liaison|lgbt|lexus|lego|legal|" +
  "lefrak|leclerc|lease|lds|lawyer|law|latrobe|latino|lat|lasalle|lanxess|landrover|land|lancome|lancia|lancaster|" +
  "lamer|lamborghini|ladbrokes|lacaixa|kyoto|kuokgroup|kred|krd|kpn|kpmg|kosher|komatsu|koeln|kiwi|kitchen|kindle|" +
  "kinder|kim|kia|kfh|kerryproperties|kerrylogistics|kerryhotels|kddi|kaufen|juniper|juegos|jprs|jpmorgan|joy|jot|" +
  "joburg|jobs|jnj|jmp|jll|jlc|jio|jewelry|jetzt|jeep|jcp|jcb|java|jaguar|iwc|iveco|itv|itau|istanbul|ist|ismaili|" +
  "iselect|irish|ipiranga|investments|intuit|international|intel|int|insure|insurance|institute|ink|ing|info|" +
  "infiniti|industries|inc|immobilien|immo|imdb|imamat|ikano|iinet|ifm|ieee|icu|ice|icbc|ibm|hyundai|hyatt|hughes|" +
  "htc|hsbc|how|house|hotmail|hotels|hoteles|hot|hosting|host|hospital|horse|honeywell|honda|homesense|homes|" +
  "homegoods|homedepot|holiday|holdings|hockey|hkt|hiv|hitachi|hisamitsu|hiphop|hgtv|hermes|here|helsinki|help|" +
  "healthcare|health|hdfcbank|hdfc|hbo|haus|hangout|hamburg|hair|guru|guitars|guide|guge|gucci|guardian|group|" +
  "grocery|gripe|green|gratis|graphics|grainger|gov|got|gop|google|goog|goodyear|goodhands|goo|golf|goldpoint|" +
  "gold|godaddy|gmx|gmo|gmbh|gmail|globo|global|gle|glass|glade|giving|gives|gifts|gift|ggee|george|genting|gent|" +
  "gea|gdn|gbiz|gay|garden|gap|games|game|gallup|gallo|gallery|gal|fyi|futbol|furniture|fund|fun|fujixerox|" +
  "fujitsu|ftr|frontier|frontdoor|frogans|frl|fresenius|free|fox|foundation|forum|forsale|forex|ford|football|" +
  "foodnetwork|food|foo|fly|flsmidth|flowers|florist|flir|flights|flickr|fitness|fit|fishing|fish|firmdale|" +
  "firestone|fire|financial|finance|final|film|fido|fidelity|fiat|ferrero|ferrari|feedback|fedex|fast|fashion|" +
  "farmers|farm|fans|fan|family|faith|fairwinds|fail|fage|extraspace|express|exposed|expert|exchange|everbank|" +
  "events|eus|eurovision|etisalat|esurance|estate|esq|erni|ericsson|equipment|epson|epost|enterprises|engineering|" +
  "engineer|energy|emerck|email|education|edu|edeka|eco|eat|earth|dvr|dvag|durban|dupont|duns|dunlop|duck|dubai|" +
  "dtv|drive|download|dot|doosan|domains|doha|dog|dodge|doctor|docs|dnp|diy|dish|discover|discount|directory|" +
  "direct|digital|diet|diamonds|dhl|dev|design|desi|dentist|dental|democrat|delta|deloitte|dell|delivery|degree|" +
  "deals|dealer|deal|dds|dclk|day|datsun|dating|date|data|dance|dad|dabur|cyou|cymru|cuisinella|csc|cruises|" +
  "cruise|crs|crown|cricket|creditunion|creditcard|credit|cpa|courses|coupons|coupon|country|corsica|coop|cool|" +
  "cookingchannel|cooking|contractors|contact|consulting|construction|condos|comsec|computer|compare|company|" +
  "community|commbank|comcast|com|cologne|college|coffee|codes|coach|clubmed|club|cloud|clothing|clinique|clinic|" +
  "click|cleaning|claims|cityeats|city|citic|citi|citadel|cisco|circle|cipriani|church|chrysler|chrome|christmas|" +
  "chloe|chintai|cheap|chat|chase|charity|channel|chanel|cfd|cfa|cern|ceo|center|ceb|cbs|cbre|cbn|cba|catholic|" +
  "catering|cat|casino|cash|caseih|case|casa|cartier|cars|careers|career|care|cards|caravan|car|capitalone|" +
  "capital|capetown|canon|cancerresearch|camp|camera|cam|calvinklein|call|cal|cafe|cab|bzh|buzz|buy|business|" +
  "builders|build|bugatti|budapest|brussels|brother|broker|broadway|bridgestone|bradesco|box|boutique|bot|boston|" +
  "bostik|bosch|boots|booking|book|boo|bond|bom|bofa|boehringer|boats|bnpparibas|bnl|bmw|bms|blue|bloomberg|blog|" +
  "blockbuster|blanco|blackfriday|black|biz|bio|bingo|bing|bike|bid|bible|bharti|bet|bestbuy|best|berlin|bentley|" +
  "beer|beauty|beats|bcn|bcg|bbva|bbt|bbc|bayern|bauhaus|basketball|baseball|bargains|barefoot|barclays|" +
  "barclaycard|barcelona|bar|bank|band|bananarepublic|banamex|baidu|baby|azure|axa|aws|avianca|autos|auto|author|" +
  "auspost|audio|audible|audi|auction|attorney|athleta|associates|asia|asda|arte|art|arpa|army|archi|aramco|arab|" +
  "aquarelle|apple|app|apartments|aol|anz|anquan|android|analytics|amsterdam|amica|amfam|amex|americanfamily|" +
  "americanexpress|alstom|alsace|ally|allstate|allfinanz|alipay|alibaba|alfaromeo|akdn|airtel|airforce|airbus|" +
  "aigo|aig|agency|agakhan|africa|afl|afamilycompany|aetna|aero|aeg|adult|ads|adac|actor|active|aco|accountants|" +
  "accountant|accenture|academy|abudhabi|abogado|able|abc|abbvie|abbott|abb|abarth|aarp|aaa|onion";
const TLD_PAISES =
  "한국|香港|澳門|新加坡|台灣|台湾|中國|中国|გე|ລາວ|ไทย|ලංකා|ഭാരതം|ಭಾರತ|భారత్|சிங்கப்பூர்|இலங்கை|இந்தியா|ଭାରତ|ભારત|ਭਾਰਤ|ভাৰত|ভারত|" +
  "বাংলা|भारोत|भारतम्|भारत|ڀارت|پاکستان|موريتانيا|مليسيا|مصر|قطر|فلسطين|عمان|عراق|سورية|سودان|تونس|بھارت|بارت|" +
  "ایران|امارات|المغرب|السعودية|الجزائر|البحرين|الاردن|հայ|қаз|укр|срб|рф|мон|мкд|ею|бел|бг|ευ|ελ|zw|zm|za|yt|ye|" +
  "ws|wf|vu|vn|vi|vg|ve|vc|va|uz|uy|us|um|uk|ug|ua|tz|tw|tv|tt|tr|tp|to|tn|tm|tl|tk|tj|th|tg|tf|td|tc|sz|sy|sx|sv|" +
  "su|st|ss|sr|so|sn|sm|sl|sk|sj|si|sh|sg|se|sd|sc|sb|sa|rw|ru|rs|ro|re|qa|py|pw|pt|ps|pr|pn|pm|pl|pk|ph|pg|pf|pe|" +
  "pa|om|nz|nu|nr|np|no|nl|ni|ng|nf|ne|nc|na|mz|my|mx|mw|mv|mu|mt|ms|mr|mq|mp|mo|mn|mm|ml|mk|mh|mg|mf|me|md|mc|ma|" +
  "ly|lv|lu|lt|ls|lr|lk|li|lc|lb|la|kz|ky|kw|kr|kp|kn|km|ki|kh|kg|ke|jp|jo|jm|je|it|is|ir|iq|io|in|im|il|ie|id|hu|" +
  "ht|hr|hn|hm|hk|gy|gw|gu|gt|gs|gr|gq|gp|gn|gm|gl|gi|gh|gg|gf|ge|gd|gb|ga|fr|fo|fm|fk|fj|fi|eu|et|es|er|eh|eg|ee|" +
  "ec|dz|do|dm|dk|dj|de|cz|cy|cx|cw|cv|cu|cr|co|cn|cm|cl|ck|ci|ch|cg|cf|cd|cc|ca|bz|by|bw|bv|bt|bs|br|bq|bo|bn|bm|" +
  "bl|bj|bi|bh|bg|bf|be|bd|bb|ba|az|ax|aw|au|at|as|ar|aq|ao|an|am|al|ai|ag|af|ae|ad|ac";

// As partes do padrão do X (twitter-text 3.1.0, regexp/extractUrl e as que ele usa), com os mesmos nomes de grupo na
// base (social._padrao_link_x). \xHH escreve-se \u00HH, que o Postgres lê da mesma maneira.
const LATINAS =
  "\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u00FF\\u0100-\\u024F\\u0253\\u0254\\u0256\\u0257\\u0259\\u025B\\u0263\\u0268" +
  "\\u026F\\u0272\\u0289\\u028B\\u02BB\\u0300-\\u036F\\u1E00-\\u1EFF";
const C = `[a-z\\u0400-\\u04FF0-9!\\*';:=\\+,\\.\\$\\/%#\\[\\]\\-\\u2013_~@\\|&${LATINAS}]`;
const C_FIM = `[\\+\\-a-z\\u0400-\\u04FF0-9=_#\\/${LATINAS}]`;
const P = "[a-z0-9!?\\*'@\\(\\);:&=\\+\\$\\/%#\\[\\]\\-_\\.,~|]";
const P_FIM = "[a-z0-9\\-_&=#\\/]";
const PARENTESES = `\\((?:${C}+|(?:${C}*\\(${C}+\\)${C}*))\\)`;
const D =
  "[^/\\!'#%&'\\(\\)*\\+,\\\\\\-\\.\\/:;<=>\\?@\\[\\]\\^_{|}~\\$//\\u0009-\\u000D\\u0020\\u0085\\u00A0\\u1680\\u180E" +
  "\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000//\\uFFFE\\uFEFF\\uFFFF//\\u202A-\\u202E\\u061C\\u200E\\u200F" +
  "\\u2066\\u2067\\u2068\\u2069/]";
const TOPO =
  `(?:(?:(?:${TLD_GENERICOS})(?=[^0-9a-zA-Z@+-]|$))|(?:(?:${TLD_PAISES})(?=[^0-9a-zA-Z@+-]|$))|(?:xn--[\\-0-9a-z]+))`;
const DOMINIO = `(?:(?:(?:${D}(?:[_-]|${D})*)?${D}\\.)*(?:(?:${D}(?:-|${D})*)?${D}\\.)${TOPO})`;
const CAMINHO = `\\/(?:(?:${C}*(?:${PARENTESES}${C}*)*${C_FIM}|(?:${PARENTESES}))|(?:@${C}+\\/))*`;
const ANTES =
  "(?:[^A-Za-z0-9@＠$#＃\\uFFFE\\uFEFF\\uFFFF]|[\\u202A-\\u202E\\u061C\\u200E\\u200F\\u2066\\u2067\\u2068\\u2069]|^)";

/**
 * Um link no X, à procura no texto todo (flags gi). Grupos: 1 o carácter antes, 2 o link, 3 o protocolo, 4 o domínio,
 * 5 a porta, 6 o caminho, 7 a pergunta (?x=1).
 */
export const PADRAO_LINK_X = `(${ANTES})((https?:\\/\\/)?(${DOMINIO})(?::([0-9]+))?(${CAMINHO})?(\\?${P}*${P_FIM})?)`;
/** Os domínios só com letras latinas dentro de um domínio sem protocolo (flags gi): cada um é um link. */
export const PADRAO_DOMINIO_ASCII = `(?:(?:[\\-a-z0-9${LATINAS}]+)\\.)+${TOPO}`;
/** Um link do t.co (flag i): o X não lhe junta mais caminho. Grupos: 1 o link, 2 o código. */
export const PADRAO_TCO = `^(https?:\\/\\/t\\.co\\/([a-z0-9]+)(?:\\?${P}*${P_FIM})?)`;

/** Lê faixas escritas em hexadecimal («a9 2194-2199 …»). */
function faixas(t: string): [number, number][] {
  return t.trim().split(/\s+/).map((x) => {
    const [a, b] = x.split("-").map((h) => parseInt(h, 16));
    return [a, b ?? a];
  });
}
const naFaixa = (l: [number, number][], c: number) => l.some(([a, b]) => c >= a && c <= b);

// Os emojis que levam U+FE0F e os que aceitam tom de pele, como o X os lê (twemoji, na biblioteca do X). Iguais aos de
// social._peso_x na base.
const BASES_FE0F = faixas(
  "a9 ae 203c 2049 2122 2139 2194-2199 21a9-21aa 231a-231b 2328 23cf 23ed-23ef 23f1-23f2 23f8-23fa 24c2 " +
  "25aa-25ab 25b6 25c0 25fb-25fe 2600-2604 260e 2611 2614-2615 2618 261d 2620 2622-2623 2626 262a 262e-262f " +
  "2638-263a 2640 2642 2648-2653 265f-2660 2663 2665-2666 2668 267b 267f 2692-2697 2699 269b-269c 26a0-26a1 " +
  "26aa-26ab 26b0-26b1 26bd-26be 26c4-26c5 26c8 26cf 26d1 26d3-26d4 26e9-26ea 26f0-26f5 26f7-26fa 26fd 2702 " +
  "2708-2709 270c-270d 270f 2712 2714 2716 271d 2721 2733-2734 2744 2747 2757 2763-2764 27a1 2934-2935 " +
  "2b05-2b07 2b1b-2b1c 2b50 2b55 3030 303d 3297 3299 1f004 1f170-1f171 1f17e-1f17f 1f202 1f21a 1f22f 1f237 " +
  "1f321 1f324-1f32c 1f336 1f37d 1f396-1f397 1f399-1f39b 1f39e-1f39f 1f3cb-1f3ce 1f3d4-1f3df 1f3f3 1f3f5 1f3f7 " +
  "1f43f 1f441 1f4fd 1f549-1f54a 1f56f-1f570 1f573-1f579 1f587 1f58a-1f58d 1f590 1f5a5 1f5a8 1f5b1-1f5b2 1f5bc " +
  "1f5c2-1f5c4 1f5d1-1f5d3 1f5dc-1f5de 1f5e1 1f5e3 1f5e8 1f5ef 1f5f3 1f5fa 1f6cb 1f6cd-1f6cf 1f6e0-1f6e5 1f6e9 " +
  "1f6f0 1f6f3 ");
const BASES_TOM = faixas(
  "261d 26f7 26f9 270a-270d 1f385 1f3c2-1f3c4 1f3c7 1f3ca-1f3cc 1f442-1f443 1f446-1f450 1f466-1f469 1f46e " +
  "1f470-1f478 1f47c 1f481-1f483 1f485-1f487 1f4aa 1f574-1f575 1f57a 1f590 1f595-1f596 1f645-1f647 1f64b-1f64f " +
  "1f6a3 1f6b4-1f6b6 1f6c0 1f6cc 1f918-1f91c 1f91e-1f91f 1f926 1f930-1f939 1f93d-1f93e 1f9b5-1f9b6 1f9b8-1f9b9 " +
  "1f9d1-1f9dd ");

/** O peso de um carácter no X, sozinho (os emojis e os outros sinais fora dos intervalos de 1 contam 2). */
function pesoBase(c: number): number {
  return c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247) ? 1 : 2;
}
const TECLA = (c: number | undefined) => c !== undefined && ((c >= 0x30 && c <= 0x39) || c === 0x23 || c === 0x2a);

/**
 * O peso de um texto no X, carácter a carácter (os links contam-se em `tamanho`). Um emoji conta 2: o U+FE0F depois
 * de um emoji que o leva e o tom de pele depois de um emoji que o aceita não contam (o U+FE0F depois de © ou ® conta 1,
 * para o emoji dar 2), e uma tecla (1️⃣) conta 2. Soltos, contam como o X os conta: U+FE0F e tom de pele 2. O U+200D
 * conta sempre 1 (dentro de um emoji, o X conta-o 0: conta a mais).
 */
export function pesoX(t: string): number {
  const cs = Array.from(t, (ch) => ch.codePointAt(0) ?? 0);
  let n = 0;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i], a = cs[i - 1];
    if (c === 0xfe0f) n += a !== undefined && naFaixa(BASES_FE0F, a) ? 2 - pesoBase(a) : TECLA(a) && cs[i + 1] === 0x20e3 ? 0 : 2;
    else if (c >= 0x1f3fb && c <= 0x1f3ff) n += a !== undefined && naFaixa(BASES_TOM, a) ? 0 : 2;
    else if (c === 0x20e3) n += TECLA(a) || (a === 0xfe0f && TECLA(cs[i - 2])) ? 1 : 2;
    else n += pesoBase(c);
  }
  return n;
}

/** O texto em pontos de código como o punycode do X o lê (ucs2decode): os pares UTF-16 juntam-se; uma metade sozinha fica. */
function ucs2(t: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i), d = t.charCodeAt(i + 1);
    if (c >= 0xd800 && c <= 0xdbff && d >= 0xdc00 && d <= 0xdfff) { out.push(0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00)); i++; }
    else out.push(c);
  }
  return out;
}

/** Quantas letras dá punycode.encode (RFC 3492, punycode 1.4.1 da biblioteca do X), sem o «xn--». */
export function tamanhoPunycode(cs: readonly number[]): number {
  const adaptar = (delta: number, pontos: number, primeiro: boolean) => {
    let k = 0;
    delta = primeiro ? Math.floor(delta / 700) : delta >> 1;
    delta += Math.floor(delta / pontos);
    for (; delta > 455; k += 36) delta = Math.floor(delta / 35);
    return Math.floor(k + (36 * delta) / (delta + 38));
  };
  let n = 128, delta = 0, bias = 72, out = 0;
  for (const c of cs) if (c < 0x80) out++;
  const b = out;
  let h = b;
  if (b > 0) out++;
  while (h < cs.length) {
    let m = Infinity;
    for (const c of cs) if (c >= n && c < m) m = c;
    delta += (m - n) * (h + 1);
    n = m;
    for (const c of cs) {
      if (c < n) delta++;
      if (c === n) {
        let q = delta;
        for (let k = 36; ; k += 36) {
          const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
          if (q < t) break;
          out++;
          q = Math.floor((q - t) / (36 - t));
        }
        out++;
        bias = adaptar(delta, h + 1, h === b);
        delta = 0;
        h++;
      }
    }
    delta++;
    n++;
  }
  return out;
}

/**
 * O comprimento de punycode.toASCII(rótulo), como no X: o rótulo parte-se também em 。 ． ｡; cada parte com um
 * carácter fora de U+0020–U+007E passa a «xn--» e o punycode dela.
 */
function rotuloAscii(r: string): number {
  const partes = r.split(/[\u3002\uFF0E\uFF61]/);
  // eslint-disable-next-line no-control-regex -- os caracteres de controlo também passam a punycode, como no X
  return partes.reduce((n, x) => n + (/[^\x20-\x7E]/.test(x) ? 4 + tamanhoPunycode(ucs2(x)) : x.length), partes.length - 1);
}

/**
 * O domínio passa no idna.toAscii do X: cada rótulo, escrito em punycode como o X o escreve, tem de 1 a 63 letras.
 * O link, com o protocolo, vai até 4096 unidades UTF-16 (o X mede-o com o domínio tal como está).
 */
function dominioValido(d: string, link: string, protocolo: string): boolean {
  // eslint-disable-next-line no-misleading-character-class -- o padrão do X tem emojis compostos de propósito
  if (d.startsWith("xn--") && !new RegExp(PADRAO_DOMINIO_ASCII, "i").test(d)) return false;
  for (const r of d.split(".")) {
    const n = rotuloAscii(r);
    if (n < 1 || n > 63) return false;
  }
  return protocolo.length + link.length <= 4096;
}

/**
 * Os links de um texto (já em NFC) como o X os encontra: [início, fim] em unidades UTF-16. Como na biblioteca do X
 * (sem a flag u), um emoji são duas unidades e a procura pode começar um domínio na segunda, como em «b👉-boss.com»
 * (a base faz o mesmo: social._tamanho_x).
 */
function posicoesX(t: string): [number, number][] {
  if (!t.includes(".")) return [];
  const out: [number, number][] = [];
  // eslint-disable-next-line no-misleading-character-class -- o padrão do X tem emojis compostos de propósito
  const re = new RegExp(PADRAO_LINK_X, "gi");
  for (let m = re.exec(t); m; m = re.exec(t)) {
    const antes = m[1] ?? "", link = m[2], protocolo = m[3] ?? "", dominio = m[4], caminho = m[6] ?? "";
    const fim = re.lastIndex, inicio = fim - link.length;
    if (!dominioValido(dominio, link, protocolo || "https://")) continue;
    if (protocolo) {
      // o t.co acaba no código (e na pergunta); com um código de mais de 40 letras, não é link
      const tco = link.match(new RegExp(PADRAO_TCO, "i"));
      if (tco && tco[2].length > 40) continue;
      out.push([inicio, tco ? inicio + tco[1].length : fim]);
      continue;
    }
    // sem protocolo: não depois de - _ . /; só os domínios em letras latinas, e a porta e a pergunta só com caminho
    if (/[-_./]$/.test(antes)) continue;
    let ultimo: [number, number] | null = null, j = 0;
    // eslint-disable-next-line no-misleading-character-class -- o padrão do X tem emojis compostos de propósito
    for (const a of dominio.matchAll(new RegExp(PADRAO_DOMINIO_ASCII, "gi"))) {
      const i = dominio.indexOf(a[0], j);
      j = i + a[0].length;
      ultimo = [inicio + i, inicio + j];
      out.push(ultimo);
    }
    // com caminho, o último leva a porta, o caminho e a pergunta: o X troca o domínio pelo último domínio latino e salta
    // esse comprimento (as letras do domínio que ficam depois dele contam à parte; se o salto cair a meio de um emoji,
    // a outra metade conta 2, como no X)
    if (ultimo && caminho) ultimo[1] = inicio + j + link.length - dominio.length;
  }
  return out;
}

/** Os links de um texto no X, pela ordem (cada um conta 23). */
export function linksX(texto: string): string[] {
  const t = texto.normalize("NFC");
  return posicoesX(t).map(([a, b]) => t.slice(a, b));
}

/** O tamanho de um texto como a rede o conta. */
export function tamanho(texto: string | null | undefined, rede: Rede): number {
  const t = texto ?? "";
  if (rede === "youtube") return new TextEncoder().encode(t).length;
  if (rede === "x") {
    // o texto entre os links, carácter a carácter, e cada link a 23
    const nfc = t.normalize("NFC");
    let n = 0, i = 0;
    for (const [a, b] of posicoesX(nfc)) {
      n += pesoX(nfc.slice(i, a)) + 23;
      i = b;
    }
    return n + pesoX(nfc.slice(i));
  }
  if (rede !== "linkedin") return t.length + (rede === "instagram" ? (t.match(/\n/g)?.length ?? 0) : 0);
  // LinkedIn: palavra a palavra, por causa dos links (cada um conta pelo menos 24). Os espaços contam 1.
  let n = t.length - t.replace(ESPACO, "").length;
  for (const w of t.split(PALAVRAS)) {
    if (!w) continue;
    const abre = w.match(ABRE)?.[0] ?? "";
    let meio = w.slice(abre.length);
    const fecha = meio.match(FECHA)?.[0] ?? "";
    meio = meio.slice(0, meio.length - fecha.length);
    n += w.length + (LINK.test(meio) ? Math.max(0, 24 - meio.length) : 0);
  }
  return n;
}

/** O YouTube não aceita os sinais < e > (nem no título nem na descrição). */
export function temSinaisProibidos(texto: string | null | undefined, rede: Rede): boolean {
  return rede === "youtube" && /[<>]/.test(texto ?? "");
}

export type LegendasRede = Partial<Record<Rede, string>>;

const apara = (t: string) => t.replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, "");

/** A rede tem versão própria da legenda (com texto). */
export function temVersao(p: { legendas_rede?: LegendasRede | null }, rede: Rede): boolean {
  return apara(p.legendas_rede?.[rede] ?? "") !== "";
}

/** A legenda que sai numa rede: a versão dessa rede, se houver, ou a principal. */
export function legendaPara(p: { legenda?: string | null; legendas_rede?: LegendasRede | null }, rede: Rede): string {
  return apara(p.legendas_rede?.[rede] ?? "") || (p.legenda ?? "");
}

export interface Acima {
  rede: Rede;
  tamanho: number;
  limite: number;
  /** A rede tem versão própria (e é essa que passa). */
  versao: boolean;
  /** YouTube com < ou >. */
  sinais: boolean;
  /** X publicado à mão (a marca não tem canal do X ligado): avisa, mas não trava o post. */
  manual?: boolean;
}

/**
 * As redes escolhidas em que a legenda não cabe, pela ordem da base. Com `ligadas` (as redes com canal ligado, como
 * `redes_ligadas` do post), o X sem canal vem marcado `manual`: quem o publica à mão escreve lá a versão, e o post
 * não fica travado por isso (como social._acima e social._bloqueiam na base).
 */
export function redesAcima(
  p: { legenda?: string | null; legendas_rede?: LegendasRede | null; redes: readonly string[]; formato?: string | null },
  temVideo = false,
  ligadas?: readonly string[] | null,
): Acima[] {
  const out: Acima[] = [];
  for (const rede of REDES) {
    if (!p.redes.includes(rede)) continue;
    const texto = legendaPara(p, rede);
    const t = tamanho(texto, rede);
    const l = limite(rede, p.formato, temVideo);
    const sinais = temSinaisProibidos(texto, rede);
    if (t > l || sinais) {
      const manual = rede === "x" && ligadas != null && !ligadas.includes("x");
      out.push({ rede, tamanho: t, limite: l, versao: temVersao(p, rede), sinais, ...(manual ? { manual: true } : {}) });
    }
  }
  return out;
}

/** As que travam o post (pedir a aprovação, dar como pronto): todas menos o X publicado à mão. */
export function bloqueiam(a: readonly Acima[]): Acima[] {
  return a.filter((e) => !e.manual);
}

/** A frase que diz o que falta (nula quando tudo cabe): a mesma que a base dá ao recusar. */
export function mensagemAcima(a: readonly Acima[]): string | null {
  if (a.length === 0) return null;
  if (a.length === 1) {
    const e = a[0];
    const nome = NOME_DA_REDE[e.rede];
    if (e.sinais && e.tamanho <= e.limite) {
      return e.versao
        ? "O YouTube não aceita os sinais < e > na legenda. Tire-os da versão para o YouTube."
        : "O YouTube não aceita os sinais < e > na legenda. Tire-os ou escreva a versão para o YouTube.";
    }
    if (e.versao) return `A versão para o ${nome} tem ${e.tamanho} de ${e.limite} caracteres. Encurte-a ou tire o ${nome} das redes.`;
    return `A legenda passa os ${e.limite} caracteres do ${nome}. Escreva a versão para o ${nome} ou tire o ${nome} das redes.`;
  }
  const itens = a.map((e) => (e.sinais && e.tamanho <= e.limite ? `no ${NOME_DA_REDE[e.rede]} (sem < nem >)` : `no ${NOME_DA_REDE[e.rede]} (${e.limite})`));
  return `A legenda não cabe ${itens.slice(0, -1).join(", ")} nem ${itens[itens.length - 1]}. Escreva uma versão para cada uma ou tire-as das redes.`;
}
