// Aegi's question bank: ready answers that show instantly, with no AI call.
// Each entry: [phrasings separated by |, Arabic answer (or a list to pick from), optional English answer].
// Questions are matched loosely: Arabic letter forms, diacritics, "ال" and spelling slips don't matter.
// When nothing here matches well, the robot asks the AI. Add a line here for any question students ask often.
window.AegiBank = (function () {
  'use strict';

  const B = [
    /* ---------- Who I am and small talk ---------- */
    ['انت مين|مين انت|انت ايه|انت عباره عن ايه|عرفني بنفسك|عرفنا بنفسك|اسمك ايه|ايه اسمك|من انت|ما اسمك|who are you|what are you|whats your name|what is your name|introduce yourself|your name',
      'أنا **Aegi**، روبوت صغير بيمشي معاك في AegisStudio. بشرحلك كل باكيت بتتبعت بين البوردتين، والتشفير اللي عليها، وأرد على أي سؤال في المشروع.',
      'I am **Aegi**, a little robot guide for AegisStudio. I explain every packet sent between the two boards, the encryption on it, and answer your questions about the project.'],
    ['اهلا|هاي|هلا|اهلين|سلام عليكم|السلام عليكم|صباح الخير|مساء الخير|صباح النور|يا aegi|hi|hello|hey|hii|good morning|good evening|yo',
      ['أهلا بيك! اسألني عن أي حاجة في الكيت أو التشفير.', 'أهلا وسهلا! عايز نبدأ بإيه؟ التشفير، الهجمات، ولا الزراير؟', 'هاي! أنا جاهز. دوس على باكيت أو اسألني على طول.'],
      'Hi! Ask me anything about the kit or the encryption.'],
    ['ازيك|عامل ايه|اخبارك ايه|اخبارك|ايه الاخبار|كيف حالك|انت كويس|how are you|hows it going|whats up|sup',
      ['تمام الحمد لله، والبطارية مليانة. نبدأ بإيه؟', 'زي الفل! مستني أول باكيت تعدي قدامي.', 'كويس جدا، وانت؟ لو عندك سؤال قول.'],
      'Great, battery full! What should we start with?'],
    ['شكرا|متشكر|متشكرين|تسلم|تسلم ايدك|ميرسي|مرسي|شكرا يا aegi|جزاك الله خير|الله يخليك|thanks|thank you|thx|ty|appreciate it',
      ['العفو! أنا هنا لو احتجت أي حاجة.', 'ولا يهمك، ده شغلي.', 'تحت أمرك! اسأل تاني في أي وقت.'],
      'You are welcome! I am here if you need anything.'],
    ['باي|سلام|مع السلامه|يلا سلام|تصبح علي خير|اشوفك بعدين|bye|goodbye|see you|see ya|good night',
      ['مع السلامة! بالتوفيق في المشروع.', 'سلام! لو رجعت هتلاقيني في الركن.'],
      'Bye! Good luck with the project.'],
    ['انت عبيط|انت غبي|غبي|عبيط|اهبل|انت اهبل|حمار|انت حمار|فاشل|انت فاشل|انت مبتفهمش|مبتفهمش|انت مش فاهم حاجه|رديت غلط|ردك غلط|انت بايظ|روبوت غبي|are you dumb|are you stupid|you are stupid|stupid|dumb bot|stupid bot|you suck|useless',
      ['يمكن أكون روبوت صغير، بس دماغي فيها AES كامل. قولي السؤال بطريقة تانية وأنا أحاول تاني.', 'ماشي، هعتبرها اختبار tamper عليّا، وأنا لسه شغال. اسألني تاني بكلام مختلف.', 'حقك عليّا لو الرد مكنش مظبوط. اكتب السؤال تاني بتفاصيل أكتر وهحاول أوصلها.', 'أنا لسه بتعلم، بس على الأقل مش بسيب حد يعمل replay عليّا. جرّب تسأل بشكل تاني.'],
      'Maybe I am a small robot, but my head runs AES. Ask again in other words and I will try again.'],
    ['تمام|طيب|ماشي|اوكي|اوك|ok|okay|ايوه|اه|فهمت|تمام فهمت|got it|i see',
      ['تمام! لو عايز نكمّل اسألني، أو دوس على أي باكيت وأنا أشرحها.', 'حلو. قولي لو فيه حاجة تانية.'],
      'Great! Ask me more, or tap any packet and I will explain it.'],
    ['انت شاطر|برافو|جامد|انت جامد|حلو|عاش|جميل|ممتاز|بحبك|انت عسل|انت لطيف|good bot|nice|cool|awesome|great|you are smart|love you|well done',
      ['شكرا! ده من ذوقك.', 'عاش! كمّل كده وهتطلع المشروع ده بتقدير.', 'ميرسي، كده شحنت البطارية.'],
      'Thanks, that charged my battery!'],
    ['انت بني ادم|انت انسان|انت حقيقي|انت ai|انت ذكاء اصطناعي|انت chatgpt|انت شات جي بي تي|انت جيميناي|انت gemini|انت روبوت|are you human|are you real|are you a bot|are you ai|are you chatgpt|are you gemini',
      'أنا روبوت مساعد. الأسئلة المعروفة برد عليها على طول من شرح جاهز جوايا، والأسئلة الجديدة أو الصعبة ببعتها لموديل ذكاء اصطناعي (Gemini) يرد عليها.',
      'I am a helper robot. Common questions get instant built-in answers, and new or harder ones go to an AI model (Gemini).'],
    ['مين عملك|مين صممك|مين برمجك|مين اللي عملك|مين صاحب المشروع|مين عمل السايت|who made you|who built you|who created you|who made this site',
      'اتعملت كإضافة لموقع AegisStudio، عشان أسهّل الشرح لأي حد بيجرب الكيت. المشروع نفسه مشروع جامعي عن تشفير الاتصال اللاسلكي.',
      'I was built as an add-on for the AegisStudio site to make the kit easier to understand. The project is a university project about encrypted radio links.'],
    ['تقدر تعمل ايه|بتعمل ايه|بتعرف تعمل ايه|ساعدني|محتاج مساعده|help|help me|what can you do|how can you help|انت هنا ليه|فايدتك ايه',
      'أقدر:\n• أشرحلك كل باكيت وهي ماشية\n• أقولك كل زرار في الكيت بيعمل إيه\n• أشرح الطرق الأربعة: NONE وXTEA وAES-CTR وAES-CCM\n• أشرح الهجمات: tamper وreplay\n• أعملك جولة في السايت. اسألني أو دوس "جولة".',
      'I can explain each packet as it travels, every key on the kit, the four methods (NONE, XTEA, AES-CTR, AES-CCM), the attacks (tamper, replay), and give you a tour of the site.'],
    ['مش فاهم حاجه|مش فاهم|انا تايه|تايه|مش عارف ابدا منين|ابدا منين|من فين ابدا|i am lost|i dont understand|where do i start|confused',
      'ولا يهمك، نمشيها خطوة خطوة. ابدأ بـ "جولة" عشان أفرجك على السايت، وبعدين ابعت رسالة من Node A: اكتب أرقام ودوس `*`، وأنا هشرحلك اللي حصل.',
      'No problem, step by step. Start the tour, then send a message from Node A: type digits and press `*`, and I will explain what happened.'],
    ['عندك كام سنه|عمرك كام|انت كبير|ساكن فين|انت منين|بتاكل ايه|بتنام|how old are you|where do you live|do you sleep|do you eat',
      ['عمري من ساعة ما فتحت الصفحة، ومع كل ريفرش بتولد من جديد.', 'ساكن في ركن الشاشة، وباكل باكيتات 32 بايت.', 'مبنامش، أنا قاعد أستنى الـ ACK.'],
      'I am as old as this page. Every refresh, I start fresh.'],
    ['قولي نكته|نكته|ضحكني|هزر|tell me a joke|joke|make me laugh',
      ['ليه الباكيت زعلت؟ عشان Node B قالتلها BAD_TAG وهي مكنتش عاملة حاجة!', 'مرة باكيت حاولت تعمل replay، Node B قالتلها: الرقم ده اتصرف قبل كده يا حبيبتي.', 'إيه الفرق بين XTEA وأنا؟ الاتنين بنلف 32 لفة قبل ما نرد.'],
      'Why did the packet feel sad? Node B told it BAD_TAG and it did nothing wrong!'],
    ['انت بطيء|بتتاخر ليه|ليه بتاخد وقت|ردك بطيء|اسرع|why are you slow|you are slow|slow',
      'الأسئلة المعروفة برد عليها في لحظتها من الشرح الجاهز. الأسئلة الجديدة بسأل فيها الذكاء الاصطناعي، والرد بيبدأ يظهر بالتدريج وهو جاي.',
      'Known questions are answered instantly. New ones go to the AI, and its reply appears as it streams in.'],
    ['انت احسن ولا chatgpt|مين احسن انت ولا chatgpt|انت احسن من chatgpt|are you better than chatgpt',
      'في الكيت ده بالذات؟ أنا، عشان أنا شايف كل باكيت بتعدي. في أي حاجة تانية، أسيبهولك.',
      'For this kit? Me, because I see every packet. For anything else, I will leave it to them.'],
    ['اسكت|بطل كلام|كفايه كلام|اقفل|اختفي|stop talking|be quiet|shut up|mute',
      'ماشي. في لوحتي فيه زرار **اسكت** بيوقف التعليقات التلقائية، وهفضل أتحرك بس. ولو عايز تخفيني خالص من السايت افتحه بـ `?buddy=off`.',
      'Sure. The **mute** button in my panel stops my automatic comments. To hide me completely, open the site with `?buddy=off`.'],
    ['بتتكلم انجليزي|تعرف انجليزي|كلمني انجليزي|عربي|do you speak english|english please|speak arabic',
      'أيوه، اكتب سؤالك بالإنجليزي وهرد بيه، والعربي كمان شغال.',
      'Yes! Ask in English and I will answer in English. Arabic works too.'],
    ['الجو عامل ايه|مين هيكسب الماتش|كوره|ماتش|حل الواجب|اكتبلي بحث|اعملي واجب|what is the weather|football|do my homework|write my essay|recipe',
      'أنا متخصص في المشروع ده بس: الكيت، الراديو، والتشفير. اسألني في أي حاجة منهم.',
      'I only help with this project: the kit, the radio and the encryption.'],

    /* ---------- The project and the kit ---------- */
    ['المشروع ده ايه|ايه المشروع ده|المشروع بيعمل ايه|aegisstudio|ايجيس ستوديو|السايت ده ايه|السايت ده بيعمل ايه|فكره المشروع|what is this project|what is this site|what does this site do|project idea',
      '**AegisStudio** مشروع عن تشفير الاتصال اللاسلكي. بوردتين ESP32 بيبعتوا رسايل لبعض بالراديو بأربع طرق تشفير، والسايت بيوريك كل باكيت لحظة بلحظة: اتشفرت إزاي، أخدت وقت قد إيه، واتصدت الهجمات ولا لأ.',
      '**AegisStudio** is a project about encrypted radio links. Two ESP32 boards send messages over radio with four methods, and the site shows each packet live: how it was encrypted, how long it took, and whether attacks were caught.'],
    ['الكيت فيه ايه|مكونات الكيت|الهاردوير|القطع|بيتكون من ايه|hardware|components|what is in the kit|parts',
      'الكيت بوردتين **ESP32**، على كل واحدة راديو **nRF24L01** على 2.4 جيجاهرتز. Node A عليها كيبورد أرقام وشاشة LCD وهي اللي بتبعت، وNode B بتستقبل وبتبعت كل باكيت لـ Firebase.',
      'Two **ESP32** boards, each with an **nRF24L01** radio on 2.4 GHz. Node A has a keypad and LCD and sends; Node B receives and reports each packet to Firebase.'],
    ['node a|node b|الفرق بين node a و node b|مين بيبعت|مين بيستقبل|المرسل|المستقبل|نود a|نود b|sender|receiver',
      '**Node A** هي المرسل: بتكتب الرسالة على الكيبورد وتشفّرها وتبعتها. **Node B** هي المستقبل: بتفك التشفير وتتأكد من الباكيت، وبعدين تبعت النتيجة لـ Firebase عشان تظهر على السايت.',
      '**Node A** sends: you type on its keypad and it encrypts and transmits. **Node B** receives: it decrypts, checks the packet, and reports to Firebase.'],
    ['esp32|ايه هو esp32|البورده|البورده دي ايه|microcontroller|ميكروكنترولر',
      '**ESP32** ميكروكنترولر صغير فيه واي فاي وبلوتوث، وكمان فيه جزء في الهاردوير بيسرّع AES. في المشروع بيشغل الكيبورد والشاشة والراديو، وNode B بتستخدم الواي فاي بتاعه عشان توصل Firebase.',
      '**ESP32** is a small microcontroller with Wi-Fi, Bluetooth and hardware AES acceleration. Here it runs the keypad, screen and radio; Node B uses its Wi-Fi to reach Firebase.'],
    ['nrf24|nrf24l01|ايه هو nrf24|الراديو|موديول الراديو|radio module|transceiver',
      '**nRF24L01** موديول راديو صغير بيشتغل على 2.4 جيجاهرتز. عنده 126 قناة، والباكيت فيه أقصاها 32 بايت، وبيرد بـ ACK لما الباكيت توصل. الكيت مشغله بسرعة 1 Mbps.',
      '**nRF24L01** is a small 2.4 GHz radio with 126 channels and 32-byte packets that replies with an ACK. The kit runs it at 1 Mbps.'],
    ['الداتا بتوصل للسايت ازاي|السايت بيعرف منين|السايت بيجيب الداتا منين|ازاي السايت بيتحدث|how does data reach the site|where does the data come from',
      'Node B بتبعت كل باكيت لـ **Firebase** على الإنترنت كـ JSON، والسايت بيسأل Firebase كل ثانية: فيه جديد؟ ولو فيه بيرسمه على طول.',
      'Node B uploads each packet to **Firebase** as JSON, and the site checks Firebase every second for new rows.'],
    ['firebase|ايه هو firebase|فايربيز|realtime database|قاعده البيانات|الداتا بيز|database',
      '**Firebase Realtime Database** قاعدة بيانات من جوجل على الإنترنت بتخزن البيانات كشجرة JSON. Node B بتكتب فيها، والسايت بيقرا منها كل ثانية.',
      '**Firebase Realtime Database** is Google\'s cloud database that stores a JSON tree. Node B writes to it and the site reads it every second.'],
    ['البيانات بتتحدث كل قد ايه|السايت بيحدث كل قد ايه|كل كام ثانيه|refresh rate|how often does it update',
      'السايت بيسأل Firebase **كل ثانية**، فالباكيت بتظهر بعد ما Node B تستقبلها بحوالي ثانية.',
      'The site checks Firebase **every second**.'],
    ['لما اعمل ريفرش الداتا بتتمسح|الريفرش بيمسح|ليه الصفحه بتبدا فاضيه|الداتا القديمه راحت فين|does refresh delete data|why is the page empty after refresh',
      'كل ما تفتح الصفحة أو تعمل ريفرش بتبدأ سيشن جديدة فاضية، وبتظهر بس الباكيتات اللي تيجي بعد كده. الداتا القديمة لسه في Firebase، مفيش حاجة بتتمسح منها.',
      'Each load starts a fresh, empty session showing only new packets. Old data stays in Firebase; nothing is deleted.'],

    /* ---------- Site tabs and buttons ---------- */
    ['التابات|الصفحات|السايت فيه كام صفحه|ايه الصفحات|tabs|pages|sections',
      'فيه 4 صفحات: **Live Lab Monitor** للباكيتات وهي ماشية، **Analytics & MATLAB** للرسومات، **Interactive Report** للتقرير، و**Packet Journey** لرحلة الباكيت خطوة بخطوة. دوس 1 أو 2 أو 3 أو 4 من الكيبورد عشان تتنقل.',
      'Four tabs: **Live Lab Monitor**, **Analytics & MATLAB**, **Interactive Report** and **Packet Journey**. Press 1 to 4 on your keyboard to switch.'],
    ['live lab monitor|اللايف|الصفحه الاولي|الصفحه الرئيسيه|live tab',
      '**Live Lab Monitor** بتوريك الباكيتات وهي بتتبعت: الصواريخ بتشيل الرسالة، وتحتها جدول بكل باكيت، وجدول أدلة التلاعب، وكروت فيها القناة والطريقة وحالة النظام.',
      '**Live Lab Monitor** shows packets as they travel: the rockets, the packet log, the tampering evidence table and status cards.'],
    ['analytics|matlab tab|صفحه الرسومات|الرسومات|الجرافات|charts|graphs',
      '**Analytics & MATLAB** فيها الرسومات: تقسيم الوقت لتشفير وهوا، وقت التشفير مكبّر، الوقت لكل باكيت حسب القناة، الإعادات، ومقارنة MATLAB بالقيم الحقيقية. محتاجة داتا، فابعت burst بـ `#3*` لكل طريقة على القناتين.',
      '**Analytics & MATLAB** has the charts. They need data, so send a `#3*` burst for each method on both channels.'],
    ['interactive report|التقرير|الريبورت|صفحه التقرير|اعمل تقرير|report',
      '**Interactive Report** بيعملك تقرير من الباكيتات اللي على الصفحة. اكتب العنوان والجروب والملاحظات، ودوس **Print / Export PDF** واختار "Save as PDF".',
      '**Interactive Report** builds a report from the packets on the page. Fill in the title, group and notes, then press **Print / Export PDF**.'],
    ['packet journey|رحله الباكيت|الجورني|journey|steps|زرار steps',
      '**Packet Journey** بتوريك الباكيت خطوة بخطوة: من الرسالة، للتشفير، للهوا، لحد ما Node B تفكها وتتأكد منها. دوس **Steps** جنب أي باكيت في الجدول، واختار تقرا المكتوب أو أنا أشرحلك.',
      '**Packet Journey** walks one packet step by step, from message to encryption to air to Node B. Press **Steps** on any row.'],
    ['ازاي اتنقل بين الصفحات|اختصارات الكيبورد|shortcuts|keyboard shortcuts|ازاي اروح للرسومات',
      'دوس **1** لـ Live، **2** لـ Analytics، **3** لـ Report، **4** لـ Journey من كيبورد الكمبيوتر.',
      'Press **1** Live, **2** Analytics, **3** Report, **4** Journey.'],
    ['جوله|اعملي جوله|فرجني السايت|وريني السايت|tour|show me around|guide me',
      'دوس على زرار **جولة** في لوحتي، وهطير على كل جزء في السايت وأشرحه في سطر. السهم الشمال للي بعده، وEsc يقفلها.',
      'Press **Tour** in my panel and I will fly to each part of the site. Left arrow for next, Esc to stop.'],
    ['load demo data|الداتا التجريبيه|ديمو|demo|demo data|من غير الكيت|معنديش الكيت',
      'زرار **Load demo data** بيحط باكيتات تجريبية عشان تشوف السايت شغال من غير الكيت. بيظهر جنبها **DEMO DATA**، ودي أرقام مثال مش قياس حقيقي.',
      '**Load demo data** fills the page with sample packets so you can try it without the kit. They are marked **DEMO DATA** and are not real measurements.'],
    ['reset session|زرار reset|امسح الداتا|ابدا من الاول|صفر الصفحه|clear data|reset button',
      '**Reset session** بيفضّي الصفحة ويبدأ سيشن جديدة. الصفوف القديمة بتفضل في Firebase بس الصفحة بتتجاهلها. والريفرش كمان بيبدأ من الأول.',
      '**Reset session** clears the page and starts a new session. Old rows stay in Firebase but are ignored.'],
    ['export csv|csv|اصدر الداتا|نزل الداتا|download data|excel|اكسل',
      'زرار **Export CSV** فوق جدول الباكيتات بينزّل كل الباكيتات اللي على الصفحة في ملف CSV تفتحه بـ Excel أو MATLAB.',
      '**Export CSV** above the packet log downloads the packets on the page as a CSV for Excel or MATLAB.'],
    ['print|pdf|اطبع|اطبع التقرير|حفظ pdf|export pdf|save as pdf',
      'من صفحة **Interactive Report** دوس **Print / Export PDF**، وفي شباك الطباعة اختار **Save as PDF**.',
      'On **Interactive Report**, press **Print / Export PDF** and choose **Save as PDF**.'],
    ['الصواريخ|الصاروخ|ليه في صواريخ|الصاروخ اللي بيتضرب|message relay|rockets|rocket',
      'في **Message relay** كل صاروخ شايل الرسالة من Node A لـ Node B. لو صاروخ اتضرب في السكة يبقى المحاولة دي ضاعت واتعملت **إعادة (retry)**.',
      'In **Message relay**, each rocket carries the message. A rocket that gets hit means that attempt was lost and a **retry** happened.'],
    ['tampering evidence|جدول التلاعب|ادله التلاعب|جدول الادله|evidence table',
      'جدول **Tampering evidence** بيحط الرسالة اللي اتبعتت جنب اللي وصلت. لو وصلت متغيرة واتقبلت يبقى الطريقة مكشفتش التلاعب، ولو اترفضت يبقى اتحمت.',
      '**Tampering evidence** puts the sent message next to the received one: accepted-but-altered means the method missed it, rejected means it was caught.'],
    ['packet log|جدول الباكيتات|الجدول|اعمده الجدول|log|table columns',
      '**Packet log** فيه كل باكيت في سطر: الاتجاه، الطريقة، القناة، الرسالة، الشفرة بالـ hex، وقت التشفير، وقت الهوا، الإعادات، والحالة.',
      '**Packet log** shows each packet: direction, method, channel, message, hex, enc ms, air ms, retries and status.'],
    ['latency splitter|تقسيم الوقت|الرسمه بتاعه الوقت',
      '**Latency splitter** بيقسم وقت كل طريقة لجزأين: وقت التشفير ووقت الهوا. هتلاحظ إن الهوا هو الجزء الأكبر بكتير.',
      '**Latency splitter** splits each method\'s time into encryption and air time; air time is much bigger.'],
    ['encryption time magnified|وقت التشفير مكبر|الرسمه المكبره',
      'الرسمة دي بتكبّر وقت التشفير لوحده، لأنه أجزاء من الملي ثانية ومش هيبان جنب وقت الهوا. منها تقارن XTEA بـ AES.',
      'It zooms in on encryption time alone, which is a fraction of a millisecond, so you can compare XTEA and AES.'],
    ['حاله النظام|under attack|system status|النظام مكتوب under attack|ليه مكتوب under attack',
      'كارت حالة النظام بيقلب **Under attack** لما باكيت تترفض: BAD_TAG أو REPLAY_BLOCKED أو CRC_FAIL. ده معناه إن Node B صدت حاجة غلط.',
      'It switches to **Under attack** when a packet is rejected (BAD_TAG, REPLAY_BLOCKED or CRC_FAIL).'],

    /* ---------- Getting started and troubleshooting ---------- */
    ['ابدا ازاي|اشغل الكيت ازاي|اول خطوه|اعمل ايه الاول|how do i start|how to start|getting started|first step',
      'شغّل البوردتين، واستنى لحد ما السايت يكتب **FIREBASE OK**. على Node A اكتب أرقام ودوس `*`. هتلاقي الصاروخ طالع والباكيت ظهرت في الجدول، وأنا هشرحها.',
      'Power both boards, wait for **FIREBASE OK**, then type digits on Node A and press `*`.'],
    ['مفيش باكيتات|مش ظاهر حاجه|السايت فاضي|مفيش داتا|الجدول فاضي|no packets|nothing shows|page is empty|no data',
      'اتأكد إن البوردتين شغالين وعلى **نفس القناة**، وإن Node B متوصلة بالواي فاي. لو السايت كاتب **waiting for the boards** يبقى Firebase تمام ومستني باكيت. ولو عايز تجرب من غير الكيت دوس **Load demo data**.',
      'Check both boards are on and on **the same channel**, and Node B is on Wi-Fi. Or press **Load demo data**.'],
    ['firebase unreachable|السايت مش واصل ل firebase|مش متصل|connection error|cant reach firebase',
      '**FIREBASE UNREACHABLE** معناها إن الصفحة مش عارفة توصل Firebase. اتأكد من النت عندك، ومن لينك الداتا بيز في `js/config.js`. الباكيتات التجريبية هتفضل شغالة.',
      '**FIREBASE UNREACHABLE** means the page cannot reach Firebase. Check your internet and the URL in `js/config.js`.'],
    ['waiting for the boards|مستني البورد|firebase ok|ليه مكتوب waiting',
      '**FIREBASE OK · waiting for the boards** يعني السايت واصل Firebase تمام، بس لسه مفيش باكيت جديدة. ابعت رسالة من Node A.',
      'Firebase is reachable but no new packet has arrived yet. Send one from Node A.'],
    ['live|مكتوب live|last packet|يعني ايه live',
      '**LIVE** يعني آخر باكيت وصلت من ثواني قليلة. لو عدّى وقت من غير باكيت بيقلب **idle**.',
      '**LIVE** means a packet arrived a few seconds ago; after a while it shows **idle**.'],
    ['الشاشه مش بتظهر حاجه|ال lcd مش شغال|البورده مش بتبعت|node a مش شغاله|board not sending|lcd blank',
      'افصل البورد ورجّعها، واتأكد إن السلوك متركبة كويس. لو الشاشة نورت بس مفيش كلام، دوس **A** عشان تمسحها وتبدأ من جديد. ولو بتبعت ومفيش ACK، اتأكد إن البوردتين على نفس القناة.',
      'Power-cycle the board and check the wiring. Press **A** to reset the screen. If sends get no ACK, check both boards use the same channel.'],
    ['node b مش بتبعت ل firebase|node b مش بترفع|الباكيت وصلت بس مش ظاهره|node b not uploading',
      'لو Node A بتاخد ACK والباكيت مش ظاهرة، يبقى Node B مش واصلة النت. اتأكد من الواي فاي اللي متسجل عليها ومن إن السايت مش كاتب FIREBASE UNREACHABLE.',
      'If Node A gets an ACK but nothing shows, Node B is probably not on Wi-Fi.'],

    /* ---------- Keypad ---------- */
    ['ابعت رساله ازاي|ازاي ابعت|ازاي اكتب رساله|send a message|how to send|زرار النجمه|زرار *|*',
      'اكتب الرسالة بالأرقام على كيبورد Node A، ودوس `*` عشان تتبعت بالطريقة والقناة الحاليين.',
      'Type digits on Node A and press `*` to send with the current method and channel.'],
    ['اكتب ايه|ينفع اكتب حروف|الرساله طولها قد ايه|اقصي طول|كام حرف|max length|can i type letters|message length',
      'الكيبورد فيه أرقام وشوية رموز، والرسالة توصل لـ **16 حرف**. مش محتاج حروف، الأرقام كفاية عشان تشوف التشفير.',
      'The keypad has digits and a few symbols; a message can be up to **16 characters**.'],
    ['الزراير|كل الزراير|الاوامر|كل الاوامر|ليسته الاوامر|الكيبورد|keypad|keys list|all commands|buttons',
      '`*` إرسال · `B` غيّر الطريقة · `#10*` NONE · `#11*` XTEA · `#12*` AES-CTR · `#13*` AES-CCM · `C` تلاعب · `#4*` replay · `#1*` CH 115 · `#2*` CH 06 · `#3*` burst · `#9*` epoch جديد · `#0*` معلومات · `D` مسح حرف · `A` مسح الشاشة.',
      '`*` send · `B` method · `#10*`–`#13*` pick method · `C` tamper · `#4*` replay · `#1*` CH 115 · `#2*` CH 06 · `#3*` burst · `#9*` new epoch · `#0*` info · `D` backspace · `A` clear screen.'],
    ['زرار b|b|حرف b|ازاي اغير الطريقه|اغير التشفير|change method|change encryption',
      '`B` بيلف على الطرق الأربعة بالترتيب: NONE ثم XTEA ثم AES-CTR ثم AES-CCM. ولو عايز طريقة معينة على طول استخدم `#10*` لحد `#13*`.',
      '`B` cycles NONE → XTEA → AES-CTR → AES-CCM. Use `#10*` to `#13*` to pick one directly.'],
    ['زرار c|c|حرف c|التلاعب بزرار c|tamper button|c button',
      '`C` بيبعت الرسالة وبيقلب **bit واحد** وهي في الهوا، كأن فيه مهاجم غيّرها. مع AES-CCM هتترفض بـ BAD_TAG، ومع الباقيين هتوصل متغيرة ومحدش ياخد باله.',
      '`C` sends with **one bit flipped** in the air. AES-CCM rejects it (BAD_TAG); the others accept it altered.'],
    ['زرار d|d|حرف d|امسح حرف|backspace',
      '`D` بيمسح آخر حرف كتبته، زي Backspace.',
      '`D` deletes the last character.'],
    ['زرار a|حرف a|امسح الشاشه|الشاشه اتلخبطت|clear screen|a button',
      '`A` بيمسح الشاشة والرسالة اللي بتكتبها ويرجّع الـ LCD من الأول. مفيد لو الشاشة اتلخبطت.',
      '`A` clears the screen and the message you are typing, and restarts the LCD.'],
    ['#|زرار #|علامه #|hash key|pound key|ازاي اكتب امر',
      '`#` بيبدأ أمر، وبعده الرقم وبعدين `*`، زي `#13*`. خلي بالك: لو كنت كاتب رسالة، أول `#` بيمسحها، فدوسه تاني عشان تبدأ الأمر.',
      '`#` starts a command, then the number and `*`, like `#13*`. If you had typed a message, the first `#` clears it.'],
    ['#10|#10*|اختار none|ازاي اختار none',
      '`#10*` بيختار **NONE**: الرسالة تتبعت من غير تشفير.',
      '`#10*` selects **NONE** (no encryption).'],
    ['#11|#11*|اختار xtea|ازاي اختار xtea',
      '`#11*` بيختار **XTEA**.',
      '`#11*` selects **XTEA**.'],
    ['#12|#12*|اختار ctr|ازاي اختار aes ctr',
      '`#12*` بيختار **AES-CTR**.',
      '`#12*` selects **AES-CTR**.'],
    ['#13|#13*|اختار ccm|ازاي اختار aes ccm',
      '`#13*` بيختار **AES-CCM**، الطريقة الوحيدة اللي بتكشف التلاعب.',
      '`#13*` selects **AES-CCM**, the only method that detects tampering.'],
    ['ازاي اختار طريقه التشفير|اختار طريقه|pick a method|select method|choose encryption',
      'استخدم `#10*` لـ NONE، `#11*` لـ XTEA، `#12*` لـ AES-CTR، `#13*` لـ AES-CCM. أو دوس `B` يلف عليهم.',
      '`#10*` NONE, `#11*` XTEA, `#12*` AES-CTR, `#13*` AES-CCM, or `B` to cycle.'],
    ['#1|#1*|اختار قناه 115|ازاي احط 115',
      '`#1*` بيحط القناة على **CH 115**، النضيفة اللي فوق الواي فاي. لازم تدوسه على البوردتين.',
      '`#1*` sets **CH 115**, the clean channel. Do it on both boards.'],
    ['#2|#2*|اختار قناه 6|ازاي احط 06',
      '`#2*` بيحط القناة على **CH 06**، اللي جوه زحمة الواي فاي. لازم تدوسه على البوردتين.',
      '`#2*` sets **CH 06**, inside the Wi-Fi band. Do it on both boards.'],
    ['#3|#3*|زرار burst|ابعت burst',
      '`#3*` بيبعت **20 باكيت** ورا بعض بنفس الطريقة والقناة، عشان نحسب المتوسطات والـ PDR.',
      '`#3*` sends a **burst of 20 packets** for averages and PDR.'],
    ['#4|#4*|زرار replay|اعمل replay ازاي|ازاي اجرب replay',
      '`#4*` بيعيد إرسال باكيت قديمة زي ما هي، كأن مهاجم سجلها. Node B هتلاقي رقم التسلسل قديم وترفضها بـ **REPLAY_BLOCKED**.',
      '`#4*` resends an old packet as is. Node B sees the old sequence number and rejects it with **REPLAY_BLOCKED**.'],
    ['#9|#9*|epoch جديد|صفر العدادات|reset counters',
      '`#9*` بيبدأ **epoch جديد**: العدادات ترجع من الأول والمفتاح يتعمل من جديد. لازم يتعمل على البوردتين مع بعض.',
      '`#9*` starts a **new epoch**: counters reset and a fresh session key. Do it on both boards.'],
    ['#0|#0*|زرار المعلومات|info',
      '`#0*` بيعرض معلومات على الشاشة، زي الطريقة والقناة الحاليين.',
      '`#0*` shows info on the screen, like the current method and channel.'],

    /* ---------- Encryption basics ---------- */
    ['يعني ايه تشفير|التشفير|ايه هو التشفير|encryption|what is encryption|بنشفر ليه|ليه بنشفر',
      '**التشفير** إنك تلخبط الرسالة بمفتاح سري، فاللي معاهوش المفتاح يشوف كلام ملوش معنى. اللي معاه المفتاح بيرجّعها زي ما كانت.',
      '**Encryption** scrambles a message with a secret key so only someone with the key can read it.'],
    ['فك التشفير|decryption|ازاي بيفك التشفير|node b بتفك ازاي',
      '**فك التشفير** عكس التشفير: Node B بتستخدم نفس المفتاح السري عشان ترجّع الرسالة الأصلية.',
      '**Decryption** reverses encryption using the same secret key.'],
    ['المفتاح|ايه هو المفتاح|key|secret key|المفتاح متخزن فين|المفتاح طوله كام',
      'المفتاح **128 بت** ومتخزن على البوردتين. كل epoch بيتعمل منه session key جديد، وفي الـ burst المفتاح بيتغير كل 10 باكيتات.',
      'The key is **128 bits**, stored on both boards. Each epoch derives a new session key, and in a burst it rotates every 10 packets.'],
    ['plaintext|ciphertext|النص الاصلي|النص المشفر|الشفره|يعني ايه ciphertext',
      '**plaintext** هي الرسالة الأصلية، و**ciphertext** هي نفس الرسالة بعد التشفير. في الجدول بتلاقي الشفرة في عمود الـ hex.',
      '**plaintext** is the original message; **ciphertext** is the encrypted one, shown as hex in the log.'],
    ['hex|عمود hex|الارقام الغريبه|ايه الحروف دي|hexadecimal|ليه الشفره hex',
      'الـ **hex** طريقة نكتب بيها البايتات: كل بايت بحرفين من 0 لـ 9 ومن A لـ F. الشفرة مش حروف تتقري، فبنكتبها hex عشان تتعرض.',
      '**hex** writes each byte as two characters 0–9 and A–F, so the ciphertext can be shown.'],
    ['symmetric|asymmetric|متماثل|غير متماثل|التشفير المتماثل وغير المتماثل|الفرق بين symmetric و asymmetric|public key|المفتاح العام',
      'في **symmetric** الطرفين معاهم نفس المفتاح، زي AES وXTEA اللي في الكيت. في **asymmetric** فيه مفتاح عام ومفتاح خاص زي RSA. الكيت بيستخدم symmetric لأنه أسرع بكتير.',
      '**Symmetric** uses one shared key (AES, XTEA in the kit). **Asymmetric** uses a public and a private key (RSA). The kit uses symmetric because it is much faster.'],
    ['block cipher|stream cipher|الفرق بين block و stream|بلوك سايفر|ستريم سايفر',
      '**block cipher** بيشفّر حتة ثابتة مرة واحدة، زي XTEA بيشتغل على 8 بايت. **stream cipher** بيعمل سلسلة أرقام ويعملها XOR مع الرسالة حرف حرف، وAES-CTR بيحوّل AES لكده.',
      'A **block cipher** encrypts fixed-size blocks (XTEA: 8 bytes). A **stream cipher** XORs a keystream with the message; AES-CTR turns AES into one.'],
    ['xor|ايه هو xor|يعني ايه xor|exclusive or',
      '**XOR** عملية على البتات: لو البتين زي بعض النتيجة 0، ولو مختلفين النتيجة 1. لو عملت XOR مرتين بنفس الرقم ترجع للأصل، وده اللي بيخلي CTR يشفّر ويفك بنفس العملية.',
      '**XOR** gives 0 when bits match and 1 when they differ. XOR twice with the same value gives the original back.'],
    ['keystream|ايه هو keystream|سلسله الارقام',
      '**keystream** سلسلة بايتات شكلها عشوائي بيطلعها AES من المفتاح والعداد. CTR بيعملها XOR مع الرسالة فتطلع الشفرة.',
      'A **keystream** is a random-looking byte sequence AES makes from the key and counter; CTR XORs it with the message.'],
    ['nonce|ايه هو nonce|يعني ايه nonce|nonce عشوائي|number used once',
      'الـ **nonce** رقم بيتستخدم مرة واحدة. الكيت بيختار nonce عشوائي 24 بت لكل باكيت، عشان نفس الرسالة متطلعش بنفس الشفرة مرتين.',
      'A **nonce** is a number used once. The kit picks a random 24-bit nonce per packet so the same message never gives the same ciphertext.'],
    ['nonce reuse|لو nonce اتكرر|نفس nonce مرتين|ليه nonce مهم|ليه مينفعش نكرر nonce',
      'في CTR لو نفس الـ nonce اتكرر مع نفس المفتاح، يطلع نفس الـ keystream. ساعتها لو عملت XOR بين شفرتين، الـ keystream يروح وتبان علاقة بين الرسالتين، والأمان يقع.',
      'In CTR, reusing a nonce with the same key repeats the keystream; XORing two ciphertexts then leaks the relation between the messages.'],
    ['iv|initialization vector|الفرق بين iv و nonce',
      '**IV** قيمة بداية بتدخل مع المفتاح عشان الشفرة تختلف كل مرة. الـ nonce نوع من الـ IV شرطه إنه ميتكررش. في الكيت بنستخدم nonce.',
      'An **IV** is a starting value that makes each ciphertext different; a nonce is an IV that must never repeat.'],
    ['padding|ليه الشفره اطول من الرساله|حشو|zero padding',
      'XTEA بيشتغل على بلوكات 8 بايت، فلو الرسالة أقصر بنكمّلها بأصفار لحد ما توصل مضاعف 8. ده اسمه **padding**، وعشان كده الشفرة ممكن تطلع أطول من الرسالة.',
      'XTEA works on 8-byte blocks, so short messages are filled with zeros (**padding**).'],
    ['حجم الباكيت|الباكيت كام بايت|شكل الباكيت|الباكيت فيها ايه|packet structure|packet size',
      'كل باكيت **32 بايت**: حرف M، رقم الطريقة، الطول، رقم التسلسل، الـ nonce، وبعدين الرسالة المشفرة. ومع AES-CCM فيه كمان توقيع 8 بايت.',
      'Each packet is **32 bytes**: M, method, length, sequence number, nonce, then the encrypted message; AES-CCM adds an 8-byte tag.'],
    ['128 بت|يعني ايه 128 بت|128 bit|bits|كام احتمال للمفتاح',
      'مفتاح **128 بت** يعني فيه 2 أس 128 احتمال، رقم فيه 39 خانة. لو جربت مليار مفتاح في الثانية هتحتاج أضعاف عمر الكون عشان تجرب الكل.',
      'A **128-bit** key has 2^128 possibilities, a 39-digit number; brute force is not realistic.'],
    ['brute force|حد يقدر يكسر aes|ينفع يتكسر|يتهكر|aes بيتكسر|can aes be broken|crack',
      'مفيش طريقة معروفة تكسر **AES-128** بالتجريب في وقت معقول. الهجمات الحقيقية بتيجي من غلطات في الاستخدام، زي تكرار الـ nonce أو غياب التوقيع، وده اللي الكيت بيوريه.',
      'No known practical attack breaks **AES-128** by brute force. Real attacks come from misuse, like nonce reuse or no integrity check.'],
    ['key rotation|تغيير المفتاح|المفتاح بيتغير|session key|master key',
      'الكيت عنده **master key**، ومنه بيعمل **session key** جديد كل epoch. وفي الـ burst المفتاح بيتغير كل 10 باكيتات، فلو مفتاح اتسرّب الضرر بيبقى محدود.',
      'A **master key** derives a new **session key** each epoch, and in a burst the key rotates every 10 packets.'],
    ['hash|ايه هو hash|الهاش|sha|sha256',
      '**hash** بيحوّل أي داتا لبصمة ثابتة الطول، ومينفعش ترجع منها للأصل. ملوش مفتاح، فمينفعش لوحده يثبت إن الرسالة جاية منك. عشان كده CCM بيستخدم MAC بمفتاح.',
      'A **hash** turns data into a fixed fingerprint but has no key, so it cannot prove who sent a message; CCM uses a keyed MAC.'],
    ['rsa|ايه هو rsa|ليه مش rsa',
      '**RSA** تشفير asymmetric بمفتاح عام وخاص. بطيء وتقيل على ESP32 لكل باكيت، فالكيت بيستخدم AES وXTEA.',
      '**RSA** is asymmetric and too slow for every packet on an ESP32, so the kit uses AES and XTEA.'],
    ['gcm|aes gcm|الفرق بين gcm و ccm',
      '**AES-GCM** زي CCM بيشفّر ويوقّع مع بعض، بس بيحسب التوقيع بطريقة تانية أسرع على الأجهزة الكبيرة. الكيت بيستخدم CCM، اللي منتشر في الأجهزة الصغيرة زي Bluetooth LE.',
      '**AES-GCM** also encrypts and authenticates, with a different, faster MAC on big hardware. The kit uses CCM, common on small devices.'],

    /* ---------- The four methods ---------- */
    ['none|طريقه none|يعني ايه none|من غير تشفير|بدون تشفير|no encryption',
      '**NONE** يعني الرسالة بتتبعت زي ما هي من غير تشفير. بنستخدمها عشان نقيس الوقت من غير تشفير، ونوري إن أي حد بيسمع يقدر يقرأها.',
      '**NONE** sends the message as is. It is the baseline for timing and shows anyone listening can read it.'],
    ['none امان|none امن|هل none امن|ينفع استخدم none|is none safe',
      'لأ. مع **NONE** أي حد معاه nRF24 على نفس القناة يقرأ الرسالة، ويقدر يغيّرها من غير ما حد يعرف.',
      'No. With **NONE** anyone on the channel can read and change the message.'],
    ['xtea|ايه هو xtea|طريقه xtea|xtea بيشتغل ازاي|tea',
      '**XTEA** تشفير بلوك خفيف: بيلخبط 8 بايت بمفتاح 128 بت في 32 لفة خلط. صغير وسريع على البوردة، بس مفيهوش توقيع، فالتعديل في الهوا بيعدي.',
      '**XTEA** is a light block cipher: 8-byte blocks, 128-bit key, 32 rounds. Small and fast, but no integrity check.'],
    ['xtea امان|xtea امن|هل xtea امن|عيوب xtea|is xtea secure',
      '**XTEA** بيخبي الرسالة كويس في مشروع زي ده، بس عيبه إن مفيهوش توقيع، فلو حد غيّر bit مش هيتكشف. ومعاه بلوك 64 بت بس، وده صغير بمقاييس النهاردة.',
      '**XTEA** hides the message but has no integrity check, and its 64-bit block is small by modern standards.'],
    ['ctr|aes ctr|ايه هو ctr|طريقه ctr|counter mode|ctr بيشتغل ازاي',
      '**AES-CTR** بيشفّر عداد (nonce ورقم) بـ AES فيطلع keystream، وبعدين يعمله XOR مع الرسالة. سريع وقوي، بس مفيهوش توقيع، فقلب bit في الشفرة بيقلب نفس الـ bit في الرسالة.',
      '**AES-CTR** encrypts a counter with AES to make a keystream and XORs it with the message. Fast and strong, but no integrity check.'],
    ['ccm|aes ccm|ايه هو ccm|طريقه ccm|ccm بيشتغل ازاي|counter with cbc mac',
      '**AES-CCM** بيعمل حاجتين: يشفّر الرسالة بـ CTR، ويحسب توقيع (tag) 8 بايت. Node B بتحسب التوقيع تاني، ولو مختلف ولو بـ bit واحد بترفض الباكيت وتكتب **BAD_TAG**.',
      '**AES-CCM** encrypts with CTR and adds an 8-byte tag. Node B recomputes it; any change gives **BAD_TAG**.'],
    ['aes|ايه هو aes|aes يعني ايه|advanced encryption standard|aes 128',
      '**AES** أشهر تشفير في العالم، اتعمل standard سنة 2001، وبيحمي الواي فاي والبنوك. بيشتغل على بلوك 16 بايت، ومع مفتاح 128 بت بيعمل 10 لفات. في الكيت بنستخدمه في CTR وCCM.',
      '**AES** is the world\'s standard cipher since 2001, with 16-byte blocks and 10 rounds for a 128-bit key. The kit uses it in CTR and CCM.'],
    ['rounds|لفات|aes كام لفه|xtea كام لفه|كام round',
      '**AES-128** بيعمل 10 لفات، و**XTEA** بيعمل 32 لفة (64 نص لفة). كل لفة بتخلط البتات أكتر عشان الشفرة متتفكش.',
      '**AES-128** uses 10 rounds; **XTEA** uses 32.'],
    ['الفرق بين ctr و ccm|ctr ولا ccm|ctr vs ccm|ccm vs ctr|difference between ctr and ccm|ctr or ccm|ايه الفرق بين ctr و ccm|قارن ctr و ccm',
      'الاتنين بيشفّروا بنفس الطريقة، الفرق في **التوقيع**: CCM بيضيف tag 8 بايت بيكشف أي تغيير، وCTR لأ. فمع `C` الـ CTR بيقبل الرسالة متغيرة، والـ CCM بيرفضها.',
      'Both encrypt the same way; CCM adds an 8-byte **tag** that catches changes. With `C`, CTR accepts the altered message and CCM rejects it.'],
    ['الفرق بين xtea و aes|xtea ولا aes|xtea vs aes|aes vs xtea|difference between xtea and aes|قارن xtea و aes',
      '**AES** أقوى وstandard عالمي ببلوك 16 بايت. **XTEA** أصغر وأبسط ببلوك 8 بايت. على ESP32 الـ AES ممكن يطلع أسرع كمان، لأن البوردة فيها هاردوير بيسرّعه.',
      '**AES** is stronger with 16-byte blocks; **XTEA** is smaller with 8-byte blocks. On the ESP32, AES can even be faster thanks to hardware acceleration.'],
    ['الفرق بين الطرق|قارن الطرق|الطرق الاربعه|ايه الطرق|ال 4 طرق|4 طرق|طرق التشفير|انواع التشفير|الفرق بين none و xtea و ctr و ccm|compare methods|which methods|four methods',
      '**NONE** من غير تشفير. **XTEA** بيخبي الرسالة بس من غير توقيع. **AES-CTR** تشفير أقوى بس من غير توقيع. **AES-CCM** بيخبي ويوقّع، فهو الوحيد اللي بيكشف التلاعب.',
      '**NONE**: no encryption. **XTEA** and **AES-CTR**: hide but do not detect changes. **AES-CCM**: hides and detects changes.'],
    ['انهي اسرع|مين الاسرع|اسرع طريقه|fastest|which is fastest',
      'أسرع حاجة **NONE** طبعا لأنها مفيهاش تشفير. بين الباقيين الفرق أجزاء من الملي ثانية، وشوفه في رسمة **Encryption time, magnified**. وقت الهوا أكبر بكتير من وقت التشفير.',
      '**NONE** is fastest. The others differ by fractions of a millisecond; see **Encryption time, magnified**.'],
    ['انهي ابطا|مين الابطا|slowest|which is slowest|ليه ccm ابطا',
      'غالبا **AES-CCM** بياخد وقت تشفير أكتر شوية، لأنه بيشفّر وبيحسب توقيع كمان. بس الفرق صغير جدا جنب وقت الهوا. الأرقام الحقيقية تلاقيها في الرسومات.',
      'Usually **AES-CCM**, because it also computes a tag, but the difference is tiny next to air time.'],
    ['انهي احسن|انهي اامن|اامن طريقه|احسن طريقه|استخدم انهي|best method|most secure|which is best',
      '**AES-CCM**، لأنه الوحيد اللي بيخبي الرسالة وكمان بيكشف لو حد غيّرها. ده اللي بيستخدمه Bluetooth LE وZigbee.',
      '**AES-CCM**, the only one that both hides the message and detects changes.'],
    ['ليه aes اسرع من xtea|ازاي aes اسرع|hardware acceleration|aes اسرع ليه',
      'الـ ESP32 فيه جزء في الهاردوير مخصوص لـ AES، فبيعمله أسرع من الكود العادي. XTEA بيتحسب بالسوفتوير، عشان كده AES ممكن يطلع أسرع عندك رغم إنه أقوى.',
      'The ESP32 has hardware AES, while XTEA runs in software, so AES can be faster.'],
    ['ليه في 4 طرق|ليه مش طريقه واحده|ليه بنقارن|why four methods',
      'عشان نقارن بالقياس: NONE كمرجع للوقت، XTEA كتشفير خفيف، AES-CTR كتشفير قوي من غير توقيع، وAES-CCM كتشفير كامل. كده تشوف تمن كل خطوة أمان بالملي ثانية.',
      'To compare by measurement: a baseline, a light cipher, strong encryption without integrity, and full authenticated encryption.'],

    /* ---------- Integrity and attacks ---------- */
    ['tag|ايه هو tag|التوقيع|mac|ايه هو mac|message authentication code|بصمه',
      'الـ **tag** توقيع صغير (8 بايت في الكيت) بيتحسب من الرسالة والمفتاح. لو bit واحد اتغير التوقيع مش هيطابق. ومن غير المفتاح محدش يقدر يعمل توقيع صح.',
      'The **tag** (8 bytes here) is computed from the message and key; any change breaks it, and nobody can forge one without the key.'],
    ['cbc mac|ايه هو cbc mac',
      '**CBC-MAC** طريقة لحساب التوقيع: بيعدي على الرسالة بلوك بلوك بـ AES، وآخر نتيجة هي التوقيع. CCM بيستخدمه مع CTR بنفس المفتاح.',
      '**CBC-MAC** computes the tag by chaining AES over the blocks; CCM pairs it with CTR.'],
    ['confidentiality|integrity|السريه|السلامه|الفرق بين السريه والسلامه|authenticity',
      '**Confidentiality** يعني محدش يقرأ الرسالة. **Integrity** يعني محدش يغيّرها من غير ما نعرف. XTEA وCTR بيدّوا الأولى بس، وCCM بيدّي الاتنين.',
      '**Confidentiality**: nobody reads it. **Integrity**: nobody changes it unnoticed. XTEA and CTR give the first; CCM gives both.'],
    ['aead|authenticated encryption|تشفير موثق',
      '**AEAD** يعني تشفير وتوقيع في خطوة واحدة، زي AES-CCM وAES-GCM. ده النوع اللي بيستخدمه أي نظام حديث.',
      '**AEAD** means encryption and authentication together, like AES-CCM and AES-GCM.'],
    ['ليه التشفير مش كفايه|التشفير بيمنع التعديل|لو مشفره يبقي محدش يغيرها|encryption is not enough|does encryption stop tampering',
      'التشفير بيخبي الرسالة بس، مش بيمنع حد يغيّرها. في CTR مثلا لو قلبت bit في الشفرة، نفس الـ bit بيتقلب في الرسالة بعد فك التشفير. عشان كده محتاجين توقيع زي CCM.',
      'Encryption hides the message but does not stop changes. Flipping a CTR bit flips the same plaintext bit, so you need a tag like CCM.'],
    ['tamper|tampering|التلاعب|يعني ايه tamper|هجوم التلاعب|تعديل الرساله',
      'الـ **tamper** إن مهاجم يغيّر الرسالة وهي في الهوا. في الكيت بتجربه بزرار `C` اللي بيقلب bit واحد. CCM بيكشفه، والباقيين لأ.',
      '**Tampering** is changing a message in the air. Try it with `C`; only CCM catches it.'],
    ['ليه ctr مش بيكشف التلاعب|ليه ctr قبل الرساله المتغيره|ليه xtea مكشفش|ليه الرساله وصلت متغيره|why ctr accepts tampered',
      'عشان CTR وXTEA مفيهمش توقيع. Node B بتفك الشفرة وتطلع رسالة، ومعندهاش أي طريقة تعرف بيها إنها اتغيرت، فبتقبلها.',
      'CTR and XTEA have no tag, so Node B decrypts whatever arrives and cannot tell it was changed.'],
    ['bit flipping|bit flip|قلب bit|هجوم قلب البت',
      'الـ **bit flipping**: في CTR تغيير bit في الشفرة بيغيّر نفس الـ bit في الرسالة بالظبط. المهاجم ممكن يغيّر رقم في الرسالة من غير ما يعرف المفتاح.',
      'In CTR, flipping a ciphertext bit flips the same plaintext bit, so an attacker can edit the message without the key.'],
    ['replay|replay attack|يعني ايه replay|هجوم الريبلاي|اعاده التشغيل',
      'في الـ **replay** المهاجم ميقدرش يقرأ الرسالة، بس بيسجلها ويبعتها تاني بعدين، زي حد يسجل ريموت العربية ويشغله. Node B بتفتكر آخر رقم تسلسل، فالباكيت القديمة بتترفض بـ **REPLAY_BLOCKED**.',
      'In a **replay**, the attacker records a packet and resends it later. Node B remembers the last sequence number and rejects it with **REPLAY_BLOCKED**.'],
    ['ccm بيمنع replay|ليه ccm مش بيمنع replay|التوقيع بيمنع replay|لو عندي ccm محتاج seq ليه|does ccm stop replay',
      'لأ، التوقيع لوحده مش كفاية: الباكيت القديمة توقيعها سليم لأنها كانت حقيقية. اللي بيمنع الـ replay هو **رقم التسلسل** اللي Node B بتفتكره.',
      'No. An old packet still has a valid tag. The **sequence number** is what blocks replays.'],
    ['seq|رقم التسلسل|sequence number|ايه هو seq|العداد',
      '**seq** رقم بيزيد مع كل باكيت. Node B بتفتكر آخر رقم، وأي باكيت برقم قديم أو متكرر بترفضها، وده بيمنع الـ replay.',
      '**seq** grows with each packet; Node B rejects old or repeated numbers, which blocks replays.'],
    ['epoch|ايه هو epoch|يعني ايه epoch',
      '**epoch** فترة جديدة للعدادات والمفتاح. لما تدوس `#9*` بيبدأ epoch جديد: الأرقام ترجع من الأول بمفتاح جديد، فالباكيتات القديمة متنفعش.',
      'An **epoch** is a fresh period: `#9*` resets counters with a new key so old packets are useless.'],
    ['sniffing|التنصت|حد يسمع|eavesdropping|حد يقدر يقرا الرسايل',
      'أي حد معاه nRF24 على نفس القناة يقدر يسمع الباكيتات، وده اسمه **sniffing**. مع NONE هيقرأ الرسالة، ومع التشفير هيشوف شفرة ملهاش معنى.',
      'Anyone with an nRF24 on the channel can listen (**sniffing**). With NONE they read it; with encryption they see gibberish.'],
    ['jamming|التشويش|حد يشوش|jam',
      'الـ **jamming** إن حد يبعت ضوضاء على نفس القناة عشان يمنع الاتصال. التشفير مش بيحمي منه، وفي الكيت بتشوف تأثير مشابه لما تكون على CH 06 جنب الواي فاي: إعادات أكتر.',
      '**Jamming** floods the channel with noise; encryption cannot stop it. CH 06 next to Wi-Fi shows a mild version: more retries.'],
    ['man in the middle|mitm|الرجل في المنتصف',
      'في **man in the middle** المهاجم بيقف بين الطرفين ويستقبل ويعدّل ويبعت. التوقيع زي CCM بيكشف أي تعديل، ورقم التسلسل بيكشف الإعادة.',
      'In **MITM** the attacker sits in between; a tag like CCM catches edits and the sequence number catches replays.'],
    ['kerckhoffs|الطريقه سريه|لازم الطريقه تبقي سريه|security by obscurity',
      'مبدأ **Kerckhoffs**: الأمان لازم يعتمد على المفتاح بس، مش على إن طريقة التشفير سرية. عشان كده AES معروف للعالم كله ولسه آمن.',
      '**Kerckhoffs\'s principle**: security should rely only on the key, not on hiding the algorithm.'],

    /* ---------- Statuses ---------- */
    ['ack|ايه هو ack|يعني ايه ack|status ack|acknowledgement',
      '**ACK** رد صغير بتبعته Node B يقول "وصلتني". لو Node A استلمته، الباكيت تتحسب وصلت.',
      '**ACK** is Node B\'s small "got it" reply.'],
    ['timeout|يعني ايه timeout|الباكيت ضاعت|status timeout',
      '**TIMEOUT** يعني Node A جربت 5 محاولات ومجالهاش ACK، فالباكيت تتحسب ضاعت. غالبا القناة مزحومة أو البوردتين مش على نفس القناة.',
      '**TIMEOUT**: 5 attempts with no ACK. Often a busy channel or mismatched channels.'],
    ['bad_tag|bad tag|يعني ايه bad_tag|status bad_tag',
      '**BAD_TAG** يعني AES-CCM لقى التوقيع مش مطابق: الباكيت اتغيرت في السكة أو المفتاح غلط، فـ Node B رفضتها.',
      '**BAD_TAG**: the AES-CCM tag did not match, so Node B rejected the packet.'],
    ['replay_blocked|replay blocked|يعني ايه replay_blocked',
      '**REPLAY_BLOCKED** يعني Node B لقت رقم تسلسل قديم أو متكرر، فرفضت الباكيت لأنها إعادة.',
      '**REPLAY_BLOCKED**: an old or repeated sequence number was rejected.'],
    ['crc_fail|crc fail|يعني ايه crc_fail',
      '**CRC_FAIL** يعني الباكيت اتلفت في الهوا بسبب ضوضاء، والـ CRC كشف إن البايتات اتغيرت.',
      '**CRC_FAIL**: the packet was damaged in the air and the CRC caught it.'],
    ['الحالات|status|statuses|انواع الحالات|كل الحالات|عمود status',
      '**ACK** وصلت · **TIMEOUT** ضاعت بعد 5 محاولات · **BAD_TAG** CCM رفض باكيت متغيرة · **REPLAY_BLOCKED** باكيت قديمة اترفضت · **CRC_FAIL** تلف في الهوا.',
      '**ACK** delivered · **TIMEOUT** lost · **BAD_TAG** altered packet rejected · **REPLAY_BLOCKED** old packet rejected · **CRC_FAIL** damaged in the air.'],
    ['crc|ايه هو crc|الفرق بين crc و tag|crc vs mac|crc ولا التوقيع',
      '**CRC** رقم بيكشف التلف العشوائي في الهوا، بس ملوش مفتاح، فالمهاجم يقدر يحسبه من جديد بعد ما يغيّر الرسالة. الـ **tag** في CCM محتاج المفتاح، فمحدش يقدر يزوّره.',
      '**CRC** detects random damage but has no key, so an attacker can recompute it. A **tag** needs the key and cannot be forged.'],

    /* ---------- Radio and network ---------- */
    ['2.4|2.4 جيجا|ghz|ترددات|التردد|frequency|band',
      'الـ nRF24 بيشتغل على **2.4 جيجاهرتز**، نفس نطاق الواي فاي والبلوتوث. القناة رقم n ترددها تقريبا 2400 + n ميجاهرتز.',
      'The nRF24 uses **2.4 GHz**, like Wi-Fi and Bluetooth. Channel n is about 2400 + n MHz.'],
    ['channel|القناه|ايه هي القناه|القنوات|كام قناه|channels',
      'الـ nRF24 عنده **126 قناة** كل واحدة 1 ميجاهرتز. الكيت بيستخدم اتنين: **CH 115** النضيفة فوق الواي فاي، و**CH 06** اللي جوه زحمة الواي فاي. `#1*` و`#2*` بيبدّلوا بينهم.',
      '126 channels of 1 MHz. The kit uses **CH 115** (clean) and **CH 06** (inside Wi-Fi). `#1*` and `#2*` switch.'],
    ['115|ch 115|قناه 115|ليه 115',
      '**CH 115** على حوالي 2515 ميجاهرتز، فوق نطاق الواي فاي، فبتبقى نضيفة وإعادات قليلة.',
      '**CH 115** is about 2515 MHz, above Wi-Fi, so it is clean.'],
    ['06|ch 06|ch6|قناه 6|قناه 06|ليه 06',
      '**CH 06** على حوالي 2406 ميجاهرتز، جوه نطاق الواي فاي، فالتداخل بيزود الإعادات والوقت.',
      '**CH 06** is about 2406 MHz, inside Wi-Fi, so interference adds retries.'],
    ['ليه ch 06 ابطا|ليه قناه 6 ابطا|ليه 06 بطيئه|ليه في retries اكتر علي 06|why is ch 06 slower',
      'لأن **CH 06** بتقع جوه نطاق الواي فاي، فالإشارات بتتخبط في بعض وباكيتات بتضيع. Node A بتعيد الإرسال، وكل إعادة بتزود الوقت.',
      '**CH 06** sits inside the Wi-Fi band, so packets collide and get resent, and each retry adds time.'],
    ['wifi|الواي فاي|wi-fi|تداخل الواي فاي|الواي فاي بيأثر ازاي|تاثير الواي فاي|does wifi affect it|interference|التداخل',
      'الواي فاي والـ nRF24 الاتنين على 2.4 جيجاهرتز. قنوات الواي فاي 1 و6 و11 بتغطي تقريبا من 2401 لـ 2473 ميجاهرتز، فـ CH 06 بتقع جوه الزحمة وCH 115 برّاها.',
      'Wi-Fi channels 1, 6 and 11 cover about 2401–2473 MHz, so CH 06 is inside and CH 115 outside.'],
    ['bluetooth|بلوتوث',
      'البلوتوث كمان على 2.4 جيجاهرتز، وBluetooth LE بيستخدم AES-CCM نفسه لحماية الرسايل.',
      'Bluetooth also uses 2.4 GHz, and Bluetooth LE uses AES-CCM.'],
    ['retry|retries|الاعادات|اعاده الارسال|ارق|arq|ليه بيعيد',
      'لما Node A متستلمش **ACK** بتبعت الباكيت تاني، لحد 5 محاولات. كل إعادة بتزود الوقت، والعدد بيزيد لما القناة مزحومة. ده اسمه **ARQ**.',
      'Without an **ACK**, Node A resends, up to 5 attempts. This is **ARQ**; each retry adds time.'],
    ['كام محاوله|اقصي عدد اعادات|كام مره بيعيد|max retries|how many attempts',
      'Node A بتحاول لحد **5 مرات**. لو خلصوا من غير ACK الحالة تبقى TIMEOUT.',
      'Up to **5 attempts**, then TIMEOUT.'],
    ['pdr|ايه هو pdr|packet delivery rate|نسبه التوصيل|delivery rate',
      '**PDR** يعني Packet Delivery Rate: عدد الباكيتات اللي وصلها ACK مقسوم على اللي اتبعتت. 100% يعني كله وصل.',
      '**PDR** = packets acknowledged ÷ packets sent.'],
    ['latency|الوقت|زمن الوصول|التاخير|الوقت الكلي|delay',
      'الوقت الكلي = **وقت التشفير** (enc ms) + **وقت الهوا** لحد ما ييجي ACK (air ms). التشفير أجزاء من الملي ثانية، والهوا هو الجزء الأكبر.',
      'Total time = **enc ms** + **air ms**. Encryption is a fraction of a millisecond; air time dominates.'],
    ['enc_ms|enc ms|وقت التشفير|encryption time',
      '**enc ms** هو الوقت اللي Node A أخدته عشان تشفّر الرسالة، بالملي ثانية. غالبا أقل من ملي ثانية.',
      '**enc ms** is Node A\'s encryption time, usually under a millisecond.'],
    ['air_ms|air ms|وقت الهوا|air time|airtime',
      '**air ms** هو وقت الإرسال في الهوا لحد ما ييجي ACK، ومعاه وقت الإعادات لو حصلت. ده الجزء الأكبر من الوقت.',
      '**air ms** is the time on air until the ACK, including retries.'],
    ['ليه وقت الهوا اكبر|ليه التشفير سريع|ليه air اكبر من enc|why is air time bigger',
      'التشفير حسابات جوه البوردة، أجزاء من الملي ثانية. الإرسال فيه انتظار للراديو والـ ACK، وأي إعادة بتضاعفه. عشان كده التشفير القوي مش هو اللي بيبطّأ الاتصال.',
      'Encryption is fast on-chip math; radio time includes waiting for the ACK and any retries.'],
    ['data rate|سرعه الراديو|1mbps|1 mbps|سرعه الارسال|bitrate',
      'الكيت مشغل الراديو بسرعة **1 Mbps** وبقدرة إرسال منخفضة (PA LOW)، عشان التجربة تبقى على مسافة قريبة في المعمل.',
      'The radio runs at **1 Mbps** with low transmit power (PA LOW).'],
    ['throughput|معدل الارسال|كام باكيت في الثانيه|packets per second',
      'الـ **throughput** عدد الباكيتات أو البايتات اللي بتوصل في الثانية. في الـ burst البوردة بتحسب معدل الباكيتات في الثانية بعد ما الـ 20 يخلصوا.',
      '**Throughput** is packets or bytes delivered per second; the burst reports packets per second.'],
    ['burst|ايه هو burst|ليه 20 باكيت|ليه burst',
      'الـ **burst** بيبعت 20 باكيت ورا بعض بـ `#3*`، عشان نحسب متوسط الوقت والـ PDR بشكل علمي مش من باكيت واحدة. جرّبه لكل طريقة على القناتين عشان الرسومات تكمل.',
      'A **burst** (`#3*`) sends 20 packets to get real averages and PDR. Run it for each method on both channels.'],
    ['المسافه|المدي|range|distance|ابعد البوردتين قد ايه',
      'المدى بيعتمد على قدرة الإرسال والعوائق. الكيت مضبوط على قدرة منخفضة للمعمل، فخلي البوردتين قريبين. لو بعدتهم هتلاقي إعادات أكتر وTIMEOUT.',
      'Range depends on power and obstacles; the kit uses low power, so keep the boards close.'],

    /* ---------- MATLAB ---------- */
    ['matlab|ماتلاب|رسومات matlab|ايه علاقه matlab',
      'رسومات **MATLAB** بتوري القيم المثالية المحسوبة نظريا، والسايت بيحط جنبها القيم الحقيقية من البوردتين. الفرق بينهم بيوري تأثير التداخل والإعادات.',
      '**MATLAB** charts show the theoretical values next to the real ones from the boards.'],
    ['ليه القيم الحقيقيه مختلفه عن matlab|ليه في فرق بين matlab والبورده|theory vs measured|why measured differs',
      'MATLAB بيحسب في ظروف مثالية من غير تداخل. الحقيقة فيها واي فاي وضوضاء وإعادات وتأخير في البوردة، فالأرقام الحقيقية غالبا أبطأ شوية.',
      'MATLAB assumes ideal conditions; real links have Wi-Fi, noise, retries and board delays.'],

    /* ---------- Harder questions with short answers ---------- */
    ['ليه random nonce|ليه nonce عشوائي|ليه مش عداد|why random nonce',
      'الـ nonce العشوائي بيضمن إن نفس الرسالة تطلع بشفرة مختلفة كل مرة من غير ما البوردتين يحتاجوا يتفقوا على عداد مشترك. ومع رقم التسلسل والـ epoch، الحماية من الإعادة بتفضل موجودة.',
      'A random nonce makes each ciphertext different without a shared counter; the sequence number still blocks replays.'],
    ['التشفير بيبطا الاتصال|التشفير بيزود الوقت|تمن الامان|security vs speed|is encryption slow',
      'تمن التشفير صغير: أجزاء من الملي ثانية جنب ملي ثواني الهوا. يعني تقدر تستخدم AES-CCM وتاخد حماية كاملة من غير ما الاتصال يبطأ بشكل ملحوظ.',
      'Encryption costs fractions of a millisecond next to air time, so full protection with AES-CCM barely slows the link.'],
    ['التشفير بيكبر الباكيت|الشفره اكبر من الرساله|overhead|حجم زياده',
      'أيوه شوية: XTEA بيكمّل الرسالة لمضاعف 8 بايت، وCCM بيضيف توقيع 8 بايت. والهيدر فيه الطريقة والطول ورقم التسلسل والـ nonce. كل ده لازم يدخل في الـ 32 بايت.',
      'Slightly: XTEA pads to 8 bytes and CCM adds an 8-byte tag, all inside the 32-byte packet.'],
    ['لو المفتاح غلط|مفتاح مختلف|المفتاحين مش زي بعض|wrong key',
      'لو المفتاح على البوردتين مختلف: مع CCM الباكيت هتترفض بـ BAD_TAG، ومع XTEA وCTR هتوصل رسالة ملخبطة ملهاش معنى.',
      'With a wrong key, CCM rejects with BAD_TAG; XTEA and CTR give garbage.'],
    ['ليه الرساله وصلت ملخبطه|الرساله وصلت غلط|ارقام غريبه في الرساله|garbled message',
      'غالبا التشفير اتفك بمفتاح أو إعداد مختلف، أو الباكيت اتغيرت بزرار `C` وطريقتها مش بتكشف التلاعب. اتأكد إن البوردتين على نفس الـ epoch، ودوس `#9*` عليهم الاتنين لو شاكك.',
      'Usually a key or epoch mismatch, or a `C` tamper with a method that cannot detect it. Press `#9*` on both boards.'],
    ['ليه بنستخدم nrf24 مش واي فاي|ليه مش بلوتوث|ليه راديو|why nrf24 not wifi',
      'الـ nRF24 بسيط ورخيص وبيدينا تحكم كامل في الباكيت: نختار القناة ونشوف الإعادات ونعمل التشفير بإيدينا. الواي فاي بيخبي التفاصيل دي جواه.',
      'The nRF24 is simple and cheap and lets us control the packet, channel, retries and encryption ourselves.'],
    ['ليه firebase|ليه مش سيرفر|why firebase',
      'Firebase سهل: Node B تكتب فيه JSON على طول، والسايت يقرأه من غير سيرفر خاص ولا مكتبات. مناسب لمشروع جامعي.',
      'Firebase lets Node B write JSON directly and the site read it with no server.'],
    ['الامان في الحياه الحقيقيه|فين بيستخدموا aes|استخدامات|real world|where is aes used',
      'AES بيحمي الواي فاي (WPA2/WPA3)، والـ HTTPS، والبنوك، والموبايلات. وAES-CCM بالذات في Bluetooth LE وZigbee، يعني نفس اللي في الكيت موجود حواليك.',
      'AES protects Wi-Fi, HTTPS and banking; AES-CCM is in Bluetooth LE and Zigbee.'],
    ['ازاي اكتب التقرير|اكتب ايه في التقرير|النتايج|conclusion|الخلاصه|summary of results',
      'اكتب: الطرق الأربعة اتقارنت إزاي، وقت التشفير مقابل وقت الهوا، تأثير القناة على الإعادات، ونتيجة اختبار `C` والـ replay. الخلاصة غالبا: AES-CCM بيدّي حماية كاملة بتمن وقت صغير جدا.',
      'Cover the four methods, encryption vs air time, channel effect on retries, and the tamper and replay results.'],
    ['اختبر ايه|اعمل تجارب ايه|التجارب|experiments|what should i test',
      'جرّب بالترتيب: ابعت رسالة بكل طريقة، اعمل burst `#3*` لكل طريقة على CH 115 وCH 06، جرّب `C` مع CTR وCCM، وجرّب `#4*` للـ replay. كده الرسومات والتقرير يكملوا.',
      'Send with each method, run `#3*` bursts on both channels, try `C` with CTR and CCM, and `#4*` for replay.']
  ];

  /* ---------- Matching ---------- */
  const STOP = new Set(('يعني هو هي هوا ده دي دا دول دة اللي الي ايه اية ما ماذا هل في فى من عن علي على ممكن لو سمحت بقا بقي طب طيب يا يااا عايز عاوز عايزه اعرف قولي قوللي قول بيعمل بيعملوا وظيفه وظيفته اشرح اشرحلي اشرحها فهمني وضحلي كده كدا اي ' +
    'aegi ايجي the a an is are am was of to in on at and or please me my i do does can could would what whats tell explain about it this that').split(/\s+/));

  // Several spellings of the same thing become one word.
  const CANON = [
    ['اي اي اس|ايه اس|اي اس|aes128|aes 128', 'aes'],
    ['سي سي ام|سي سي ايم', 'ccm'], ['سي تي ار|كاونتر|counter', 'ctr'], ['اكس تي|اكستيا|اكس تيا', 'xtea'],
    ['ريبلاي|ريبلي|replay', 'replay'], ['تامبر|تامبرنج|tampering|tampered', 'tamper'],
    ['باكيت|باكت|باكيتات|باكتات|بكت|packets|حزمه|حزم', 'packet'],
    ['قناه|قنوات|تشانل|شانل|channels', 'channel'],
    ['فك تشفير|فك شفره|decrypt|decrypts', 'decryption'],
    ['بيشفر|يشفر|نشفر|بتشفر|مشفر|مشفره|encrypt|encrypted|encrypts|cipher|سايفر', 'تشفير'],
    ['مفاتيح|keys', 'key'], ['واي فاي|wi fi|wi-fi', 'wifi'], ['فايربيز|فاير بيز', 'firebase'],
    ['ماتلاب', 'matlab'], ['ريتراي|retries|اعادات|محاولات', 'retry'], ['نونس', 'nonce'],
    ['تاج|tags', 'tag'], ['اسبي 32|اي اس بي 32|esp 32|اسب', 'esp32'], ['ان ار اف|nrf 24|nrf24l01|nrf', 'nrf24'],
    ['بيرست', 'burst'], ['ايبوك|ايبك', 'epoch'], ['لاتنسي', 'latency'], ['اكس او ار|اكسور', 'xor'],
    ['سي ار سي', 'crc'], ['بي دي ار', 'pdr'], ['نود', 'node'], ['ماك', 'mac'], ['هاش', 'hash'],
    ['جيميناي|جيمناي', 'gemini'], ['شات جي بي تي|شات جي بي تى', 'chatgpt'], ['ديمو', 'demo'],
    ['اسرع|الاسرع', 'اسرع'], ['ابطا|الابطا|ابطء', 'ابطا'], ['احسن|افضل|best', 'احسن'],
    ['ch6|ch 6|ch06|ch 06|قناه 6|06', '06']
  ].map(([p, r]) => [new RegExp('(^|\\s)(?:' + p + ')(?=\\s|$)', 'g'), '$1' + r]);

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
      .replace(/aes[\s_-]*(ccm|ctr)/g, '$1').replace(/_/g, ' ')
      .replace(/[^\p{L}\p{N}#*.\s]/gu, ' ').replace(/(\D)\.|\.(\D)/g, '$1 $2')
      .replace(/([a-z#*])([؀-ۿ])|([؀-ۿ])([a-z#*0-9])/g, '$1$3 $2$4')
      .replace(/(.)\1{2,}/g, '$1$1').replace(/\s+/g, ' ').trim();
  }
  function stem(w) {
    if (/^[a-z0-9#*.]+$/.test(w)) return w;
    let t = w.replace(/^(وال|بال|فال|كال|لل|ال)(?=..)/, '');
    if (t === w) t = w.replace(/^و(?=ال..)/, '').replace(/^ال(?=..)/, '');
    return t;
  }
  function tokens(s) {
    let t = ' ' + norm(s).split(' ').map(stem).join(' ') + ' ';
    CANON.forEach(([re, r]) => { t = t.replace(re, r); });
    return t.trim().split(' ').filter((w) => w && !STOP.has(w));
  }
  function near(a, b) {
    if (a === b) return 1;
    if (a.length < 4 || b.length < 4) return 0;
    if (a.startsWith(b) || b.startsWith(a)) return 0.85;
    if (Math.abs(a.length - b.length) > 1) return 0;
    // one letter added, missing or changed
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return 0;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return edits + (a.length - i) + (b.length - j) <= 1 ? 0.8 : 0;
  }
  function grams(s) {
    const t = '  ' + s + ' ', g = new Map();
    for (let i = 0; i < t.length - 2; i++) { const k = t.substr(i, 3); g.set(k, (g.get(k) || 0) + 1); }
    return g;
  }
  function dice(a, b) {
    let n = 0, sa = 0, sb = 0;
    a.forEach((v, k) => { sa += v; if (b.has(k)) n += Math.min(v, b.get(k)); });
    b.forEach((v) => { sb += v; });
    return sa + sb ? (2 * n) / (sa + sb) : 0;
  }
  function cover(from, to) {
    let s = 0;
    from.forEach((w) => { let best = 0; to.forEach((x) => { const v = near(w, x); if (v > best) best = v; }); s += best; });
    return from.length ? s / from.length : 0;
  }

  const ENTRIES = B.map((e, id) => {
    const phr = e[0].split('|').map((p) => {
      const tk = tokens(p);
      return { tk: tk, g: grams(tk.join(' ')) };
    }).filter((p) => p.tk.length);
    return { id: id, phr: phr, a: e[1], en: e[2] || null };
  });

  const pick = (x) => (Array.isArray(x) ? x[Math.floor(Math.random() * x.length)] : x);
  // English answer only for a question written fully in English.
  const latin = (s) => !/[\u0600-\u06FF]/.test(s) && (String(s).match(/[a-z]/gi) || []).length >= 4;

  // Returns the best entry for a question: { answer, score, id }, or null.
  function find(q) {
    const qt = tokens(q);
    if (!qt.length) return null;
    const qg = grams(qt.join(' '));
    let best = null, top = 0;
    ENTRIES.forEach((e) => {
      e.phr.forEach((p) => {
        const tok = (cover(p.tk, qt) + cover(qt, p.tk)) / 2;
        const sc = 0.75 * tok + 0.25 * dice(p.g, qg);
        if (sc > top) { top = sc; best = e; }
      });
    });
    if (!best) return null;
    const useEn = best.en && latin(q);
    return { answer: pick(useEn ? best.en : best.a), score: Math.round(top * 1000) / 1000, id: best.id };
  }

  const size = ENTRIES.reduce((n, e) => n + e.phr.length, 0);
  return { find: find, tokens: tokens, entries: ENTRIES.length, phrasings: size, SURE: 0.66, LOOSE: 0.5 };
})();
