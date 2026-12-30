// Noelverse web app. Settings are in config.js.
const C = window.AUREL_CONFIG;
const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let S = { me: null, users: [], tasks: [], runs: [], gifts: [], rewards: [], santa: {}, reactions: [], comments: [], deedReactions: [], deedComments: [], messages: [], checkins: [], riddles: [], goodDeeds: [], chatReports: [], msgHistory: [], treeGoal: 50, announcement: '', lang: 'ar' };
try { S.lang = localStorage.getItem('aurelLang') || 'ar' } catch (e) { }
let tab = '', wall = 'all', chatMode = 'general', chatTo = null, actTab = 'checkin', menuOpen = false, editTaskId = null, taskFilter = 'all', santaStage = null, bellOpen = false, editMsgId = null, reportMsgId = null;
let appVersion = null, updateReady = false;
const openComments = new Set();
const EMOJIS = ['🎄', '❤️', '🔥', '👏', '⭐', '😂'];
const me = () => S.users.find(u => u.id === S.me);
const user = id => S.users.find(u => u.id === id) || { name: '?' };
const players = () => S.users;
const rew = id => S.rewards.find(r => r.id === id) || S.rewards[0];
const badge = id => { const r = rew(id); return `<span class="pill">${r.icon} ${au(r.pts)}</span>` };
const today = () => S.today;
const au = n => '\u2066' + n + ' ✧\u2069';
const AR = {
  "Noelverse": "نويل فيرس", "Scouts' Christmas adventure": "مغامرة الكريسماس للكشافة", "Scouts' Christmas adventure · demo": "مغامرة الكريسماس للكشافة",
  "Join the adventure": "انضم إلى المغامرة", "Username": "اسم المستخدم", "Password": "كلمة المرور", "Enter": "ادخل", "You stay logged in until you log out.": "هتفضل مسجل دخولك لحد ما تخرج.", "Demo accounts (password 1234):": "حسابات تجريبية (كلمة المرور 1234):",
  "Log out": "خروج", "creator": "المنشئ", "admin": "قائد", "user": "كشاف", "Aurels": "أوريل", "Creator": "المنشئ", "Leader Nada": "القائدة ندى", "Mina": "مينا", "Sara": "سارة", "Youssef": "يوسف",
  "Today": "اليوم", "My tasks": "مهامي", "Gifts": "الهدايا", "Suggest": "اقترح", "Ranking": "الترتيب", "Approve": "الموافقات", "Tasks": "المهام", "People": "الأعضاء", "Rewards": "المكافآت",
  "Christmas Tree": "شجرة الكريسماس", "Reindeer": "الرنة", "Santa": "بابا نويل", "Golden Star": "النجمة الذهبية",
  "Photo with a Christmas tree": "صورة مع شجرة الكريسماس", "Find a decorated tree and take a photo with it.": "دوّر على شجرة مزينة واتصور معاها.",
  "Kindness mission": "مهمة الخير", "Help someone at home without being asked, then tell us what you did.": "ساعد حد في البيت من غير ما يطلب، واحكيلنا عملت إيه.",
  "Make a card": "اعمل كارت", "Make a Christmas card by hand and photograph it.": "اعمل كارت كريسماس بإيدك وصوّره.",
  "Meeting-place photo": "صورة في مكان الكشافة", "Take a photo at the scout meeting place with your scarf on.": "اتصور في مكان اجتماع الكشافة وانت لابس المنديل.",
  "Carol time": "وقت الترانيم", "Sing a Christmas carol with your family and share a photo or note.": "رنّم ترنيمة كريسماس مع عيلتك وابعت صورة أو رسالة.",
  "Waiting for your answer": "مستنية ردك", "In progress": "شغال عليها", "Waiting for approval": "مستنية الموافقة", "Completed": "خلصت", "Declined": "مرفوضة", "Time ran out": "الوقت خلص", "time limit": "المدة", "h": "س", "m": "د", "s": "ث", "left": "متبقي",
  "Accept": "موافق", "Decline": "رفض", "Sent back: please try again.": "رجعتلك: حاول تاني.", "Photo": "صورة", "Or write what you did": "أو اكتب عملت إيه", "Send proof": "ابعت الإثبات",
  "Your Secret Santa mission": "مهمة بابا نويل السري", "Prepare a surprise for": "حضّر مفاجأة لـ", "Tell nobody!": "وما تقولش لحد!", "No new task today. Come back tomorrow!": "مفيش مهمة جديدة النهارده. تعالى بكرة!", "Demo: skip to tomorrow": "تجربة: انتقل لبكرة",
  "My collection": "مجموعتي", "Finish a task to hang your first ornament.": "خلّص مهمة علشان تعلّق أول زينة.",
  "Suggest a task": "اقترح مهمة", "A leader or the creator must approve it first.": "لازم قائد أو المنشئ يوافق عليها الأول.", "Approved": "تمت الموافقة",
  "Send a secret gift": "ابعت هدية سرية", "Another scout delivers it. Only the creator can see who sent it.": "كشاف تاني هيوصلها، والمنشئ بس هو اللي يعرف مين بعتها.", "To": "إلى", "Delivered by": "يوصلها", "Surprise me (random)": "فاجئني (عشوائي)", "Gift or message (e.g. a chocolate and a kind note)": "الهدية أو الرسالة (مثلاً شوكولاتة ورسالة حلوة)", "Aurels to include (optional)": "أوريل مع الهدية (اختياري)", "Send": "ابعت",
  "Delivery mission": "مهمة توصيل", "Deliver": "وصّل", "to": "إلى", "You earn when they confirm:": "هتكسب لما يأكد الاستلام:", "I delivered it": "وصّلتها", "From your Secret Santa": "من بابا نويل السري", "Brought by": "وصّلها", "I got it!": "استلمتها!", "Received": "تم الاستلام", "You sent": "بعتّ", "On the sleigh": "على الزلاجة", "Delivered, waiting for confirmation": "اتسلمت، مستنية التأكيد",
  "Secret Santa draw": "قرعة بابا نويل السري", "Gives every scout one other scout to surprise.": "كل كشاف هيطلعله كشاف تاني يفاجئه.", "Draw names": "اعمل القرعة", "via": "مع", "No gifts sent yet.": "لسه مفيش هدايا.",
  "Suggested tasks": "مهام مقترحة", "by": "من", "Reward": "المكافأة", "Hours": "الساعات", "Reject": "رفض", "Nothing waiting.": "مفيش حاجة مستنية.", "Proof to check": "إثباتات للمراجعة", "Proof photo": "صورة الإثبات", "Photos or videos (up to 3)": "صور أو فيديوهات (لحد 3)", "Add photos or videos (optional)": "ضيف صور أو فيديوهات (اختياري)", "Your face or voice can reveal who you are.": "وشك أو صوتك ممكن يكشفوا انت مين.", "Choose up to 3 files": "اختار 3 ملفات بالكتير", "Only photos and videos, please": "صور وفيديوهات بس من فضلك", "Each video must be under 50 MB": "كل فيديو لازم يكون أقل من 50 ميجا", "A file could not be read. Try another one.": "في ملف مش راضي يفتح. جرّب غيره.", "Approve and pay": "وافق وادفع", "Send back": "رجّعها",
  "New task": "مهمة جديدة", "Task title": "اسم المهمة", "What should they do?": "المطلوب إيه؟", "Time limit (hours)": "المدة (بالساعات)", "Add task": "أضف المهمة", "Send for approval": "ابعت للموافقة", "Remove": "حذف",
  "Add account": "إضافة حساب", "Name": "الاسم", "Scout": "كشاف", "Admin (leader)": "أدمن (قائد)", "Create": "إنشاء", "Ornament values": "قيمة الزينة", "Save": "حفظ", "Tasks already offered use the new value when paid.": "المهام المعروضة بالفعل هتاخد القيمة الجديدة وقت الدفع.",
  "Wrong username or password": "اسم المستخدم أو كلمة المرور غلط", "Add a photo, a video or write what you did": "ضيف صورة أو فيديو أو اكتب عملت إيه", "That photo could not be read. Try a JPG or PNG.": "الصورة مش راضية تفتح. جرّب JPG أو PNG.", "Sent! A leader will check it.": "اتبعتت! قائد هيراجعها.", "Paid": "تم دفع", "Fill in the title and description": "اكتب اسم المهمة ووصفها", "Task added": "المهمة اتضافت", "Sent for approval": "اتبعتت للموافقة", "Pick a different scout to deliver it": "اختار كشاف تاني يوصلها", "Describe the gift": "اكتب الهدية إيه", "You do not have that many Aurels": "معندكش أوريل كفاية", "Your gift is on the sleigh": "هديتك على الزلاجة", "You need at least 2 scouts": "محتاجين كشافين على الأقل", "Name, username and a 4+ character password": "الاسم واسم المستخدم وكلمة مرور 4 حروف أو أكتر", "That username is taken": "اسم المستخدم مستخدم قبل كده", "Account created": "الحساب اتعمل", "Saved": "اتحفظ", "Your task for today is here!": "مهمة النهارده وصلت!", "Browser storage is full or blocked. Changes may be lost.": "مساحة المتصفح مليانة أو مقفولة. ممكن التغييرات تضيع."
};
const t = s => S && S.lang === 'ar' && Object.hasOwn(AR, s) ? AR[s] : s;
const tx = s => esc(t(s));
Object.assign(AR, {
  "Wall": "إنجازات الكشافة",
  "FYP": "إنجازات الكشافة",
  "Everyone": "الكل",
  "Mine": "بتاعتي",
  "No completed tasks yet.": "لسه مفيش مهام خلصت.",
  "Approve and share on wall": "وافق واعرضها للكل",
  "Approve, keep proof private": "وافق وخلّي الإثبات خاص",
  "Comments": "التعليقات",
  "Write a comment...": "اكتب تعليق...",
  "Post": "نشر",
  "No comments yet. Be the first!": "مفيش تعليقات لسه. كن أول واحد!",
  "Write a comment first": "اكتب تعليق الأول",
  "Delete": "حذف",
  "Proof kept private by a leader": "الإثبات خاص (وافق عليه القائد)",
  "Ornaments guide": "دليل قيمة الزينة",
  "Comment added!": "اتضاف تعليقك!",
  "Completed missions": "مهام مكتملة",
  "No reactions yet": "مفيش تفاعلات لسه",
  "Username: 3-20 English letters, digits, _ or . · Password: 6+ characters": "اسم المستخدم: 3-20 حرف/رقم إنجليزي أو _ أو . · كلمة المرور: 6 حروف على الأقل",
  "Could not create account": "مقدرناش نعمل الحساب",
  "Server is missing Supabase configuration": "إعدادات Supabase ناقصة على السيرفر",
  "Account creation function is not reachable": "دالة إنشاء الحساب مش شغالة أو لسه ما اترفعتش",
  "Send to": "إرسال إلى",
  "Daily random pool": "مهام يومية عشوائية",
  "All scouts (send now)": "كل الكشافة (إرسال الآن)",
  "For scout": "إلى كشاف",
  "From": "من",
  "Direct task": "مهمة مباشرة",
  "Task sent!": "تم إرسال المهمة!",
  "Pick a valid scout": "اختار كشاف صحيح",
  "Install app": "تثبيت التطبيق",
  "App installed!": "تم تثبيت التطبيق!",
  "On iPhone/iPad: tap Share, then 'Add to Home Screen'.": "على الآيفون/الآيباد: اضغط مشاركة (Share) وبعدين «إضافة إلى الشاشة الرئيسية».",
  "Open the browser menu and choose 'Install app' or 'Add to Home Screen'.": "افتح قائمة المتصفح واختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».",
  "Profile": "حسابي",
  "Display name": "الاسم المعروض",
  "Username cannot be changed": "اسم المستخدم لا يمكن تغييره",
  "Save name": "حفظ الاسم",
  "Name updated!": "تم تحديث الاسم!",
  "Enter a valid name": "اكتب اسم صحيح",
  "Change password": "تغيير كلمة المرور",
  "New password": "كلمة المرور الجديدة",
  "Confirm password": "تأكيد كلمة المرور",
  "Password must be at least 6 characters": "كلمة المرور لازم تكون 6 حروف على الأقل",
  "Passwords do not match": "كلمتين المرور مش متطابقتين",
  "Password updated!": "تم تغيير كلمة المرور!",
  "Could not update password": "مقدرناش نغير كلمة المرور",
  "Delivery proof photo": "صورة إثبات التوصيل",
  "Add a photo proving the gift was delivered": "ضيف صورة تثبت إن الهدية اتسلمت",
  "Delivery confirmed!": "تم تأكيد التوصيل!",
  "Profile photo": "صورة الحساب",
  "Upload photo": "رفع صورة",
  "Remove photo": "حذف الصورة",
  "Photo updated!": "تم تحديث الصورة!",
  "Photo removed": "تم حذف الصورة",
  "Choose a photo first": "اختار صورة الأول",
  "Only images, please": "صور بس من فضلك",
  "Chat": "الدردشة",
  "General": "عامة",
  "Private": "خاصة",
  "General chat": "الدردشة العامة",
  "Private chat": "دردشة خاصة",
  "Pick someone to chat with": "اختار حد تكلمه خاص",
  "No messages yet. Say hi!": "مفيش رسائل لسه. ابعت سلام!",
  "Write a message...": "اكتب رسالة...",
  "Write a message first": "اكتب رسالة الأول",
  "Reset password": "إعادة تعيين كلمة المرور",
  "Account": "الحساب",
  "Password reset!": "تم تغيير كلمة المرور!",
  "Could not reset password": "مقدرناش نغير كلمة المرور",
  "User not found": "الحساب مش موجود",
  "No accounts to reset": "مفيش حسابات لإعادة التعيين",
  "Activities": "الأنشطة",
  "Check-in": "افتقاد",
  "Riddles": "فوازير",
  "Good deeds": "عمل خير",
  "Pick a name or add a new name to check on. Two people cannot take the same name.": "اختار اسم من القائمة أو ضيف اسم جديد للافتقاد. ممنوع اتنين ياخدوا نفس الاسم.",
  "Person name to check on": "اسم الشخص للافتقاد",
  "Claim name": "احجز للافتقاد",
  "Add to list": "أضف للقائمة",
  "Add name to shared list (leader)": "إضافة اسم للقائمة المشتركة (للقائد)",
  "Available": "متاح",
  "Claimed by": "محجوز بواسطة",
  "Done": "تم",
  "Claim": "اختار",
  "Mark done": "تم الافتقاد",
  "Release": "إلغاء الحجز",
  "Optional note (how are they doing?)": "ملاحظة اختيارية (طمنّا عليهم)",
  "No names yet. Add the first one!": "مفيش أسماء لسه. ضيف أول اسم!",
  "This name is already taken": "الاسم ده محجوز بالفعل",
  "Enter a name first": "اكتب الاسم الأول",
  "Check-in saved!": "تم الحفظ!",
  "Send a riddle": "ابعت فزورة",
  "If they solve it, they win the points. If not, you win the points!": "لو حلّها صح ياخد النقط، ولو غلط إنت تاخد النقط!",
  "Write the riddle": "اكتب الفزورة",
  "Points": "النقط",
  "Send riddle": "ابعت الفزورة",
  "Your answer": "إجابتك",
  "Send answer": "ابعت الإجابة",
  "Right (+points to solver)": "صح (النقط للي حلّها)",
  "Wrong (+points to sender)": "غلط (النقط للي بعتها)",
  "Waiting for answer": "مستنية الإجابة",
  "Waiting for sender to judge": "مستنية رد المرسل",
  "Solved! Winner:": "اتحلت! الفايز:",
  "Not solved! Winner:": "متحلتش! الفايز:",
  "Creator override": "تعديل المنشئ",
  "No riddles yet.": "مفيش فوازير لسه.",
  "Riddle sent!": "اتبتعت الفزورة!",
  "Answer sent!": "اتبتعت الإجابة!",
  "Verdict saved!": "تم حفظ القرار!",
  "Write the riddle first": "اكتب الفزورة الأول",
  "Write your answer first": "اكتب إجابتك الأول",
  "Pick a valid person": "اختار شخص صحيح",
  "Share a good deed": "شارك عمل خير",
  "Share something good you did for someone on Christmas, with proof if possible.": "احكيلنا عن حاجة حلوة عملتها لحد في الكريسماس، ومعاها إثبات لو متاح.",
  "What good thing did you do?": "إيه الحاجة الحلوة اللي عملتها؟",
  "Proof (optional photo or video)": "إثبات (صورة أو فيديو اختياري)",
  "Share deed": "شارك الخير",
  "Good deed sent for approval!": "اتبتعت للموافقة!",
  "Write what good deed you did": "اكتب العمل الخير اللي عملته",
  "Good deeds to check": "أعمال خير للمراجعة",
  "No good deeds yet.": "مفيش أعمال خير لسه.",
  "Pending": "قيد المراجعة",
  "Rejected": "مرفوض",
  "Edit points": "تعديل النقط",
  "New points balance": "الرصيد الجديد",
  "Save points": "حفظ النقط",
  "Points updated!": "تم تعديل النقط!",
  "Points must be 0 or more": "النقط لازم تكون 0 أو أكتر",
  "Creator only: adjust any balance to prevent cheating.": "للمنشئ فقط: عدّل أي رصيد لمنع الغش.",
  "More": "المزيد",
  "Close": "إغلاق",
  "All tasks": "كل المهام",
  "All": "الكل",
  "Daily pool": "العشوائية اليومية",
  "Direct": "مباشرة",
  "Edit": "تعديل",
  "Cancel": "إلغاء",
  "Save changes": "حفظ التعديلات",
  "Task updated!": "تم تعديل المهمة!",
  "Task deleted": "تم حذف المهمة",
  "No tasks yet.": "مفيش مهام لسه.",
  "Task not found": "المهمة مش موجودة",
  "SECRET MISSION": "مهمة سرية",
  "You have a Secret Santa task!": "عندك مهمة بابا نويل سري!",
  "Tap the gift box to reveal who you are surprising this Christmas.": "اضغط على صندوق الهدية علشان تعرف هتفاجئ مين الكريسماس ده.",
  "Unwrap my mission": "افتح هديتي",
  "Prepare a Christmas surprise for them and keep it a secret until the big reveal!": "حضّرلهم مفاجأة حلوة للكريسماس وخليها سر لحد وقت المفاجأة!",
  "Shhh! Tell nobody!": "ششش! متقولش لحد!",
  "Got it! Keep it secret": "تمام! هحفظ السر",
  "View Secret Santa card": "افتح كارت بابا نويل السري",
  "Secret Santa draw complete! Notifications sent.": "اتعملت القرعة واتبتعت الإشعارات للكل!",
  "New update available!": "في تحديث جديد متاح!",
  "Update now": "تحدّث الآن",
  "Check for updates": "ابحث عن تحديثات",
  "You are up to date!": "إنت على آخر تحديث!",
  "Refreshing...": "جاري التحديث...",
  "Troop Christmas Tree": "شجرة الكريسماس المشتركة",
  "ornaments hung": "زينة اتعلّقت",
  "Goal reached! Merry Christmas!": "وصلنا للهدف! كل سنة وإنتوا طيبين!",
  "Tree goal (ornaments)": "هدف الشجرة (عدد الزينة)",
  "Save goal": "حفظ الهدف",
  "Goal updated!": "تم تحديث الهدف!",
  "day streak": "يوم متواصل",
  "Best streak": "أعلى سلسلة",
  "My badges": "شاراتي",
  "No badges yet. Complete tasks to unlock!": "لسه مفيش شارات. خلّص مهام علشان تفتح أول شارة!",
  "Kindness Elf": "ملاك الخير",
  "Riddle Master": "بطل الفوازير",
  "Top Courier": "أفضل موصّل هدايا",
  "Check-in Hero": "بطل الافتقاد",
  "Streak Star": "نجم الاستمرارية",
  "Task Champion": "بطل المهام",
  "Announcement": "إعلان مهم",
  "Broadcast announcement": "إعلان للكل",
  "Write an announcement for everyone (leave empty to clear)": "اكتب إعلان يظهر لكل الكشافة (سيبه فاضي للمسح)",
  "Post announcement": "نشر الإعلان",
  "Clear": "مسح",
  "Announcement posted!": "تم نشر الإعلان!",
  "Announcement cleared": "تم مسح الإعلان",
  "Notifications": "الإشعارات",
  "No new notifications": "مفيش إشعارات جديدة",
  "New task waiting for your answer": "مهمة جديدة مستنية ردك",
  "Riddle waiting for you": "فزورة مستنية إجابتك",
  "Secret gift waiting": "هدية سرية مستنياك",
  "Completed": "مكتملة",
  "Task approved!": "تمت الموافقة على مهمتك!",
  "Good deed approved!": "تمت الموافقة على عمل الخير!",
  "New task for you!": "عندك مهمة جديدة!",
  "You got a new Riddle!": "وصلتك فزورة جديدة!",
  "Riddle result is in!": "نتيجة الفزورة وصلت!",
  "You have a Secret Gift to deliver!": "عندك هدية سرية توصلها!",
  "Sleigh Dash": "تزلج سانتا",
  "Play": "العب",
  "Play Now": "ابدأ اللعب",
  "Play Again": "العب تاني",
  "Game Over": "انتهت اللعبة",
  "Distance": "المسافة",
  "High Scores": "أعلى النتائج",
  "New Best!": "رقم قياسي جديد!",
  "Swipe or use arrows to dodge & collect ✧": "اسحب أو استخدم الأسهم للتفادي وجمع ✧",
  "Left": "شمال",
  "Jump": "نط",
  "Slide": "انزل",
  "Right": "يمين",
  "Best": "أعلى",
  "You're offline": "إنت بدون إنترنت",
  "Saved offline — will sync when online": "اتحفظ بدون إنترنت — هيتبعت أول ما النت يرجع",
  "pending to sync": "مستنية المزامنة",
  "Synced!": "تمت المزامنة!",
  "Sync now": "زامن الآن",
  "edited": "تم تعديلها",
  "Edit message": "تعديل الرسالة",
  "Report": "إبلاغ",
  "Report message": "الإبلاغ عن رسالة",
  "Why are you reporting this?": "ليه بتبلّغ عن الرسالة دي؟",
  "Send report": "ابعت البلاغ",
  "Report sent to creator": "تم إرسال البلاغ للمنشئ",
  "Message updated!": "تم تعديل الرسالة!",
  "You can only edit messages within 2 minutes": "ينفع تعدّل الرسالة خلال دقيقتين بس",
  "Chat reports": "بلاغات الدردشة",
  "Message edit history": "سجل تعديلات الرسائل",
  "No reports yet.": "مفيش بلاغات لسه.",
  "No message edits yet.": "مفيش تعديلات لسه.",
  "Reported": "المُبلَّغ عنه",
  "By": "بواسطة",
  "Resolve": "تم الحل",
  "Resolved": "تم الحل",
  "Open": "مفتوح",
  "New chat report!": "بلاغ جديد في الدردشة!",
  "Previous text": "النص القديم",
  "Visibility": "مين يشوفها؟",
  "Public (show on FYP)": "عام (تظهر في الإنجازات)",
  "Public (everyone can see)": "عام (الكل يشوفها)",
  "Private (leaders only)": "خاص (للقادة فقط)",
  "Asked for Public": "طلب عرضها للكل",
  "Asked for Private": "طلب تكون خاصة",
  "Private deed": "خاص",
  "Delete account": "حذف الحساب",
  "Are you sure you want to delete this account?": "متأكد إنك عايز تحذف الحساب ده؟ كل بياناته هتتمسح.",
  "Account deleted": "تم حذف الحساب",
  "Could not delete account": "مقدرناش نحذف الحساب"
});
const ICON = { Wall: '🔥', Today: '📬', 'My tasks': '🎄', Gifts: '🎁', Suggest: '💡', Ranking: '🏆', Approve: '✅', Tasks: '📋', People: '👥', Rewards: '⭐', Profile: '⚙️', Chat: '💬', Activities: '🎯' };


Object.assign(AR, { "Turn on notifications": "فعّل الإشعارات", "Notifications are on": "الإشعارات شغالة", "Notifications are not supported here. On iPhone, first add the app to the Home Screen.": "الإشعارات مش متاحة هنا. على الآيفون ضيف التطبيق للشاشة الرئيسية الأول.", "Notifications were not allowed": "الإشعارات مش مسموحة", "No connection. Try again.": "مفيش اتصال. حاول تاني.", "Not allowed": "مش مسموح", "Use a name, a username of 3-20 English letters or digits, and a password of 6+ characters": "اكتب الاسم، واسم مستخدم من 3 لـ 20 حرف أو رقم إنجليزي، وكلمة مرور 6 حروف على الأقل", "One moment...": "لحظة..." });
let installEvt = null;
const isInstalled = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const chatSeenKey = () => S.me ? 'nvChatSeen_' + S.me : '';
const getChatSeen = () => { try { return Number(localStorage.getItem(chatSeenKey()) || 0) } catch (e) { return 0 } };
const markChatSeen = () => { if (!S.me) return; const latest = (S.messages || []).reduce((m, x) => Math.max(m, x.at || 0), Date.now()); try { localStorage.setItem(chatSeenKey(), String(latest)) } catch (e) { } };
const santaSeenKey = () => S.me ? 'nvSantaSeen_' + S.me : '';
const getSantaSeen = () => { try { return localStorage.getItem(santaSeenKey()) || '' } catch (e) { return '' } };
const markSantaSeen = targetId => { if (!S.me || !targetId) return; try { localStorage.setItem(santaSeenKey(), targetId) } catch (e) { } };
function burstSantaConfetti() {
  const layer = document.querySelector('.santa-confetti-layer');
  if (!layer) return;
  layer.innerHTML = '';
  const colors = ['#f2c45a', '#e5484d', '#4cc38a', '#fcf8ef', '#ff9b54'];
  for (let i = 0; i < 36; i++) {
    const el = document.createElement('i');
    el.className = 'santa-confetti';
    const size = 6 + Math.random() * 6;
    el.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size * 0.65}px;background:${colors[i % colors.length]};animation-duration:${1.6 + Math.random() * 1.4}s;animation-delay:${Math.random() * 0.25}s`;
    layer.append(el);
  }
}
const setBadge = count => {
  document.title = count > 0 ? `(${count}) Noelverse` : 'Noelverse';
  try {
    if ('setAppBadge' in navigator) {
      if (count > 0) navigator.setAppBadge(count).catch(() => { });
      else if ('clearAppBadge' in navigator) navigator.clearAppBadge().catch(() => { });
    }
  } catch (e) { }
};
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; render(); });
window.addEventListener('appinstalled', () => { installEvt = null; toast('App installed!'); render(); });
let tt; function toast(m) { const e = $('toast'); e.textContent = t(m); e.style.display = 'block'; clearTimeout(tt); tt = setTimeout(() => e.style.display = 'none', 3200) }
const left = ms => { const s = Math.max(0, Math.floor((ms - Date.now()) / 1000)); return `${Math.floor(s / 3600)}${t('h')} ${Math.floor(s / 60) % 60}${t('m')} ${s % 60}${t('s')}` };
function render() {
  // A refresh rebuilds the page; keep the live game so a run is not reset mid-way.
  const liveGame = document.querySelector('#app .runner-wrap');
  const u = me(), A = $('app'), ar = S.lang === 'ar';
  document.documentElement.lang = ar ? 'ar' : 'en'; document.documentElement.dir = ar ? 'rtl' : 'ltr';
  const installBtn = isInstalled() ? '' : `<button class="alt" data-a="install">📲 ${tx('Install app')}</button>`;
  const updateBar = updateReady ? `<div class="update-bar" role="alert"><span>🔄 ${tx('New update available!')}</span><button data-a="updateApp">${tx('Update now')}</button></div>` : '';
  const qLen = getQueue().length;
  const offlineBar = (!navigator.onLine || qLen > 0) ? `<div class="offline-bar" role="status"><span>📡 ${!navigator.onLine ? tx("You're offline") : tx('Sync now')}${qLen ? ` · ${qLen} ${tx('pending to sync')}` : ''}</span>${navigator.onLine && qLen ? `<button data-a="syncQueue">${tx('Sync now')}</button>` : ''}</div>` : '';
  const bellItems = u ? buildBellItems(u) : [];
  const bellBtn = u ? `<button class="ghost bell-btn" data-a="toggleBell" aria-label="${tx('Notifications')}">🔔${bellItems.length ? `<em>${bellItems.length}</em>` : ''}</button>` : '';
  const top = `${updateBar}${offlineBar}<div class="bar"><h1>🎄 ${tx('Noelverse')}</h1><div class="bar-actions">${bellBtn}${installBtn}<button class="gold" data-a="lang">${ar ? 'English' : 'العربية'}</button>${u ? `<button class="ghost" data-a="logout">${tx('Log out')}</button>` : ''}</div></div>`;
  if (!u) {
    setBadge(0);
    A.innerHTML = top + `<div class="card login"><div class="big">🎅🎄🦌</div><h2 style="color:var(--berry);justify-content:center">${tx('Join the adventure')}</h2><div class="muted">${tx("Scouts' Christmas adventure")}</div>
  <input id="lu" placeholder="${tx('Username')}" aria-label="${tx('Username')}" autocomplete="username" dir="ltr"><input id="lp" type="password" placeholder="${tx('Password')}" aria-label="${tx('Password')}" autocomplete="current-password" dir="ltr">
  <button class="main" data-a="login">${tx('Enter')} 🎁</button>
  <p class="muted">${tx('You stay logged in until you log out.')}</p></div>`; return
  }
  const tabs = u.role === 'user' ? ['Today', 'Activities', 'Wall', 'Chat', 'My tasks', 'Gifts', 'Suggest', 'Ranking'] : u.role === 'admin' ? ['Today', 'Activities', 'My tasks', 'Wall', 'Chat', 'Gifts', 'Ranking', 'Approve', 'Tasks', 'Rewards'] : ['Today', 'Activities', 'My tasks', 'Wall', 'Chat', 'Gifts', 'Ranking', 'Approve', 'Tasks', 'Rewards', 'People'];
  const mainTabs = ['Today', 'Activities', 'Wall', 'Chat', 'My tasks'];
  const sideTabs = tabs.filter(k => !mainTabs.includes(k));
  if (!tabs.includes(tab) && tab !== 'Profile') tab = tabs[0];
  if (tab === 'Chat') markChatSeen();
  const lastChatSeen = getChatSeen();
  const n = {
    Today: S.runs.filter(r => r.uid === u.id && r.status === 'offered').length,
    Chat: (S.messages || []).filter(m => m.from !== u.id && (m.at || 0) > lastChatSeen).length,
    Approve: S.tasks.filter(k => !k.ok).length + S.runs.filter(r => r.status === 'submitted').length + (S.goodDeeds || []).filter(g => g.status === 'pending').length,
    Gifts: S.gifts.filter(g => (g.courier === u.id && g.status === 'courier') || (g.to === u.id && g.status === 'delivered')).length,
    Activities: (S.riddles || []).filter(r => (r.to === u.id && r.status === 'open') || (r.from === u.id && r.status === 'answered')).length
  };
  const sideBadge = sideTabs.reduce((s, k) => s + (n[k] || 0), 0);
  const totalBadge = (n.Today || 0) + (n.Chat || 0) + (n.Activities || 0) + (n.Gifts || 0) + (u.role !== 'user' ? (n.Approve || 0) : 0);
  setBadge(totalBadge);
  const moreActive = sideTabs.includes(tab) || tab === 'Profile';
  const tabLabel = k => k === 'Wall' ? tx('FYP') : tx(k);
  const mySanta = S.santa && S.santa[u.id];
  if (mySanta && santaStage === null && getSantaSeen() !== mySanta) {
    santaStage = 'wrapped';
  }
  let santaModal = '';
  if (mySanta && santaStage) {
    const target = user(mySanta);
    const inner = santaStage === 'wrapped'
      ? `<div class="santa-card"><div class="santa-tag">${tx('SECRET MISSION')}</div><div><div class="santa-gift" data-a="unwrapSanta">🎁</div></div><h2>${tx('You have a Secret Santa task!')}</h2><p class="santa-sub">${tx('Tap the gift box to reveal who you are surprising this Christmas.')}</p><button class="gold santa-btn santa-shine" data-a="unwrapSanta">${tx('Unwrap my mission')} 🎁</button></div>`
      : `<div class="santa-card"><div class="santa-stars"><span>✨</span><span>🎅</span><span>✨</span></div><div class="santa-tag soft">${tx('Your Secret Santa mission')}</div><div class="santa-sub" style="margin-bottom:4px;font-weight:700">${tx('Prepare a surprise for')}</div><div class="santa-name-box santa-shine"><span class="santa-target-av">${avHtml(target)}</span><div style="text-align:start"><div class="santa-target-name">${tx(target.name)}</div><div class="santa-target-role">جوال</div></div></div><p class="santa-sub">${tx('Prepare a Christmas surprise for them and keep it a secret until the big reveal!')}</p><div class="santa-warn">🤫 ${tx('Shhh! Tell nobody!')}</div><button class="alt santa-btn" data-a="closeSanta">${tx('Got it! Keep it secret')} ✨</button></div>`;
    santaModal = `<div class="santa-bg" role="dialog" aria-label="${tx('Your Secret Santa mission')}"><div class="santa-confetti-layer"></div>${inner}</div>`;
  }
  const bellPanel = bellOpen ? `<div class="drawer-bg" data-a="closeBell"></div><aside class="bell-panel" role="dialog" aria-label="${tx('Notifications')}"><div class="drawer-head"><h3>🔔 ${tx('Notifications')}</h3><button class="ghost small" data-a="closeBell" aria-label="${tx('Close')}">✖</button></div><div class="bell-list">${bellItems.map(it => `<button class="bell-item" data-a="goBell" data-v="${it.tab}" data-sub="${it.subtab || ''}" data-target="${it.target || ''}"><span>${it.icon}</span><div><b>${esc(it.title)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div></button>`).join('') || `<div class="muted" style="text-align:center;padding:18px 0">${tx('No new notifications')}</div>`}</div></aside>` : '';
  const myStreak = calcStreak(u.id).cur;
  const streakChip = myStreak > 0 ? `<span class="streak-chip">🔥 ${myStreak} ${tx('day streak')}</span>` : '';
  const drawer = menuOpen ? `<div class="drawer-bg" data-a="closeMenu"></div><aside class="drawer" role="dialog" aria-label="${tx('More')}"><div class="drawer-head"><h3>🎄 ${tx('Noelverse')}</h3><button class="ghost small" data-a="closeMenu" aria-label="${tx('Close')}">✖</button></div><div class="drawer-list">${sideTabs.map(k => `<button class="drawer-item ${k === tab ? 'on' : ''}" data-a="tab" data-v="${k}"><span>${ICON[k]}</span><b>${tabLabel(k)}</b>${n[k] ? `<em>${n[k]}</em>` : ''}</button>`).join('')}<div class="drawer-sep"></div><button class="drawer-item ${tab === 'Profile' ? 'on' : ''}" data-a="tab" data-v="Profile"><span>${ICON.Profile}</span><b>${tx('Profile')}</b></button></div></aside>` : '';
  A.innerHTML = top + `<div class="hero"><div class="avatar">${avHtml(u, { user: '🧒', admin: '🧑‍🏫', creator: '🎅' }[u.role])}</div><div class="who"><h3>${tx(u.name)}</h3><div class="hero-meta"><span class="role-chip">${tx(u.role)}</span>${streakChip}<button class="ghost small hero-btn" data-a="tab" data-v="Profile">⚙️ ${tx('Profile')}</button></div></div><div class="wallet"><bdi>${au(u.bal)}</bdi><small>${tx('Aurels')} · AUR</small></div></div>
 <div class="grid">${view(u)}</div>
 <nav>${mainTabs.map(k => `<button class="${k === tab ? 'on' : ''}" data-a="tab" data-v="${k}"><span>${ICON[k]}</span>${tabLabel(k)}${n[k] ? `<em>${n[k]}</em>` : ''}</button>`).join('')}<button class="${moreActive || menuOpen ? 'on' : ''}" data-a="toggleMenu" aria-expanded="${menuOpen}"><span>☰</span>${tx('More')}${sideBadge ? `<em>${sideBadge}</em>` : ''}</button></nav>${drawer}${bellPanel}${santaModal}`;
  fill();
  const cl = document.querySelector('.chat-list'); if (cl) cl.scrollTop = cl.scrollHeight;
  const gcv = $('nvRunnerCanvas');
  if (gcv && liveGame && liveGame.dataset.lang === S.lang && window.NoelGame?.isMounted(liveGame.querySelector('canvas'))) {
    gcv.closest('.runner-wrap').replaceWith(liveGame);
  } else if (gcv && window.NoelGame) {
    window.NoelGame.mount(gcv, {
      onStart() {
        const ov = $('nvGameOv'), hd = $('nvGameHud');
        if (ov) { ov.classList.add('hide'); ov.classList.remove('over-in'); }
        if (hd) hd.classList.remove('hide');
      },
      onHud(d, c, m) {
        const ds = $('nvGameDist'), cn = $('nvGameCoins'), mg = $('nvGameMag');
        if (ds) ds.textContent = d;
        if (cn) cn.textContent = c;
        if (mg) {
          if (m > 0) { mg.classList.remove('hide'); mg.textContent = '🧲 ' + m + 's'; }
          else mg.classList.add('hide');
        }
      },
      async onOver(finalDist, coins) {
        const ov = $('nvGameOv'), hd = $('nvGameHud'), st = $('nvGameStats');
        const tt = $('nvGameTitle'), fd = $('nvFinDist'), fc = $('nvFinCoins'), bt = $('nvGameBtn');
        if (hd) hd.classList.add('hide');
        if (ov) { ov.classList.remove('hide'); ov.classList.add('over-in'); }
        if (st) st.classList.remove('hide');
        const myBest = Number(me()?.gameBest || 0);
        const isNew = finalDist > myBest;
        if (tt) tt.textContent = isNew ? `🎉 ${t('New Best!')}` : `${t('Game Over')} ❄️`;
        if (fd) fd.textContent = finalDist + ' m';
        if (fc) fc.textContent = coins + ' ✧';
        if (bt) bt.textContent = `${t('Play Again')} 🎁`;
        if (isNew) {
          await rpc('save_game_score', { p_score: finalDist });
          await refresh();
        }
      }
    });
  } else if (window.NoelGame) {
    window.NoelGame.unmount();
  }
}

const avHtml = (u, fallback) => u && u.avatar ? `<img class="avatar-img" alt="${esc(u.name || '')}" data-media="${u.avatar}">` : (fallback ?? esc((u?.name || '?').slice(0, 1).toUpperCase()));

function calcStreak(uid) {
  const days = [...new Set(S.runs.filter(r => r.uid === uid && r.status === 'done' && r.day).map(r => String(r.day)))].sort();
  if (!days.length) return { cur: 0, best: 0 };
  const toNum = d => Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000);
  const nums = days.map(toNum);
  let best = 1, run = 1;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === nums[i - 1] + 1) { run++; best = Math.max(best, run); }
    else if (nums[i] !== nums[i - 1]) run = 1;
  }
  const todayStr = S.today || new Date().toISOString().slice(0, 10);
  const tNum = toNum(todayStr);
  const last = nums[nums.length - 1];
  let cur = 0;
  if (last === tNum || last === tNum - 1) {
    cur = 1;
    for (let i = nums.length - 2; i >= 0; i--) {
      if (nums[i] === nums[i + 1] - 1) cur++;
      else break;
    }
  }
  return { cur, best };
}

function userBadges(uid) {
  const out = [];
  const doneRuns = S.runs.filter(r => r.uid === uid && r.status === 'done').length;
  const st = calcStreak(uid);
  const deeds = (S.goodDeeds || []).filter(g => g.uid === uid && g.status === 'approved').length;
  const rWon = (S.riddles || []).filter(r => r.winner === uid && r.status === 'won').length;
  const delivered = S.gifts.filter(g => g.courier === uid && g.status === 'received').length;
  const checks = (S.checkins || []).filter(c => c.uid === uid && c.status === 'done').length;
  if (st.best >= 3) out.push({ icon: '🔥', key: 'Streak Star' });
  if (doneRuns >= 5) out.push({ icon: '⭐', key: 'Task Champion' });
  if (deeds >= 1) out.push({ icon: '❤️', key: 'Kindness Elf' });
  if (rWon >= 1) out.push({ icon: '🧩', key: 'Riddle Master' });
  if (delivered >= 1) out.push({ icon: '🛷', key: 'Top Courier' });
  if (checks >= 1) out.push({ icon: '🤝', key: 'Check-in Hero' });
  return out;
}

function treeProgress() {
  const doneTasks = S.runs.filter(r => r.status === 'done').length;
  const deeds = (S.goodDeeds || []).filter(g => g.status === 'approved').length;
  const count = doneTasks + deeds;
  const goal = Math.max(5, Number(S.treeGoal) || 50);
  const pct = Math.min(100, Math.round((count / goal) * 100));
  return { count, goal, pct };
}

function treeCard(compact = false) {
  const { count, goal, pct } = treeProgress();
  if (compact) {
    return `<div class="card tree-compact wide" data-a="tab" data-v="Wall"><div class="row"><b>🎄 ${tx('Troop Christmas Tree')}</b><span class="pill">${count} / ${goal}</span></div><div class="tree-bar"><i style="width:${pct}%"></i></div><div class="muted">${pct >= 100 ? '🎉 ' + tx('Goal reached! Merry Christmas!') : `${pct}% · ${tx('ornaments hung')}`}</div></div>`;
  }
  const spots = [[120,56],[100,82],[140,82],[84,108],[120,104],[156,108],[70,134],[102,130],[138,130],[170,134],[60,162],[92,158],[120,160],[148,158],[180,162],[82,184],[120,186],[158,184]];
  const cols = ['#e5484d','#f2c45a','#5eb1ef','#ff9b54','#f5f0e1'];
  const lit = Math.min(spots.length, Math.ceil((pct / 100) * spots.length));
  const orn = spots.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i < lit ? 5.5 : 3.5}" fill="${i < lit ? cols[i % cols.length] : 'rgba(255,255,255,0.18)'}" />`).join('');
  return `<div class="card tree-card"><div class="tree-svg-wrap"><svg viewBox="0 0 240 218" class="tree-svg">
    <rect x="106" y="186" width="28" height="24" rx="4" fill="#6b3e26"/>
    <polygon points="120,24 72,96 168,96" fill="#1e7a52"/>
    <polygon points="120,62 56,140 184,140" fill="#196946"/>
    <polygon points="120,102 42,188 198,188" fill="#14583a"/>
    <polygon points="120,8 125,20 138,20 128,28 132,40 120,33 108,40 112,28 102,20 115,20" fill="${pct >= 100 ? '#ffe066' : '#f2c45a'}"/>
    ${orn}
  </svg></div><div class="tree-info"><h3>🎄 ${tx('Troop Christmas Tree')}</h3><div class="tree-count">${count} / ${goal} <small>${tx('ornaments hung')}</small></div><div class="tree-bar"><i style="width:${pct}%"></i></div>${pct >= 100 ? `<div class="tree-done">🎉 ${tx('Goal reached! Merry Christmas!')}</div>` : ''}</div></div>`;
}

function buildBellItems(u) {
  const items = [];
  if (S.announcement) items.push({ icon: '📢', title: t('Announcement'), sub: S.announcement, tab: 'Today', target: 'nv-ann' });
  const off = S.runs.filter(r => r.uid === u.id && r.status === 'offered');
  off.forEach(r => items.push({ icon: '📬', title: t(r.title), sub: t('New task waiting for your answer'), tab: 'Today', target: `run-${r.id}` }));
  (S.riddles || []).filter(r => r.to === u.id && r.status === 'open').forEach(r => items.push({ icon: '🧩', title: t('Riddle waiting for you'), sub: `${t(user(r.from).name)} · ${au(r.pts)}`, tab: 'Activities', subtab: 'riddle', target: `riddle-${r.id}` }));
  (S.riddles || []).filter(r => r.from === u.id && r.status === 'answered').forEach(r => items.push({ icon: '🧩', title: t('Waiting for sender to judge'), sub: `${t(user(r.to).name)} · ${au(r.pts)}`, tab: 'Activities', subtab: 'riddle', target: `riddle-${r.id}` }));
  S.gifts.filter(g => (g.courier === u.id && g.status === 'courier') || (g.to === u.id && g.status === 'delivered')).forEach(g => items.push({ icon: '🎁', title: t('Secret gift waiting'), sub: g.what, tab: 'Gifts', target: `gift-${g.id}` }));
  const lastChatSeen = getChatSeen();
  const unread = (S.messages || []).filter(m => m.from !== u.id && (m.at || 0) > lastChatSeen).length;
  if (unread > 0) items.push({ icon: '💬', title: `${unread} · ${t('Chat')}`, sub: t('Write a message...'), tab: 'Chat' });
  if (u.role !== 'user') {
    const pend = S.tasks.filter(k => !k.ok).length + S.runs.filter(r => r.status === 'submitted').length + (S.goodDeeds || []).filter(g => g.status === 'pending').length;
    if (pend > 0) items.push({ icon: '✅', title: `${pend} · ${t('Approve')}`, sub: t('Proof to check'), tab: 'Approve' });
  }
  return items.slice(0, 12);
}

function pushEvent(payload) {
  sb.auth.getSession().then(({ data: { session } }) => {
    const opts = { body: { action: 'notify', ...payload } };
    if (session?.access_token) opts.headers = { Authorization: 'Bearer ' + session.access_token };
    sb.functions.invoke('send-chat-push', opts).catch(() => { });
  });
}

const card = (h, c = '', id = '') => `<div${id ? ` id="${id}"` : ''} class="card ${c}">${h}</div>`;
const opts = (l, v) => l.map(x => `<option value="${x.id}" ${x.id === v ? 'selected' : ''}>${x.label ? esc(x.label) : tx(x.name)}</option>`).join('');
const timePct = r => { const total = Math.max(1, (r.hours || 24) * 3600000); return Math.max(0, Math.min(100, Math.round(((r.due - Date.now()) / total) * 100))) };
function runCard(r) {
  const st = { offered: ['📬', 'Waiting for your answer'], active: ['⏳', 'In progress'], submitted: ['👀', 'Waiting for approval'], done: ['✅', 'Completed'], declined: ['✖️', 'Declined'], expired: ['⌛', 'Time ran out'] }[r.status];
  const fromBadge = r.source === 'direct' && r.from ? `<div class="muted" style="margin-top:4px">🎯 ${tx('Direct task')} · ${tx('From')} <b>${tx(user(r.from).name)}</b></div>` : '';
  let h = `<div class="row"><h3>${tx(r.title)}</h3>${badge(r.rid)}</div>${fromBadge}<p>${tx(r.desc)}</p><div class="status-pill ${r.status}">${st[0]} ${tx(st[1])} · ${tx('time limit')} ${r.hours}${tx('h')}</div>`;
  if (r.status === 'offered') h += `<div><button class="alt" data-a="accept" data-v="${r.id}">${tx('Accept')}</button><button class="ghost" data-a="decline" data-v="${r.id}">${tx('Decline')}</button></div>`;
  if (r.status === 'active') h += `<div class="time-box"><div class="time"><span>⏱ <span data-due="${r.due}">${left(r.due)}</span></span><span>${tx('left')}</span></div><div class="time-bar"><i data-bar="${r.due}" data-hours="${r.hours || 24}" style="width:${timePct(r)}%"></i></div></div>${r.back ? `<p><b>${tx('Sent back: please try again.')}</b></p>` : ''}
  <label>${tx('Photos or videos (up to 3)')} <input type="file" accept="image/*,video/*" multiple id="f${r.id}"></label><textarea id="n${r.id}" placeholder="${tx('Or write what you did')}"></textarea><label>${tx('Visibility')}<select id="vis${r.id}"><option value="public">🌍 ${tx('Public (show on FYP)')}</option><option value="private">🔒 ${tx('Private (leaders only)')}</option></select></label><button class="alt" data-a="submit" data-v="${r.id}">${tx('Send proof')}</button>`;
  return card(h, '', `run-${r.id}`);
}
const nm = id => `<b>${tx(user(id).name)}</b>`;
const rewardGuide = () => `<div class="reward-guide">${S.rewards.map(r => `<span class="ornament-chip"><b>${r.icon}</b>${tx(r.name)} · ${au(r.pts)}</span>`).join('')}</div>`;
function postCard(r, u) {
  const author = user(r.uid), init = esc((author.name || '?').slice(0, 1).toUpperCase());
  const reacts = (S.reactions || []).filter(x => x.run === r.id);
  const cmts = (S.comments || []).filter(c => c.run === r.id);
  const isOpen = openComments.has(r.id);
  const canDel = c => c.uid === u.id || u.role !== 'user';
  const dt = r.doneAt ? new Date(r.doneAt).toLocaleDateString(S.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long' }) : '';
  const rBtns = EMOJIS.map(em => {
    const cnt = reacts.filter(x => x.emoji === em).length;
    const mineOn = reacts.some(x => x.emoji === em && x.uid === u.id);
    return `<button class="react-btn ${mineOn ? 'on' : ''}" data-a="react" data-v="${r.id}" data-e="${em}" aria-label="${em}">${em}${cnt ? `<span>${cnt}</span>` : ''}</button>`;
  }).join('');
  const cHtml = isOpen ? `<div class="comments-box">
  ${cmts.map(c => `<div class="comment-item"><div><b>${tx(user(c.uid).name)}</b>${esc(c.body)}</div>${canDel(c) ? `<button class="comment-del" data-a="delCmt" data-v="${c.id}" aria-label="${tx('Delete')}">✖</button>` : ''}</div>`).join('') || `<div class="muted" style="margin-bottom:6px">${tx('No comments yet. Be the first!')}</div>`}
  <div class="comment-form"><input id="c${r.id}" maxlength="300" placeholder="${tx('Write a comment...')}" data-cmt-run="${r.id}"><button class="alt" data-a="addCmt" data-v="${r.id}">${tx('Post')}</button></div>
 </div>`: '';
  return `<article class="post">
  <div class="post-top"><div class="post-avatar">${avHtml(author, init)}</div><div class="post-meta"><strong>${tx(author.name)}</strong><span>${dt || '✅ ' + tx('Completed')}</span></div>${badge(r.rid)}</div>
  <div class="post-body"><h3 class="post-title">✅ ${tx(r.title)}</h3>
   ${r.share ? `${r.note ? `<p class="post-note">${esc(r.note)}</p>` : ''}${r.media && r.media.length ? `<div class="post-media">${media(r.media)}</div>` : ''}` : `<div class="post-private">🔒 ${tx('Proof kept private by a leader')}</div>`}
  </div>
  <div class="post-actions"><div class="react-row">${rBtns}<button class="comment-toggle" data-a="togCmt" data-v="${r.id}">💬 ${cmts.length || ''} ${tx('Comments')}</button></div>${cHtml}</div>
 </article>`;
}

function deedPostCard(g, u) {
  const author = user(g.uid), init = esc((author.name || '?').slice(0, 1).toUpperCase());
  const reacts = (S.deedReactions || []).filter(x => x.deed === g.id);
  const cmts = (S.deedComments || []).filter(c => c.deed === g.id);
  const isOpen = openComments.has('d-' + g.id);
  const canDel = c => c.uid === u.id || u.role !== 'user';
  const dt = g.at ? new Date(g.at).toLocaleDateString(S.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long' }) : '';
  const privTag = g.isPublic === false ? `<div class="status-pill" style="margin-bottom:6px">🔒 ${tx('Private deed')}</div>` : '';
  const rBtns = EMOJIS.map(em => {
    const cnt = reacts.filter(x => x.emoji === em).length;
    const mineOn = reacts.some(x => x.emoji === em && x.uid === u.id);
    return `<button class="react-btn ${mineOn ? 'on' : ''}" data-a="deedReact" data-v="${g.id}" data-e="${em}" aria-label="${em}">${em}${cnt ? `<span>${cnt}</span>` : ''}</button>`;
  }).join('');
  const cHtml = isOpen ? `<div class="comments-box">
  ${cmts.map(c => `<div class="comment-item"><div><b>${tx(user(c.uid).name)}</b>${esc(c.body)}</div>${canDel(c) ? `<button class="comment-del" data-a="delDeedCmt" data-v="${c.id}" aria-label="${tx('Delete')}">✖</button>` : ''}</div>`).join('') || `<div class="muted" style="margin-bottom:6px">${tx('No comments yet. Be the first!')}</div>`}
  <div class="comment-form"><input id="dc${g.id}" maxlength="300" placeholder="${tx('Write a comment...')}" data-cmt-deed="${g.id}"><button class="alt" data-a="addDeedCmt" data-v="${g.id}">${tx('Post')}</button></div>
 </div>`: '';
  return `<article class="post">
  <div class="post-top"><div class="post-avatar">${avHtml(author, init)}</div><div class="post-meta"><strong>${tx(author.name)}</strong><span>${dt || '❤️ ' + tx('Good deeds')}</span></div><span class="pill">❤️ ${au(g.pts)}</span></div>
  <div class="post-body"><h3 class="post-title">❤️ ${tx('Good deeds')}</h3>${privTag}<p class="post-note">${esc(g.story)}</p>${g.media && g.media.length ? `<div class="post-media">${media(g.media)}</div>` : ''}</div>
  <div class="post-actions"><div class="react-row">${rBtns}<button class="comment-toggle" data-a="togDeedCmt" data-v="${g.id}">💬 ${cmts.length || ''} ${tx('Comments')}</button></div>${cHtml}</div>
 </article>`;
}

function view(u) {
  const mine = S.runs.filter(r => r.uid === u.id), H = (k) => `<h3>${tx(k)}</h3>`, sec = k => `<h2>${tx(k)}</h2>`, empty = k => card(tx(k), 'wide');
  if (tab === 'Today') {
    const annBanner = S.announcement ? `<div id="nv-ann" class="announce-bar wide"><span>📢</span><div><b>${tx('Announcement')}</b><p>${esc(S.announcement)}</p></div></div>` : '';
    const l = mine.filter(r => ['offered', 'active'].includes(r.status) || r.day === today()).reverse(), s = S.santa[u.id];
    return annBanner + treeCard(true) + (l.map(runCard).join('') || empty('No new task today. Come back tomorrow!')) + (s ? card(`<h3>🤫 ${tx('Your Secret Santa mission')}</h3>${tx('Prepare a surprise for')} ${nm(s)}. ${tx('Tell nobody!')}<br><button class="gold small" data-a="openSanta">🎁 ${tx('View Secret Santa card')}</button>`, 'red') : '') + `<div class="wide"><button class="gold" data-a="notify">🔔 ${tx('Turn on notifications')}</button></div>`;
  }
  if (tab === 'My tasks') {
    const done = mine.filter(r => r.status === 'done');
    return card(`${H('My collection')}<div class="shelf">${done.map(r => { const rw = rew(r.rid); return `<span class="ornament-chip"><b>${rw.icon}</b>${au(rw.pts)}</span>` }).join('') || `<span class="muted">${tx('Finish a task to hang your first ornament.')}</span>`}</div>`, 'wide gold-top') + mine.slice().reverse().map(runCard).join('');
  }
  if (tab === 'Wall') {
    const done = S.runs.filter(r => r.status === 'done' && (u.role !== 'user' || wall === 'all' || r.uid === u.id)).map(r => ({ kind: 'run', at: r.doneAt || 0, item: r }));
    const deeds = (S.goodDeeds || []).filter(g => g.status === 'approved' && (u.role !== 'user' || wall === 'all' || g.uid === u.id) && (g.isPublic !== false || g.uid === u.id || u.role !== 'user')).map(g => ({ kind: 'deed', at: g.at || 0, item: g }));
    const feed = [...done, ...deeds].sort((a, b) => b.at - a.at);
    const filter = u.role === 'user' ? `<div class="feed-filters">${[['all', 'Everyone'], ['mine', 'Mine']].map(([v, k]) => `<button class="${wall === v ? 'gold' : 'ghost'}" data-a="wall" data-v="${v}">${tx(k)}</button>`).join('')}</div>` : '';
    return `<div class="feed-wrap">${treeCard(false)}<div class="feed-head"><h2 style="margin:0">🔥 ${tx('FYP')}</h2>${filter}</div>${feed.map(x => x.kind === 'run' ? postCard(x.item, u) : deedPostCard(x.item, u)).join('') || card(tx('No completed tasks yet.'))}</div>`;
  }
  if (tab === 'Suggest') return card(`${H('Suggest a task')}<p class="muted">${tx('A leader or the creator must approve it first.')}</p>${taskForm(false)}`) + S.tasks.filter(k => k.by === u.id).map(k => card(`<b>${tx(k.title)}</b>${k.forUser ? ` · <span class="muted">${tx('For scout')}: <b>${tx(user(k.forUser).name)}</b></span>` : ''}<div class="muted">${k.ok ? '✅ ' + tx('Approved') : '⏳ ' + tx('Waiting for approval')}</div>`)).join('');
  if (tab === 'Gifts') {
    let h = '';
    const others = players().filter(p => p.id !== u.id);
    h += card(`<h3>🎁 ${tx('Send a secret gift')}</h3><p class="muted">${tx('Another scout delivers it. Only the creator can see who sent it.')}</p>
   <label>${tx('To')}<select id="gto">${opts(others)}</select></label><label>${tx('Delivered by')}<select id="gc"><option value="">${tx('Surprise me (random)')}</option>${opts(others)}</select></label>
   <input id="gw" maxlength="100" placeholder="${tx('Gift or message (e.g. a chocolate and a kind note)')}"><input id="ga" type="number" min="0" placeholder="${tx('Aurels to include (optional)')}"><label>${tx('Add photos or videos (optional)')}<input type="file" accept="image/*,video/*" multiple id="gf"></label><p class="muted">⚠️ ${tx('Your face or voice can reveal who you are.')}</p><button data-a="gift">${tx('Send')} 🤫</button>`);
    h += S.gifts.filter(g => g.courier === u.id && g.status === 'courier').map(g => card(`<h3>🛷 ${tx('Delivery mission')}</h3>${tx('Deliver')} <b>${esc(g.what)}</b> ${tx('to')} ${nm(g.to)}<br>${tx('You earn when they confirm:')} ${au(10)}<label>${tx('Delivery proof photo')}<input type="file" accept="image/*,video/*" id="df${g.id}"></label><button class="gold" data-a="delivered" data-v="${g.id}">${tx('I delivered it')}</button>`, 'red', `gift-${g.id}`)).join('');
    h += S.gifts.filter(g => g.to === u.id && g.status !== 'courier').map(g => card(`<h3>🎅 ${tx('From your Secret Santa')}</h3>${esc(g.what)} ${g.amt ? `<span class="pill">+${au(g.amt)}</span>` : ''}${media(g.media)}${g.deliveryMedia && g.deliveryMedia.length ? `<div class="muted" style="margin-top:8px">📸 ${tx('Delivery proof photo')}</div>${media(g.deliveryMedia)}` : ''}<div class="muted">${tx('Brought by')} ${tx(user(g.courier).name)}</div>${g.status === 'delivered' ? `<button class="alt" data-a="received" data-v="${g.id}">${tx('I got it!')}</button>` : '✅ ' + tx('Received')}`, '', `gift-${g.id}`)).join('');
    h += S.gifts.filter(g => g.from === u.id).map(g => card(`${tx('You sent')} <b>${esc(g.what)}</b> ${tx('to')} ${nm(g.to)}${g.deliveryMedia && g.deliveryMedia.length ? `<div class="muted" style="margin-top:6px">📸 ${tx('Delivery proof photo')}</div>${media(g.deliveryMedia)}` : ''}<div class="muted">${tx({ courier: 'On the sleigh', delivered: 'Delivered, waiting for confirmation', received: 'Received' }[g.status])}</div>`)).join('');
    if (u.role !== 'user') {
      h += card(`${H('Secret Santa draw')}<p class="muted">${tx('Gives every scout one other scout to surprise.')}</p><button data-a="draw">${tx('Draw names')}</button>${Object.entries(S.santa).map(([a, b]) => `<div class="line">${tx(user(a).name)} 🎁 ${tx(user(b).name)}</div>`).join('')}`) + (S.gifts.map(g => card(`${nm(g.from)} ${tx('to')} ${nm(g.to)} ${tx('via')} ${nm(g.courier)}<div>${esc(g.what)} · ${au(g.amt)}</div>${media(g.media)}${g.deliveryMedia && g.deliveryMedia.length ? `<div class="muted" style="margin-top:6px">📸 ${tx('Delivery proof photo')}</div>${media(g.deliveryMedia)}` : ''}<div class="muted">${tx({ courier: 'On the sleigh', delivered: 'Delivered, waiting for confirmation', received: 'Received' }[g.status])}</div>`)).join('') || card(tx('No gifts sent yet.')));
    }
    return h;
  }
  if (tab === 'Approve') {
    const p = S.tasks.filter(k => !k.ok), s = S.runs.filter(r => r.status === 'submitted'), gd = (S.goodDeeds || []).filter(g => g.status === 'pending');
    return sec('Suggested tasks') + (p.map(k => card(`<b>${tx(k.title)}</b> · ${tx('by')} ${tx(user(k.by).name)}${k.forUser ? ` · 🎯 ${tx('Send to')} <b>${tx(user(k.forUser).name)}</b>` : ''}<p>${tx(k.desc)}</p><label>${tx('Reward')}<select id="r${k.id}">${rewOpts(k.reward)}</select></label><label>${tx('Hours')}<input id="h${k.id}" type="number" min="1" value="${k.hours}"></label><button class="alt" data-a="okTask" data-v="${k.id}">${tx('Approve')}</button><button class="ghost" data-a="noTask" data-v="${k.id}">${tx('Reject')}</button>`)).join('') || empty('Nothing waiting.')) +
      sec('Proof to check') + (s.map(r => card(`<div class="row"><b>${tx(user(r.uid).name)}: ${tx(r.title)}</b>${badge(r.rid)}</div><div class="status-pill ${r.wantShare === false ? 'declined' : 'done'}" style="margin-bottom:6px">${r.wantShare === false ? '🔒 ' + tx('Asked for Private') : '🌍 ' + tx('Asked for Public')}</div><p>${esc(r.note)}</p>${r.img ? `<img class="proof" alt="${tx('Proof photo')}" src="${esc(r.img)}">` : ''}${media(r.media)}<br><button class="alt" data-a="okRun" data-v="${r.id}">${tx('Approve and share on wall')}</button><button class="gold" data-a="okPrivate" data-v="${r.id}">${tx('Approve, keep proof private')}</button><button class="ghost" data-a="noRun" data-v="${r.id}">${tx('Send back')}</button>`)).join('') || empty('Nothing waiting.')) +
      sec('Good deeds to check') + (gd.map(g => card(`<b>❤️ ${tx(user(g.uid).name)}</b> <span class="status-pill ${g.isPublic === false ? 'declined' : 'done'}">${g.isPublic === false ? '🔒 ' + tx('Private deed') : '🌍 ' + tx('Public (everyone can see)')}</span><p>${esc(g.story)}</p>${media(g.media)}<label>${tx('Points')}<input id="gdp${g.id}" type="number" min="0" max="500" value="10"></label><button class="alt" data-a="okDeed" data-v="${g.id}">${tx('Approve')}</button><button class="ghost" data-a="noDeed" data-v="${g.id}">${tx('Reject')}</button>`)).join('') || empty('Nothing waiting.'));
  }
  if (tab === 'Activities') {
    const subNav = `<div class="wide feed-filters">${[['checkin', '🤝 ' + tx('Check-in')], ['riddle', '🧩 ' + tx('Riddles')], ['deed', '❤️ ' + tx('Good deeds')], ['game', '🎮 ' + tx('Sleigh Dash')]].map(([v, label]) => `<button class="${actTab === v ? 'gold' : 'ghost'}" data-a="actTab" data-v="${v}">${label}</button>`).join('')}</div>`;
    if (actTab === 'game') {
      const board = S.users.slice().sort((a, b) => (b.gameBest || 0) - (a.gameBest || 0));
      const gameCard = `<div class="wide runner-wrap" data-lang="${S.lang}">
        <div class="runner-box">
          <canvas id="nvRunnerCanvas"></canvas>
          <div id="nvGameHud" class="runner-hud hide">
            <span class="runner-chip"><b id="nvGameDist">0</b> m</span>
            <span id="nvGameMag" class="runner-chip mag hide">🧲</span>
            <span class="runner-chip gold"><b id="nvGameCoins">0</b> ✧</span>
          </div>
          <div id="nvGameOv" class="runner-ov">
            <h2 id="nvGameTitle">${tx('Sleigh Dash')}</h2>
            <p>${tx('Swipe or use arrows to dodge & collect ✧')}</p>
            <div id="nvGameStats" class="runner-stats hide">
              <div><small>${tx('Distance')}</small><b id="nvFinDist">0 m</b></div>
              <div><small>${tx('Aurels')}</small><b id="nvFinCoins" style="color:var(--gold)">0 ✧</b></div>
            </div>
            <button id="nvGameBtn" class="gold" data-a="startGame">${tx('Play Now')} 🎄</button>
          </div>
        </div>
        <div class="runner-pad">
          <button class="ghost" data-g="left">⬅ ${tx('Left')}</button>
          <button class="ghost" data-g="jump">⬆ ${tx('Jump')}</button>
          <button class="ghost" data-g="slide">⬇ ${tx('Slide')}</button>
          <button class="ghost" data-g="right">${tx('Right')} ➡</button>
        </div>
      </div>`;
      const lbCard = card(`<h3>🏆 ${tx('High Scores')}</h3>${board.map((p, i) => `<div class="rank-row ${i < 3 ? 'top' + (i + 1) : ''}"><span class="rank-left"><span class="rank-pos">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="rank-avatar">${avHtml(p)}</span><b>${tx(p.name)}</b></span><b>${p.gameBest || 0} m</b></div>`).join('')}`, 'wide gold-top');
      return subNav + gameCard + lbCard;
    }
    if (actTab === 'checkin') {
      const list = S.checkins || [];
      const addForm = card(`${H('Check-in')}<p class="muted">${tx('Pick a name or add a new name to check on. Two people cannot take the same name.')}</p><input id="ciName" maxlength="60" placeholder="${tx('Person name to check on')}"><button class="alt" data-a="addClaimCI">${tx('Claim name')}</button>${u.role !== 'user' ? `<button class="gold" data-a="addOpenCI">${tx('Add to list')}</button>` : ''}`, 'gold-top');
      const items = list.map(c => {
        const isMine = c.uid === u.id, canRel = (isMine && c.status === 'claimed') || u.role !== 'user';
        let actHtml = '';
        if (c.status === 'open') actHtml = `<button class="alt small" data-a="claimCI" data-v="${c.id}">${tx('Claim')}</button>`;
        else if (c.status === 'claimed' && isMine) actHtml = `<input id="cin${c.id}" maxlength="300" placeholder="${tx('Optional note (how are they doing?)')}"><button class="alt small" data-a="doneCI" data-v="${c.id}">${tx('Mark done')}</button>`;
        if (canRel && c.status !== 'open') actHtml += `<button class="ghost small" data-a="relCI" data-v="${c.id}">${tx('Release')}</button>`;
        if (u.role !== 'user') actHtml += `<button class="ghost small" data-a="delCI" data-v="${c.id}">✖</button>`;
        const stLabel = c.status === 'open' ? `🟢 ${tx('Available')}` : c.status === 'claimed' ? `⏳ ${tx('Claimed by')} ${nm(c.uid)}` : `✅ ${tx('Done')} · ${nm(c.uid)}`;
        return card(`<div class="row"><b>${esc(c.name)}</b><span class="status-pill ${c.status === 'done' ? 'done' : c.status === 'claimed' ? 'active' : ''}">${stLabel}</span></div>${c.note ? `<p class="muted" style="margin:6px 0 0">${esc(c.note)}</p>` : ''}<div>${actHtml}</div>`);
      }).join('') || empty('No names yet. Add the first one!');
      return subNav + addForm + items;
    }
    if (actTab === 'riddle') {
      const others = S.users.filter(p => p.id !== u.id);
      const sendForm = card(`${H('Send a riddle')}<p class="muted">${tx('If they solve it, they win the points. If not, you win the points!')}</p><label>${tx('To')}<select id="rdTo">${opts(others)}</select></label><label>${tx('Write the riddle')}<textarea id="rdQ" maxlength="400" placeholder="${tx('Write the riddle')}"></textarea></label><label>${tx('Points')}<input id="rdPts" type="number" min="1" max="500" value="10"></label><button data-a="sendRiddle">${tx('Send riddle')}</button>`, 'gold-top');
      const items = (S.riddles || []).map(r => {
        const isSender = r.from === u.id, isRecip = r.to === u.id, isCreator = u.role === 'creator';
        let st = '';
        if (r.status === 'open') st = `⏳ ${tx('Waiting for answer')}`;
        else if (r.status === 'answered') st = `👀 ${tx('Waiting for sender to judge')}`;
        else if (r.status === 'won') st = `✅ ${tx('Solved! Winner:')} ${nm(r.winner)}`;
        else st = `✖️ ${tx('Not solved! Winner:')} ${nm(r.winner)}`;
        let btns = '';
        if (r.status === 'open' && isRecip) btns += `<textarea id="rda${r.id}" maxlength="400" placeholder="${tx('Your answer')}"></textarea><button class="alt" data-a="ansRiddle" data-v="${r.id}">${tx('Send answer')}</button>`;
        if (r.status === 'answered' && (isSender || isCreator)) btns += `<button class="alt" data-a="jRiddleOk" data-v="${r.id}">${tx('Right (+points to solver)')}</button><button data-a="jRiddleNo" data-v="${r.id}">${tx('Wrong (+points to sender)')}</button>`;
        if ((r.status === 'won' || r.status === 'lost') && isCreator) btns += `<div class="muted" style="margin-top:6px">🛡️ ${tx('Creator override')}</div><button class="alt small" data-a="jRiddleOk" data-v="${r.id}">${tx('Right (+points to solver)')}</button><button class="small" data-a="jRiddleNo" data-v="${r.id}">${tx('Wrong (+points to sender)')}</button>`;
        if (isCreator || (isSender && r.status === 'open')) btns += `<button class="ghost small" data-a="delRiddle" data-v="${r.id}">✖ ${tx('Delete')}</button>`;
        return card(`<div class="row"><span>${nm(r.from)} ➡️ ${nm(r.to)}</span><span class="pill">🧩 ${au(r.pts)}</span></div><p><b>${esc(r.question)}</b></p>${r.answer ? `<div class="muted" style="margin-bottom:6px">💬 ${tx('Your answer')}: <b>${esc(r.answer)}</b></div>` : ''}<div class="status-pill ${r.status === 'won' ? 'done' : r.status === 'lost' ? 'declined' : 'active'}">${st}</div><div>${btns}</div>`, '', `riddle-${r.id}`);
      }).join('') || empty('No riddles yet.');
      return subNav + sendForm + items;
    }
    const deedForm = card(`${H('Share a good deed')}<p class="muted">${tx('Share something good you did for someone on Christmas, with proof if possible.')}</p><textarea id="gdStory" maxlength="500" placeholder="${tx('What good thing did you do?')}"></textarea><label>${tx('Proof (optional photo or video)')}<input type="file" accept="image/*,video/*" multiple id="gdFile"></label><label>${tx('Visibility')}<select id="gdVis"><option value="public">🌍 ${tx('Public (everyone can see)')}</option><option value="private">🔒 ${tx('Private (leaders only)')}</option></select></label><button class="alt" data-a="addDeed">${tx('Share deed')} ❤️</button>`, 'gold-top');
    const items = (S.goodDeeds || []).map(g => {
      const badgeSt = g.status === 'approved' ? `<span class="pill">❤️ ${au(g.pts)}</span>` : g.status === 'pending' ? `<span class="status-pill submitted">⏳ ${tx('Pending')}</span>` : `<span class="status-pill declined">✖️ ${tx('Rejected')}</span>`;
      const privTag = g.isPublic === false ? `<span class="status-pill">🔒 ${tx('Private deed')}</span>` : '';
      const delBtn = u.role !== 'user' ? `<button class="ghost small" data-a="delDeed" data-v="${g.id}">✖</button>` : '';
      return card(`<div class="row"><b>${tx(user(g.uid).name)}</b><span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${privTag}${badgeSt}${delBtn}</span></div><p>${esc(g.story)}</p>${media(g.media)}`);
    }).join('') || empty('No good deeds yet.');
    return subNav + deedForm + items;
  }
  if (tab === 'Tasks') {
    const allTasks = S.tasks.filter(k => k.ok);
    const shown = taskFilter === 'daily' ? allTasks.filter(k => !k.forUser) : taskFilter === 'direct' ? allTasks.filter(k => k.forUser) : allTasks;
    const filters = `<div class="wide feed-filters" style="align-items:center"><h2 style="margin:0;margin-inline-end:auto">📋 ${tx('All tasks')} (${allTasks.length})</h2>${[['all', 'All'], ['daily', 'Daily pool'], ['direct', 'Direct']].map(([v, label]) => `<button class="${taskFilter === v ? 'gold' : 'ghost'} small" data-a="taskFilter" data-v="${v}">${tx(label)}</button>`).join('')}</div>`;
    const listHtml = shown.map(k => {
      if (editTaskId === k.id) {
        return card(`<h3>✏️ ${tx('Edit')}</h3><input id="et${k.id}" maxlength="60" value="${esc(k.title)}" placeholder="${tx('Task title')}"><textarea id="ed${k.id}" maxlength="500" placeholder="${tx('What should they do?')}">${esc(k.desc)}</textarea><label>${tx('Reward')}<select id="er${k.id}">${rewOpts(k.reward)}</select></label><label>${tx('Time limit (hours)')}<input id="eh${k.id}" type="number" min="1" max="720" value="${k.hours}"></label><div><button class="alt small" data-a="saveEditTask" data-v="${k.id}">${tx('Save changes')}</button><button class="ghost small" data-a="cancelEditTask">${tx('Cancel')}</button></div>`, 'gold-top');
      }
      const kind = k.forUser ? `🎯 ${tx('Direct')}: ${tx(user(k.forUser).name)}` : `🎲 ${tx('Daily pool')}`;
      return card(`<div class="row"><b>${tx(k.title)}</b>${badge(k.reward)}</div><p style="margin:6px 0">${tx(k.desc)}</p><div class="muted">${kind} · ⏱ ${k.hours}${tx('h')}</div><div><button class="gold small" data-a="startEditTask" data-v="${k.id}">✏️ ${tx('Edit')}</button><button class="ghost small" data-a="noTask" data-v="${k.id}">🗑️ ${tx('Remove')}</button></div>`);
    }).join('') || empty('No tasks yet.');
    return card(`${H('New task')}${taskForm(true)}<div style="margin-top:10px"><div class="muted">${tx('Ornaments guide')}</div>${rewardGuide()}</div>`, 'wide gold-top') + filters + listHtml;
  }
  if (tab === 'People') {
    const manageable = S.users.filter(p => p.role !== 'creator');
    const resetCard = manageable.length
      ? card(`${H('Reset password')}<label>${tx('Account')}<select id="rpu">${opts(manageable.map(p => ({ id: p.id, label: `${t(p.name)} (@${p.u}) · ${t(p.role)}` })))}</select></label><label>${tx('New password')}<input id="rpp" type="password" dir="ltr" autocomplete="new-password" placeholder="${tx('New password')}"></label><button class="alt" data-a="resetPass">${tx('Reset password')}</button>`)
      : card(`${H('Reset password')}<p class="muted">${tx('No accounts to reset')}</p>`);
    const ptsCard = card(`${H('Edit points')}<p class="muted">${tx('Creator only: adjust any balance to prevent cheating.')}</p><label>${tx('Account')}<select id="ebu">${opts(S.users.map(p => ({ id: p.id, label: `${t(p.name)} (@${p.u}) · ${au(p.bal)}` })))}</select></label><label>${tx('New points balance')}<input id="ebv" type="number" min="0" placeholder="0"></label><button class="gold" data-a="saveBal">${tx('Save points')}</button>`);
    const annCard = card(`${H('Broadcast announcement')}<textarea id="annIn" maxlength="300" placeholder="${tx('Write an announcement for everyone (leave empty to clear)')}">${esc(S.announcement || '')}</textarea><button class="alt" data-a="saveAnn">📢 ${tx('Post announcement')}</button>${S.announcement ? `<button class="ghost" data-a="clearAnn">${tx('Clear')}</button>` : ''}`, 'gold-top');
    const reports = S.chatReports || [];
    const reportsCard = card(`${H('Chat reports')}${reports.length ? reports.map(r => `<div class="line"><div class="row"><span>🚩 <b>${tx(user(r.reported).name)}</b> · ${tx('By')} <b>${tx(user(r.reporter).name)}</b></span><span class="status-pill ${r.status === 'resolved' ? 'done' : 'declined'}">${tx(r.status === 'resolved' ? 'Resolved' : 'Open')}</span></div><p style="margin:4px 0"><b>"${esc(r.snapshot)}"</b></p>${r.reason ? `<div class="muted">${esc(r.reason)}</div>` : ''}<div class="muted">${r.at ? new Date(r.at).toLocaleString(S.lang === 'ar' ? 'ar-EG' : 'en-GB') : ''}</div><div>${r.status === 'open' ? `<button class="alt small" data-a="resolveRep" data-v="${r.id}">${tx('Resolve')}</button>` : ''}<button class="ghost small" data-a="delRep" data-v="${r.id}">✖ ${tx('Delete')}</button></div></div>`).join('') : `<div class="muted">${tx('No reports yet.')}</div>`}`, 'wide');
    const hist = S.msgHistory || [];
    const histCard = card(`${H('Message edit history')}${hist.length ? hist.map(h => `<div class="line"><div class="row"><b>${tx(user(h.uid).name)}</b><span class="muted">${h.at ? new Date(h.at).toLocaleString(S.lang === 'ar' ? 'ar-EG' : 'en-GB') : ''}</span></div><div class="muted">${tx('Previous text')}: <b>"${esc(h.oldBody)}"</b></div></div>`).join('') : `<div class="muted">${tx('No message edits yet.')}</div>`}`, 'wide');
    return card(`${H('Add account')}<p class="muted">${tx('Username: 3-20 English letters, digits, _ or . · Password: 6+ characters')}</p><input id="pn" placeholder="${tx('Name')}"><input id="pu" placeholder="${tx('Username')}" dir="ltr" autocapitalize="none" autocomplete="off"><input id="pp" type="password" placeholder="${tx('Password')}" dir="ltr" autocomplete="new-password"><select id="pr"><option value="user">${tx('Scout')}</option><option value="admin">${tx('Admin (leader)')}</option></select><button data-a="addUser">${tx('Create')}</button>`) + resetCard + ptsCard + annCard + reportsCard + histCard + card(S.users.map(p => `<div class="row line"><span><b>${tx(p.name)}</b> <bdi>@${esc(p.u)}</bdi> · ${tx(p.role)}</span><span style="display:flex;align-items:center;gap:6px">${au(p.bal)}${p.role !== 'creator' ? `<button class="ghost small" data-a="deleteUser" data-v="${p.id}" aria-label="${tx('Delete account')}" title="${tx('Delete account')}">🗑️</button>` : ''}</span></div>`).join(''));
  }
  if (tab === 'Chat') {
    const others = S.users.filter(p => p.id !== u.id);
    if (chatMode === 'private' && (!chatTo || !others.some(p => p.id === chatTo))) chatTo = others[0]?.id || null;
    const msgs = (S.messages || []).filter(m => chatMode === 'general' ? !m.to : ((m.from === u.id && m.to === chatTo) || (m.from === chatTo && m.to === u.id)));
    const canDelMsg = m => m.from === u.id || (!m.to && u.role !== 'user');
    const modeBar = `<div class="chat-tabs"><button class="${chatMode === 'general' ? 'gold' : 'ghost'}" data-a="chatMode" data-v="general">🌍 ${tx('General')}</button><button class="${chatMode === 'private' ? 'gold' : 'ghost'}" data-a="chatMode" data-v="private">🔒 ${tx('Private')}</button></div>`;
    const peopleBar = chatMode === 'private' ? `<div class="chat-people">${others.map(p => `<button class="chat-person ${p.id === chatTo ? 'on' : ''}" data-a="chatTo" data-v="${p.id}"><span class="chat-avatar">${avHtml(p)}</span>${tx(p.name)}</button>`).join('')}</div>` : '';
    const title = chatMode === 'general' ? `🌍 ${tx('General chat')}` : (chatTo ? `🔒 ${tx(user(chatTo).name)}` : `🔒 ${tx('Pick someone to chat with')}`);
    const listHtml = msgs.map(m => {
      const sender = user(m.from), isMine = m.from === u.id;
      const tm = m.at ? new Date(m.at).toLocaleTimeString(S.lang === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
      const canEdit = isMine && m.at && (Date.now() - m.at) < 120000;
      const editBtn = canEdit ? ` <button class="msg-del" data-a="startEditMsg" data-v="${m.id}" aria-label="${tx('Edit message')}" title="${tx('Edit message')}">✏️</button>` : '';
      const repBtn = !isMine ? ` <button class="msg-del" data-a="startRepMsg" data-v="${m.id}" aria-label="${tx('Report')}" title="${tx('Report')}">🚩</button>` : '';
      const delBtn = canDelMsg(m) ? ` <button class="msg-del" data-a="delMsg" data-v="${m.id}" aria-label="${tx('Delete')}">✖</button>` : '';
      const editedTag = m.editedAt ? ` <small style="opacity:.7">(${tx('edited')})</small>` : '';
      let bodyHtml = `<div class="msg-body">${esc(m.body)}${editedTag}</div>`;
      if (editMsgId === m.id) {
        bodyHtml = `<div style="margin-top:4px"><input id="em${m.id}" maxlength="500" value="${esc(m.body)}" style="margin:0 0 4px;padding:6px 10px;font-size:13.5px"><button class="gold small" data-a="saveEditMsg" data-v="${m.id}">${tx('Save')}</button><button class="ghost small" data-a="cancelEditMsg">${tx('Cancel')}</button></div>`;
      } else if (reportMsgId === m.id) {
        bodyHtml += `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed rgba(0,0,0,.2)"><input id="rm${m.id}" maxlength="300" placeholder="${tx('Why are you reporting this?')}" style="margin:0 0 4px;padding:6px 10px;font-size:13px"><button class="small" data-a="sendRepMsg" data-v="${m.id}">🚩 ${tx('Send report')}</button><button class="ghost small" data-a="cancelRepMsg">${tx('Cancel')}</button></div>`;
      }
      return `<div class="msg ${isMine ? 'mine' : ''}"><span class="chat-avatar">${avHtml(sender)}</span><div class="msg-bubble"><div class="msg-head"><b>${tx(sender.name)}</b><span>${tm}${editBtn}${repBtn}${delBtn}</span></div>${bodyHtml}</div></div>`;
    }).join('') || `<div class="muted" style="text-align:center;padding:24px 0">${tx('No messages yet. Say hi!')}</div>`;
    const formHtml = (chatMode === 'general' || chatTo) ? `<div class="chat-form"><input id="msgIn" maxlength="500" placeholder="${tx('Write a message...')}"><button class="alt" data-a="sendMsg">${tx('Send')}</button></div>` : '';
    return `<div class="chat-wrap">${modeBar}${peopleBar}<div class="chat-box"><h3 style="margin:0">${title}</h3><div class="chat-list">${listHtml}</div>${formHtml}</div></div>`;
  }
  if (tab === 'Profile') {
    const st = calcStreak(u.id), bgs = userBadges(u.id);
    const badgeHtml = bgs.length ? `<div class="badge-list">${bgs.map(b => `<span class="ornament-chip"><b>${b.icon}</b>${tx(b.key)}</span>`).join('')}</div>` : `<div class="muted">${tx('No badges yet. Complete tasks to unlock!')}</div>`;
    return card(`${H('Profile photo')}<div class="profile-pic-row"><div class="profile-avatar">${avHtml(u, { user: '🧒', admin: '🧑‍🏫', creator: '🎅' }[u.role])}</div><div style="flex:1;min-width:160px"><input type="file" accept="image/*" id="avFile"><button class="alt small" data-a="saveAvatar">${tx('Upload photo')}</button>${u.avatar ? `<button class="ghost small" data-a="clearAvatar">${tx('Remove photo')}</button>` : ''}</div></div>`, 'gold-top')
      + card(`${H('My badges')}<div class="row" style="margin-bottom:8px"><span class="streak-chip dark">🔥 ${st.cur} ${tx('day streak')}</span><span class="muted">${tx('Best streak')}: <b>${st.best}</b></span></div>${badgeHtml}`)
      + card(`${H('Profile')}<label>${tx('Username')}<input value="${esc(u.u || '')}" dir="ltr" disabled></label><p class="muted" style="margin-top:0">🔒 ${tx('Username cannot be changed')}</p><label>${tx('Display name')}<input id="myname" maxlength="40" value="${esc(u.name)}"></label><button class="alt" data-a="saveName">${tx('Save name')}</button>`)
      + card(`${H('Change password')}<label>${tx('New password')}<input id="np1" type="password" dir="ltr" autocomplete="new-password" placeholder="${tx('New password')}"></label><label>${tx('Confirm password')}<input id="np2" type="password" dir="ltr" autocomplete="new-password" placeholder="${tx('Confirm password')}"></label><button data-a="savePass">${tx('Change password')}</button>`)
      + card(`<div class="row"><span>🔄 ${tx('Check for updates')}</span><button class="gold small" data-a="checkUpdate">${tx('Check for updates')}</button></div>`);
  }
  if (tab === 'Rewards') return card(`${H('Ornament values')}${S.rewards.map(r => `<label>${r.icon} ${tx(r.name)} ✧<input type="number" min="1" id="v${r.id}" value="${r.pts}"></label>`).join('')}<button data-a="saveRew">${tx('Save')}</button><p class="muted">${tx('Tasks already offered use the new value when paid.')}</p>`) + card(`${H('Troop Christmas Tree')}<label>${tx('Tree goal (ornaments)')}<input id="tgIn" type="number" min="5" max="500" value="${S.treeGoal || 50}"></label><button class="alt" data-a="saveGoal">${tx('Save goal')}</button>`, 'gold-top');
  return card(`<h3>🏆 ${tx('Ranking')}</h3>${players().sort((a, b) => b.bal - a.bal).map((p, i) => {
    const st = calcStreak(p.id).cur, bgs = userBadges(p.id);
    const icons = bgs.map(b => `<span title="${tx(b.key)}">${b.icon}</span>`).join('');
    return `<div class="rank-row ${i < 3 ? 'top' + (i + 1) : ''}"><span class="rank-left"><span class="rank-pos">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="rank-avatar">${avHtml(p)}</span><span class="rank-who"><b>${tx(p.name)}</b><small class="rank-badges">${st > 0 ? `🔥${st} ` : ''}${icons}</small></span></span><b>${au(p.bal)}</b></div>`;
  }).join('')}`, 'wide gold-top');
}
const rewOpts = v => opts(S.rewards.map(r => ({ id: r.id, label: `${r.icon} ${t(r.name)} · ${au(r.pts)}` })), v);
const taskForm = full => {
  const others = players().filter(p => p.id !== S.me);
  const targetSel = `<label>${tx('Send to')}<select id="tto"><option value="">${tx('Daily random pool')}</option>${full ? `<option value="__all__">${tx('All scouts (send now)')}</option>` : ''}${opts(others)}</select></label>`;
  return `<input id="tt" maxlength="60" placeholder="${tx('Task title')}"><textarea id="td" placeholder="${tx('What should they do?')}"></textarea>${targetSel}${full ? `<label>${tx('Reward')}<select id="tr">${rewOpts('tree')}</select></label><label>${tx('Time limit (hours)')}<input id="th" type="number" min="1" value="24"></label>` : ''}<button data-a="addTask">${tx(full ? 'Add task' : 'Send for approval')}</button>`;
};


const extOf = f => f.type.split('/')[1].replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
const urls = new Map();
const media = list => (list || []).map(m => m.video ? `<video class="proof" controls playsinline preload="metadata" data-media="${m.id}"></video>` : `<img class="proof" alt="${tx('Proof photo')}" data-media="${m.id}">`).join('');
async function fill() {
  for (const e of document.querySelectorAll('[data-media]')) {
    const id = e.dataset.media; let c = urls.get(id);
    if (!c || c.until < Date.now()) { const { data } = await sb.storage.from('media').createSignedUrl(id, 3600); if (!data) continue; c = { url: data.signedUrl, until: Date.now() + 3e6 }; urls.set(id, c) }
    e.src = c.url
  }
}
const removeFiles = async list => { if (list && list.length) await sb.storage.from('media').remove(list.map(m => m.id)) };
// Returns the uploaded list, or null if a file was refused.
async function attach(input) {
  const f = [...input.files], no = m => (toast(m), null);
  if (f.length > 3) return no('Choose up to 3 files');
  if (f.some(x => !/^(image|video)\//.test(x.type))) return no('Only photos and videos, please');
  if (f.some(x => x.type.startsWith('video/') && x.size > 50e6)) return no('Each video must be under 50 MB');
  if (f.length) toast('One moment...');
  const out = [];
  try {
    for (const x of f) {
      const video = x.type.startsWith('video/'), blob = video ? x : await shrink(x), id = crypto.randomUUID() + '.' + (video ? extOf(x) : 'jpg');
      const { error } = await sb.storage.from('media').upload(id, blob, { contentType: blob.type }); if (error) throw error; out.push({ id, video })
    }
  }
  catch (e) { await removeFiles(out); return no('A file could not be read. Try another one.') }
  return out
}
function shrink(file) { return new Promise((ok, no) => { const i = new Image(), url = URL.createObjectURL(file); i.onload = () => { const k = Math.min(1, 900 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(b => b ? ok(b) : no(), 'image/jpeg', .7) }; i.onerror = no; i.src = url }) }


const STATE_KEY = 'nvStateCache';
const QUEUE_KEY = 'nvOfflineQueue';
const NO_QUEUE_RPCS = new Set(['get_state', 'save_push', 'drop_push']);
const isNetErr = err => !navigator.onLine || /failed to fetch|network|offline|timeout|fetch/i.test(String(err?.message || err || ''));
const getQueue = () => { try { const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); return Array.isArray(q) ? q : []; } catch (e) { return []; } };
const saveQueue = q => { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-100))); } catch (e) { } };
const enqueueRpc = (name, args) => { const q = getQueue(); q.push({ name, args: args || {}, at: Date.now() }); saveQueue(q); };
const saveStateCache = data => { try { localStorage.setItem(STATE_KEY, JSON.stringify(data)); } catch (e) { } };
const loadStateCache = () => { try { return JSON.parse(localStorage.getItem(STATE_KEY) || 'null'); } catch (e) { return null; } };

let flushing = false;
async function flushQueue(showToast = false) {
  if (flushing || !navigator.onLine) return 0;
  const q = getQueue();
  if (!q.length) return 0;
  flushing = true;
  let sent = 0;
  const left = [];
  try {
    for (const item of q) {
      try {
        const { error } = await sb.rpc(item.name, item.args);
        if (error) {
          if (isNetErr(error)) left.push(item);
          else console.warn('Dropped queued rpc:', item.name, error.message);
        } else {
          sent++;
        }
      } catch (e) {
        if (isNetErr(e)) left.push(item);
      }
    }
    saveQueue(left);
    if (sent > 0 && showToast) toast('Synced!');
  } finally {
    flushing = false;
  }
  return sent;
}

async function rpc(name, args) {
  const canQueue = !NO_QUEUE_RPCS.has(name);
  if (canQueue && !navigator.onLine) {
    enqueueRpc(name, args);
    toast('Saved offline — will sync when online');
    render();
    return false;
  }
  try {
    const { error } = await sb.rpc(name, args);
    if (error) {
      if (canQueue && isNetErr(error)) {
        enqueueRpc(name, args);
        toast('Saved offline — will sync when online');
        render();
        return false;
      }
      toast(error.message);
      return false;
    }
    return true;
  } catch (e) {
    if (canQueue && isNetErr(e)) {
      enqueueRpc(name, args);
      toast('Saved offline — will sync when online');
      render();
      return false;
    }
    toast('No connection. Try again.');
    return false;
  }
}

let loading = 0;
async function refresh() {
  const n = ++loading;
  if (!navigator.onLine) {
    const cached = loadStateCache();
    if (cached && !S.me) { S = { ...cached, lang: S.lang }; render(); }
    return;
  }
  await flushQueue(true);
  let session = null;
  try {
    const res = await sb.auth.getSession();
    session = res?.data?.session || null;
  } catch (e) {
    const cached = loadStateCache();
    if (cached) { S = { ...cached, lang: S.lang }; render(); }
    return;
  }
  if (!session) { S = { ...S, me: null }; return render() }
  const { data, error } = await sb.rpc('get_state'); if (n !== loading) return;
  if (error) {
    if (isNetErr(error)) {
      const cached = loadStateCache();
      if (cached) { S = { ...cached, lang: S.lang }; render(); }
      return;
    }
    console.error('get_state:', error); toast(error.message || 'No connection. Try again.'); return
  }
  saveStateCache(data);
  S = { ...data, lang: S.lang }; render()
}

// Each action returns true when the screen should reload from the server.
const act = {
  async login() {
    const u = $('lu').value.trim().toLowerCase();
    const email = u.includes('@') ? u : u + '@aurel.invalid';
    const { error } = await sb.auth.signInWithPassword({
      email,
      password: $('lp').value
    });
    if (error) { toast('Wrong username or password'); return }
    tab = '';
    return true
  },
  async logout() {
    try { const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription(); if (sub) { await sb.rpc('drop_push', { p_endpoint: sub.endpoint }); await sub.unsubscribe() } } catch (e) { }
    setBadge(0);
    await sb.auth.signOut(); urls.clear(); return true
  },
  lang() { S.lang = S.lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('aurelLang', S.lang) } catch (e) { } render() },
  tab(v) { tab = v; menuOpen = false; bellOpen = false; render(); return true },
  toggleMenu() { menuOpen = !menuOpen; bellOpen = false; render() },
  closeMenu() { menuOpen = false; render() },
  toggleBell() { bellOpen = !bellOpen; menuOpen = false; render() },
  closeBell() { bellOpen = false; render() },
  goBell(v, el) {
    tab = v;
    const sub = el?.dataset?.sub || '';
    const target = el?.dataset?.target || '';
    if (sub) actTab = sub;
    bellOpen = false;
    menuOpen = false;
    render();
    if (target) {
      setTimeout(() => {
        const node = document.getElementById(target);
        if (node) {
          node.scrollIntoView({ behavior: 'smooth', block: 'center' });
          node.classList.add('jump-flash');
          setTimeout(() => node.classList.remove('jump-flash'), 1600);
        }
      }, 60);
    }
  },
  wall(v) { wall = v; render() },
  async react(v, el) { const em = el && el.dataset.e; if (!em) return; return rpc('toggle_reaction', { run: v, p_emoji: em }) },
  togCmt(v) { if (openComments.has(v)) openComments.delete(v); else openComments.add(v); render(); const inp = $('c' + v); if (inp) inp.focus() },
  async addCmt(v) {
    const inp = $('c' + v), body = (inp ? inp.value : '').trim(); if (!body) { toast('Write a comment first'); return }
    if (!await rpc('add_comment', { run: v, p_body: body })) return; openComments.add(v); toast('Comment added!'); return true
  },
  delCmt: v => rpc('delete_comment', { p_id: v }),
  async deedReact(v, el) { const em = el && el.dataset.e; if (!em) return; return rpc('toggle_deed_reaction', { p_deed: v, p_emoji: em }) },
  togDeedCmt(v) { const k = 'd-' + v; if (openComments.has(k)) openComments.delete(k); else openComments.add(k); render(); const inp = $('dc' + v); if (inp) inp.focus() },
  async addDeedCmt(v) {
    const inp = $('dc' + v), body = (inp ? inp.value : '').trim(); if (!body) { toast('Write a comment first'); return }
    if (!await rpc('add_deed_comment', { p_deed: v, p_body: body })) return; openComments.add('d-' + v); toast('Comment added!'); return true
  },
  delDeedCmt: v => rpc('delete_deed_comment', { p_id: v }),
  accept: v => rpc('answer_task', { run: v, yes: true }),
  decline: v => rpc('answer_task', { run: v, yes: false }),
  async submit(v) {
    const input = $('f' + v), n = $('n' + v).value.trim();
    if (!input.files.length && !n) { toast('Add a photo, a video or write what you did'); return }
    const m = await attach(input); if (!m) return;
    const p_share = ($('vis' + v)?.value || 'public') !== 'private';
    if (!await rpc('submit_proof', { run: v, p_note: n, p_media: m, p_share })) { await removeFiles(m); return }
    toast('Sent! A leader will check it.'); return true
  },
  async okRun(v) {
    const r = S.runs.find(x => x.id === v);
    if (!await rpc('review_run', { run: v, verdict: 'share' })) return;
    if (r) pushEvent({ to: r.uid, title: '✅ Noelverse', body: `${t('Task approved!')} +${au(rew(r.rid).pts)} · ${r.title}` });
    return true
  },
  async okPrivate(v) {
    const r = S.runs.find(x => x.id === v);
    await removeFiles(r.media);
    if (!await rpc('review_run', { run: v, verdict: 'private' })) return;
    if (r) pushEvent({ to: r.uid, title: '✅ Noelverse', body: `${t('Task approved!')} +${au(rew(r.rid).pts)} · ${r.title}` });
    return true
  },
  async noRun(v) { await removeFiles(S.runs.find(r => r.id === v).media); return rpc('review_run', { run: v, verdict: 'back' }) },
  async addTask() {
    const staff = me().role !== 'user';
    const rawTo = $('tto') ? $('tto').value : '';
    const p_all = staff && rawTo === '__all__';
    const p_to = rawTo && rawTo !== '__all__' ? rawTo : null;
    const title = $('tt').value;
    if (!await rpc('add_task', { p_title: title, p_descr: $('td').value, p_reward: staff ? $('tr').value : 'tree', p_hours: staff ? Math.max(1, Math.floor(+$('th').value) || 24) : 24, p_to, p_all })) return;
    if (staff && p_all) pushEvent({ broadcast: true, title: '🎯 Noelverse', body: `${t('New task for you!')} ${title}` });
    else if (staff && p_to) pushEvent({ to: p_to, title: '🎯 Noelverse', body: `${t('New task for you!')} ${title}` });
    toast(staff ? (p_all || p_to ? 'Task sent!' : 'Task added') : 'Sent for approval'); return true
  },
  okTask: v => rpc('review_task', { task: v, yes: true, p_reward: $('r' + v).value, p_hours: Math.max(1, Math.floor(+$('h' + v).value) || 24) }),
  noTask: async v => { if (!await rpc('review_task', { task: v, yes: false })) return; if (editTaskId === v) editTaskId = null; toast('Task deleted'); return true },
  taskFilter(v) { taskFilter = v; render() },
  startEditTask(v) { editTaskId = v; render() },
  cancelEditTask() { editTaskId = null; render() },
  async saveEditTask(v) {
    const title = ($('et' + v)?.value || '').trim(), descr = ($('ed' + v)?.value || '').trim();
    const reward = $('er' + v)?.value || 'tree', hours = Math.max(1, Math.min(720, Math.floor(+$('eh' + v)?.value) || 24));
    if (!title || !descr) { toast('Fill in the title and description'); return }
    if (!await rpc('edit_task', { task: v, p_title: title, p_descr: descr, p_reward: reward, p_hours: hours })) return;
    editTaskId = null; toast('Task updated!'); return true
  },
  async gift() {
    const to = $('gto').value, c = $('gc').value || null, w = $('gw').value.trim(), a = Math.max(0, Math.floor(+$('ga').value || 0));
    if (!w) { toast('Describe the gift'); return } if (a > me().bal) { toast('You do not have that many Aurels'); return }
    const m = await attach($('gf')); if (!m) return;
    if (!await rpc('send_gift', { p_to: to, p_courier: c, p_what: w, p_amt: a, p_media: m })) { await removeFiles(m); return }
    if (c) pushEvent({ to: c, title: '🛷 Noelverse', body: t('You have a Secret Gift to deliver!') });
    toast('Your gift is on the sleigh'); return true
  },
  async delivered(v) {
    const input = $('df' + v);
    if (!input || !input.files.length) { toast('Add a photo proving the gift was delivered'); return }
    const m = await attach(input); if (!m) return;
    if (!await rpc('move_gift', { gift: v, p_media: m })) { await removeFiles(m); return }
    toast('Delivery confirmed!'); return true
  },
  received: v => rpc('move_gift', { gift: v, p_media: [] }),
  async draw() {
    if (!await rpc('draw_santa')) return;
    santaStage = null;
    sb.auth.getSession().then(({ data: { session } }) => {
      const opts = { body: { action: 'santa' } };
      if (session?.access_token) opts.headers = { Authorization: 'Bearer ' + session.access_token };
      sb.functions.invoke('send-chat-push', opts).catch(() => { });
    });
    toast('Secret Santa draw complete! Notifications sent.');
    return true
  },
  openSanta() { santaStage = 'wrapped'; render() },
  unwrapSanta() { santaStage = 'revealed'; render(); setTimeout(burstSantaConfetti, 20) },
  closeSanta() { const u = me(); if (u && S.santa[u.id]) markSantaSeen(S.santa[u.id]); santaStage = null; render() },
  async addUser() {
    const name = $('pn').value.trim(), username = $('pu').value.trim().toLowerCase(), password = $('pp').value, role = $('pr').value;
    if (!name || !/^[a-z0-9_.]{3,20}$/.test(username) || password.length < 6 || !['user', 'admin'].includes(role)) { toast('Use a name, a username of 3-20 English letters or digits, and a password of 6+ characters'); return }
    toast('One moment...');
    const { data: { session } } = await sb.auth.getSession();
    const opts = { body: { name, username, password, role } };
    if (session?.access_token) opts.headers = { Authorization: 'Bearer ' + session.access_token };
    const { data, error } = await sb.functions.invoke('create-user', opts);
    if (error) { console.error('create-user:', error); toast('Account creation function is not reachable'); return }
    if (!data || data.error) { toast(data?.error || 'Could not create account'); return }
    toast('Account created'); return true
  },
  async resetPass() {
    const userId = $('rpu')?.value || '', password = $('rpp')?.value || '';
    if (!userId) { toast('User not found'); return }
    if (password.length < 6) { toast('Password must be at least 6 characters'); return }
    toast('One moment...');
    const { data: { session } } = await sb.auth.getSession();
    const opts = { body: { action: 'reset-password', userId, password } };
    if (session?.access_token) opts.headers = { Authorization: 'Bearer ' + session.access_token };
    const { data, error } = await sb.functions.invoke('create-user', opts);
    if (error) { console.error('reset-password:', error); toast('Account creation function is not reachable'); return }
    if (!data || data.error) { toast(data?.error || 'Could not reset password'); return }
    $('rpp').value = '';
    toast('Password reset!');
  },
  async deleteUser(v) {
    const p = user(v);
    if (!v || p.role === 'creator') return;
    if (!confirm(`${t('Are you sure you want to delete this account?')}\n${p.name || ''} (@${p.u || ''})`)) return;
    toast('One moment...');
    const { data: { session } } = await sb.auth.getSession();
    const opts = { body: { action: 'delete-user', userId: v } };
    if (session?.access_token) opts.headers = { Authorization: 'Bearer ' + session.access_token };
    const { data, error } = await sb.functions.invoke('create-user', opts);
    if (error) { console.error('delete-user:', error); toast('Account creation function is not reachable'); return }
    if (!data || data.error) { toast(data?.error || 'Could not delete account'); return }
    toast('Account deleted'); return true
  },
  async saveRew() { for (const r of S.rewards) { if (!await rpc('set_reward', { p_id: r.id, p_pts: Math.max(1, Math.floor(+$('v' + r.id).value) || r.pts) })) return } toast('Saved'); return true },
  async saveName() {
    const name = ($('myname')?.value || '').trim();
    if (!name) { toast('Enter a valid name'); return }
    if (!await rpc('update_name', { p_name: name })) return;
    toast('Name updated!'); return true
  },
  async savePass() {
    const p1 = $('np1')?.value || '', p2 = $('np2')?.value || '';
    if (p1.length < 6) { toast('Password must be at least 6 characters'); return }
    if (p1 !== p2) { toast('Passwords do not match'); return }
    toast('One moment...');
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) { console.error('updateUser:', error); toast(error.message || 'Could not update password'); return }
    $('np1').value = ''; $('np2').value = '';
    toast('Password updated!');
  },
  async saveAvatar() {
    const input = $('avFile');
    if (!input || !input.files.length) { toast('Choose a photo first'); return }
    const f = input.files[0];
    if (!f.type.startsWith('image/')) { toast('Only images, please'); return }
    toast('One moment...');
    const blob = await shrink(f), id = crypto.randomUUID() + '.jpg';
    const { error } = await sb.storage.from('media').upload(id, blob, { contentType: 'image/jpeg' });
    if (error) { toast('A file could not be read. Try another one.'); return }
    if (!await rpc('update_avatar', { p_path: id })) { await removeFiles([{ id }]); return }
    toast('Photo updated!'); return true
  },
  async clearAvatar() {
    if (!await rpc('update_avatar', { p_path: null })) return;
    toast('Photo removed'); return true
  },
  chatMode(v) { chatMode = v; render() },
  chatTo(v) { chatTo = v; render() },
  async sendMsg() {
    const inp = $('msgIn'), body = (inp?.value || '').trim();
    if (!body) { toast('Write a message first'); return }
    const to = chatMode === 'private' ? chatTo : null;
    if (!await rpc('send_message', { p_to: to, p_body: body })) return;
    if (inp) inp.value = '';
    sb.auth.getSession().then(({ data: { session } }) => {
      const opts = { body: { to, body } };
      if (session?.access_token) opts.headers = { Authorization: 'Bearer ' + session.access_token };
      sb.functions.invoke('send-chat-push', opts).catch(() => { });
    });
    return true
  },
  delMsg: v => rpc('delete_message', { p_id: v }),
  startEditMsg(v) { editMsgId = v; reportMsgId = null; render() },
  cancelEditMsg() { editMsgId = null; render() },
  async saveEditMsg(v) {
    const body = ($('em' + v)?.value || '').trim();
    if (!body) { toast('Write a message first'); return }
    if (!await rpc('edit_message', { p_id: v, p_body: body })) return;
    editMsgId = null; toast('Message updated!'); return true
  },
  startRepMsg(v) { reportMsgId = v; editMsgId = null; render() },
  cancelRepMsg() { reportMsgId = null; render() },
  async sendRepMsg(v) {
    const reason = ($('rm' + v)?.value || '').trim();
    if (!await rpc('report_message', { p_msg: v, p_reason: reason })) return;
    const creator = S.users.find(p => p.role === 'creator');
    if (creator) pushEvent({ to: creator.id, title: '🚩 Noelverse', body: `${t('New chat report!')} ${reason}` });
    reportMsgId = null; toast('Report sent to creator'); return true
  },
  resolveRep: v => rpc('resolve_report', { p_id: v }),
  delRep: v => rpc('delete_report', { p_id: v }),
  actTab(v) { actTab = v; render() },
  startGame() { if (window.NoelGame) window.NoelGame.start() },
  async addClaimCI() {
    const name = ($('ciName')?.value || '').trim();
    if (!name) { toast('Enter a name first'); return }
    if (!await rpc('add_or_claim_checkin', { p_name: name })) return;
    $('ciName').value = ''; toast('Check-in saved!'); return true
  },
  async addOpenCI() {
    const name = ($('ciName')?.value || '').trim();
    if (!name) { toast('Enter a name first'); return }
    if (!await rpc('add_checkin_name', { p_name: name })) return;
    $('ciName').value = ''; toast('Check-in saved!'); return true
  },
  claimCI: v => rpc('claim_checkin', { p_id: v }),
  async doneCI(v) {
    const note = ($('cin' + v)?.value || '').trim();
    if (!await rpc('complete_checkin', { p_id: v, p_note: note })) return;
    toast('Check-in saved!'); return true
  },
  relCI: v => rpc('release_checkin', { p_id: v }),
  delCI: v => rpc('delete_checkin', { p_id: v }),
  async sendRiddle() {
    const to = $('rdTo')?.value || '', q = ($('rdQ')?.value || '').trim(), pts = Math.max(1, Math.min(500, Math.floor(+$('rdPts')?.value || 10)));
    if (!q) { toast('Write the riddle first'); return }
    if (!await rpc('send_riddle', { p_to: to, p_question: q, p_pts: pts })) return;
    pushEvent({ to, title: '🧩 Noelverse', body: `${t('You got a new Riddle!')} (${au(pts)})` });
    toast('Riddle sent!'); return true
  },
  async ansRiddle(v) {
    const a = ($('rda' + v)?.value || '').trim();
    if (!a) { toast('Write your answer first'); return }
    if (!await rpc('answer_riddle', { p_id: v, p_answer: a })) return;
    toast('Answer sent!'); return true
  },
  async jRiddleOk(v) {
    const r = (S.riddles || []).find(x => x.id === v);
    if (!await rpc('judge_riddle', { p_id: v, p_right: true })) return;
    if (r) pushEvent({ to: r.to, title: '🧩 Noelverse', body: `${t('Riddle result is in!')} +${au(r.pts)}` });
    toast('Verdict saved!'); return true
  },
  async jRiddleNo(v) {
    const r = (S.riddles || []).find(x => x.id === v);
    if (!await rpc('judge_riddle', { p_id: v, p_right: false })) return;
    if (r) pushEvent({ to: r.to, title: '🧩 Noelverse', body: t('Riddle result is in!') });
    toast('Verdict saved!'); return true
  },
  delRiddle: v => rpc('delete_riddle', { p_id: v }),
  async addDeed() {
    const story = ($('gdStory')?.value || '').trim(), input = $('gdFile');
    if (!story) { toast('Write what good deed you did'); return }
    const m = input && input.files.length ? await attach(input) : [];
    if (!m) return;
    const p_public = ($('gdVis')?.value || 'public') !== 'private';
    if (!await rpc('add_good_deed', { p_story: story, p_media: m, p_public })) { await removeFiles(m); return }
    toast('Good deed sent for approval!'); return true
  },
  async okDeed(v) {
    const g = (S.goodDeeds || []).find(x => x.id === v);
    const pts = Math.max(0, Math.min(500, Math.floor(+$('gdp' + v)?.value || 10)));
    if (!await rpc('review_good_deed', { p_id: v, p_approve: true, p_pts: pts })) return;
    if (g) pushEvent({ to: g.uid, title: '❤️ Noelverse', body: `${t('Good deed approved!')} +${au(pts)}` });
    toast('Saved'); return true
  },
  noDeed: v => rpc('review_good_deed', { p_id: v, p_approve: false, p_pts: 0 }),
  delDeed: v => rpc('delete_good_deed', { p_id: v }),
  async saveGoal() {
    const g = Math.max(5, Math.min(500, Math.floor(+$('tgIn')?.value || 50)));
    if (!await rpc('set_setting', { p_key: 'tree_goal', p_val: String(g) })) return;
    toast('Goal updated!'); return true
  },
  async saveAnn() {
    const txt = ($('annIn')?.value || '').trim();
    if (!await rpc('set_setting', { p_key: 'announcement', p_val: txt })) return;
    if (txt) pushEvent({ broadcast: true, title: '📢 Noelverse', body: txt });
    toast(txt ? 'Announcement posted!' : 'Announcement cleared'); return true
  },
  async clearAnn() {
    if (!await rpc('set_setting', { p_key: 'announcement', p_val: '' })) return;
    toast('Announcement cleared'); return true
  },
  async saveBal() {
    const uid = $('ebu')?.value || '', raw = $('ebv')?.value;
    if (raw === '' || raw === undefined) { toast('Points must be 0 or more'); return }
    const bal = Math.floor(+raw);
    if (Number.isNaN(bal) || bal < 0) { toast('Points must be 0 or more'); return }
    if (!await rpc('set_balance', { p_uid: uid, p_bal: bal })) return;
    $('ebv').value = ''; toast('Points updated!'); return true
  },
  async notify() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { toast('Notifications are not supported here. On iPhone, first add the app to the Home Screen.'); return }
    if (await Notification.requestPermission() !== 'granted') { toast('Notifications were not allowed'); return }
    const reg = await navigator.serviceWorker.ready;
    const old = await reg.pushManager.getSubscription();
    if (old) { await rpc('drop_push', { p_endpoint: old.endpoint }); await old.unsubscribe(); }
    const key = Uint8Array.from(atob(C.VAPID_PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    if (await rpc('save_push', { p_sub: sub.toJSON() })) toast('Notifications are on')
  },
  async install() {
    if (installEvt) {
      installEvt.prompt();
      const { outcome } = await installEvt.userChoice;
      if (outcome === 'accepted') { installEvt = null; toast('App installed!'); render(); }
      return;
    }
    toast(isIOS() ? "On iPhone/iPad: tap Share, then 'Add to Home Screen'." : "Open the browser menu and choose 'Install app' or 'Add to Home Screen'.");
  },
  async checkUpdate() {
    const found = await checkForUpdate(true);
    if (found) render();
    else toast('You are up to date!');
  },
  async updateApp() {
    toast('Refreshing...');
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.update().catch(() => { })));
      }
    } catch (e) { }
    const url = new URL(location.href);
    url.searchParams.set('v', String(Date.now()));
    location.replace(url.toString());
  }
};
let busy = false;
async function run(a, v, el) { if (!act[a] || busy) return; busy = true; try { if (await act[a](v, el)) await refresh() } catch (e) { console.error(e); toast('No connection. Try again.') } finally { busy = false } }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) run(b.dataset.a, b.dataset.v, b) });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'lp' || e.target.id === 'lu')) run('login'); else if (e.key === 'Enter' && e.target.dataset.cmtRun) run('addCmt', e.target.dataset.cmtRun); else if (e.key === 'Enter' && e.target.dataset.cmtDeed) run('addDeedCmt', e.target.dataset.cmtDeed); else if (e.key === 'Enter' && e.target.id === 'msgIn') run('sendMsg') });
setInterval(() => { if (!document.hidden && S.me && tab === 'Chat' && !busy && !document.querySelector('input:focus,textarea:focus,select:focus')) refresh() }, 8000);
let lastExpiry = 0;
setInterval(() => { document.querySelectorAll('[data-due]').forEach(e => { e.textContent = left(+e.dataset.due); if (+e.dataset.due < Date.now() && +e.dataset.due > lastExpiry) { lastExpiry = +e.dataset.due; refresh() } }); document.querySelectorAll('[data-bar]').forEach(e => { const due = +e.dataset.bar, tot = Math.max(1, (+e.dataset.hours || 24) * 3600000); e.style.width = Math.max(0, Math.min(100, Math.round(((due - Date.now()) / tot) * 100))) + '%' }) }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.me && !busy && !document.querySelector('input:focus,textarea:focus,select:focus') && ![...document.querySelectorAll('input[type=file]')].some(i => i.files.length) && ![...document.querySelectorAll('textarea')].some(i => i.value)) refresh() });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
const L = $('lights'); for (let i = 0; i < 18; i++) { const b = document.createElement('i'); b.style.background = ['#e5484d', '#e9b949', '#4cc38a', '#5eb1ef'][i % 4]; b.style.animationDelay = i % 3 * .4 + 's'; L.append(b) }
for (let i = 0; i < 30; i++) { const f = document.createElement('span'); f.className = 'flake'; f.textContent = '❄'; f.style.cssText = `left:${Math.random() * 100}vw;font-size:${8 + Math.random() * 12}px;animation-duration:${8 + Math.random() * 12}s;animation-delay:-${Math.random() * 20}s`; document.body.append(f) }
async function checkForUpdate(force = false) {
  try {
    const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return false;
    const data = await res.json();
    const v = data && data.v ? String(data.v) : null;
    if (!v) return false;
    if (appVersion === null) { appVersion = v; return false; }
    if (v !== appVersion) {
      updateReady = true;
      if (!force) render();
      return true;
    }
    return false;
  } catch (e) { return false; }
}
checkForUpdate();
setInterval(() => { if (!document.hidden) checkForUpdate(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
window.addEventListener('online', () => { flushQueue(true).then(() => refresh()); });
window.addEventListener('offline', () => { render(); });
act.syncQueue = async () => { await flushQueue(true); return true; };
const initCached = loadStateCache();
if (!navigator.onLine && initCached) { S = { ...initCached, lang: S.lang }; }
render(); refresh();
