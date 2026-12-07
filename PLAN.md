# خطة مشروع: مغامرة كابتن جواد (لعبة كرة قدم ثلاثية الأبعاد)

> الحالة: الخطوتان 0 و1 مكتملتان. الخطوة التالية: الخطوة 2 (الحارس والعوائق) عند كتابة "كمل".

## إجابات الخطوة 0

### المجموعة (أ) - البطل
- الاسم الذي يظهر باللعبة: **كابتن جواد** (الاسم الأول فقط، بدون اسم العائلة أو المدينة).
- رقم القميص: **10**.
- الشكل (وصف فقط، الصورة لا تُرفع ولا تُحفظ): شعر أسود أو بني غامق قصير بغرّة مستقيمة على الجبين، بشرة فاتحة قمحية، عيون بنية غامقة، بدون نظارة، وجه مدوّر لطيف. **بدون شامة** على الوجه.
- حركات الاحتفال (ثلاث حركات عامة بدون أي اسم لاعب حقيقي في اللعبة أو الريبو):
  1. قفزة في الهواء مع دوران وفتح الذراعين.
  2. تشبيك الذراعين أمام الصدر.
  3. انحناءة مع يد تطلق خيطًا (أسلوب "الرجل العنكبوت" العام، بدون اسم أي شخصية).

### المجموعة (ب) - الفريق والعالم
- القمصان والألوان والشورتات: اختيار من عدة قمصان وعدة ألوان وعدة شورتات، ويقدر يغيّرها بعد نهاية كل مرحلة.
- اسم الفريق (خيالي): **نجوم الشمس**. بدائل: صقور الحارة، أبطال البرق، نمور الملعب، شهب الأمل.
- المدرب: **المدرب سالم** (اسم خيالي).
- زملاء الفريق: بدون أسماء جاهزة، مع خيار داخل اللعبة ليسمّي اللاعبين بنفسه إذا أحب.
- الحيوان الأليف: لا يوجد.
- أسماء الأندية واللاعبين والمنافسين: كلها خيالية ومناسبة للأطفال.

### المجموعة (ج) - التقني
- الجهاز: **أندرويد** (موبايل، شاشة أفقية، لمس).
- الهتاف: **"جواد! جواد!"**.
- تسجيلات صوتية خاصة: لا حاليًا، ربما في تحديث لاحق.
- اسم الريبو: `captain-jawad-football` (عام لأن GitHub Pages).
- صور أو رسومات إضافية: لا حاليًا. القرار الفني والتصميمي بيدي، والنتيجة المطلوبة فخمة وجذابة.

## تقدم الخطوات
- [x] الخطوة 0: الأسئلة والتجهيز (الريبو، PLAN.md، CREDITS.md)
- [x] الخطوة 1: الأساس والنشر (مشروع Vite وThree.js وcannon-es، ملعب كرتوني، مرمى بشبكة، تسديد بالسحب مع لفّ، رسالة جوووول، زر إعادة، نشر عبر GitHub Actions)
- [ ] الخطوة 2: الحارس والعوائق
- [ ] الخطوة 3: شخصية البطل
- [ ] الخطوة 4: نظام المراحل
- [ ] الخطوة 5: العملات والمتجر والترقيات
- [x] الخطوة 6: الواجهة العربية وتجربة الطفل (تنتظر فحص علي)
- [x] الخطوة 7: المؤثرات والاحتفالات (تنتظر فحص علي)
- [x] الخطوة 8: الأداء والتجربة النهائية (تنتظر فحص علي)

## سجل التنفيذ
### الخطوة 1 (مكتملة)
- ما أُنجز: ملعب كرتوني بخطوط عشب وسماء متدرجة وغيوم وجمهور متحرك ومنازل وأشجار ولوحات إعلانية خيالية، مرمى بشبكة، كرة بحدود سوداء، كاميرا خلف الكرة، تسديد بالسحب (طول وسرعة السحب = القوة، الاتجاه = الاتجاه، الانحناء = لفّ الكرة)، رسالة "جوووول!"، عدّاد أهداف ومحاولات، زر إعادة.
- الأسلوب: MeshToonMaterial بتدرج 4 درجات، حدود سوداء، إضاءة شمس وحافة وهيمسفير، ACES، توهج خفيف، SMAA.
- لوحة الألوان في src/colors.js.
- إصلاحات بعد تجربة الموبايل (الخطوة 1):
  - التحكم: اتجاه الكرة يتبع اتجاه السحب (يمين/يسار)، طول وسرعة السحب يحددان القوة والارتفاع، والسحب المنحني (قوس) يلفّ الكرة بنفس جهة القوس. تسامح مع ارتعاش الإصبع. الحساب في src/aim.js.
  - أثر الإصبع (خط أصفر) وسهم توقع اتجاه الكرة من الكرة نفسها، ويظهر على اللمس.
  - كرة كلاسيكية: 12 خماسي أسود و20 سداسي أبيض بترتيب صحيح، حدود كرتونية، لمعة خفيفة، ودوران واضح في الطيران.
  - الواجهة: العنوان وعدّاد الأهداف لا يتداخلان على الجوال (عمودي وأفقي)، وزر "إعادة" منفصل عن نص التعليمات.
- المتبقي من الخطوة 1: لا شيء.
- ملاحظة: الإعداد "جودة عالية/متوسطة/منخفضة" يُضاف في خطوة الإعدادات (6) وخطوة الأداء (8).

---

# نص الخطة الأصلي كاملًا

مرحبًا Instinct، أريدك أن تبني معي مشروع لعبة من الصفر. أنا لست مبرمجًا، فاشرح لي كل شيء بكلام بسيط وباللغة العربية.
==============================
أولًا: فكرة المشروع
لعبة كرة قدم ثلاثية الأبعاد (3D) بأسلوب كرتوني ملوّن (Stylized / Low-poly)، قريبة من فكرة لعبة "Soccer Super Star": اللاعب يسحب بإصبعه على الشاشة ليسدد الكرة، وإذا كان السحب منحنيًا تلف الكرة. اللعبة لطفل عمره 8 سنوات، وبطلها شخصية كرتونية مستوحاة من شكله واسمه. فيها مراحل ومهمات ونجوم وعملات ومتجر وترقيات وألقاب.
==============================
ثانيًا: قواعد العمل (مهمة جدًا)
نفّذ خطوة واحدة فقط في كل مرة، ولا تبدأ الخطوة التالية أبدًا إلا عندما أكتب لك "كمل".
في نهاية كل خطوة أرسل لي:
ملخصًا بسيطًا لما فعلته.
رابط اللعبة لأجربها.
من 3 إلى 5 أشياء أجرّبها لأتأكد أن كل شيء يعمل.
ماذا ستفعل في الخطوة التالية.
إذا أخبرتك بمشكلة، أصلحها هي فقط دون أن تغيّر أشياء أخرى تعمل، ثم أرسل الرابط من جديد.
لا تخترع الأسماء أو التفاصيل الشخصية. اسألني عنها دائمًا، وإذا احتجت أي معلومة غير موجودة هنا اسألني قبل التنفيذ.
استخدم أدوات وموارد مجانية فقط. الموديلات والأصوات تكون برخصة CC0 أو رخصة مجانية تسمح بالاستخدام، واكتب مصدر كل ملف في ملف CREDITS.md.
ممنوع استخدام شعارات أو أسماء أندية أو لاعبين حقيقيين. كل الفرق والأسماء خيالية.
أنشئ في الريبو ملفًا اسمه PLAN.md يحتوي هذه الخطة كاملة مع إجاباتي على أسئلتك، وحدّثه بعد كل خطوة (ما أنجز وما المتبقي) حتى لا نضيع إذا طالت المحادثة.
اكتب رسائل Commit واضحة لكل خطوة، حتى نستطيع الرجوع لأي نسخة سابقة إذا خرب شيء.
إذا احتجت مني صلاحية أو إجراءً في حساب GitHub (مثل تفعيل GitHub Pages)، فاشرح لي بالضبط أين أضغط، خطوة بخطوة.
==============================
ثالثًا: الأدوات التقنية
المحرك: Three.js مع Vite.
الفيزياء: Rapier (أو cannon-es إذا كان أسهل وأخف).
الشكل الكرتوني: MeshToonMaterial مع حدود سوداء (Outline)، وألوان زاهية، وإضاءة ناعمة، وظلال قليلة.
الشخصيات والحركات: موديلات Low-poly مجانية من Quaternius أو Kenney أو Poly Pizza، ويفضَّل أن تكون فيها حركات جاهزة (ركض، تسديد، احتفال).
الواجهة والقوائم: HTML وCSS فوق اللعبة، باللغة العربية واتجاه RTL. لا تكتب نصًّا عربيًا داخل المشهد ثلاثي الأبعاد لأنه يظهر مقلوبًا، واستخدم CSS2DRenderer أو HTML للاسم فوق رأس اللاعب.
الحفظ: localStorage لحفظ المراحل والنجوم والعملات والمشتريات.
النشر: GitHub Pages عن طريق GitHub Actions.
لازم تعمل اللعبة بسلاسة على الموبايل والتابلت، بلمس الشاشة وبالشاشة الأفقية.
==============================
رابعًا: الصور والملفات (كيف نضيفها)
عندما أرسل لك صورة أو ملفًا في المحادثة، احفظه في المجلد public/assets/images (والأصوات في public/assets/audio)، واعطه اسمًا إنجليزيًا واضحًا، واضغطه (الصور بصيغة WebP وحجم أقل من 300KB) حتى لا تثقل اللعبة.
أخبرني دائمًا أين استخدمت كل صورة.
أمثلة على ما قد أرسله: رسمة رسمها الطفل (نضعها في شاشة البداية أو خزانة الكؤوس)، شعار خيالي للفريق (على القميص)، صورة حيوانه الأليف (لنصنع شخصية مرافقة تشبهه)، وتسجيلات صوتية مني (هتافات أو كلمات تشجيع من الأب، نحوّلها لملفات mp3 داخل اللعبة).
مهم جدًا للخصوصية: إذا أرسلت لك صورة حقيقية لوجه الطفل، استخدمها فقط لتكتب وصفًا لشكله (لون الشعر، التسريحة، لون البشرة، النظارة...). لا ترفعها إلى الريبو ولا تضعها داخل اللعبة أبدًا، لأن الريبو وGitHub Pages عامّان ويمكن لأي أحد رؤيتهما. ولا تضع في اللعبة إلا الاسم الأول أو اللقب، بدون اسم العائلة أو المدينة أو أي معلومة شخصية.
==============================
خامسًا: الخطوات
--- الخطوة 0: الأسئلة والتجهيز ---
اسألني الأسئلة التالية على دفعات، كل مجموعة لوحدها، وانتظر إجابتي:
المجموعة (أ) - البطل:
اسم الطفل أو لقبه الذي سيظهر في اللعبة؟ (مثل: كابتن يوسف)
رقم القميص؟
شكله: لون الشعر وتسريحته، لون البشرة، لون العينين، هل يلبس نظارة، وهل عنده شيء مميز (طاقية، سوار، أسنان أمامية مفقودة...)؟ أو أرسل لي صورة لأستخرج الوصف منها فقط.
حركة الاحتفال التي يحبها؟
المجموعة (ب) - الفريق والعالم:
5. ألوانه المفضلة، وألوان القميص والشورت؟
6. اسم خيالي للفريق؟ (اقترح علي 5 أسماء إذا لم يكن عندي اسم)
7. اسم المدرب؟ (ممكن يكون الأب أو الأخ الكبير)
8. أسماء زملاء الفريق؟ (أصدقاؤه أو إخوته، ويمكن تركها فارغة)
9. هل عنده حيوان أليف ليكون مرافقًا في اللعبة؟ ما نوعه واسمه ولونه؟
المجموعة (ج) - التفاصيل التقنية:
10. على أي جهاز سيلعب؟ (آيفون، آيباد، أندرويد، كمبيوتر)
11. ما الهتاف الذي يردده الجمهور؟ (مثلًا: "يوسف! يوسف!") وهل سأرسل تسجيلات صوتية خاصة؟
12.

اسم الريبو على GitHub؟ (اقترح: captain-[الاسم]-football)
13. هل عندي صور أو رسومات أريد إضافتها؟
بعد الإجابات: أنشئ الريبو وملف PLAN.md وملف CREDITS.md، وأرسل لي ملخص الإجابات لأؤكدها. لا تكتب أي كود للعبة في هذه الخطوة.
--- الخطوة 1: الأساس والنشر ---
مشروع Vite مع Three.js والفيزياء.
ملعب صغير ملون بأسلوب كرتوني، فيه مرمى بشبكة، وكرة، وكاميرا من خلف الكرة.
التسديد بالسحب: طول السحب وسرعته يحددان القوة، اتجاهه يحدد الاتجاه، وانحناؤه يعطي الكرة لفة (Curve) واقعية.
رسالة "جوووول!" عند التسجيل، وزر إعادة.
إعداد GitHub Actions والنشر على GitHub Pages، ثم أرسل لي الرابط واشرح لي كيف أفعّل Pages إن احتجت.
--- الخطوة 2: الحارس والعوائق ---
حارس مرمى كرتوني يتحرك ويحاول صد الكرة، وله مستوى صعوبة قابل للتعديل (من بطيء إلى سريع).
جدار دفاعي من لاعبين (عدد قابل للتعديل)، وأقماع، وأهداف صغيرة (دوائر في زوايا المرمى).
مرحلة تجريبية واحدة تجمع كل هذا.
--- الخطوة 3: شخصية البطل ---
موديل Low-poly مجاني بحركات (وقوف، ركض للكرة، تسديد، احتفال، حزن خفيف عند الخطأ).
لوّنه حسب إجاباتي: الشعر والبشرة والقميص ورقمه، والنظارة إن وجدت.
اسمه فوق رأسه.
عند التسديد يركض للكرة ويسدد، وعند الهدف تشتغل حركة الاحتفال ويهتف الجمهور باسمه.
الحيوان المرافق (إن وجد) يقف بجانب الملعب ويقفز فرحًا عند الهدف.
اعرض عليّ صورة أو وصفًا للشخصية واسألني إن كنت أريد تعديلًا قبل أن تكمل.
--- الخطوة 4: نظام المراحل ---
ضع بيانات كل المراحل في ملف levels.json حتى يسهل تعديلها.
شاشة خريطة ملونة فيها 6 عوالم، وفي كل عالم 5 مراحل:
العالم 1 - ملعب الحارة:
سدد في مرمى فارغ (مرحلة تعليمية)  2) سجّل بأقل من 3 محاولات  3) سجّل في الجهة اليمنى  4) سجّل في الجهة اليسرى  5) أول حارس (بطيء)
العالم 2 - ملعب المدرسة:
حارس عادي  7) اضرب هدف الزاوية  8) تخطَّ جدارًا من لاعبين  9) لفّ الكرة حول قمع  10) سجّل هدفين متتاليين
العالم 3 - دوري المدينة:
جدار من 3 لاعبين  12) هدف صغير متحرك  13) رياح خفيفة تحرّف الكرة  14) سجّل بكرة ملفوفة فقط  15) مباراة مصغرة: 3 أهداف من 5 محاولات
العالم 4 - الدوري الوطني:
حارس سريع  17) جدار يقفز  18) هدفان صغيران في نفس الوقت  19) تمريرة لزميل ثم تسديد  20) 5 ضربات جزاء
العالم 5 - البطولة القارية:
مطر وأرض زلقة  22) مدافعون يتحركون  23) الزاوية العليا فقط  24) تسديدة من بعيد  25) مرحلة الزعيم: حارس عملاق
العالم 6 - كأس العالم:
دور الـ16  27) ربع النهائي  28) نصف النهائي  29) ضربات ترجيح  30) النهائي الكبير
التقييم بالنجوم: نجمة لإكمال المهمة، ونجمتان لإكمالها بمحاولات قليلة، و3 نجوم مع تحدٍّ إضافي (كرة ملفوفة أو إصابة هدف الزاوية).
النجوم تفتح العوالم التالية، والصعوبة تزيد تدريجيًا وبهدوء لأن اللاعب طفل.
كل ملعب له شكل مختلف (حارة، مدرسة، ملعب مدينة، استاد كبير، استاد ليلي، استاد كأس العالم).
حفظ التقدم في localStorage.
--- الخطوة 5: العملات والمتجر والترقيات ---
عملات ذهبية مع كل مرحلة، ومكافأة أكبر للنجوم الثلاث.
متجر فيه:
أحذية تحسّن المهارات (حذاء البرق: قوة / حذاء الصقر: دقة / حذاء الإعصار: لفة أقوى)
قمصان بألوان مختلفة
كرات خاصة (ذهبية، مشتعلة، مضيئة، ثلجية) مع مؤثر ذيل خلفها
شاشة مهارات بأشرطة: القوة، الدقة، اللفة.
ألقاب تتطور: مبتدئ ← نجم الحارة ← هداف المدينة ← نجم الوطن ← أسطورة ← بطل العالم.
خزانة كؤوس فيها كأس لكل عالم يكمله، وميداليات للإنجازات (أول هدف، 10 أهداف ملفوفة، 30 نجمة...).
--- الخطوة 6: الواجهة العربية وتجربة الطفل ---
كل الواجهة بالعربي وRTL، بخط عربي واضح ومجاني (مثل Cairo أو Tajawal)، وأزرار كبيرة ملونة.
شاشة بداية فيها شخصية البطل واسم اللعبة "مغامرة [الاسم]".
شرح مصور بسيط في أول مرحلة (يد متحركة توضح السحب).
المدرب يظهر برسائل قصيرة: تشجيع عند الخطأ ("حاول مرة ثانية يا بطل!") ومدح عند النجاح. لا يوجد عقاب أو خسارة محبطة.
إعدادات: الصوت والموسيقى، وزر "إعادة التقدم" بتأكيد مزدوج حتى لا يمسحه الطفل بالخطأ.
--- الخطوة 7: المؤثرات والاحتفالات ---
أصوات: ركلة، صافرة، ارتطام بالقائم، جمهور، هتاف باسمه (وتسجيلاتي الصوتية إن أرسلتها).
مؤثرات: نجوم وقصاصات ورق ملونة عند الهدف، واهتزاز خفيف للشبكة، وتصوير بطيء لأهداف الزاوية.
بعد الفوز بالنهائي: مشهد احتفال كبير، البطل يرفع الكأس، ألعاب نارية، ورسالة "مبروك يا [الاسم]، أنت بطل العالم!" مع اسمه على الشاشة.
--- الخطوة 8: الأداء والتجربة النهائية ---
اجعل اللعبة خفيفة على الأجهزة الضعيفة: موديلات قليلة، ظلال بسيطة، وخيار "جودة منخفضة" تلقائي.
حوّلها إلى PWA حتى أضيفها للشاشة الرئيسية كأنها تطبيق، وتعمل بدون إنترنت بعد أول تشغيل.
اشرح لي كيف أضيفها للشاشة الرئيسية على جهاز الطفل.

أرسل لي قائمة فحص نهائية أجربها، وحدّث PLAN.md وCREDITS.md.
==============================
ابدأ الآن بالخطوة 0 فقط: اسألني أسئلة المجموعة (أ) وانتظر إجابتي.

رسالة مهمة جدًا قبل أن تكمل: أريد أن تكون رسومات اللعبة جميلة وقوية ومبهجة للأطفال. أضف هذا القسم كاملًا إلى ملف PLAN.md تحت عنوان "الهوية البصرية"، والتزم به في كل الخطوات من الآن. وإذا كنت قد نفذت شيئًا قبل هذه الرسالة فطبّق عليه هذه المعايير في الخطوة الحالية. لا تبدأ خطوة جديدة بسبب هذه الرسالة، بل استمر على قاعدة "خطوة واحدة وانتظر كمل".
==============================

# الهوية البصرية
الإحساس العام:
أريد لعبة تبدو احترافية ومصقولة مثل ألعاب الموبايل الكرتونية الحديثة: مبهجة ومشرقة ومليئة بالحياة. لا أريد شكلًا بدائيًا أو رماديًا أو مكعبات بسيطة.
كل شيء مناسب لطفل عمره 8 سنوات: لطيف ومرح، بلا عنف ولا ألوان قاتمة ولا مشاهد مخيفة.
استلهم الأسلوب العام فقط (دون نسخ أي شخصيات أو تصاميم) من ألعاب كرتونية مشهورة بألوانها الجميلة وشخصياتها الممتلئة اللطيفة.
الألوان:
ضع لوحة ألوان (Color Palette) ثابتة للعبة كلها في ملف واحد مثل colors.js، واستخدمها في كل مكان حتى يكون الشكل متناسقًا.
عشب أخضر زاهٍ ومشبع فيه خطوط تقطيع فاتحة وغامقة مثل الملاعب الحقيقية، وسماء زرقاء متدرجة فيها غيوم كرتونية ناعمة، وإضاءة شمس دافئة.
ألوان مرحة للواجهة: أصفر وبرتقالي وأزرق سماوي وأخضر ووردي فاتح، مع تباين واضح حتى تكون الأشياء المهمة (الكرة والمرمى والأهداف) واضحة دائمًا.
لكل عالم جو لوني خاص: الحارة بإضاءة العصر الذهبية، المدرسة صباحًا مشرقًا، المدينة بسماء صافية، الاستاد الوطني بأضواء كبيرة، القاري ليلًا بأضواء كاشفة ومطر لامع، وكأس العالم بالذهبي والألعاب النارية.
الشخصيات:
شخصيات كرتونية بنسب لطيفة: رأس أكبر قليلًا من الطبيعي، وعيون معبّرة كبيرة، وابتسامة واضحة، وأطراف ممتلئة ناعمة.
تعابير وجه تتغير: فرح عند الهدف، تركيز قبل التسديد، ودهشة لطيفة عند الخطأ (وليس حزنًا محبطًا).
حركات حيوية فيها مبدأ "الضغط والتمدد" (Squash and Stretch): الكرة تنضغط عند الركلة، والشخصية تقفز بمرونة عند الاحتفال.
الحارس والمدافعون شخصيات مضحكة ولطيفة، وليسوا أعداء مخيفين.
اختر حزمة موديلات واحدة متناسقة الأسلوب (من Quaternius أو Kenney) ولا تخلط أساليب مختلفة، حتى لا يبدو شكل اللعبة غير متناسق.
جودة الرسومات (تقنيًا):
Toon Shading بتدرج 3 إلى 4 درجات (Gradient Map) مع حدود سوداء ناعمة (Outline) حول الشخصيات والكرة والمرمى.
إضاءة جميلة: شمس رئيسية بظلال ناعمة تحت الشخصيات والكرة على الأقل، وإضاءة محيطة (Hemisphere Light)، وإضاءة حافة (Rim Light) تجعل الشخصيات بارزة.
معالجة لاحقة (Post-processing): Tone Mapping من نوع ACES، وتوهج خفيف (Bloom) للكرات الخاصة والكؤوس والنجوم، وتنعيم للحواف (FXAA أو SMAA).
تفاصيل في الملعب: جمهور كرتوني ملون يتحرك ويقفز، وأعلام ترفرف، ولوحات إعلانية بأسماء خيالية مضحكة، وأشجار وبيوت حول ملعب الحارة، وشبكة مرمى تهتز عند الهدف.
مؤثرات جذابة: غبار وعشب يتطاير عند الركلة، وأثر ملون خلف الكرة، ونجوم وقصاصات ملونة عند الهدف، وبريق على العملات الذهبية.
الجودة والأداء معًا:
اجعل الجودة الافتراضية "عالية" وجميلة، مع نظام تلقائي يخفف بعض التأثيرات فقط إذا كان الجهاز ضعيفًا وبطيئًا فعلًا، ويبقى الشكل كرتونيًا جميلًا حتى في الجودة المنخفضة.
هذا يعدّل ما كتبته سابقًا عن "ظلال قليلة" وعن "الجودة المنخفضة" في الخطوة 8: الأولوية للجمال، ونخفف فقط عند الحاجة.
ضع في الإعدادات خيار جودة: عالية / متوسطة / منخفضة.
الواجهة والقوائم:
أزرار كبيرة دائرية الحواف، بألوان زاهية وظل أسفلها، وتتحرك بارتداد لطيف عند الضغط عليها.
أيقونات كرتونية واضحة، ونصوص قليلة، وخط عربي مرح وواضح مثل Baloo Bhaijaan 2 أو Lalezar للعناوين، وCairo أو Tajawal للنصوص.
انتقالات ناعمة بين الشاشات، ونجوم التقييم تظهر واحدة تلو الأخرى مع صوت ولمعة.
خريطة المراحل ملونة على شكل طريق متعرج بين جزر أو مناطق، لكل عالم شكله الخاص، وتظهر عليها الشخصية واقفة عند المرحلة الحالية.
المراجعة البصرية في كل خطوة:
في نهاية كل خطوة، أرسل لي لقطة شاشة (Screenshot) للعبة إن استطعت، أو وصفًا دقيقًا لشكلها.
اسألني: "هل أعجبك الشكل؟ هل تريد ألوانًا أو تفاصيل مختلفة؟"، ولا تنتقل للخطوة التالية قبل موافقتي.
إذا كان شكل أي شيء بسيطًا أو باهتًا، حسّنه بنفسك واقترح عليّ تحسينات.
أكّد لي أنك أضفت هذا القسم إلى PLAN.md، ثم أكمل من حيث توقفنا.


## Step 1 fix round 2 (aim, height, popup, reset)
- Aim rule changed: the ball now ends up where the finger ENDED, seen from the ball. A bent swipe makes the ball start on the bend side and curve back to that same spot. The old white aim arrow is removed (Ali asked); only the yellow finger trail stays.
- The start direction is solved with a small copy of the game physics, so the result matches what the ball really does. A shot aimed at the post or just beside it is pulled inside the goal. Wide shots still miss.
- Height now depends on swipe length as well as speed. Long slow swipes loft the ball. Highest peak is about 2.8 m, under the 3.4 m bar.
- The physics now runs in fixed 1/60 s steps, so the curve is the same on a slow or fast phone.
- The goal popup moved up into the sky so it does not cover the goal.
- Reset button reacts at touch-down (a thumb that slides a little cancels a normal click on Android). A pending auto reset is cancelled when the button is used.

## Step 2: goalkeeper and obstacles (done, waiting for Ali's check)
- Funny cartoon keeper (big head, cap, big eyes, big gloves). Difficulty: off / slow / normal / fast. Slow waits longer, dives slower and guesses worse. Default is slow.
- Defensive wall of 0 to 5 players (default 3). It stands on the left side like a real free kick, so the keeper stays visible.
- 4 cones as obstacles. They can be turned off.
- Corner targets: the 2 top rings plus 2 low rings. A goal through a ring says "هدف الزاوية!" and gives a star (new "نجوم" counter).
- The keeper has a real body in the physics: a save stops the shot with "الحارس صدّها!". A ball that bounces back from the wall or a cone is just a miss.
- Settings panel (button "الإعدادات", bottom right): keeper level, wall count, cones, and a "المرحلة التجريبية" button that sets everything to the demo level (slow keeper, 3 wall players, cones on). Settings are remembered on the phone.
- Step 1 controls (aim, trail, reset) are unchanged.
- Code: src/step2.js is new. main.js only has small hooks for it.

## Graphics round 1 (done, waiting for Ali's check)
- Real shadows for the keeper, wall players, cones, goal and ball. Ball is a bit smaller with a ground shadow.
- Richer grass: new pitch texture (stripes, patches, blades, darker edges) plus small 3D grass tufts near the camera.
- Better goal: thicker frame, finer net, net ripple when the ball hits it.
- Warmer sky, light and sun glow, 8 more clouds.
- Effects: confetti, corner sparkles, dust where the ball lands, a quick flash on a goal.
- UI polish: glossy buttons and chips, glowing goal text, soft vignette.
- Camera slightly lower and behind the ball. Aim and physics are NOT changed (same results as Step 2 in the tests).
- Quality switch in settings (auto / low / high). Auto drops to low if the phone is slow. URL ?q=low or ?q=high forces it.
- Rollback: git tag step2-stable is the Step 2 version.
- Code: src/look.js is new.

## Players round: realistic players, sizes, shooter (done, waiting for Ali's check)
- Realistic-stylized players (free CC0 bodies). Kit is built in code on the body: loose shirt with sleeve trim, shorts, socks, boots, keeper gloves, hair. No numbers, no logos, no real names.
- The wall (3 players), the keeper and a new shooter (red kit) use the same rig. Wall hops with arms up when the ball is kicked. Keeper dives with arms up.
- Shooter stands beside and behind the ball, runs up and kicks (the ball leaves when his foot arrives, about 0.4 s). The run-up and the leg swing are made in code. Free kick or dive animations do not exist in the free packs.
- Real sizes: players 1.75 m, ball 28 cm across (a real ball is 22 cm; a bit bigger so it stays visible on a phone), goal 7.32 m x 2.44 m, cones about 35 cm, wall 9.5 m from the ball. The keeper and the wall hit-boxes were resized to match. The ball physics runs in smaller steps so a fast small ball cannot pass through a post.
- Camera pulled back and a bit higher so the shooter shows in the lower foreground.
- Aim: the ball goes where the finger ends. The mapping is now computed from the real camera, so it stays right if the camera changes (tested: right 8, 22, 30 land exactly on the predicted spot).
- Cartoon players stay as the fallback: quality "low", ?q=low, ?cartoon=1, or if the models do not load. Models are about 5 MB and load once. Real phone speed is not measured yet.
- Rollback: git tag round1-stable is the version before this round; step2-stable is the Step 2 version.
- Code: src/players.js is new (kit, hair, poses). Models are in public/models.

## Round 3: feedback after the live test
- Grass tufts (the 3D blades near the camera) removed. The grass texture stays.
- Cones are off by default now (a saved old setting is reset once). They stay as a training option in settings ("الأقماع") and in the demo button. They are a bit larger (about 55 cm).
- Zoom: pinch with two fingers, mouse wheel, or "التقريب" - / + in settings. Range 0.7x to 1.8x, remembered on the phone. Zoom changes the field of view and aim.js reads the same zoom, so the ball still goes where the finger points at every zoom level. A pinch cancels the swipe, it never kicks.
- Rollback: git tag players-stable is the version before this round.

## Round 4: loading screen and curve
- Loading screen ("جاري التحميل..." with the title) shows first and stays until the real players are ready, so the cartoon players never flash. If the quality is low or ?cartoon=1, it goes away at once and the cartoon players are used. If the models need more than 15 seconds, it gives up and shows the cartoon players. Models are cached by the browser after the first visit.
- Curve is much more responsive: smaller dead zone, 1.8x gain, and a stronger spin (max 120, was 45). A 30 degree bend now moves the ball about 0.9 m sideways at mid flight (was about 0.15 m). The ball still lands on the spot the finger ended on.
- Settings has a new row "الانحناء" (- / +, from 0.5 to 2, default 1), remembered on the phone.
- Rollback: git tag curve-stable is the version before this round.

## Round 5: speed and size
- Settings has a new row "الأرقام (FPS)". The demo button turns it on too. It shows FPS (and the lowest FPS in the last second) and the load time in seconds. If FPS is under 30 on the phone, graphics get lighter before the hero is added.
- Size: all game files are now 1.7 MB in total (was 6.0 MB). No file is over 5 MB. body.glb 1.54 MB to 0.71 MB (WebP textures). anims.glb 3.05 MB to 0.07 MB (only the two animations the game uses, unused data removed). Hair 0.34 MB to 0.04 MB and 0.35 MB to 0.05 MB. The model files are now named 11 to 15 (11-skin_light.jpg, 12-Hair_Buzzed.glb, 13-Hair_SimpleParted.glb, 14-body.glb, 15-anims.glb).
- The shooting hint now shows only until the first shot, then it stays hidden.
- The title has a thicker dark outline and shadow, so it reads clearly on the sky.
- The two low corner rings are drawn on top of the wall, so the bottom-left ring is no longer hidden.
- Rollback: git tag speed-stable is the version before this round.

## Round 6: Step 3, the hero (Captain Jawad)
- The hero uses the same Quaternius rig as the other players. He wears the Sun Stars kit: sun yellow shirt with orange trim, orange shorts, yellow socks. Shirt number 10 is on the back (this is Ali's own spec for the hero). His name "كابتن جواد" (first name only) floats above his head.
- Look: short dark hair and light wheat skin. No photo and no surname are used anywhere in the repo.
- Run-up and kick: he runs to the ball and kicks it when the ball is shot (already there from before).
- Goal: he plays one of three happy moves in turn (spin jump with open arms, arms crossed, bow). The crowd chant "جواد! جواد! جواد!" shows as big words on screen (there is no sound file in the game). Miss: he drops his head and shoulders for a moment (a small sad move), then goes back.
- Speed (lighter, so FPS stays above 30): the extra clothing layers on the players no longer cast shadows (about 30 shadow draws per frame down to about 5), the shadow map is 1024 instead of 2048, the pixel ratio is capped at 1.5 (was 2), and the goal confetti is 70 pieces with shared materials (was 150 pieces, each with its own material and fading).
- Rollback: git tag hero-before is the version before this round.

## Round 7: the hero's look
- Hero look revised: lighter olive skin tone (made in code from the same free texture, softer face), thick black eyebrows, short black hair with a straight fringe across the forehead, a slightly bigger head. No mole. Same Quaternius rig, Sun Stars kit and number 10. The face shape is only roughly like him, because the free body model has one adult-style face.
- No photo and no surname are stored in the repo.
- Rollback: git tag hero-v1 is the version before this round.

## Round 8: custom cartoon head for the hero
- The hero got a cartoon head built in code (src/cartoonhead.js): round face, ears, nose, mouth, thin brows, brown eyes, light olive skin, short black hair as a round bowl with a straight fringe. Simple shapes and colors only. No photo and no image of anyone is used anywhere in the repo.
- The original model head triangles are removed for the hero only. Other players keep the free Quaternius head.
- The repo was recreated clean (new history) before this round. Model files now have number prefixes (1-11-skin_light.jpg to 5-15-anims.glb). Rollback: git tag hero-clean.

## Round 9: the hero is a child
- Ali dropped the goal of looking like a real person. The hero is now a generic cute child: whole-body child proportions on the same free rig. Overall size 76%, narrower body, shorter and thinner legs, shorter arms, a bigger head (1.5x). The kit (Sun Stars, number 10), the name label, the three goal moves, the miss slump, aiming and the shot are unchanged.
- How: bone scales are set for the hero only (src/players.js, kit.child in src/step2.js). The animation clips no longer carry scale tracks, so the scales stay.
- Limit: the free body model is an adult athletic body, so the chest and legs still show some muscle shapes under the kit.
- Rollback: git tag hero-cartoonhead is the version before this round.

## Round 10: back to the first hero look (no likeness)
- Ali asked to go back to the first hero look: the original free Quaternius adult-size body and head, short dark hair, light wheat skin, Sun Stars kit, number 10, name label, three celebrations, sad miss move. No cartoon head, no child scaling, no thick brows, no bigger head.
- Rebuilt from the Round 6 notes and the hero kit values recorded then (the exact old build was lost when the repo was recreated). Kit: light skin, dark hair 0x1a0f08, original eyebrows and head size.
- New: the face part of the skin texture is blended toward the body skin colour (made in code from the same free texture), so head, neck, arms and legs match. Only the hero uses it.
- The old child and cartoon-head code stays in the files but is not used by the hero.
- Rollback: git tag hero-child is the child version before this round (hero-cartoonhead and hero-clean are older).

## Round 11: trial, hero styled after Ali's cartoon picture
- Ali asked to try a look like his cartoon boy illustration on the 3D hero: child proportions, big brown eyes, light skin, small smile, short black hair with a side-swept fringe, captain armband (blue band with a white stripe on the left sleeve). Sun Stars kit and number 10 are unchanged. Illustration only, no photo.
- How: the code-built cartoon head (src/cartoonhead.js) got options: bigger eyes, a wider smile, a side sweep and a swept lock of hair. Child bone scaling is back (as in Round 9). Armband is a small band attached to the left upper arm (src/players.js, kit.armband).
- Limit: it is a rough resemblance in simple shapes, not the picture's quality. Body is still the free adult rig scaled down.
- Rollback: git tag hero-firstlook (the first look, before this trial).

## Round 12: back to the first hero look (trial not approved)
- HERO_KIT is the first look again. The cartoon trial kit stays in step2.js as HERO_KIT_TRIAL (unused). Tag hero-firstlook is the rollback.

## Step 4: level system (built in chunks A, B, C, waiting for Ali's check)
- Rollback tag: step4-before.
- src/levels.json: 6 worlds x 5 levels. src/levels.js: map screen, level rules, tries, stars, save (localStorage key cj_levels), end screen.
- Stars: 1 = win, 2 = win within the "two" tries, 3 = 2 stars plus an extra (curved ball or corner ring). Worlds unlock at 0, 5, 12, 20, 29, 40 stars (balance numbers are estimates, not yet tested by a player).
- src/mech.js: wind (13), rain (21), small moving goal (12), two small goals (18), jumping wall (17), moving defenders (22), giant keeper (25), long shot = power 70% or more (24, approximation), pass to a teammate (19: first swipe to the right = pass, the teammate gives it back, second swipe shoots).
- src/worldlook.js: each world has its own sky, light and grass colours (only colours change).
- Penalty levels (20, 29) are "3 goals from 5 tries".
- Free play ("لعب حر") keeps the old settings panel mode.
- Not built: the hero portrait / level card (waiting for Ali).
- Layout fixes: yellow title, dark level bar, FPS panel moved down, hint lifted above the map button.

## Round 13: portrait card
- Cartoon illustration from Ali, face crop 192 px, embedded in src/portrait.js. Shown on the map card, level-end screen, shop and skills screens. Listed in CREDITS.md.

## Step 5: coins, shop, upgrades (built in chunks A, B, C, waiting for Ali's check)
- Rollback tag: step5-before.
- Coins: 10 (1 star), 20 total (2 stars), 40 total (3 stars), given once per new star; a repeat win gives 2.
- src/shop.js: shop with boots (lightning 60, falcon 60, hurricane 60), shirts (sun free, 5 colours at 30), balls (classic free, gold 50, fire 80, glow 80, ice 60). Saved in localStorage cj_shop. Play coins only. Prices are estimates of balance.
- Boots: lightning = stronger shot, falcon = wider "pull a near-post shot inside" and bigger corner rings, hurricane = curve x1.4. (BOOST in aim.js.)
- Skills screen (3 bars + title). Titles by stars: 0, 5, 12, 20, 30, 45 (estimates).
- Shirt colours are applied to the 3D hero; balls change tint and trail colour.
- Cabinet: one cup per finished world, 5 medals (first goal, 50 goals, 10 curved goals, 30 stars, 3 stars in a level).
- Not built: power meter on the portrait screens beyond the skills screen; outfit screen is the shop shirts tab.

## Step 6: Arabic UI and child experience (built in chunks A, B, C, waiting for Ali's check)
- Rollback tag: step6-before.
- Chunk A: src/fonts.css embeds Cairo (600, 800) and Lalezar (400), Arabic and Latin subsets, SIL OFL, so the game looks the same offline (Google Fonts links removed). src/start.js: start screen (portrait, title "مغامرة كابتن جواد", green "ابدأ اللعب"), plus bigger colourful buttons (orange reset, blue settings, map button min 48 px).
- Chunk B: src/coach.js: coach bubble after every shot (goal, corner goal, keeper save, miss), kind wording only. Drag hint (finger circle on a dotted curve) until the first drag, saved as cj_tut.
- Chunk C: src/settings.js: settings screen with sound and music switches (saved in cj_audio, they only store the choice, real sounds come in Step 7), "show me how to shoot" (shows the hint again), "reset progress" with two confirmations (second one has a 4 second wait; clears cj_levels, cj_shop, cj_tut), and "advanced options" which opens the old developer panel.
- Not tested on a real phone. The old text hint under the field is kept.

## Step 7: sounds, effects and celebrations (built in chunks A, B, C, waiting for Ali's check)
- Rollback tag: step7-before.
- Chunk A: src/sound.js: every sound is made in code with the browser audio engine (no sound files): kick, whistle, post hit, keeper save, goal (net swish, crowd, name chant, short jingle), plus a background music loop. Both honor the switches in settings.js (cj_audio). The name chant also shows as big words (index.html #chant).
- Ali found the first music annoying: softened to sine waves, less than half volume, slower steps (0.45 s). Still a guess, waiting for his word.
- Chunk B: corner-goal effects in main.js: 26 gold stars plus ~150 paper pieces, a light net shake, and slow motion (30 percent speed for about 2 seconds). Values are estimates.
- Fix: the chant text sat behind the coach bubble; moved up to bottom:42% so both show.
- Chunk C: winning level 30 (the final) plays the big celebration: the hero turns to the camera and lifts a gold cup (built from code shapes), fireworks and confetti for about 8 seconds, a banner "مبروك يا جواد، أنت بطل العالم! 🏆" under the level bar, then the champion card with the same message. src/levels.js delays the card 9 s for the final only.
- Not tested on a real phone; sound volume is an estimate.

## Step 8: performance, quality levels, PWA (built in chunks A, B, C, waiting for Ali's check)
- Rollback tag: step8-before.
- Chunk A: three quality levels (high / medium / low) in settings (src/look.js, src/settings.js): low switches to lighter materials, simpler sky and light, no post-processing glow. Default picks by device power. Thresholds are estimates. Fix found while testing: at low quality the hero and keeper vanished (they were tied to the light-effects flag); decoupled in src/step2.js. Also the developer line "المطور: أبو جواد" on the start screen and in settings, requested by Ali.
- Chunk B: the game is now a PWA (public/manifest.webmanifest, public/sw.js): name "مغامرة كابتن جواد", Arabic RTL, standalone display, theme color sky blue. Home-screen icons (192, 512, maskable, apple-touch) made from Ali's approved cartoon portrait of Jawad, in public/icons/. Service worker caches the game's own files after the first visit; verified live: the game loads and plays with the network fully cut. Cache version cj-v8 must be bumped on every future release.
- Chunk C: full self-audit of steps 0-7 on the live game (all 30 levels winnable with stars, coins and unlocks; shop, skills, cups, fail path, coach, audio persistence, reset, 320px and landscape layouts, pass and wind levels all verified). Small fix: level-menu bar no longer wraps (#lv-menu white-space:nowrap). Final checklist and home-screen install instructions sent to Ali.
- Remaining: nothing. Waiting for Ali's check and word on the quality defaults and the install steps.

## Planned: hero portrait on profile screens (waiting for Ali's go, not built)
- Ali sent a cartoon illustration of a boy footballer (red kit, number 10, thumbs up). It is the hero's portrait/avatar on the player card, at the power meter, in the skill details screen and in the clothing-change screen (and other hero-profile screens). It is an illustration, not a photo, so it can live in the public repo. It is only a portrait: the 3D hero is unchanged. If no portrait is available, a default avatar shows.
- Rules kept: first name only, no surname. The image is not in the repo yet: it is added when this is built. Its source and licence must be listed in CREDITS.md then (Ali supplied it; the image file shows a red kit, so the portrait may show a different kit than the 3D Sun Stars kit, to be decided with Ali).
- Nothing is built before Ali writes "كمل".

## Round 15: graphics upgrade (الجولة 15: رفع الرسومات) — built in 7 chunks, waiting for Ali's check
- Rollback tag: round15-before (created before any edit, per Ali's rule).
- Ali's rules kept: shooting, aiming, physics, levels, shop and save untouched; the hero's face/body/shirt untouched (light and shadow only); no new external assets; low quality unchanged; every new thing gated by quality (high gets all, medium the lighter half); no new Vector3/Vec3 allocations inside loops; FPS above 40 protected by the auto-degrade ladder (resolution, shadows 1024, trail/side grass, animated crowd).
- Chunk 1 (renderer core): new ultra quality "فائقة" above high (settings cycle auto/ultra/high/medium/low, ?q=ultra for tests). Real MSAA x4 on high/ultra, SMAA on medium, adaptive resolution (up over 50 fps, down under 40), per-world colour grading pass, selective bloom (only very bright things glow), environment light map (off on low). Two module-ordering (TDZ) bugs found and fixed before push.
- Chunk 2 (players): rim light on kits and bodies, cartoon outlines, 2048 soft shadows on high/ultra (1024 otherwise), soft blob contact shadows that follow the hero and teammates.
- Chunk 3 (pitch): bigger 2048x2816 grass texture, softer mow stripes, sharper lines with soft edges, center circle and corner arcs, 800 instanced 3D side-grass blades (300 on medium, hidden on low and when the ladder cuts extras).
- Chunk 4 (stadium): the sphere crowd became cartoon billboard people (heads, shirts, raised arms, flags, scarves) animated on the GPU in one draw call (the old CPU per-frame crowd writes are gone; low keeps the old spheres). Stand roofs with posts and bunting, a big screen that shows "كابتن جواد" and shouts "جوووول!" on goals, softly glowing LED ad boards, and floodlight pylons with light cones in the evening/night worlds 4-6.
- Chunk 5 (sky): second slower cloud layer, subtle god rays (high/ultra), 6 flapping birds in the morning worlds 1-3 (3 on medium), night stars in world 5, quiet background fireworks in the World Cup world 6, and real 3D rain with ground splashes and puddles replacing the flat CSS rain (low keeps the old overlay). Fixed: free play (world 0) now dresses like the morning world so birds show there.
- Chunk 6 (effects): ribbon ball trail on high/ultra with the equipped ball's colours (spheres stay on medium/low), impact ring and dust where the ball lands, a local ripple in the net around the entry point, golden goal glow, floodlight pulse, denser gold stars on high/ultra. Leaf-kick grass on the kick already existed (grassBurst) and was kept.
- Chunk 7 (interface): a soft sheen sweeps the buttons and chips, panel buttons press snappier (off on low).
- All values (rim strength, grading, ray/glow opacity, bird counts, cadence) are estimates for Ali to judge on his phone. Headless test FPS numbers are software-rendered and meaningless for his Samsung; real numbers must come from his device.
- Service worker bumped every release (now cj-v20). Live-verified after each chunk: all 4 qualities boot with zero exceptions.
- Still owed: the pitch texture as a saved WebP file (Ali's spec prefers a saved asset over runtime canvas generation; the runtime canvas texture is what ships meanwhile).

## Fix round 2 (جولة إصلاح 2): small-goal counting + realistic keeper dives — built, waiting for Ali's check
- Rollback tag: fix2-before (created before any edit, per Ali's rule). Rules kept: no aim.js function results changed (landingPoint added BESIDE landingX), hero/shop/save untouched, no new Vector3/Vec3 in loops.
- Fix 1 (pink small goal, levels 12 and 18): confirmed by an automated 40-shot test BEFORE the fix - only 1/8 (level 12) and 1/9 (level 18) clearly-inside shots counted, because winHit was computed from state.cross one physics step too late while endShot fired in the same step. Now mech.fixed decides exactly when the ball crosses the frame plane (z = GOAL_Z + 0.4) with linear interpolation between steps, comparing against the frame's position at that moment, so the decision is always ready before endShot. Kid tolerance: any part of the ball inside counts (half width + ball radius + 0.1 m, same for height). On a count: short green flash on the hit frame plus the message "هدف في المرمى الصغير!". AFTER the fix the same 40-shot test counts 8/8 inside (100%) and 0/14 shots further than 0.4 m from the frame.
- Fix 2 (keeper dive realism): new landingPoint(yaw, spd, loft, spinY) in aim.js (same simulation as landingX, returns x AND height at the goal line; landingX untouched). The keeper predicts the arrival point, applies the existing side guess error plus a new similar height error, and picks the dive by predicted height: high >1.5 m (up jump, slight lean, arms up), mid 0.7-1.5 m (side dive, body ~45 degrees, arms stretched to the ball), low <0.7 m (ground dive, lean ~80 degrees, center ~0.58 m, arms along the ground). New additive reach pose in players.js (existing poses untouched). Natural landing after the save or miss (short slide for the ground dive), back to his spot on retry. Collision body already follows the visible position/tilt; a real save was observed during a ground dive in the dive test. The cartoon fallback keeper gets the same lean/height and arm targets. Dive-type thresholds, the height error scale (L.err x 0.5), heights and slide numbers are estimates for Ali to judge.
- Audit: the 30-level self-check re-ran on the fixed build - all 30 levels start, a shot resolves end-to-end, the tries counter increments, zero exceptions.
- Service worker cache bumped to cj-v21.

## Round 16: attack mode (الجولة 16: وضع الهجمة) — worlds 7-8, waiting for Ali's check
- Rollback tag: round16-before (created before any edit, per Ali's rule). Rules kept: aim.js, physics, levels 1-30 data, shop and save untouched; all names/kits fictional; free assets only (the same Quaternius player models, cloned).
- Chunk A (levels and map): levels.json gains worlds 7 (الهجمة الكاملة, levels 31-35) and 8 (هجمات الأبطال, 36-40), both unlocked after the World Cup plus 70 stars (Ali approved the 70 in chat). Each level carries a new `attack` field (passes, mates by first name + surname initial, defenders by kind, curvePass flag). Every one of the 7 friends appears and at least one mission ends on each friend's feet. levels.js gates the worlds (lock message "أكمل كأس العالم أولاً") and routes attack levels to the new mode; step2.js grows the golden star target (star-shaped, ring-system style, the only visible bonus target when up; the corner rings hide while it shows).
- Chunk B (the mode itself): src/aimAttack.js (pure swipe-to-pass math: pitch raycast, 100-degree forward cone, nearest-mate aim assist, swipe length = power, curved swipe = curved pass through the existing curve system; aim.js untouched) and src/attack.js (high wide attack camera portrait and landscape, carrier name overhead, two soft yellow V lines, green circle under the best mate, receiver runs to meet the ball and becomes carrier, last receiver runs to (0,-12) as the camera drops to the usual shot camera, the shot itself is 100% the usual flow). Defenders: mark a mate, slowly press the carrier, or stand and sway; a pass through a defender is intercepted, a defender touching the carrier is a tackle; both show the kind coach message ("حاول مرة ثانية يا بطل!"), count a retry, no punishment. Stars: 1 goal, 2 goal in few attempts, 3 goal in the golden star. Levels asking for a curved pass reject the goal until one happened. A mate named جواد IS the hero (level 38's give-and-go: he passes, jogs to his spot, receives, scores).
- Found by the automated real-touch tests and fixed: TDZ on boot; pass phase flag; receive tuning (pass speed capped by distance, control magnet, 4 s watchdog); player models still loading when a level starts (ensureModels retries and re-places the hero); the hero-mate clone and misplacement on 38; mate spots that put chain passes outside the forward cone (35/39 impossible); corner rings staying visible beside the golden star.
- Balance eased after review: world 7 marks stand farther off the pass line (MARK_DIST 2.0) and only true through-body passes are cut (intercept radius 0.42); world 8 keeps the tight 1.15 / 0.55. Press speeds (0.85 / 1.25 m/s), tackle and receive distances, pass speeds and the golden star's centre-high spot are estimates for Ali to judge.
- Low quality caps defenders at two (verified on level 40). No new Vector3 in loops. Headless FPS is software-rendered and meaningless for Ali's Samsung; real FPS numbers must come from his phone (target above 40 on high).
- Service worker bumped to cj-v23.

## Round 55: filming and reactions (الجولة 55: التصوير وردات الفعل) — built, waiting for Ali's check
- Rollback tag: round55-before (created before any edit, per Ali's rule). Rules kept: shooting, aiming, physics, levels, shop and save untouched; levels 1-30 behavior unchanged; Round 15's chant, excited crowd, confetti and corner slow-mo kept and not duplicated.
- Small fixes: player name above the head redraws after document.fonts.ready (no more fallback-font names); the game pauses on visibilitychange and resumes cleanly; vite manualChunks splits three.js and cannon-es into their own bundles.
- Dynamic camera (high/medium only, shooting camera only — the high attack camera is untouched, per Ali): FOV swells with shot power, the camera dips and chases the ball in flight, a small dolly toward the goal on scoring, and a shake when the ball hits the post. Aim and the finalT landing math are untouched.
- Goal replay (high quality only, levels only including attack levels 31-40, per Ali): the ball flight, keeper pivot tilt and fix-round-2 dive pose (arm reach), cartoon keeper, and hero are recorded per frame into reused Float32Array buffers (no allocations). About 1.5 s after a goal the flight replays for up to 3 s at 40% speed from a side camera, with an "إعادة" badge and a big skip button (any tap skips). It never changes scoring, stars, coins or attempts; corner star goals keep the existing slow-mo instead of a second replay.
- Crowd reactions: a goal wave travels across the stand (shader uniforms on the Round 15 billboard crowd), a localized gasp pulse plus a generated "آآآه" sound on a near miss (post or just-wide bounds), and a light groan on a save. The post collision also gasps and shakes the camera. The "raised hands" near-miss ask is approximated by the crowd pulse — the shader crowd has no arm geometry; flagged for Ali.
- Player reactions: on a goal the wall holds its head, the real keeper slumps and bows (cartoon keeper drops his head), two teammates sprint to Jawad and jump beside him; on a save the keeper does his happy hop. A 4th hero celebration was added: a knee slide (celebrations cycle spin jump, arms crossed, bow, knee slide).
- Interface: end-screen stars pop one by one with a sparkle and a tick sound, and coins fly to the coin counter. The end screen waits for the replay to finish before showing.
- Performance: replay and heavy reactions are high-quality only, medium keeps the camera and light reactions, low is unchanged; no new Vector3 allocations in loops; the auto-degrade switch (window.__gfxExtras) also turns the replay off. Headless FPS is software-rendered and meaningless for Ali's Samsung; real numbers must come from his phone (target above 30 on high).
- Found by automated tests and fixed: sample() missing return in the replay sampler; a race between the reset timer and the deferred replay reset; the replay badge and skip button overlapping the level banner and bottom buttons; the replay test harness needed s2 exposed on window.__game (added to the debug handle).
- Service worker bumped to cj-v24. Live-verified after push: boot with zero exceptions on the live site.

## Round 18 batch A: the free attack (الجولة 18: الهجمة الحرة، الدفعة A) — built, waiting for Ali's check
- Rollback tag: round18-before (created before any edit, per Ali's rule). Batch A only; batches B and C wait for Ali's "كمل". Rules kept: levels 1-30 behave exactly as before; all names fictional; free assets only.
- aim.js (additions only, old functions keep identical results): new landingXFrom / landingPointFrom / xPerTanFrom / computeShotFrom take the real shooting point; the old landingX / landingPoint / xPerTan / computeShot delegate with the classic spot (0, -12) so levels 1-30 are untouched. Equivalence proof: old vs new over 50 swipes — every field bitwise identical except yaw inside the simulator's own run-to-run jitter (max 3.99e-4 rad, about 7 mm at the goal, less than the old code's own 1.07e-3 jitter). Accuracy proof: 30/30 simulated shots from 6 spots (midfield, both wings, box edge) land within 0.6 m of the finger target.
- Shooting from anywhere: computeShotFrom scales power with distance (distScale up to 1.8, estimate), a midfield swipe needs to be stronger and a weak one falls short on purpose; the keeper reads the real shooting point and the real arrival height (step2.js uses landingPointFrom with the shot origin). Ali's added line about keeper movement from the ball's actual position is covered by this.
- Attack starts: levels 31-40 carry a start {x,z} in levels.json (midfield, wings, box edge; default {0,5}); attack.js drops the old run-to-the-box phase — the last receiver shoots from where he stands (no repositioning), faces the goal, ball glued at his feet until the kick.
- Shot-end rules in attack levels are relative to the shooting point: a miss is a ball more than 3 m behind the shooting point, out the sides, or 6 seconds passed. Levels 1-30 keep the old rules.
- Round 18 camera in attack mode: a high chase cam (about 5 m portrait / 3.8 m landscape, estimate) behind the carrier looking at the goal, gliding to a new carrier, following the ball smoothly through the shot. The classic shot camera of levels 1-30 is unchanged (the override only engages while an attack level is active and no replay is playing).
- Scene check from midfield: verified by screenshot — the back ad boards (1.2 m tall), stands and bounds do not block the view from midfield; nothing needed moving.
- Known design notes for Ali (flagged, not bugs): teammates still stand near the goal, so the first pass from midfield is a long one (batches B/C territory); press defenders start near the goal and walk up slowly (batch C reworks defenders); shoot-anytime is batch B — batch A keeps pass-then-shoot.
- Estimates for Ali to judge: distScale cap 1.8, shot speed cap 46, chase cam heights 3.8/5 m and distances 7.5/9 m, the per-level start spots.
- Service worker bumped to cj-v25. Headless FPS is software-rendered and meaningless for Ali's Samsung; real numbers must come from his phone (target above 30 on high).

## Round 18 fix round (batch A fixes after Ali's first test on iPhone/Telegram)
- Pass cut guard: the old box-era rule killed any pass from the new midfield starts on its first tick. The boundary is now relative to the attack start point, and a lost ball says "ضاعت الكرة!" (neutral) instead of blaming a defender who is not there.
- Pass reception: the pass now goes TO the chosen teammate (the swipe picks who, a rough line no longer sails past him), and the receive window scales with pass distance (long passes from midfield are catchable; speed window 12+0.3/m, catch radius +0.06/m capped +1.3, control assist inside 1.6+0.08/m - all estimates for Ali to judge).
- First-entry/restart state: resetBall now restarts the attack attempt properly (no more half-classic state), and orientationchange/visualViewport resize listeners keep the canvas matched to the Telegram in-app browser window.
- T-pose teammates/defenders: main never called attack.update(), so their animation mixers never advanced since Round 16. One-line call added; mates now idle/jog naturally.
- Helper shots flew wide: the chase camera broke the xPerTan aim heuristic (a 7.5° swipe aimed 8.7 m off centre). Attack shots now reuse the CLASSIC camera's proven angle-to-target relation scaled by shot distance (classic levels byte-identical).
- Marking defenders stood exactly on the pass lane and intercepted every straight pass; they now mark from the front-side (1.2 m, estimate), the lane stays open.
- The "navy band" over the buttons: the ad boards' back faces were coloured 0x99a (deep navy) instead of 0x9999aa (grey) - invisible from the classic camera, glaring from the attack camera. One-digit colour fix; it was never a broken-state marker, it just shared first-entry timing with the real pass bug.
- Star target moved to the right corner (x=2.3, estimate) in attack mode only via an optional setStarTarget parameter - the keeper no longer stands on it; no classic level uses the star, 1-30 untouched.
- Goal replay: the keeper's post-goal slump/bow no longer leaks into the replay (bent-over keeper up close); the "إعادة" badge moved to the top-left corner (it overlapped the level banner) and shrank, and the "تخطي" button is smaller (18px/24px padding, estimates).
- Keeper after a goal (live, not replay): the dive reach eases out instead of snapping to zero, the keeper rises and glides home smoothly during 'done'/'atkidle', his arms rest while conceding, and the slump envelope is slower (0.45s in / 0.7s out, estimates) - no more robotic pose mash.
- Service worker bumped to cj-v26.

## Round 19 fix round (after Ali's cj-v26 test: band, keeper pose, "mirrored" shots)
- Rollback tag: round18b-fix-before (created before any edit, per Ali's rule). Levels 1-30 untouched; all fixes are attack-mode/scene code only.
- The band is GONE: its cause was the near-end ad boards row placed at z=6.5 ("behind the classic camera"). The attack chase camera sits past it, so the boards' grey backs filled the bottom of the screen (navy in v25, brownish-grey in v26 after the colour fix). The row now stands at the real pitch end (z=40, pitch runs to +43). Verified by pixel check at 390x700 on level 31 first entry: every row down to the buttons is grass, confirmed by eye on the screenshot.
- "Mirrored" shots: NOT REPRODUCED. Numeric proof: 25/25 computeShotFrom cases (origins -4/0/+4/-11, +2/-18, -3/-20 x chords -25..+25 deg) land on the intended side. Real touch-drag proof: Ali's own gesture (big up-left drag from the right wing) replayed in the browser: chord -0.407, target -2.13, ball crossed the goal line at x=-2.96 (LEFT, correct). Live cj-v26 probe: right drag gave chord +0.42 -> target +2.23 -> yaw +0.013 (correct chain). Level 31 has NO defenders, so no deflection was possible in his test. If Ali still sees mirroring on cj-v27 we need a screen recording to catch what happens between the drag and the ball.
- Launch-lane protection (other attack levels DO have defenders): while the shooter lines up, and during the kick and flight, every defender now stops and keeps 2.2 m off the ball (estimate) - a marker walking home used to stand right where the ball launches, and a shot clipping him could bounce to the wrong side.
- Shot glue: the ball waits at the shooter's feet on the GOAL side (was midfield side, exactly where defenders press), and shotOrigin returns the ball's real launch spot.
- Keeper naturalness: the high-dive arms now rise smoothly as the dive gets going and top out at 0.85 (they snapped straight to 1 = bolt-upright arms-up "robot"); the concede slump is gentler (0.9 -> 0.4, bow 0.35 -> 0.15, estimates for Ali to judge).
- Service worker: bumped to cj-v27 AND switched from cache-first to NETWORK-FIRST (cache = offline fallback), so a fresh deploy reaches the phone on the next load instead of one visit late.
- Headless FPS is software-rendered and meaningless for Ali's phone; real numbers must come from his device.

## Round 18 batches B+C (free team play + live movement, Ali's GO 2026-12-07)
- Rollback tag: round18c-before (created before any edit, per Ali's rule). Levels 1-30 untouched: changes live in attack.js/aimAttack.js (attack mode only), plus two gated additive touches in shared code (below). aim.js, main.js, levels.json byte-identical.
- B: the drag decides everything, and any carrier shoots ANYTIME (no forced pass, no lineup phase):
  - A mate really on the drag line (within ~14 degrees, estimate) gets a foot pass with the green circle under him during the drag; a drag at the goal (within ~26 degrees of the goal direction, estimate) is a shot with the usual kick; any other drag is a space pass played along the drag line.
  - The pass follows the FINGER, not a snap to the mate: the old override that repointed every pass exactly at the chosen mate is gone. Numeric proof 12/12 (drag right/left/forward/back/horizontal: direction matches the drag; the mate is only reported with his angle). Live-math ratio |vx|/|v| = 0.003 on a straight-up drag (the snap would give 0.19).
  - Space pass: a rolling through ball (speed 7-12, grass roll-out past the target spot, estimates) and the nearest free attacker sprints (~5.2 m/s) onto where the ball WILL be, not where it is - verified end to end: flagged as space pass, the runner received on the move.
  - Up to 6 passes per attempt; the 7th pass drag is refused with "ست تمريرات! سدّد الآن يا بطل!" and the shot still works (both verified).
  - Shots leave from the ball's real position (shotOrigin reads the ball, not the carrier).
  - A shot swipe the shot math rejects now falls back to waiting instead of sticking the phase.
  - Long drags ending above the horizon no longer fail "sky": the drag is walked back to the farthest pitch point, direction stays true.
- C: the pitch is alive:
  - Mates patrol short paths ahead of their spots (~2 m/s, random phase per player, waypoint pairs) and call for the ball with one hand up ~1 s every 5-9 s (new inert pose.wave in players.js - shared-code touch, no other pose sets it).
  - The carrier jogs lightly in place with a slight sway; his shot spot never moves.
  - Defenders always move: markers follow their (now patrolling) mate, blockers sway, and the presser shifts on his spot for a 3 s grace, then walks slowly at the carrier - his touch restarts the attempt (closing verified: 21.3 m to 12.2 m and counting in a time-dilated headless run).
  - Keeper (attack mode ONLY, via the new s2.setAttackMove flag - shared-code touch in step2.js, inert for levels 1-30): he slides along the goal line with the ball at a limited speed (slower on easy: 0.9 + diveSpeed*0.18, estimate) and steps out up to ~1.8 m when the ball gets within ~12 m of goal. Verified: slides toward the ball side, steps out when the carrier is near.
  - Low graphics keeps the 2-defender cap (unchanged rule).
- Spacing (Ali, same round): teammate spots and press spots widened (mates to ~4.5-5.4 m wide, pressers out to ~4 m wide, estimates for Ali to judge) so there is open room for passes and runs.
- Headless testing note: the headless browser runs the game ~7x slower than real time, so the full tackle and a 6-pass chain could not run to completion there; they are direction/code-verified and need Ali's phone for the final feel. Headless FPS stays meaningless - real numbers from Ali's phone.
- Service worker bumped to cj-v28 (network-first since Round 19).

## Verification fix round (Ali's GO 2026-12-07, fixes approved to touch levels 1-30)
- Rollback tag: verify-fix-before (created from main HEAD before this commit, per Ali's rule).
- Two confirmed defects fixed, both in shared shot-ending code (main.js only; no level data, no keeper math, no aiming changed):
  1. Pink-goal levels (12, 18): a ball the keeper grazed (state.saved) could fly through the small frame into the net - the green "هدف في المرمى الصغير!" flash showed - but the goal gate refused to count it because it required !state.saved, and no miss message appeared either (silent dead end). Fix: the gate no longer checks the saved flag; a grazed ball that reaches the net is scored and then judged by the level mechanics like any other ball.
  2. Counter/celebration on vetoed goals: endShot(true) celebrated ("جوووول" + confetti) and bumped the goals counter BEFORE levels.onShot applied the small-goal veto, so rejected shots raised the counter. Fix: endShot now asks the mechanics first (mech.allows + attack.allows); a vetoed ball gets no celebration, no counter bump, only the veto reason (e.g. "خارج المرمى الصغير!").
- What did NOT change: the moving-frame decision (winHit at the frame plane, ball radius + 10 cm kid tolerance), keeper dive prediction, drag/aim math, all level definitions. Levels 1-11, 13-17, 19-30 behave as before except that a keeper graze can no longer silently swallow a real goal.
- Permanent automated check (tools/vcheck.mjs, runs against a local build, headless Chrome): boot, save persistence across reload, level 1 pass+shot, level 31 pass+shot, levels 12/18 small-goal invariants (vetoed shot: no celebration and counter unchanged; ball through the frame into the net: counted WITH celebration even when the keeper touched it). Result so far: persistence 2/2, level 1 5/5, level 31 7/7, level 12/18 veto behavior all green; the keeper-graze-counts sub-case still needs a natural graze to occur in a test run (rare, stochastic) - the check flags its own coverage until it sees one.
- Service worker bumped to cj-v29 (network-first since Round 19).

## Round 20: pass arrow (attack mode)
- While a drag is in progress on an attack level (carrier waiting, phase 'await'), a single flat 3D arrow now lies on the pitch from the carrier's feet to the point the ball will go to: thin and ~10% opacity at the tail, widening to a solid yellow (#FFE600) triangular head (1.5x the shaft). One mesh, one canvas-gradient texture, updated per frame - no per-move allocations. Drawn on top of players (depthTest off, renderOrder 999). Classic levels (1-30) never see it: it lives in the attack-only group and is hidden whenever the drag ends or the phase leaves 'await'.
- Snap: when the drag line is within the foot-pass angle (14 deg) of a teammate, the head snaps to him and the shaft pulses gently. Warn: when the pass line runs within 0.8 m of a defender (estimate, Ali to judge) the arrow turns pale orange (#FFC07A) - no red, no text.
- The head target mirrors handleSwipe's own rules (mate on the line = foot pass to him, drag inside the goal cone = along the drag, anything else = the space-pass target), so what the child sees is where the ball will really go.
- The arrowWhy field on the attack state is a test-only diagnostic (the headless suite drives real touch events and asserts appear/follow/snap/pulse/hide/orange/none-in-classic: 13/13).
- Headless limits: feel, smoothness and real FPS can only be judged on Ali's phone.
- Service worker bumped to cj-v30.

## Round 21: shot arrow (attack mode)
- The same single drag arrow now also previews SHOTS (a drag inside the goal cone, from the hero or from a teammate who received the ball): it bends a little with the drag's own curve (a touch more when the drag is angled; bulge capped at ~1.6 m so it stays a hint, not a boomerang - estimates, Ali to judge), and its head reaches the goal mouth so the golden star is in reach from midfield.
- Star snap: when the arrow line passes within ~1.4 m of the golden star (estimate, Ali to judge), the head snaps onto it and a golden glow ring around the star appears and breathes until the drag ends. Release fires the usual shot - the shot math itself is untouched (aim.js, keeper, defenders, levels all as before).
- The arrow is now a small segmented strip (11 rings) whose vertices are rewritten per frame - still ONE mesh, ONE canvas-gradient texture, no allocations per move, hidden the moment the finger lifts or the phase changes. Pass arrows stay pixel-identical to Round 20 (bend = 0). Classic levels 1-30 see nothing.
- Not in this round (candidate, Ali's own note): a 2-second faded hint showing both arrows before the first two attack levels.
- Headless limits: bend feel, glow readability and real FPS can only be judged on Ali's phone.
- Service worker bumped to cj-v31 (network-first since Round 19).

## Round 22: attack shots follow the arrow head (aiming fix)

Ali reported (and reproduced on his phone, tests 1-4): aiming at the middle of the goal after a pass to a wide
mate sends the ball to the far corner. Cause found in code and matched to numbers: the arrow aims geometrically
from the shooter, but the attack shot solved an ABSOLUTE goal-line x from the finger angle alone (round 18
formula, written before any arrow existed) and never added the shooter's x. Test evidence: arrow snapped to the
star at x=+2.3, ball crossed at x=-0.92; the formula predicts -0.94.

The one change: attack mode passes the arrow head's own goal-line x into computeShotFrom as targetOverride;
when the drag line snaps to the golden star, the override is the star's x, so a snapped shot goes exactly there.
Classic levels 1-30 use the untouched branch. Fallback (no arrow, very short drag) keeps the old math.

Checks: the permanent check now drags the way a child does - it reads the arrow while dragging and steers its
head onto the target, then releases. It re-proves the middle-aim regression (wide receiver, middle shot lands
middle) and the star goal. Results in the round report.
