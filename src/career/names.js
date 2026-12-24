/** Tên võ sĩ của máy: ghép từ họ và tên thông dụng của từng nước, không lấy tên người thật. */
const list = (s) => s.split('|');
// các nước dùng chung bộ tên | tên | họ. `fam` = họ đứng trước.
export const POOLS = [
  ['TH', 'Anan|Kittisak|Narong|Preecha|Somchai|Wichai', 'Boonmee|Chaiyasit|Rattanakul|Saetang|Suwannarat'],
  ['PH', 'Andres|Carlo|Joaquin|Miguel|Paolo|Rico', 'Bautista|Dela Cruz|Mendoza|Navarro|Villanueva'],
  ['ID', 'Bayu|Dimas|Fajar|Galih|Rizky|Yoga', 'Hartono|Kurniawan|Nugroho|Pratama|Santoso'],
  ['MY BN', 'Aiman|Danish|Faris|Haziq|Irfan|Syafiq', 'Abdullah|Hassan|Ismail|Rahman|Yusof'],
  ['SG', 'Bryan|Darius|Jun Wei|Marcus|Wei Jie', 'Goh|Lim|Ng|Tan|Teo'],
  ['KH', 'Chea|Keo|Ly|Seng|Sok', 'Dara|Piseth|Rithy|Sovann|Vichea', 'fam'],
  ['LA', 'Bounmy|Khamla|Phonexay|Sengdao|Somphone', 'Chanthavong|Inthavong|Phommachanh|Sisouk|Vongsa'],
  ['MM', 'Aung|Kyaw|Min|Naing|Zaw', 'Htet|Khant|Lin Oo|Myint|Thura', 'fam'],
  ['TL', 'Domingos|João|Mário|Natalino|Zito', 'Amaral|Belo|da Silva|Guterres|Ximenes'],
  ['KR', 'Choi|Han|Jung|Kim|Lee|Park|Shin', 'Do-yun|Hyun-soo|Jae-min|Min-jae|Seung-ho|Tae-yang', 'fam'],
  ['CN TW HK MO', 'Chen|Huang|Lin|Wang|Wu|Zhang|Zhou', 'Haoran|Jianyu|Ming|Tianyi|Yichen|Zihao', 'fam'],
  ['JP', 'Daiki|Haruto|Kenta|Ren|Sota|Yuto', 'Fujita|Mori|Nakamura|Sato|Takahashi|Yamada'],
  ['MN', 'Bat-Erdene|Ganbold|Munkhbat|Temuulen|Tuguldur', 'Batbayar|Boldbaatar|Dorj|Enkhtuya|Sukhbat'],
  ['IR AF', 'Arash|Behnam|Farhad|Hossein|Navid|Omid|Reza', 'Ahmadi|Jafari|Karimi|Moradi|Rahimi|Sharifi'],
  ['UZ KZ KG TJ', 'Aziz|Bekzod|Daniyar|Farrukh|Rustam|Timur', 'Abdullayev|Karimov|Rakhimov|Saidov|Tursunov|Yusupov'],
  ['IN NP', 'Arjun|Karan|Nikhil|Rohan|Sagar|Vikram', 'Gurung|Kumar|Rana|Sharma|Singh|Thapa'],
  ['PK', 'Adnan|Bilal|Hamza|Usman|Zeeshan', 'Akram|Butt|Khan|Malik|Qureshi'],
  ['LK BT', 'Dinesh|Kasun|Nuwan|Pema|Tashi', 'Dorji|Fernando|Perera|Silva|Wangdi'],
  ['JO SA LB QA AE BH OM PS EG TN MA', 'Anas|Hamza|Karim|Khaled|Omar|Rami|Tariq|Yousef', 'Al-Masri|Ben Ali|Darwish|Farouk|Haddad|Hamdan|Khoury|Mansour|Nasser|Saleh|Tahir|Zayed'],
  ['TR AZ', 'Baran|Burak|Emre|Kerem|Mert|Orkhan', 'Aslan|Demir|Kaya|Mammadov|Yıldız'],
  ['GB US CA AU NZ', 'Callum|Ethan|Jack|Liam|Mason|Ryan', 'Bennett|Coleman|Foster|Hughes|Reid|Walker|Watts'],
  ['IT', 'Andrea|Davide|Luca|Marco|Matteo', 'Conti|Ferraro|Marino|Ricci|Romano'],
  ['FR BE', 'Hugo|Louis|Maxime|Romain|Théo', 'Fontaine|Girard|Lambert|Mercier|Renard'],
  ['ES MX CL CU DO AR CO', 'Adrián|Diego|Emilio|Javier|Mateo|Nicolás|Rafael|Tomás', 'Cabrera|Castillo|Fuentes|Herrera|Molina|Morales|Rojas|Vega'],
  ['HR RS', 'Filip|Ivan|Luka|Marko|Nikola', 'Babić|Horvat|Jovanović|Knežević|Marić'],
  ['HU', 'Farkas|Kovács|Nagy|Szabó|Tóth', 'Ádám|Balázs|Bence|Gergő|Márton', 'fam'],
  ['GR', 'Alexandros|Dimitris|Giorgos|Nikos|Stavros', 'Dimitriou|Georgiou|Nikolaidis|Pappas|Vlachos'],
  ['DE DK', 'Felix|Jonas|Lukas|Mads|Niklas', 'Berger|Fischer|Hansen|Keller|Schneider'],
  ['PL', 'Jakub|Kamil|Mateusz|Paweł|Tomasz', 'Kowalski|Mazur|Nowak|Wiśniewski|Zieliński'],
  ['BR', 'Bruno|Caio|Felipe|Renan|Thiago', 'Almeida|Cardoso|Nogueira|Ribeiro|Teixeira'],
  ['CI ML NE SN BF', 'Abdoulaye|Amadou|Ibrahim|Moussa|Ousmane|Souleymane', 'Cissé|Diallo|Keïta|Koné|Ouattara|Sarr|Traoré'],
  ['NG KE', 'Brian|Chidi|Emeka|Kevin|Tunde', 'Balogun|Kiprono|Mwangi|Okafor|Otieno'],
  ['PG FJ WS TO', 'Josefa|Ratu|Semisi|Sione|Tevita', 'Kaupa|Leota|Naivalu|Tupou|Vaka'],
].map(([codes, a, b, fam]) => ({ codes: codes.split(' '), a: list(a), b: list(b), fam: !!fam }));

export const HO = list('Nguyễn|Trần|Lê|Phạm|Huỳnh|Võ|Đặng|Bùi|Đỗ|Hồ|Phan|Vũ|Dương');
export const TEN = list('Minh Khôi|Quốc Bảo|Gia Huy|Đức Thắng|Hoàng Nam|Trọng Nhân|Thanh Phong|Tuấn Kiệt|Anh Khoa|Hữu Phước|Công Danh|Thành Đạt|Nhật Minh|Đình Trung|Văn Lực|Bá Thiên|Duy Khánh|Khắc Hưng|Tấn Phát|Phúc Lâm|Hải Đăng|Minh Triết|Việt Cường|Ngọc Sơn|Chí Thiện|Thế Vinh|Bảo Long|Mạnh Hùng|Hoài An|Trí Dũng|Thiên Ân|Nhật Tân|Đông Quân|Quý Long|Sỹ Hoàng|Kiến Văn|Phi Hùng|Quang Vinh|Xuân Lộc|Tùng Lâm');

/** Người thứ `i` (0–39) của Việt Nam; cùng `seed` thì luôn ra cùng một người và không ai trùng tên. */
export function vnName(seed, i) { const t = TEN[(seed + i) % TEN.length]; return { name: `${HO[((seed >> 5) + i * 5) % HO.length]} ${t}`, short: t.split(' ')[1] }; }
/** Võ sĩ số một của một nước (`k` = 0) và của 7 đoàn trong nước (1–7), không ai trùng tên; các nước dùng chung bộ tên vẫn khác họ nhau. */
export function nameOf(seed, code, k = 0) {
  if (code === 'VN') return vnName(seed, 39);
  const p = POOLS.find((x) => x.codes.includes(code)), i = p.codes.indexOf(code), at = (l, s) => l[(s + i) % l.length], a = at(p.a, seed + code.charCodeAt(0) + k), b = at(p.b, (seed >> 4) + code.charCodeAt(1) * (p.codes.length < 2) + k + 2 * Math.floor(k / p.a.length));
  return { name: `${a} ${b}`, short: p.fam ? a : b };
}
/** Mọi tên có thể ghép ra, để soát. */
export const allNames = () => [...POOLS.flatMap((p) => p.a.flatMap((a) => p.b.map((b) => `${a} ${b}`))), ...HO.flatMap((h) => TEN.map((t) => `${h} ${t}`))];
