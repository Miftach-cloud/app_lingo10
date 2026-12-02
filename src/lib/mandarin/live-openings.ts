import { vocabulary } from "@/content/mandarin";
import type { LiveTopicId } from "./live-prompt";

export interface LiveOpeningPhrase {
  hanzi: string;
  pinyin: string;
  meaning: string;
  meaningEn: string;
  topics: readonly LiveTopicId[];
  /** Comedic/conversational escalation guide for the live AI after the learner repeats the phrase. */
  escalationHook: string;
  /** Optional 3-beat escalation questions for offline preview mode. */
  previewBeats?: readonly [string, string, string];
  previewPunchline?: string;
}

export const LIVE_OPENING_PHRASES: readonly LiveOpeningPhrase[] = [
  {
    hanzi: "我没有钱",
    pinyin: "wǒ méiyǒu qián",
    meaning: "aku tidak punya uang",
    meaningEn: "I have no money",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Shop/wishlist bait: ask if they want to buy a new bag (tas baru) -> new clothes (baju baru) -> iPhone 18 Pro or Xiaomi supercar -> burst out laughing with a punchline about sultan wishlist vs hemat-baterai wallet.",
    previewBeats: [
      "Nah, sekarang ceritanya kita lagi di mall nih. Mau beli tas baru nggak?",
      "Yaelah tas aja nggak kebeli… yaudah baju baru deh, lagi diskon, mau?",
      "Waduh… kalau iPhone 18 Pro atau supercar Xiaomi gimana, mau bungkus satu?",
    ],
    previewPunchline:
      "Buset deh, dari tadi jawabannya cuma 我没有钱! Wishlist udah kayak sultan, dompetnya masih mode hemat baterai! Tapi mantap, sekarang pasti hafal mati kan?",
  },
  {
    hanzi: "我要睡觉",
    pinyin: "wǒ yào shuìjiào",
    meaning: "aku mau tidur",
    meaningEn: "I want to sleep",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Night-owl bait: tempt them to stay awake with 1 more drama episode -> 5 minutes of scrolling TikTok -> an espresso at 1 AM -> laugh and tease them as a dedicated kaum rebahan.",
    previewBeats: [
      "Eh tapi bentar, nonton satu episode dracin lagi yuk sebelum tidur?",
      "Yaudah nggak usah nonton, scroll HP lima menit doang deh, mau?",
      "Gimana kalau kita ngopi espresso jam satu pagi biar melek sekalian?",
    ],
    previewPunchline:
      "Fix kaum rebahan sejati! Diajak ngapain aja jawabannya 我要睡觉! Oke deh, kalimat ini udah nempel di otak ya!",
  },
  {
    hanzi: "太贵了",
    pinyin: "tài guì le",
    meaning: "terlalu mahal",
    meaningEn: "too expensive",
    topics: ["daily", "food", "travel"],
    escalationHook:
      "Overpriced seller bait: pitch boba for Rp 150k -> limited-edition sneakers priced like a motorbike -> a private jet with a tiny 1% discount -> laugh about their fierce bargaining instinct.",
    previewBeats: [
      "Eh ada boba kekinian nih, segelas cuma seratus lima puluh ribu. Beli yuk?",
      "Oke skip boba. Gimana sneakers edisi terbatas seharga motor, sikat?",
      "Nih spesial buat kamu: jet pribadi diskon satu persen! Ambil nggak?",
    ],
    previewPunchline:
      "Haha dari boba sampai jet pribadi semua dibilang 太贵了! Jiwa nawar kamu udah level dewa nih!",
  },
  {
    hanzi: "我好饿",
    pinyin: "wǒ hǎo è",
    meaning: "aku lapar banget",
    meaningEn: "I am so hungry",
    topics: ["onboarding", "daily", "food"],
    escalationHook:
      "Hunger torture bait: suggest studying 2 hours first before eating -> watching midnight mukbang videos instead of eating -> doing an all-water diet today -> laugh and tell them to go eat.",
    previewBeats: [
      "Eh sebelum makan, kita belajar Mandarin dua jam dulu yuk?",
      "Kalau gitu tahan dulu, nonton video mukbang malatang tengah malam aja mau?",
      "Gimana kalau hari ini kita coba diet air putih doang biar estetik?",
    ],
    previewPunchline:
      "Haha kasihan perutnya udah demo dari tadi teriak 我好饿! Udah, habis ini langsung cari makan ya!",
  },
  {
    hanzi: "我没有女朋友",
    pinyin: "wǒ méiyǒu nǚpéngyou",
    meaning: "aku nggak punya pacar",
    meaningEn: "I don't have a girlfriend",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Playful single-life bait: ask who they're bringing to a buy-1-get-1 couple dinner promo -> who they're hanging out with on Saturday night -> what they'll tell relatives at a family gathering (or trigger a short dramatic fan detour if favoriteTopic is set) -> laugh warmly.",
    previewBeats: [
      "Eh ada promo makan malam khusus pasangan beli satu gratis satu, mau ajak siapa nih?",
      "Oke deh, kalau malam Minggu besok rencana jalan sama siapa?",
      "Pas kumpul keluarga nanti kalau ditanya 'mana gandengannya?', jawab apa dong?",
    ],
    previewPunchline:
      "Aduh jawabannya jujur banget sampai bikin ngakak — 我没有女朋友! Tenang, jago Mandarin dulu, jodoh nyusul!",
  },
  {
    hanzi: "我不知道",
    pinyin: "wǒ bù zhīdào",
    meaning: "aku tidak tahu",
    meaningEn: "I don't know",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Quiz-dodge bait: ask progressively sillier questions like what page yesterday's homework was -> what day it is today -> what my name is -> laugh at them dodging every question with 我不知道.",
    previewBeats: [
      "Eh coba cek, PR Mandarin kemarin halaman berapa hayo?",
      "Oke skip PR. Sekarang hari apa, ingat nggak?",
      "Waduh… kalau nama aku siapa, masa lupa juga?",
    ],
    previewPunchline:
      "Haha jurus pamungkas paling aman sedunia: 我不知道! Ditanya apa aja langsung lempar handuk!",
  },
  {
    hanzi: "我很忙",
    pinyin: "wǒ hěn máng",
    meaning: "aku sibuk banget",
    meaningEn: "I am very busy",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Fake-busy bait: invite them for quick coffee -> one quick game match -> playfully call out that they're 'busy' scrolling in bed -> laugh.",
    previewBeats: [
      "Yuk nongkrong ngopi bentar aja, lima belas menit doang!",
      "Yaudah nggak usah keluar, mabar satu match aja gimana?",
      "Jujur deh, ini sibuk kerja apa sibuk rebahan sambil pegang HP?",
    ],
    previewPunchline:
      "Haha aura bos besar banget nih, diajak apa aja jawabnya 我很忙! Mantap, udah lancar!",
  },
  {
    hanzi: "我忘了",
    pinyin: "wǒ wàng le",
    meaning: "aku lupa",
    meaningEn: "I forgot",
    topics: ["daily"],
    escalationHook:
      "Forgetful-friend bait: ask about the snacks they promised to treat you to -> yesterday's practice -> the phrase we JUST learned 10 seconds ago -> burst out laughing.",
    previewBeats: [
      "Eh kemarin katanya mau traktir aku boba, masih ingat kan?",
      "Waduh… terus janji latihan sepuluh menit kemarin gimana?",
      "Jangan bilang kalimat yang barusan kita latih juga udah hilang dari ingatan?",
    ],
    previewPunchline:
      "Haha memori RAM-nya penuh ya, ditagih apa aja langsung bilang 我忘了! Tapi kalimat ini dijamin nggak lupa lagi!",
  },
  {
    hanzi: "我很累",
    pinyin: "wǒ hěn lèi",
    meaning: "aku capek banget",
    meaningEn: "I am so tired",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Exhaustion bait: suggest jogging at 5 AM tomorrow -> climbing stairs to the 20th floor -> playfully ask if they literally just woke up -> laugh.",
    previewBeats: [
      "Besok pagi kita jogging jam lima subuh yuk biar segar!",
      "Oke nggak jadi lari, naik tangga ke lantai dua puluh aja gimana?",
      "Tunggu dulu, jangan-jangan ini baru bangun tidur tapi udah capek duluan?",
    ],
    previewPunchline:
      "Haha baterai sosial dan fisiknya tinggal 1% terus nih — 我很累! Keren, udah lancar banget!",
  },
  {
    hanzi: "我买不起",
    pinyin: "wǒ mǎi bù qǐ",
    meaning: "aku nggak sanggup beli",
    meaningEn: "I can't afford it",
    topics: ["daily", "travel"],
    escalationHook:
      "Luxury-clerk bait: offer a designer bag -> a diamond watch -> a private island with a free helicopter -> laugh about window-shopping.",
    previewBeats: [
      "Nih ada tas branded edisi terbatas cuma lima puluh juta, bungkus?",
      "Kalau jam tangan berlian yang berkilau dari jauh gimana?",
      "Oke terakhir: pulau pribadi bonus helikopter parkir di halaman, sikat?",
    ],
    previewPunchline:
      "Haha kita cocok jadi turis cuci mata doang — tiap lihat harga langsung 我买不起!",
  },
  {
    hanzi: "我想喝奶茶",
    pinyin: "wǒ xiǎng hē nǎichá",
    meaning: "aku mau minum boba",
    meaningEn: "I want to drink milk tea",
    topics: ["onboarding", "food"],
    escalationHook:
      "Boba-addict bait: ask if they want a 2-liter bucket size -> 200% sugar with 6 toppings -> remind them they swore they were starting a diet yesterday -> laugh.",
    previewBeats: [
      "Mau yang ukuran gelas biasa apa langsung ukuran ember dua liter?",
      "Gulanya mau normal apa langsung dua ratus persen plus enam topping?",
      "Eh tunggu, bukannya kemarin baru sumpah mau kurangi minuman manis?",
    ],
    previewPunchline:
      "Haha diet boleh gagal, yang penting 我想喝奶茶 tetap jalan terus! Mantap!",
  },
  {
    hanzi: "我不想工作",
    pinyin: "wǒ bù xiǎng gōngzuò",
    meaning: "aku nggak mau kerja",
    meaningEn: "I don't want to work",
    topics: ["daily"],
    escalationHook:
      "Anti-work bait: play a cheeky boss asking for overtime tonight -> weekend shift -> then ask if they still want a sultan salary anyway -> laugh.",
    previewBeats: [
      "Halo, besok ada rapat jam tujuh pagi plus lembur sampai malam, siap ya?",
      "Weekend ini masuk juga dong biar produktif, gimana?",
      "Tapi kalau tanggal gajian tetap pengen langsung cair duluan kan?",
    ],
    previewPunchline:
      "Haha suara hati semua orang hari Senin: 我不想工作! Udah fasih banget ngucapinnya!",
  },
  {
    hanzi: "我要减肥",
    pinyin: "wǒ yào jiǎnféi",
    meaning: "aku mau diet",
    meaningEn: "I want to go on a diet",
    topics: ["daily", "food"],
    escalationHook:
      "Diet-temptation bait: dangle hot crispy fried chicken -> free brown sugar boba -> suggest starting the diet 'next Monday' instead -> laugh.",
    previewBeats: [
      "Eh ini ada ayam goreng crispy baru matang, wangi banget lho, mau?",
      "Kalau boba gula aren gratis tinggal minum, yakin nolak?",
      "Yaudah makan dulu hari ini, dietnya mulai Senin depan aja gimana?",
    ],
    previewPunchline:
      "Haha tekadnya kuat banget sih — tapi kita lihat tahan berapa jam abis bilang 我要减肥!",
  },
  {
    hanzi: "你很漂亮",
    pinyin: "nǐ hěn piàoliang",
    meaning: "kamu cantik banget",
    meaningEn: "you are very pretty",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Dramatically flattered bait: act playfully suspicious if they're buttering you up -> ask them to repeat it louder so you're sure -> joke about giving them an instant A+ -> laugh.",
    previewBeats: [
      "Eh serius nih, ini beneran muji apa lagi ada maunya?",
      "Bentar, tadi kurang kenceng, coba bilang sekali lagi dong biar makin jelas!",
      "Kalau dipuji terus gini, nilai Mandarin kamu langsung aku kasih A+ nih!",
    ],
    previewPunchline:
      "Haha jago banget ngegombal pakai Mandarin — 你很漂亮! Dijamin kepakai banget!",
  },
  {
    hanzi: "我听不懂",
    pinyin: "wǒ tīng bù dǒng",
    meaning: "aku nggak ngerti yang aku dengar",
    meaningEn: "I don't understand what I hear",
    topics: ["onboarding", "daily", "travel"],
    escalationHook:
      "Playful fast-talk bait: fire a playfully dramatic fast Mandarin sentence -> then say something super obvious -> joke that their brain Wi-Fi is buffering -> laugh.",
    previewBeats: [
      "Kalau aku ngomong cepat banget kayak pembawa berita Tiongkok, ngerti nggak?",
      "Oke aku pelanin dikit: 今天天气很好，我们去买东西吧 — gimana, tangkap?",
      "Jangan-jangan Wi-Fi otak lagi buffering juga nih?",
    ],
    previewPunchline:
      "Haha kalimat penyelamat paling penting buat pemula: 我听不懂! Sekarang udah siap tempur!",
  },
  {
    hanzi: "我们回家吧",
    pinyin: "wǒmen huí jiā ba",
    meaning: "pulang yuk",
    meaningEn: "let's go home",
    topics: ["daily", "travel"],
    escalationHook:
      "Introvert-battery bait: tease that we literally just arrived 5 minutes ago -> food hasn't even come yet -> their bed is calling them -> laugh.",
    previewBeats: [
      "Loh kita kan baru sampai tempat nongkrong lima menit lalu, masih mau lanjut kan?",
      "Makanan yang kita pesan aja belum datang nih, tunggu sebentar dong?",
      "Ngaku deh, kasur di rumah udah manggil-manggil dari tadi ya?",
    ],
    previewPunchline:
      "Haha baterai introvert langsung habis dalam 5 menit — 我们回家吧! Keren, udah lancar!",
  },
  {
    hanzi: "多少钱？",
    pinyin: "duōshao qián?",
    meaning: "berapa harganya?",
    meaningEn: "how much is it?",
    topics: ["onboarding", "food", "travel"],
    escalationHook:
      "Cheeky night-market vendor roleplay: quote an absurd price for 1 baozi -> give a 'special' 1% discount -> offer a free smile with a 1-million-rupiah cup of tea -> laugh.",
  },
  {
    hanzi: "今天很热",
    pinyin: "jīntiān hěn rè",
    meaning: "hari ini panas banget",
    meaningEn: "today is very hot",
    topics: ["daily", "travel"],
    escalationHook:
      "Hot-weather chaos bait: invite them to eat boiling spicy hotpot outdoors -> wear a winter jacket for aesthetics -> walk 5 km at noon -> laugh.",
  },
  {
    hanzi: "别生气",
    pinyin: "bié shēngqì",
    meaning: "jangan marah dong",
    meaningEn: "don't be mad",
    topics: ["daily"],
    escalationHook:
      "Mock-pout roleplay: pretend to be offended because they arrived 2 hours late -> forgot to bring snacks -> demand dim sum as a peace offering -> laugh it off.",
  },
  {
    hanzi: "请等一下",
    pinyin: "qǐng děng yīxià",
    meaning: "tolong tunggu sebentar",
    meaningEn: "please wait a moment",
    topics: ["onboarding", "daily", "travel"],
    escalationHook:
      "Jam-karet teasing: ask if '5 minutes' means they haven't showered yet -> 1 hour later still looking for socks -> arrive tomorrow instead -> laugh.",
  },
  {
    hanzi: "你在哪儿？",
    pinyin: "nǐ zài nǎr?",
    meaning: "kamu di mana?",
    meaningEn: "where are you?",
    topics: ["daily", "travel"],
    escalationHook:
      "Late-friend roleplay: pretend you're waiting at a cafe while they swear they're 'OTW' even though you can hear their bedroom fan -> laugh.",
  },
  {
    hanzi: "我想吃包子",
    pinyin: "wǒ xiǎng chī bāozi",
    meaning: "aku mau makan bakpao",
    meaningEn: "I want to eat steamed buns",
    topics: ["onboarding", "food"],
    escalationHook:
      "Feast escalation: ask if 1 bun is enough or 50 buns -> buy the entire steamer cart too -> make sure they save some for you -> laugh.",
  },
  {
    hanzi: "很好吃",
    pinyin: "hěn hǎochī",
    meaning: "enak banget",
    meaningEn: "very delicious",
    topics: ["onboarding", "food"],
    escalationHook:
      "Foodie test: ask how 2 AM instant noodles taste -> how their own slightly burnt cooking tastes -> whether free food treated by a friend tastes even better -> laugh.",
  },
  {
    hanzi: "我想喝咖啡",
    pinyin: "wǒ xiǎng hē kāfēi",
    meaning: "aku mau minum kopi",
    meaningEn: "I want to drink coffee",
    topics: ["daily", "food"],
    escalationHook:
      "Caffeine-addict bait: ask if this is cup #4 today -> pitch a triple-shot espresso at 11 PM -> tease about staying awake until next week -> laugh.",
  },
  {
    hanzi: "我想去中国",
    pinyin: "wǒ xiǎng qù Zhōngguó",
    meaning: "aku mau pergi ke Tiongkok",
    meaningEn: "I want to go to China",
    topics: ["onboarding", "travel"],
    escalationHook:
      "Dream-trip bait: ask Beijing or Shanghai first -> ask if they're ready to order street food in Mandarin -> joke about flying vs cycling there -> laugh.",
  },
  {
    hanzi: "请问，洗手间在哪儿？",
    pinyin: "qǐngwèn, xǐshǒujiān zài nǎr?",
    meaning: "permisi, toilet di mana?",
    meaningEn: "excuse me, where is the restroom?",
    topics: ["travel"],
    escalationHook:
      "Giant-mall panic roleplay: give playfully confusing directions past a boba shop and a concert stage before finally pointing right behind them -> laugh.",
  },
  {
    hanzi: "我喜欢你",
    pinyin: "wǒ xǐhuan nǐ",
    meaning: "aku suka kamu",
    meaningEn: "I like you",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Dramatically startled reaction: pretend to blush and ask if this is practice or a real confession -> dare them to say it to their crush -> laugh warmly.",
  },
  {
    hanzi: "没关系",
    pinyin: "méi guānxi",
    meaning: "tidak apa-apa",
    meaningEn: "it's okay / no problem",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Escalate fake confessions: admit you accidentally ate their last snack -> forgot your wallet when the bill arrived -> almost dropped their phone — see if they still stay chill -> laugh.",
  },
  {
    hanzi: "我很开心",
    pinyin: "wǒ hěn kāixīn",
    meaning: "aku senang banget",
    meaningEn: "I am very happy",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Good-mood hijacking: ask if it's payday or holiday -> immediately joke that happy people have to treat friends to boba -> and hotpot too -> laugh.",
  },
  {
    hanzi: "明天见",
    pinyin: "míngtiān jiàn",
    meaning: "sampai jumpa besok",
    meaningEn: "see you tomorrow",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Early-escape bait: tease that we literally just started talking 10 seconds ago -> accuse them of trying to sneak back to bed -> joke if tomorrow is real or just 'wacana' -> laugh.",
  },
  {
    hanzi: "我喜欢吃火锅",
    pinyin: "wǒ xǐhuan chī huǒguō",
    meaning: "aku suka makan hotpot",
    meaningEn: "I like eating hotpot",
    topics: ["food"],
    escalationHook:
      "Spice-challenge bait: dare them to pick max nuclear spice level -> eat steaming hotpot at 38°C noon -> ask who's paying the giant bill -> laugh.",
  },
  {
    hanzi: "我迷路了",
    pinyin: "wǒ mílù le",
    meaning: "aku tersesat",
    meaningEn: "I am lost",
    topics: ["travel"],
    escalationHook:
      "Navigation-fail teasing: ask if Google Maps was upside down -> walking in circles on the same block 3 times -> joke about giving up and just snacking there -> laugh.",
  },
  {
    hanzi: "你请客吧",
    pinyin: "nǐ qǐngkè ba",
    meaning: "kamu aja yang traktir dong",
    meaningEn: "it's your treat, okay",
    topics: ["onboarding", "daily", "food"],
    escalationHook:
      "Freeloader bait: ask who's paying for coffee -> who's paying for hotpot -> who's paying for a plane ticket to Shanghai -> tease them for always making you pay -> laugh!",
  },
  {
    hanzi: "我在路上",
    pinyin: "wǒ zài lùshang",
    meaning: "aku lagi di jalan",
    meaningEn: "I'm on the way",
    topics: ["onboarding", "daily", "travel"],
    escalationHook:
      "Classic OTW-lie bait: call out that they're 30 min late -> 1 hour late and you can hear their bedroom fan -> 2 hours late and they just finished showering -> roast + laugh!",
  },
  {
    hanzi: "我没时间",
    pinyin: "wǒ méi shíjiān",
    meaning: "aku nggak punya waktu",
    meaningEn: "I don't have time",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Excuse-factory bait: invite them to study 5 minutes -> grab quick lunch -> ask how they somehow had 4 hours to scroll Reels today -> roast + laugh!",
  },
  {
    hanzi: "我不去",
    pinyin: "wǒ bú qù",
    meaning: "aku nggak ikut",
    meaningEn: "I'm not going",
    topics: ["daily", "travel"],
    escalationHook:
      "Homebody bait: invite them to a cool cafe -> free all-you-can-eat buffet -> free trip to Beijing — see if they still refuse -> roast + laugh!",
  },
  {
    hanzi: "太难了",
    pinyin: "tài nán le",
    meaning: "susah banget",
    meaningEn: "too hard",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Drama-student bait: challenge them to wake up early -> say a 2-word Mandarin phrase -> save money without impulse shopping -> roast their dramatic sigh + laugh!",
  },
  {
    hanzi: "我不想起床",
    pinyin: "wǒ bù xiǎng qǐchuáng",
    meaning: "aku nggak mau bangun tidur",
    meaningEn: "I don't want to get out of bed",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Alarm-snooze bait: say it's 8 AM -> say it's 12 noon -> say someone is delivering free boba at the front door -> roast + laugh!",
  },
  {
    hanzi: "真的吗？",
    pinyin: "zhēn de ma?",
    meaning: "beneran nih?",
    meaningEn: "really?",
    topics: ["onboarding", "daily"],
    escalationHook:
      "Tall-tale bait: drop increasingly outrageous fake news (I just bought a panda -> I'm flying to Mars tonight -> I'm giving you a free iPhone 18 Pro) so they keep reacting 真的吗？ -> laugh!",
  },
  {
    hanzi: "随便吧",
    pinyin: "suíbiàn ba",
    meaning: "terserah deh",
    meaningEn: "whatever / up to you",
    topics: ["daily", "food"],
    escalationHook:
      "Indecisive-dinner bait: ask what to eat -> suggest boiling plain water -> suggest eating instant noodles at a 5-star hotel -> tease the eternal 'terserah' answer + laugh!",
  },
];

function vocabToOpeningPhrase(
  v: (typeof vocabulary)[number],
  topicId: LiveTopicId,
): LiveOpeningPhrase {
  const useSentence =
    v.example?.hanzi &&
    v.example.hanzi.length >= 3 &&
    v.example.hanzi.length <= 14;
  if (useSentence) {
    return {
      hanzi: v.example.hanzi,
      pinyin: v.example.pinyin,
      meaning: v.example.meaning.replace(/[.。]+$/, ""),
      meaningEn: v.example.meaning.replace(/[.。]+$/, ""),
      topics: [topicId],
      escalationHook: `Build 2-3 quick, playful situational questions that make the learner reuse "${v.example.hanzi}" (or its core word "${v.hanzi}") in increasingly funny everyday scenarios, then land a laughing punchline.`,
    };
  }
  return {
    hanzi: v.hanzi,
    pinyin: v.pinyin,
    meaning: v.meaning.replace(/[.。]+$/, ""),
    meaningEn: v.meaning.replace(/[.。]+$/, ""),
    topics: [topicId],
    escalationHook: `Build 2-3 playful everyday questions around "${v.hanzi}" (${v.meaning}) that invite the learner to reuse it naturally, escalating slightly each turn before a light laugh.`,
  };
}

/**
 * Picks a fresh, non-repeating everyday phrase or HSK 1 sentence for each Live Call,
 * so the call never feels templated or stuck on the same starter card.
 */
export function pickRandomOpeningPhrase(params: {
  topicId: LiveTopicId;
  unitId?: string;
  excludeHanzi?: Iterable<string>;
  random?: () => number;
}): LiveOpeningPhrase {
  const rng = params.random ?? Math.random;
  const excluded = new Set(params.excludeHanzi ?? []);

  if (params.unitId) {
    const unitPool = vocabulary
      .filter(
        (v) =>
          v.unitId === params.unitId &&
          !/^(partikel|kata penggolong|penanda|akhiran|struktur)\b/i.test(
            v.meaning.trim(),
          ),
      )
      .map((v) => vocabToOpeningPhrase(v, params.topicId));

    const freshUnit = unitPool.filter((p) => !excluded.has(p.hanzi));
    const candidates = freshUnit.length ? freshUnit : unitPool;
    if (candidates.length) {
      return candidates[Math.floor(rng() * candidates.length) % candidates.length];
    }
  }

  const topicCurated = LIVE_OPENING_PHRASES.filter((p) =>
    p.topics.includes(params.topicId),
  );
  const curatedPool = topicCurated.length ? topicCurated : LIVE_OPENING_PHRASES;

  const freshCurated = curatedPool.filter((p) => !excluded.has(p.hanzi));
  if (freshCurated.length) {
    return freshCurated[
      Math.floor(rng() * freshCurated.length) % freshCurated.length
    ];
  }

  // If every phrase in this topic was recently seen, pull from all curated phrases before cycling.
  const freshAny = LIVE_OPENING_PHRASES.filter((p) => !excluded.has(p.hanzi));
  const fallbackPool = freshAny.length ? freshAny : curatedPool;
  return fallbackPool[
    Math.floor(rng() * fallbackPool.length) % fallbackPool.length
  ];
}
