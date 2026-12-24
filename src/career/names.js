/** Tên võ sĩ của máy: ghép từ họ và tên thông dụng của từng nước, không lấy tên người thật. */
const list = (s) => s.split('|');
// các nước dùng chung bộ tên | tên | họ | 'fam' = họ đứng trước | tên nữ.
export const POOLS = [
  ['TH', 'Anan|Kittisak|Narong|Preecha|Somchai|Wichai', 'Boonmee|Chaiyasit|Rattanakul|Saetang|Suwannarat', '', 'Ploy|Nattaya|Siriporn|Kanya|Malai|Suda'],
  ['PH', 'Andres|Carlo|Joaquin|Miguel|Paolo|Rico', 'Bautista|Dela Cruz|Mendoza|Navarro|Villanueva', '', 'Althea|Bianca|Clarissa|Jasmine|Liza|Rosa'],
  ['ID', 'Bayu|Dimas|Fajar|Galih|Rizky|Yoga', 'Hartono|Kurniawan|Nugroho|Pratama|Santoso', '', 'Ayu|Dewi|Intan|Putri|Ratna|Sari'],
  ['MY BN', 'Aiman|Danish|Faris|Haziq|Irfan|Syafiq', 'Abdullah|Hassan|Ismail|Rahman|Yusof', '', 'Aisyah|Farah|Nadia|Nurul|Siti|Zara'],
  ['SG', 'Bryan|Darius|Jun Wei|Marcus|Wei Jie', 'Goh|Lim|Ng|Tan|Teo', '', 'Hui Min|Rachel|Mei Ling|Sarah|Xin Yi'],
  ['KH', 'Chea|Keo|Ly|Seng|Sok', 'Dara|Piseth|Rithy|Sovann|Vichea', 'fam', 'Bopha|Chanthou|Kunthea|Sreymom|Theary'],
  ['LA', 'Bounmy|Khamla|Phonexay|Sengdao|Somphone', 'Chanthavong|Inthavong|Phommachanh|Sisouk|Vongsa', '', 'Bouavanh|Chansouk|Dalavone|Khamphet|Noy'],
  ['MM', 'Aung|Kyaw|Min|Naing|Zaw', 'Htet|Khant|Lin Oo|Myint|Thura', 'fam', 'Aye Aye|Hnin|Khin Myat|Su Su|Thiri'],
  ['TL', 'Domingos|João|Mário|Natalino|Zito', 'Amaral|Belo|da Silva|Guterres|Ximenes', '', 'Ana|Domingas|Filomena|Lucia|Rosita'],
  ['KR', 'Choi|Han|Jung|Kim|Lee|Park|Shin', 'Do-yun|Hyun-soo|Jae-min|Min-jae|Seung-ho|Tae-yang', 'fam', 'Ha-eun|Ji-woo|Min-seo|Seo-yeon|Su-bin|Ye-jin'],
  ['CN TW HK MO', 'Chen|Huang|Lin|Wang|Wu|Zhang|Zhou', 'Haoran|Jianyu|Ming|Tianyi|Yichen|Zihao', 'fam', 'Jiayi|Lihua|Meiling|Xinyi|Yuxin|Ziyan'],
  ['JP', 'Daiki|Haruto|Kenta|Ren|Sota|Yuto', 'Fujita|Mori|Nakamura|Sato|Takahashi|Yamada', '', 'Aoi|Hana|Mio|Sakura|Yui|Yuna'],
  ['MN', 'Bat-Erdene|Ganbold|Munkhbat|Temuulen|Tuguldur', 'Batbayar|Boldbaatar|Dorj|Enkhtuya|Sukhbat', '', 'Altantsetseg|Bolormaa|Khulan|Nomin|Oyuun'],
  ['IR AF', 'Arash|Behnam|Farhad|Hossein|Navid|Omid|Reza', 'Ahmadi|Jafari|Karimi|Moradi|Rahimi|Sharifi', '', 'Azadeh|Elham|Fatemeh|Laleh|Maryam|Neda|Shirin'],
  ['UZ KZ KG TJ', 'Aziz|Bekzod|Daniyar|Farrukh|Rustam|Timur', 'Abdullayev|Karimov|Rakhimov|Saidov|Tursunov|Yusupov', '', 'Aziza|Dilnoza|Gulnara|Kamila|Madina|Zarina'],
  ['IN NP', 'Arjun|Karan|Nikhil|Rohan|Sagar|Vikram', 'Gurung|Kumar|Rana|Sharma|Singh|Thapa', '', 'Ananya|Divya|Kavita|Meera|Pooja|Sunita'],
  ['PK', 'Adnan|Bilal|Hamza|Usman|Zeeshan', 'Akram|Butt|Khan|Malik|Qureshi', '', 'Ayesha|Fatima|Hina|Mahnoor|Sana'],
  ['LK BT', 'Dinesh|Kasun|Nuwan|Pema|Tashi', 'Dorji|Fernando|Perera|Silva|Wangdi', '', 'Dilini|Kumari|Nadeesha|Pema|Sonam'],
  ['JO SA LB QA AE BH OM PS EG TN MA', 'Anas|Hamza|Karim|Khaled|Omar|Rami|Tariq|Yousef', 'Al-Masri|Ben Ali|Darwish|Farouk|Haddad|Hamdan|Khoury|Mansour|Nasser|Saleh|Tahir|Zayed', '', 'Amina|Dalia|Hala|Layla|Mariam|Noor|Rania|Salma'],
  ['TR AZ', 'Baran|Burak|Emre|Kerem|Mert|Orkhan', 'Aslan|Demir|Kaya|Mammadov|Yıldız', '', 'Aylin|Elif|Leyla|Merve|Selin|Zeynep'],
  ['GB US CA AU NZ', 'Callum|Ethan|Jack|Liam|Mason|Ryan', 'Bennett|Coleman|Foster|Hughes|Reid|Walker|Watts', '', 'Alice|Chloe|Emily|Grace|Hannah|Olivia'],
  ['IT', 'Andrea|Davide|Luca|Marco|Matteo', 'Conti|Ferraro|Marino|Ricci|Romano', '', 'Chiara|Elisa|Francesca|Giulia|Martina'],
  ['FR BE', 'Hugo|Louis|Maxime|Romain|Théo', 'Fontaine|Girard|Lambert|Mercier|Renard', '', 'Camille|Élodie|Juliette|Léa|Manon'],
  ['ES MX CL CU DO AR CO', 'Adrián|Diego|Emilio|Javier|Mateo|Nicolás|Rafael|Tomás', 'Cabrera|Castillo|Fuentes|Herrera|Molina|Morales|Rojas|Vega', '', 'Camila|Elena|Lucía|Marisol|Paula|Sofía|Valentina|Ximena'],
  ['HR RS', 'Filip|Ivan|Luka|Marko|Nikola', 'Babić|Horvat|Jovanović|Knežević|Marić', '', 'Ana|Ivana|Jelena|Mila|Petra'],
  ['HU', 'Farkas|Kovács|Nagy|Szabó|Tóth', 'Ádám|Balázs|Bence|Gergő|Márton', 'fam', 'Anna|Eszter|Katalin|Réka|Zsófia'],
  ['GR', 'Alexandros|Dimitris|Giorgos|Nikos|Stavros', 'Dimitriou|Georgiou|Nikolaidis|Pappas|Vlachos', '', 'Eleni|Georgia|Katerina|Maria|Sofia'],
  ['DE DK', 'Felix|Jonas|Lukas|Mads|Niklas', 'Berger|Fischer|Hansen|Keller|Schneider', '', 'Clara|Emma|Frieda|Johanna|Lena'],
  ['PL', 'Jakub|Kamil|Mateusz|Paweł|Tomasz', 'Kowalski|Mazur|Nowak|Wiśniewski|Zieliński', '', 'Agata|Ewa|Kasia|Magda|Zofia'],
  ['BR', 'Bruno|Caio|Felipe|Renan|Thiago', 'Almeida|Cardoso|Nogueira|Ribeiro|Teixeira', '', 'Beatriz|Fernanda|Juliana|Larissa|Mariana'],
  ['CI ML NE SN BF', 'Abdoulaye|Amadou|Ibrahim|Moussa|Ousmane|Souleymane', 'Cissé|Diallo|Keïta|Koné|Ouattara|Sarr|Traoré', '', 'Aïcha|Aminata|Fatou|Kadiatou|Mariam|Rokia'],
  ['NG KE', 'Brian|Chidi|Emeka|Kevin|Tunde', 'Balogun|Kiprono|Mwangi|Okafor|Otieno', '', 'Amara|Chioma|Folake|Grace|Wanjiru'],
  ['PG FJ WS TO', 'Josefa|Ratu|Semisi|Sione|Tevita', 'Kaupa|Leota|Naivalu|Tupou|Vaka', '', 'Ana|Litia|Mele|Salote|Sina'],
].map(([codes, a, b, fam, w]) => ({ codes: codes.split(' '), a: list(a), b: list(b), fam: !!fam, w: list(w) }));

export const HO = list('Nguyễn|Trần|Lê|Phạm|Huỳnh|Võ|Đặng|Bùi|Đỗ|Hồ|Phan|Vũ|Dương');
export const TEN = list('Minh Khôi|Quốc Bảo|Gia Huy|Đức Thắng|Hoàng Nam|Trọng Nhân|Thanh Phong|Tuấn Kiệt|Anh Khoa|Hữu Phước|Công Danh|Thành Đạt|Nhật Minh|Đình Trung|Văn Lực|Bá Thiên|Duy Khánh|Khắc Hưng|Tấn Phát|Phúc Lâm|Hải Đăng|Minh Triết|Việt Cường|Ngọc Sơn|Chí Thiện|Thế Vinh|Bảo Long|Mạnh Hùng|Hoài An|Trí Dũng|Thiên Ân|Nhật Tân|Đông Quân|Quý Long|Sỹ Hoàng|Kiến Văn|Phi Hùng|Quang Vinh|Xuân Lộc|Tùng Lâm');
export const TEN_NU = list('Ngọc Hân|Thu Hà|Phương Anh|Minh Thư|Khánh Vy|Thùy Dương|Bảo Trân|Mai Linh|Hồng Nhung|Kim Ngân|Thanh Trúc|Quỳnh Như|Gia Hân|Diệu Linh|Tường Vi|Cẩm Tú|Hải Yến|Ánh Tuyết|Bích Ngọc|Tuyết Mai|Lan Chi|Mỹ Duyên|Như Ý|Thảo Nguyên|Yến Nhi|Hoài Thương|Kiều Oanh|Thiên Kim|Trúc Đào|Uyên Phương|An Nhiên|Đan Thanh|Nhã Uyên|Hương Giang|Thục Quyên|Vân Khánh|Xuân Quỳnh|Tú Uyên|Lệ Quyên|Minh Châu');
/** Đang đánh giải nữ hay giải nam: theo nhân vật người chơi chọn (looks.js), đối thủ mang tên theo đó. */
let women = false;
export const setWomen = (b) => { women = !!b; };

/** Người thứ `i` (0–39) của Việt Nam; cùng `seed` thì luôn ra cùng một người và không ai trùng tên. */
export function vnName(seed, i) { const T = women ? TEN_NU : TEN, t = T[(seed + i) % T.length]; return { name: `${HO[((seed >> 5) + i * 5) % HO.length]} ${t}`, short: t.split(' ')[1] }; }
/** Võ sĩ số một của một nước (`k` = 0) và của 7 đoàn trong nước (1–7), không ai trùng tên; các nước dùng chung bộ tên vẫn khác họ nhau. */
export function nameOf(seed, code, k = 0) {
  if (code === 'VN') return vnName(seed, 39);
  const q = POOLS.find((x) => x.codes.includes(code)), p = women ? { ...q, [q.fam ? 'b' : 'a']: q.w } : q, i = p.codes.indexOf(code), at = (l, s) => l[(s + i) % l.length], a = at(p.a, seed + code.charCodeAt(0) + k), b = at(p.b, (seed >> 4) + code.charCodeAt(1) * (p.codes.length < 2) + k + 2 * Math.floor(k / p.a.length));
  return { name: `${a} ${b}`, short: p.fam ? a : b };
}
/** Mọi tên có thể ghép ra, để soát. */
export const allNames = () => [...POOLS.flatMap((p) => p.a.flatMap((a) => (p.fam ? [...p.b, ...p.w] : p.b).map((b) => `${a} ${b}`)).concat(p.fam ? [] : p.w.flatMap((a) => p.b.map((b) => `${a} ${b}`)))), ...HO.flatMap((h) => [...TEN, ...TEN_NU].map((t) => `${h} ${t}`))];
