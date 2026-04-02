import { motion } from "framer-motion";
import { 
  Search, MapPin, Briefcase, User, HardHat, Building2, 
  CheckCircle2, ArrowRight, Wallet, ShieldCheck, Globe, LogIn
} from "lucide-react";

interface LandingPageProps {
  onStart: () => void;
  onLogin: () => void;
  appLogo: string | null;
}

export default function LandingPage({ onStart, onLogin, appLogo }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans" dir="rtl">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-slate-900 rounded-2xl flex items-center justify-center text-white shadow-lg overflow-hidden">
            {appLogo ? (
              <img src={appLogo} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <Briefcase size={22} />
            )}
          </div>
          <span className="text-2xl font-black tracking-tight">ورشة</span>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={onLogin}
            className="hidden md:flex items-center gap-2 px-6 py-2.5 text-slate-600 font-black hover:text-slate-900 transition-all"
          >
            <LogIn size={20} /> دخول
          </button>
          <button 
            onClick={onStart}
            className="bg-orange-500 text-white px-8 py-3 rounded-2xl font-black shadow-xl shadow-orange-100 hover:bg-orange-600 transition-all active:scale-95"
          >
            ابدأ الآن
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-40 pb-20 px-6 max-w-7xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <span className="inline-block px-4 py-1.5 bg-orange-50 text-orange-600 rounded-full text-xs font-black uppercase tracking-widest mb-6">
            أكبر منصة لفرص العمل في قطاع البناء
          </span>
          <h1 className="text-5xl md:text-7xl font-black leading-[1.1] mb-8 text-slate-900">
            ابحث عن <span className="text-orange-500 underline decoration-8 decoration-orange-100 underline-offset-8">المحترفين</span><br />
            أو ابدأ <span className="text-slate-400 italic">مشروعك القادم</span> اليوم
          </h1>
          <p className="text-lg md:text-xl text-slate-500 max-w-2xl mx-auto mb-12 font-medium leading-relaxed">
            منصة "ورشة" تربط أصحاب المشاريع، المقاولين، والعمال في مكان واحد. 
            بكل سهولة، أمان، واحترافية.
          </p>
          <div className="flex flex-col md:flex-row items-center justify-center gap-4">
            <button 
              onClick={onStart}
              className="w-full md:w-auto bg-slate-900 text-white px-10 py-5 rounded-[2rem] font-black text-lg shadow-2xl hover:bg-slate-800 transition-all flex items-center justify-center gap-3 group"
            >
              تصفح الفرص المتاحة <ArrowRight size={24} className="group-hover:translate-x-[-5px] transition-transform" />
            </button>
            <button 
              onClick={onLogin}
              className="w-full md:w-auto bg-white border-2 border-slate-100 text-slate-900 px-10 py-5 rounded-[2rem] font-black text-lg hover:bg-slate-50 transition-all"
            >
              تسجيل الدخول
            </button>
          </div>
        </motion.div>

        {/* Stats */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.8 }}
          className="mt-24 grid grid-cols-2 md:grid-cols-4 gap-8 border-t border-slate-100 pt-16"
        >
          <div>
            <div className="text-4xl font-black text-slate-900 mb-1">+5,000</div>
            <div className="text-sm font-bold text-slate-400 uppercase tracking-wider">عامل محترف</div>
          </div>
          <div>
            <div className="text-4xl font-black text-slate-900 mb-1">+1,200</div>
            <div className="text-sm font-bold text-slate-400 uppercase tracking-wider">مشروع منجز</div>
          </div>
          <div>
            <div className="text-4xl font-black text-slate-900 mb-1">48</div>
            <div className="text-sm font-bold text-slate-400 uppercase tracking-wider">ولاية مغطاة</div>
          </div>
          <div>
            <div className="text-4xl font-black text-slate-900 mb-1">24/7</div>
            <div className="text-sm font-bold text-slate-400 uppercase tracking-wider">دعم فني</div>
          </div>
        </motion.div>
      </section>

      {/* Roles Section */}
      <section className="py-32 bg-slate-50 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-20">
            <h2 className="text-4xl font-black text-slate-900 mb-4">حلول متكاملة لكل الأطراف</h2>
            <p className="text-slate-500 font-medium">اختر دورك في المنصة واستفد من ميزاتنا الحصرية</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Client Role */}
            <motion.div 
              whileHover={{ y: -10 }}
              className="bg-white p-10 rounded-[3rem] shadow-xl shadow-slate-200/50 border border-slate-100"
            >
              <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-3xl flex items-center justify-center mb-8">
                <User size={32} />
              </div>
              <h3 className="text-2xl font-black mb-4">أصحاب المنازل</h3>
              <ul className="space-y-4 mb-10">
                <li className="flex items-center gap-3 text-slate-600 font-bold">
                  <CheckCircle2 size={20} className="text-green-500" /> ابحث عن عمال في منطقتك
                </li>
                <li className="flex items-center gap-3 text-slate-600 font-bold">
                  <CheckCircle2 size={20} className="text-green-500" /> قارن بين الأسعار والتقييمات
                </li>
                <li className="flex items-center gap-3 text-slate-600 font-bold">
                  <CheckCircle2 size={20} className="text-green-500" /> تواصل مباشر ومجاني
                </li>
              </ul>
              <button onClick={onLogin} className="w-full py-4 bg-orange-50 text-orange-600 rounded-2xl font-black hover:bg-orange-100 transition-all">
                سجل كصاحب عمل
              </button>
            </motion.div>

            {/* Contractor Role */}
            <motion.div 
              whileHover={{ y: -10 }}
              className="bg-slate-900 p-10 rounded-[3rem] shadow-2xl shadow-slate-900/20 text-white"
            >
              <div className="w-16 h-16 bg-white/10 text-white rounded-3xl flex items-center justify-center mb-8">
                <Building2 size={32} />
              </div>
              <h3 className="text-2xl font-black mb-4">المقاولون</h3>
              <ul className="space-y-4 mb-10">
                <li className="flex items-center gap-3 text-slate-300 font-bold">
                  <CheckCircle2 size={20} className="text-orange-500" /> وظف فرق عمل كاملة
                </li>
                <li className="flex items-center gap-3 text-slate-300 font-bold">
                  <CheckCircle2 size={20} className="text-orange-500" /> أعلن عن مشاريعك الكبرى
                </li>
                <li className="flex items-center gap-3 text-slate-300 font-bold">
                  <CheckCircle2 size={20} className="text-orange-500" /> إدارة سهلة للعروض
                </li>
              </ul>
              <button onClick={onLogin} className="w-full py-4 bg-white/10 text-white rounded-2xl font-black hover:bg-white/20 transition-all border border-white/10">
                سجل كمقاول
              </button>
            </motion.div>

            {/* Worker Role */}
            <motion.div 
              whileHover={{ y: -10 }}
              className="bg-white p-10 rounded-[3rem] shadow-xl shadow-slate-200/50 border border-slate-100"
            >
              <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-3xl flex items-center justify-center mb-8">
                <HardHat size={32} />
              </div>
              <h3 className="text-2xl font-black mb-4">الحرفيون والعمال</h3>
              <ul className="space-y-4 mb-10">
                <li className="flex items-center gap-3 text-slate-600 font-bold">
                  <CheckCircle2 size={20} className="text-green-500" /> احصل على فرص عمل يومية
                </li>
                <li className="flex items-center gap-3 text-slate-600 font-bold">
                  <CheckCircle2 size={20} className="text-green-500" /> اعرض أعمالك السابقة
                </li>
                <li className="flex items-center gap-3 text-slate-600 font-bold">
                  <CheckCircle2 size={20} className="text-green-500" /> حدد تواجدك وأجرك
                </li>
              </ul>
              <button onClick={onLogin} className="w-full py-4 bg-blue-50 text-blue-600 rounded-2xl font-black hover:bg-blue-100 transition-all">
                سجل كحرفي
              </button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-32 px-6 max-w-7xl mx-auto">
        <div className="grid md:grid-cols-2 gap-20 items-center">
          <div>
            <h2 className="text-4xl font-black text-slate-900 mb-8 leading-tight">لماذا تختار منصة ورشة؟</h2>
            <div className="space-y-8">
              <div className="flex gap-6">
                <div className="w-14 h-14 bg-slate-100 rounded-2xl flex-shrink-0 flex items-center justify-center text-slate-900">
                  <ShieldCheck size={28} />
                </div>
                <div>
                  <h4 className="text-xl font-black mb-2">أمان وموثوقية</h4>
                  <p className="text-slate-500 font-medium">نظام مراجعة وتقييم دقيق لضمان جودة العمل واحترافية الأطراف.</p>
                </div>
              </div>
              <div className="flex gap-6">
                <div className="w-14 h-14 bg-slate-100 rounded-2xl flex-shrink-0 flex items-center justify-center text-slate-900">
                  <MapPin size={28} />
                </div>
                <div>
                  <h4 className="text-xl font-black mb-2">تغطية جغرافية واسعة</h4>
                  <p className="text-slate-500 font-medium">تغطية شاملة لجميع الولايات والبلديات، ابحث عن عمل أو عامل بجانبك.</p>
                </div>
              </div>
              <div className="flex gap-6">
                <div className="w-14 h-14 bg-slate-100 rounded-2xl flex-shrink-0 flex items-center justify-center text-slate-900">
                  <Wallet size={28} />
                </div>
                <div>
                  <h4 className="text-xl font-black mb-2">شفافية في الأجور</h4>
                  <p className="text-slate-500 font-medium">تحديد واضح للأجور (يومي، أسبوعي، شهري) لتجنب أي سوء تفاهم.</p>
                </div>
              </div>
            </div>
          </div>
          <div className="relative">
            <div className="absolute -inset-4 bg-orange-500/10 blur-3xl rounded-full" />
            <div className="relative bg-white p-8 rounded-[3rem] border border-slate-100 shadow-2xl">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 bg-slate-900 rounded-xl flex items-center justify-center text-white overflow-hidden">
                  {appLogo ? (
                    <img src={appLogo} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <Briefcase size={24} />
                  )}
                </div>
                <div className="font-black text-lg">تطبيق ورشة</div>
              </div>
              <div className="space-y-4">
                <div className="h-4 w-3/4 bg-slate-100 rounded-full" />
                <div className="h-4 w-1/2 bg-slate-100 rounded-full" />
                <div className="grid grid-cols-2 gap-4 mt-8">
                  <div className="h-32 bg-slate-50 rounded-3xl" />
                  <div className="h-32 bg-slate-50 rounded-3xl" />
                </div>
                <div className="h-12 w-full bg-orange-500 rounded-2xl mt-8" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-20 px-6">
        <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-12">
          <div className="col-span-2">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 bg-white text-slate-900 rounded-2xl flex items-center justify-center overflow-hidden">
                {appLogo ? (
                  <img src={appLogo} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <Briefcase size={22} />
                )}
              </div>
              <span className="text-2xl font-black tracking-tight">ورشة</span>
            </div>
            <p className="text-slate-400 font-medium max-w-sm leading-relaxed">
              المنصة الأولى في الجزائر لربط المحترفين في قطاع البناء والأشغال العمومية. 
              نحن نؤمن بأن كل مشروع يستحق أفضل الأيدي العاملة.
            </p>
          </div>
          <div>
            <h5 className="font-black mb-6 uppercase tracking-widest text-sm text-slate-500">المنصة</h5>
            <ul className="space-y-4 font-bold text-slate-400">
              <li className="hover:text-white cursor-pointer transition-colors">تصفح الوظائف</li>
              <li className="hover:text-white cursor-pointer transition-colors">البحث عن عمال</li>
              <li className="hover:text-white cursor-pointer transition-colors">كيفية العمل</li>
              <li className="hover:text-white cursor-pointer transition-colors">الأسعار</li>
            </ul>
          </div>
          <div>
            <h5 className="font-black mb-6 uppercase tracking-widest text-sm text-slate-500">تواصل معنا</h5>
            <ul className="space-y-4 font-bold text-slate-400">
              <li className="flex items-center gap-3"><Globe size={18} /> الجزائر العاصمة</li>
              <li className="flex items-center gap-3"><ShieldCheck size={18} /> سياسة الخصوصية</li>
              <li className="flex items-center gap-3">info@warsha.dz</li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-20 pt-10 border-t border-white/10 text-center text-slate-500 font-bold text-sm">
          جميع الحقوق محفوظة © {new Date().getFullYear()} منصة ورشة
        </div>
      </footer>
    </div>
  );
}
