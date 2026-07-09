export const TTS_VOICES = [
  { id: 'Sita', name: 'Sita', native: 'सीता', subtitle: 'Studio-grade female Nepali voice', badge: 'Neural Female', modelInfo: 'arclogi-vits-v1 • Best quality' },
  { id: 'Gita', name: 'Gita', native: 'गीता', subtitle: 'Warm, natural female Nepali voice', badge: 'Neural Female', modelInfo: 'arclogi-vits-v1 • Good quality' },
  { id: 'Bibek', name: 'Bibek', native: 'विवेक', subtitle: 'Clear, grounded male Nepali voice', badge: 'Neural Male', modelInfo: 'arclogi-vits-v1 • Best quality' },
  { id: 'Prakash', name: 'Prakash', native: 'प्रकाश', subtitle: 'Natural, even male Nepali voice', badge: 'Neural Male', modelInfo: 'arclogi-vits-v1 • Good quality' },
];

export const ttsSamples = [
  "नेपालको प्रकृति संसारकै सबैभन्दा सुन्दर मानिन्छ। हिमाल, पहाड र तराईको विविधताले यो देशलाई अनुपम बनाउँछ। बिहानको उज्यालोमा हिमालको शिखर सुनको रंगमा चम्किन्छ। हावाले ल्याएको चिसो सुगन्धले मन शान्त पार्छ। यहाँको प्रकृतिमा एक पटक आउनेले पटक पटक फर्कन मन गर्छ।",
  "आजको युगमा प्रविधिले हाम्रो जीवन सजिलो बनाएको छ। मोबाइल फोनबाट हामी विश्वका जुनसुकै कुनामा रहेका मान्छेसँग कुरा गर्न सक्छौँ। इन्टरनेटको माध्यमबाट ज्ञान र सूचनाको ढोका सबैका लागि खुलेको छ। नेपालमा पनि डिजिटल क्रान्तिले नयाँ सम्भावनाहरू ल्याएको छ। युवा पुस्ताले यो अवसरलाई राम्रोसँग उपयोग गर्नुपर्छ।",
  "नेपालमा वर्षभरि विभिन्न चाडपर्वहरू मनाइन्छन्। दसैँ र तिहार नेपालीहरूका सबैभन्दा ठूला चाड हुन्। दसैँमा टीका र जमरा लगाउने परम्परा पुस्तौँपुस्तादेखि चलिआएको छ। घरपरिवार एकठाउँमा जम्मा हुँदा मनमा आनन्द र उत्साह भरिन्छ। यी चाडपर्वहरूले हाम्रो सांस्कृतिक पहिचानलाई जीवन्त राख्छन्।",
  "काठमाडौँको साँघुरो गल्लीमा एक वृद्ध महिला बस्थिन्। उनी हरेक बिहान आफ्नो साना बगैँचामा फूल फुलाउँथिन्। छिमेकी सबैले उनको बगैँचाको प्रशंसा गर्थे। एक दिन एक सानो बच्चाले सोध्यो — यति सुन्दर फूल कसरी फुलाउनु हुन्छ? उनले मुस्कुराउँदै भनिन् — माटोलाई माया दिए माटोले पनि माया फर्काउँछ।",
  "नेपाल दक्षिण एसियामा अवस्थित एक सुन्दर देश हो। यहाँ संसारका सबैभन्दा अग्ला दश चुचुरामध्ये आठ वटा पर्छन्। सगरमाथा संसारकै सबैभन्दा अग्लो पर्वत हो, जसको उचाइ आठ हजार आठ सय उनान्साठी मिटर छ। नेपालमा एकसय भन्दा बढी जातजाति र भाषाहरू पाइन्छन्। यो विविधता नै नेपालको सबैभन्दा ठूलो सम्पत्ति हो।",
];

export const RAIL_TTS_SAMPLES = ['Nature & Himalayas', 'Technology', 'Festivals', 'A short story', 'About Nepal'];

export const VOX_SAMPLES: Record<string, string[]> = {
  'English': ["Hello, welcome to our multilingual speech studio.", "The quick brown fox jumps over the lazy dog near the river."],
  'Mandarin Chinese': ["你好，欢迎使用我们的多语言语音合成系统。", "今天天气很好，我们一起去公园散步吧。"],
  'Cantonese': ["你好，歡迎使用我哋嘅多語言語音系統。", "今日天氣好好，不如一齊去飲茶啦。"],
  'Spanish': ["Hola, bienvenido a nuestro estudio de voz multilingüe.", "El sol brilla sobre las montañas en una mañana tranquila."],
  'French': ["Bonjour et bienvenue dans notre studio vocal multilingue.", "Le soleil se lève doucement sur la ville endormie."],
  'German': ["Hallo und willkommen in unserem mehrsprachigen Sprachstudio.", "Die Sonne geht langsam über den ruhigen Bergen auf."],
  'Italian': ["Ciao e benvenuto nel nostro studio vocale multilingue.", "Il sole sorge lentamente sulle colline silenziose."],
  'Portuguese': ["Olá, bem-vindo ao nosso estúdio de voz multilíngue.", "O sol nasce devagar sobre as montanhas tranquilas."],
  'Russian': ["Здравствуйте, добро пожаловать в нашу мультиязычную голосовую студию.", "Солнце медленно встаёт над тихими горами."],
  'Japanese': ["こんにちは、多言語音声スタジオへようこそ。", "朝の光が静かな街をやさしく照らしています。"],
  'Korean': ["안녕하세요, 다국어 음성 스튜디오에 오신 것을 환영합니다.", "아침 햇살이 고요한 도시를 부드럽게 비춥니다."],
  'Arabic': ["مرحبًا، أهلًا بك في استوديو الصوت متعدد اللغات.", "تشرق الشمس بهدوء فوق الجبال في الصباح الباكر."],
  'Turkish': ["Merhaba, çok dilli ses stüdyomuza hoş geldiniz.", "Güneş sessiz dağların üzerinde yavaşça yükseliyor."],
  'Vietnamese': ["Xin chào, chào mừng bạn đến với phòng thu giọng nói đa ngôn ngữ.", "Mặt trời từ từ mọc lên trên những ngọn núi yên tĩnh."],
  'Thai': ["สวัสดีค่ะ ยินดีต้อนรับสู่สตูดิโอเสียงหลายภาษาของเรา", "แสงแดดยามเช้าส่องสว่างเหนือเมืองอันเงียบสงบ"],
  'Indonesian': ["Halo, selamat datang di studio suara multibahasa kami.", "Matahari terbit perlahan di atas pegunungan yang tenang."],
  'Hindi': ["नमस्ते, हमारे बहुभाषी वॉइस स्टूडियो में आपका स्वागत है।", "सुबह की धूप शांत पहाड़ों पर धीरे-धीरे फैल रही है।"],
  'Dutch': ["Hallo en welkom in onze meertalige spraakstudio.", "De zon komt langzaam op boven de stille bergen."],
  'Polish': ["Cześć, witaj w naszym wielojęzycznym studiu głosowym.", "Słońce powoli wschodzi nad cichymi górami."],
  'Swedish': ["Hej och välkommen till vår flerspråkiga röststudio.", "Solen går långsamt upp över de tysta bergen."],
  'Greek': ["Γεια σας, καλώς ήρθατε στο πολύγλωσσο φωνητικό μας στούντιο.", "Ο ήλιος ανατέλλει αργά πάνω από τα ήσυχα βουνά."],
  'Czech': ["Ahoj, vítejte v našem vícejazyčném hlasovém studiu.", "Slunce pomalu vychází nad tichými horami."],
  'Hungarian': ["Üdvözöljük a többnyelvű hangstúdiónkban.", "A nap lassan felkel a csendes hegyek fölött."],
  'Finnish': ["Hei ja tervetuloa monikieliseen äänistudioomme.", "Aurinko nousee hitaasti hiljaisten vuorten ylle."],
  'Hebrew': ["שלום, ברוכים הבאים לאולפן הקול הרב-לשוני שלנו.", "השמש זורחת לאט מעל ההרים השקטים."],
  'Romanian': ["Bună ziua și bine ați venit în studioul nostru vocal multilingv.", "Soarele răsare încet peste munții liniștiți."],
  'Ukrainian': ["Привіт, ласкаво просимо до нашої багатомовної голосової студії.", "Сонце повільно сходить над тихими горами."],
  'Malay': ["Helo, selamat datang ke studio suara pelbagai bahasa kami.", "Matahari terbit perlahan di atas pergunungan yang tenang."],
  'Filipino': ["Kumusta, maligayang pagdating sa aming multilingguwal na voice studio.", "Dahan-dahang sumisikat ang araw sa ibabaw ng tahimik na kabundukan."],
  'Danish': ["Hej og velkommen til vores flersprogede stemmestudie.", "Solen står langsomt op over de stille bjerge."],
};

export const VOX_DEFAULT_SAMPLE = "Hello, welcome to our multilingual speech studio.";

export const pickVoxSample = (lang: string, avoid?: string): string => {
  const list = VOX_SAMPLES[lang] || VOX_SAMPLES['English'] || [VOX_DEFAULT_SAMPLE];
  const pool = list.length > 1 && avoid ? list.filter(s => s !== avoid) : list;
  return (pool.length ? pool : list)[Math.floor(Math.random() * (pool.length ? pool.length : list.length))];
};
