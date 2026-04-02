import { useState, useMemo, FormEvent, useEffect } from "react";
import { GoogleGenAI } from "@google/genai";
import { 
  Search, MapPin, Phone, Briefcase, User, Plus, Globe, X, 
  ChevronRight, Lock, HardHat, Home, Building2, CheckCircle2, Bell, ArrowRight,
  Wallet, Coffee, Truck, ShieldCheck, Bed, Tag, Bookmark, BookmarkCheck, LogIn, LogOut, Trash2, Calendar,
  Award, FileText, Image, Settings, Info
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Toaster, toast } from 'react-hot-toast';
import LandingPage from "./components/LandingPage";
import { 
  auth, db, googleProvider, signInWithPopup, signOut, onAuthStateChanged,
  collection, doc, setDoc, getDoc, getDocs, onSnapshot, query, where, updateDoc, arrayUnion, arrayRemove, addDoc, deleteDoc, Timestamp,
  RecaptchaVerifier, signInWithPhoneNumber
} from './firebase';
import type { User as FirebaseUser } from './firebase';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  toast.error("خطأ في الوصول إلى البيانات: " + (error instanceof Error ? error.message : "عذرًا، ليس لديك الصلاحيات الكافية"));
  throw new Error(JSON.stringify(errInfo));
}

// --- البيانات الثابتة والقوائم الجديدة ---
const wilayas = [
  "أدرار", "الشلف", "الأغواط", "أم البواقي", "باتنة", "بجاية", "بسكرة", "بشار", "البليدة", "البويرة",
  "تمنراست", "تبسة", "تلمسان", "تيارت", "تيزي وزو", "الجزائر", "الجلفة", "جيجل", "سطيف", "سعيدة",
  "سكيكدة", "سيدي بلعباس", "عنابة", "قالمة", "قسنطينة", "المدية", "مستغانم", "المسيلة", "معسكر", "ورقلة",
  "وهران", "البيض", "إليزي", "برج بوعريريج", "بومرداس", "الطارف", "تندوف", "تيسمسيلت", "الوادي", "خنشلة",
  "سوق أهراس", "تيبازة", "ميلة", "عين الدفلى", "النعامة", "عين تموشنت", "غرداية", "غليزان",
  "تيميمون", "برج باجي مختار", "أولاد جلال", "بني عباس", "عين صالح", "عين قزام", "تقرت", "جانت", "المغير", "المنيعة"
];

const workerProfessions = ["بناء", "رصاص", "كهربائي", "صباغ", "بناء آجر", "ملبس (Plâtre)", "لحام", "نجار", "عامل يومي", "سائق آليات"];
const projectCategories = ["بناء منزل", "تجديد شقة", "دهان واجهة", "تركيب سيراميك", "أشغال حفر", "ديكور داخلي", "تركيب قرميد"];

interface JobItem {
  id: string; // Changed to string for Firestore IDs
  userId?: string; // UID of the poster
  category: "client" | "contractor" | "worker"; 
  title: string;
  location: string;
  phone: string;
  phoneVerified?: boolean;
  description: string;
  createdAt: string;
  timestamp: number;
  tags: string[]; // الكلمات المفتاحية
  skills?: string[];
  experienceLevel?: string;
  contractType?: string;
  salary?: string;
  payCycle?: string;
  perks?: {
    lodging: boolean;
    food: boolean;
    transport: boolean;
    restDays: boolean;
    insurance: boolean;
  };
}

interface UserProfile {
  uid: string;
  displayName: string;
  email: string | null;
  phone: string;
  phoneVerified?: boolean;
  role: "client" | "contractor" | "worker" | "admin";
  savedJobIds: string[];
  portfolio?: string[];
  availability?: "available" | "busy" | "away";
  resumeUrl?: string;
  certifications?: string[];
  yearsOfExperience?: number;
  bio?: string;
  notificationSettings?: {
    newJobs: boolean;
    messages: boolean;
    preferredWilayas: string[];
    preferredCategories: string[];
  };
}

interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "job_alert" | "interest" | "system";
  isRead: boolean;
  timestamp: Timestamp;
  link?: string;
}

const initialJobs: JobItem[] = [
  { 
    id: "1", 
    category: "contractor", 
    title: "مطلوب عمال بناء و رصاص لورشة كبرى", 
    location: "وهران", 
    phone: "0550123456", 
    description: "نبحث عن فريق عمل متكامل لبناء مجمع سكني. العمل يتطلب الجدية والالتزام.", 
    salary: "4500",
    payCycle: "daily",
    tags: ["بناء", "رصاص"],
    perks: { lodging: true, food: true, transport: true, restDays: true, insurance: true },
    createdAt: "منذ ساعتين", 
    timestamp: Date.now() - 7200000 
  },
];

export default function App() {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [search, setSearch] = useState("");
  const [wilaya, setWilaya] = useState("");
  const [dateFilter, setDateFilter] = useState<"all" | "24h" | "week" | "month">("all");
  const [filterType, setFilterType] = useState<"all" | "client" | "contractor" | "worker" | "saved">("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest">("newest");
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [showRegisterStep, setShowRegisterStep] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);
  const [userRole, setUserRole] = useState<"client" | "contractor" | "worker" | null>(null);
  const [selectedJob, setSelectedJob] = useState<JobItem | null>(null);
  const [posterProfile, setPosterProfile] = useState<UserProfile | null>(null);
  const [editingJob, setEditingJob] = useState<JobItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [activeProfileTab, setActiveProfileTab] = useState<"basic" | "professional" | "portfolio">("basic");
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [jobToDeleteId, setJobToDeleteId] = useState<string | null>(null);
  const [showLanding, setShowLanding] = useState(true);
  const [appLogo, setAppLogo] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  
  // Phone Verification States
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<any>(null);
  
  const [selectedProfession, setSelectedProfession] = useState("");
  const [experienceFilter, setExperienceFilter] = useState("");
  const [contractTypeFilter, setContractTypeFilter] = useState("");
  const [perksFilter, setPerksFilter] = useState({
    lodging: false,
    food: false,
    insurance: false
  });
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState(false);
  
  // حالة الكلمات المفتاحية المختارة عند النشر
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const [perks, setPerks] = useState({
    lodging: false,
    food: false,
    transport: false,
    restDays: false,
    insurance: false
  });

  // --- Logo Generation ---
  useEffect(() => {
    const generateLogo = async () => {
      // Check if logo is already in localStorage to avoid redundant calls
      const cachedLogo = localStorage.getItem('warsha_app_logo');
      if (cachedLogo) {
        setAppLogo(cachedLogo);
        return;
      }

      if (!process.env.GEMINI_API_KEY) return;
      
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const prompt = "A minimalist, high-quality app icon for a construction and skilled labor app named 'Warsha'. The icon should feature a stylized orange hammer and a slate-colored house outline. Modern, professional, clean lines, white background. No text.";
        
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-image-preview', // Upgraded for better stability
          contents: {
            parts: [{ text: prompt }],
          },
          config: {
            imageConfig: {
              aspectRatio: "1:1",
              imageSize: "1K"
            }
          }
        });

        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            const logoData = `data:image/png;base64,${part.inlineData.data}`;
            setAppLogo(logoData);
            localStorage.setItem('warsha_app_logo', logoData);
            break;
          }
        }
      } catch (error) {
        console.error("Error generating logo:", error);
        // Fallback to a simple placeholder if generation fails
        setAppLogo("https://picsum.photos/seed/warsha/200/200");
      }
    };

    generateLogo();
  }, []);

  // --- Firestore Connection Test ---
  useEffect(() => {
    const testConnection = async () => {
      try {
        // Import from firebase.ts
        const { db, doc, getDocFromCache, getDocFromServer } = await import('./firebase');
        await getDocFromServer(doc(db, '_connection_test_', 'ping')).catch(() => {});
      } catch (error) {
        if (error instanceof Error && (error.message.includes('unavailable') || error.message.includes('offline'))) {
          console.error("Firestore connection failed. Please check your Firebase configuration or internet connection.");
          toast.error("فشل الاتصال بقاعدة البيانات. يرجى التحقق من الإعدادات.");
        }
      }
    };
    testConnection();
  }, []);

  // --- Notifications Listener ---
  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      return;
    }

    const q = query(
      collection(db, "notifications"),
      where("userId", "==", currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as AppNotification[];
      
      // Sort by timestamp descending
      setNotifications(notifs.sort((a, b) => b.timestamp.toMillis() - a.timestamp.toMillis()));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "notifications");
    });

    return () => unsubscribe();
  }, [currentUser]);

  // --- Firebase Auth & Firestore Sync ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        setShowLanding(false);
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          if (userDoc.exists()) {
            setUserProfile(userDoc.data());
            setIsRegistered(true);
            setUserRole(userDoc.data().role);
          } else {
            setUserProfile(null);
            setIsRegistered(false);
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        }
      } else {
        setUserProfile(null);
        setIsRegistered(false);
        setUserRole(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const q = query(collection(db, "jobs"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const jobsData = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      })) as JobItem[];
      
      if (jobsData.length === 0 && jobs.length === 0 && auth.currentUser) {
        // Seed initial jobs if Firestore is empty and user is authenticated
        initialJobs.forEach(async (job) => {
          const { id, ...jobData } = job;
          try {
            await setDoc(doc(db, "jobs", id), jobData);
          } catch (error) {
            console.error("Seeding error:", error);
          }
        });
      }
      
      setJobs(jobsData);
      setIsLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "jobs");
    });
    return () => unsubscribe();
  }, [currentUser]); // Added currentUser to dependencies to trigger seeding when user logs in

  useEffect(() => {
    const fetchPosterProfile = async () => {
      if (selectedJob?.userId) {
        try {
          const docRef = doc(db, "users", selectedJob.userId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setPosterProfile(docSnap.data() as UserProfile);
          } else {
            setPosterProfile(null);
          }
        } catch (error) {
          console.error("Error fetching poster profile:", error);
          setPosterProfile(null);
        }
      } else {
        setPosterProfile(null);
      }
    };
    fetchPosterProfile();
  }, [selectedJob]);

  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setShowLanding(false);
      const user = result.user;
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (!userDoc.exists()) {
        setShowRegisterStep(true);
      } else {
        toast.success(`مرحباً بك مجدداً ${user.displayName}`);
      }
    } catch (error) {
      console.error("Login Error:", error);
      toast.error("فشل تسجيل الدخول");
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setShowLanding(true);
      setVerificationId(null);
      setConfirmationResult(null);
      toast.success("تم تسجيل الخروج بنجاح");
    } catch (error) {
      toast.error("فشل تسجيل الخروج");
    }
  };

  const setupRecaptcha = (containerId: string) => {
    if (!(window as any).recaptchaVerifier) {
      (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
        'size': 'invisible',
        'callback': (response: any) => {
          console.log("Recaptcha verified");
        }
      });
    }
  };

  const sendVerificationCode = async (phoneNumber: string, containerId: string) => {
    try {
      setIsVerifying(true);
      setupRecaptcha(containerId);
      const appVerifier = (window as any).recaptchaVerifier;
      
      // Ensure phone number is in international format (e.g., +213...)
      let formattedPhone = phoneNumber.trim();
      if (formattedPhone.startsWith('0')) {
        formattedPhone = '+213' + formattedPhone.substring(1);
      } else if (!formattedPhone.startsWith('+')) {
        formattedPhone = '+213' + formattedPhone;
      }

      const result = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(result);
      toast.success("تم إرسال رمز التحقق إلى هاتفك");
    } catch (error) {
      console.error("SMS Error:", error);
      toast.error("فشل إرسال الرمز. تأكد من صحة الرقم.");
      if ((window as any).recaptchaVerifier) {
        (window as any).recaptchaVerifier.clear();
        (window as any).recaptchaVerifier = null;
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const verifyCode = async () => {
    if (!confirmationResult || !verificationCode) return;
    try {
      setIsVerifying(true);
      await confirmationResult.confirm(verificationCode);
      
      // Update profile in Firestore
      if (currentUser) {
        const userRef = doc(db, "users", currentUser.uid);
        await updateDoc(userRef, { phoneVerified: true });
        if (userProfile) {
          setUserProfile({ ...userProfile, phoneVerified: true });
        }
      }
      
      setConfirmationResult(null);
      setVerificationCode("");
      toast.success("تم التحقق من رقم الهاتف بنجاح!");
    } catch (error) {
      console.error("Verification Error:", error);
      toast.error("رمز التحقق غير صحيح");
    } finally {
      setIsVerifying(false);
    }
  };

  const toggleSaveJob = async (e: any, jobId: string) => {
    e.stopPropagation();
    if (!currentUser) {
      toast.error("يرجى تسجيل الدخول لحفظ الإعلانات");
      handleLogin();
      return;
    }

    const isSaved = userProfile?.savedJobIds?.includes(jobId);
    const userRef = doc(db, "users", currentUser.uid);

    try {
      if (isSaved) {
        await updateDoc(userRef, {
          savedJobIds: arrayRemove(jobId)
        });
        setUserProfile((prev: any) => ({
          ...prev,
          savedJobIds: prev.savedJobIds.filter((id: string) => id !== jobId)
        }));
        toast.success("تمت الإزالة من المحفوظات");
      } else {
        await updateDoc(userRef, {
          savedJobIds: arrayUnion(jobId)
        });
        setUserProfile((prev: any) => ({
          ...prev,
          savedJobIds: [...(prev.savedJobIds || []), jobId]
        }));
        toast.success("تم الحفظ في المحفوظات");
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const handleTagToggle = (tag: string) => {
    if (userRole === "worker") {
      setSelectedTags([tag]); // العامل يختار مهنة واحدة فقط
    } else {
      setSelectedTags(prev => 
        prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
      );
    }
  };

  const triggerLiveNotification = (newJob: JobItem) => {
    toast.custom((t) => (
      <AnimatePresence>
        {t.visible && (
          <motion.div initial={{ y: -100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -100, opacity: 0 }} className="max-w-md w-full bg-white shadow-2xl rounded-3xl p-4 flex items-center gap-4 border border-slate-100">
            <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center text-white"><Bell size={20} /></div>
            <div className="flex-1 text-right">
              <h4 className="text-xs font-black text-slate-900">{newJob.title}</h4>
              <p className="text-[10px] text-orange-600 font-bold">إعلان جديد متوفر الآن</p>
            </div>
            <button onClick={() => toast.dismiss(t.id)} className="bg-slate-100 p-2 rounded-full text-slate-400"><X size={14} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    ));
  };

  const filteredResults = useMemo(() => {
    return jobs.filter((item) => {
      let matchesSearch = true;
      if (search.trim()) {
        const isExact = search.startsWith('"') && search.endsWith('"');
        const term = isExact ? search.slice(1, -1).toLowerCase() : search.toLowerCase();
        
        if (isExact) {
          matchesSearch = item.title.toLowerCase().includes(term) || 
                          item.description.toLowerCase().includes(term);
        } else {
          matchesSearch = item.title.toLowerCase().includes(term) || 
                          item.description.toLowerCase().includes(term) || 
                          item.tags.some(t => t.toLowerCase().includes(term));
        }
      }
      
      const matchesWilaya = wilaya === "" || item.location === wilaya;
      let matchesType = filterType === "all" || item.category === filterType;
      
      if (filterType === "saved") {
        matchesType = userProfile?.savedJobIds?.includes(item.id);
      }

      const matchesProfession = selectedProfession === "" || item.tags.includes(selectedProfession);

      let matchesDate = true;
      const now = Date.now();
      if (dateFilter === "24h") {
        matchesDate = now - item.timestamp <= 24 * 60 * 60 * 1000;
      } else if (dateFilter === "week") {
        matchesDate = now - item.timestamp <= 7 * 24 * 60 * 60 * 1000;
      } else if (dateFilter === "month") {
        matchesDate = now - item.timestamp <= 30 * 24 * 60 * 60 * 1000;
      }

      const matchesExperience = experienceFilter === "" || item.experienceLevel === experienceFilter;
      const matchesContract = contractTypeFilter === "" || item.contractType === contractTypeFilter;
      const matchesPerks = (!perksFilter.lodging || item.perks?.lodging) && 
                           (!perksFilter.food || item.perks?.food) && 
                           (!perksFilter.insurance || item.perks?.insurance);

      return matchesSearch && matchesWilaya && matchesType && matchesProfession && matchesDate && matchesExperience && matchesContract && matchesPerks;
    }).sort((a, b) => {
      return sortBy === "newest" ? b.timestamp - a.timestamp : a.timestamp - b.timestamp;
    });
  }, [search, wilaya, filterType, sortBy, jobs, userProfile, selectedProfession, dateFilter, experienceFilter, contractTypeFilter, perksFilter]);

  const handleDeleteJob = async () => {
    if (!jobToDeleteId) return;
    try {
      await deleteDoc(doc(db, "jobs", jobToDeleteId));
      toast.success("تم حذف الإعلان بنجاح");
      setIsDeleteDialogOpen(false);
      setJobToDeleteId(null);
      setSelectedJob(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `jobs/${jobToDeleteId}`);
    }
  };

  const handlePostJob = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    const jobData = {
      userId: currentUser?.uid,
      category: userRole || "client",
      title: formData.get("title") as string,
      location: formData.get("location") as string,
      phone: formData.get("phone") as string,
      phoneVerified: userProfile?.phoneVerified || false,
      description: formData.get("description") as string,
      salary: formData.get("salary") as string,
      payCycle: formData.get("payCycle") as string,
      experienceLevel: formData.get("experienceLevel") as string,
      contractType: formData.get("contractType") as string,
      skills: (formData.get("skills") as string)?.split(',').map(s => s.trim()).filter(s => s !== "") || [],
      tags: selectedTags,
      perks: { ...perks },
      createdAt: editingJob ? editingJob.createdAt : "الآن",
      timestamp: editingJob ? editingJob.timestamp : Date.now(),
    };

    try {
      if (editingJob) {
        await updateDoc(doc(db, "jobs", editingJob.id), jobData);
        toast.success("تم تحديث الإعلان بنجاح");
      } else {
        const docRef = await addDoc(collection(db, "jobs"), jobData);
        const newJob = { ...jobData, id: docRef.id } as JobItem;
        setTimeout(() => triggerLiveNotification(newJob), 800);
        
        // Trigger Notifications for matching users
        const matchingUsersQuery = query(
          collection(db, "users"),
          where("role", "==", jobData.category === "client" ? "worker" : "client") // Notify opposite roles
        );
        
        const matchingUsers = await getDocs(matchingUsersQuery);
        matchingUsers.docs.forEach(async (userDoc) => {
          const userData = userDoc.data() as UserProfile;
          if (userDoc.id !== currentUser!.uid) {
            const matchesLocation = !userData.notificationSettings?.preferredWilayas || 
                                   userData.notificationSettings.preferredWilayas.length === 0 ||
                                   userData.notificationSettings.preferredWilayas.includes(jobData.location);
            
            if (matchesLocation && userData.notificationSettings?.newJobs !== false) {
              await addDoc(collection(db, "notifications"), {
                userId: userDoc.id,
                title: "فرصة عمل جديدة!",
                message: `تم نشر إعلان جديد في ${jobData.location}: ${jobData.title}`,
                type: "job_alert",
                isRead: false,
                timestamp: Timestamp.now(),
                link: docRef.id
              });
            }
          }
        });

        toast.success("تم نشر الإعلان بنجاح");
      }
    } catch (error) {
      handleFirestoreError(error, editingJob ? OperationType.UPDATE : OperationType.CREATE, editingJob ? `jobs/${editingJob.id}` : "jobs");
    }
    
    setIsPostModalOpen(false);
    setEditingJob(null);
    setSelectedTags([]);
    setPerks({ lodging: false, food: false, transport: false, restDays: false, insurance: false });
  };

  const getCategoryMeta = (cat: string) => {
    switch (cat) {
      case "client": return { label: "صاحب مشروع", icon: <Home size={16}/>, color: "bg-blue-600", light: "bg-blue-50 text-blue-600" };
      case "contractor": return { label: "مقاول", icon: <Building2 size={16}/>, color: "bg-orange-600", light: "bg-orange-50 text-orange-600" };
      case "worker": return { label: "عامل حرفي", icon: <HardHat size={16}/>, color: "bg-green-600", light: "bg-green-50 text-green-600" };
      default: return { label: "غير محدد", icon: <User size={16}/>, color: "bg-slate-500", light: "bg-slate-50 text-slate-600" };
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]" dir="rtl">
      <Toaster position="top-center" />
      
      <AnimatePresence mode="wait">
        {showLanding && !currentUser ? (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <LandingPage onStart={() => setShowLanding(false)} onLogin={handleLogin} appLogo={appLogo} />
          </motion.div>
        ) : (
          <motion.div
            key="app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* Header */}
            <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 bg-slate-900 rounded-xl flex items-center justify-center text-white overflow-hidden">
            {appLogo ? (
              <img src={appLogo} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <Briefcase size={20} />
            )}
          </div>
          <h1 className="text-xl font-black">ورشة</h1>
        </div>
        <div className="flex items-center gap-3">
          {currentUser ? (
            <div className="flex items-center gap-3">
              <div className="hidden md:flex flex-col items-end">
                <span className="text-[10px] font-black text-slate-400 uppercase leading-none mb-1">مرحباً بك</span>
                <span className="text-xs font-black text-slate-900 leading-none">{currentUser.displayName}</span>
              </div>
              
              {/* Notifications Bell */}
              <div className="relative">
                <button 
                  onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                  className={`p-2.5 rounded-xl transition-all relative ${isNotificationOpen ? 'bg-orange-500 text-white shadow-lg shadow-orange-100' : 'bg-slate-100 text-slate-600 hover:bg-orange-50 hover:text-orange-500'}`}
                >
                  <Bell size={20} />
                  {notifications.some(n => !n.isRead) && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[8px] font-black rounded-full flex items-center justify-center border-2 border-white animate-bounce">
                      {notifications.filter(n => !n.isRead).length}
                    </span>
                  )}
                </button>
                
                <AnimatePresence>
                  {isNotificationOpen && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute left-0 mt-3 w-80 bg-white rounded-[2rem] shadow-2xl border border-slate-100 overflow-hidden z-50"
                    >
                      <div className="p-5 border-b bg-slate-50/50 flex items-center justify-between">
                        <h4 className="font-black text-sm">التنبيهات</h4>
                        {notifications.length > 0 && (
                          <button 
                            onClick={async () => {
                              const unread = notifications.filter(n => !n.isRead);
                              for (const n of unread) {
                                await updateDoc(doc(db, "notifications", n.id), { isRead: true });
                              }
                            }}
                            className="text-[10px] font-black text-orange-500 hover:text-orange-600"
                          >
                            تحديد الكل كمقروء
                          </button>
                        )}
                      </div>
                      <div className="max-h-96 overflow-y-auto custom-scrollbar">
                        {notifications.length === 0 ? (
                          <div className="p-10 text-center">
                            <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-300 mx-auto mb-3">
                              <Bell size={24} />
                            </div>
                            <p className="text-xs font-bold text-slate-400">لا توجد تنبيهات حالياً</p>
                          </div>
                        ) : (
                          notifications.map((notif) => (
                            <div 
                              key={notif.id} 
                              onClick={async () => {
                                if (!notif.isRead) {
                                  await updateDoc(doc(db, "notifications", notif.id), { isRead: true });
                                }
                                if (notif.link) {
                                  // Handle link navigation if needed
                                  setIsNotificationOpen(false);
                                }
                              }}
                              className={`p-4 border-b last:border-0 cursor-pointer transition-all hover:bg-slate-50 flex gap-3 ${!notif.isRead ? 'bg-orange-50/30' : ''}`}
                            >
                              <div className={`w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center ${
                                notif.type === 'job_alert' ? 'bg-blue-50 text-blue-500' :
                                notif.type === 'interest' ? 'bg-green-50 text-green-500' : 'bg-slate-50 text-slate-500'
                              }`}>
                                {notif.type === 'job_alert' ? <Briefcase size={18}/> :
                                 notif.type === 'interest' ? <User size={18}/> : <Bell size={18}/>}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h5 className="text-xs font-black text-slate-900 leading-tight mb-1">{notif.title}</h5>
                                <p className="text-[11px] text-slate-500 font-bold leading-relaxed line-clamp-2">{notif.message}</p>
                                <span className="text-[9px] font-black text-slate-300 uppercase mt-2 block">
                                  {new Date(notif.timestamp.toMillis()).toLocaleDateString('ar-DZ', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              {!notif.isRead && <div className="w-2 h-2 bg-orange-500 rounded-full mt-2 flex-shrink-0" />}
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button onClick={() => setIsProfileModalOpen(true)} className="p-2.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-orange-50 hover:text-orange-500 transition-all" title="الملف الشخصي">
                <User size={18} />
              </button>
              <button onClick={handleLogout} className="p-2.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-red-50 hover:text-red-500 transition-all" title="تسجيل الخروج">
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <button onClick={handleLogin} className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-900 rounded-xl text-sm font-black hover:bg-slate-200 transition-all">
              <LogIn size={18} /> دخول
            </button>
          )}
          <button onClick={() => isRegistered ? setIsPostModalOpen(true) : setShowRegisterStep(true)} className="bg-orange-500 text-white px-5 py-2.5 rounded-full text-sm font-black flex items-center gap-2 hover:bg-orange-600 transition-all shadow-lg shadow-orange-100">
            <Plus size={18} /> أضف إعلانك
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Search Bar */}
        <div className="bg-white p-2 sm:p-3 rounded-[2rem] sm:rounded-[3rem] shadow-2xl mb-10 border border-slate-100 flex flex-col lg:flex-row items-stretch gap-2 sm:gap-3">
           <div className="flex-1 relative group">
              <Search className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors" size={20}/>
              <input 
                value={search} 
                onChange={(e)=>setSearch(e.target.value)} 
                type="text" 
                placeholder='ابحث عن "بناء"، "صباغ" أو "مقاولة"...' 
                className="w-full pr-14 pl-12 py-4 sm:py-5 bg-slate-50 rounded-[1.5rem] sm:rounded-[2.2rem] outline-none font-bold focus:ring-2 focus:ring-orange-500/20 focus:bg-white transition-all text-base sm:text-lg" 
              />
              {search && (
                <button 
                  onClick={() => setSearch("")}
                  className="absolute left-4 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-200 rounded-full text-slate-400 transition-colors"
                >
                  <X size={16} />
                </button>
              )}
           </div>
           
           <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
             <div className="relative flex-1 sm:min-w-[180px]">
               <HardHat className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={18}/>
               <select 
                 value={selectedProfession} 
                 onChange={(e)=>setSelectedProfession(e.target.value)} 
                 className="w-full pr-12 pl-8 py-4 sm:py-5 bg-slate-50 rounded-[1.5rem] sm:rounded-[2.2rem] outline-none font-bold border-none cursor-pointer hover:bg-slate-100 focus:ring-2 focus:ring-orange-500/20 transition-all appearance-none text-sm sm:text-base"
               >
                  <option value="">كل المهن</option>
                  {workerProfessions.map(p => <option key={p} value={p}>{p}</option>)}
               </select>
               <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                 <ChevronRight className="rotate-90" size={16} />
               </div>
             </div>

             <div className="relative flex-1 sm:min-w-[180px]">
               <MapPin className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={18}/>
               <select 
                 value={wilaya} 
                 onChange={(e)=>setWilaya(e.target.value)} 
                 className="w-full pr-12 pl-8 py-4 sm:py-5 bg-slate-50 rounded-[1.5rem] sm:rounded-[2.2rem] outline-none font-bold border-none cursor-pointer hover:bg-slate-100 focus:ring-2 focus:ring-orange-500/20 transition-all appearance-none text-sm sm:text-base"
               >
                  <option value="">كل الولايات</option>
                  {wilayas.map(w => <option key={w} value={w}>{w}</option>)}
               </select>
               <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                 <ChevronRight className="rotate-90" size={16} />
               </div>
             </div>

             <div className="relative flex-1 sm:min-w-[180px]">
               <Calendar className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={18}/>
               <select 
                 value={dateFilter} 
                 onChange={(e)=>setDateFilter(e.target.value as any)} 
                 className="w-full pr-12 pl-8 py-4 sm:py-5 bg-slate-50 rounded-[1.5rem] sm:rounded-[2.2rem] outline-none font-bold border-none cursor-pointer hover:bg-slate-100 focus:ring-2 focus:ring-orange-500/20 transition-all appearance-none text-sm sm:text-base"
               >
                  <option value="all">أي وقت</option>
                  <option value="24h">آخر 24 ساعة</option>
                  <option value="week">آخر أسبوع</option>
                  <option value="month">آخر شهر</option>
               </select>
               <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                 <ChevronRight className="rotate-90" size={16} />
               </div>
             </div>

             <div className="flex gap-2">
               <div className="relative flex-1 sm:min-w-[140px]">
                 <select 
                   value={sortBy} 
                   onChange={(e)=>setSortBy(e.target.value as any)} 
                   className="w-full px-4 py-4 sm:py-5 bg-slate-50 rounded-[1.5rem] sm:rounded-[2.2rem] outline-none font-bold border-none cursor-pointer hover:bg-slate-100 focus:ring-2 focus:ring-orange-500/20 transition-all appearance-none text-center text-sm sm:text-base"
                 >
                    <option value="newest">الأحدث</option>
                    <option value="oldest">الأقدم</option>
                 </select>
               </div>

               <button 
                 onClick={() => setIsAdvancedFiltersOpen(!isAdvancedFiltersOpen)}
                 className={`px-6 py-4 sm:py-5 rounded-[1.5rem] sm:rounded-[2.2rem] font-black text-sm flex items-center gap-2 transition-all ${isAdvancedFiltersOpen ? 'bg-orange-500 text-white shadow-lg shadow-orange-100' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
               >
                 <Settings size={18} />
                 <span className="hidden sm:inline">تصفية</span>
               </button>

               {(search || selectedProfession || wilaya || dateFilter !== "all" || experienceFilter || contractTypeFilter || perksFilter.lodging || perksFilter.food || perksFilter.insurance) && (
                 <button 
                   onClick={() => {
                     setSearch("");
                     setSelectedProfession("");
                     setWilaya("");
                     setDateFilter("all");
                     setExperienceFilter("");
                     setContractTypeFilter("");
                     setPerksFilter({ lodging: false, food: false, insurance: false });
                   }}
                   className="p-4 sm:p-5 bg-slate-100 text-slate-500 rounded-[1.5rem] sm:rounded-[2.2rem] hover:bg-red-50 hover:text-red-500 transition-all flex items-center justify-center"
                   title="مسح الفلاتر"
                 >
                   <Trash2 size={20} />
                 </button>
               )}
             </div>
           </div>
        </div>

        {/* Advanced Filters Section */}
        <AnimatePresence>
          {isAdvancedFiltersOpen && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden mb-10"
            >
              <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-xl space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">مستوى الخبرة</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: "", label: "الكل" },
                        { id: "junior", label: "مبتدئ" },
                        { id: "mid", label: "متوسط" },
                        { id: "senior", label: "خبير" },
                      ].map(level => (
                        <button 
                          key={level.id}
                          onClick={() => setExperienceFilter(level.id)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${experienceFilter === level.id ? 'bg-orange-500 text-white border-orange-500 shadow-md' : 'bg-white text-slate-600 border-slate-100 hover:border-orange-200'}`}
                        >
                          {level.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">نوع العقد</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: "", label: "الكل" },
                        { id: "full-time", label: "دوام كامل" },
                        { id: "part-time", label: "دوام جزئي" },
                        { id: "contract", label: "عقد عمل" },
                      ].map(type => (
                        <button 
                          key={type.id}
                          onClick={() => setContractTypeFilter(type.id)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${contractTypeFilter === type.id ? 'bg-orange-500 text-white border-orange-500 shadow-md' : 'bg-white text-slate-600 border-slate-100 hover:border-orange-200'}`}
                        >
                          {type.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">الميزات المتوفرة</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: "lodging", label: "مبيت", icon: <Bed size={14}/> },
                        { id: "food", label: "إطعام", icon: <Coffee size={14}/> },
                        { id: "insurance", label: "تأمين", icon: <ShieldCheck size={14}/> },
                      ].map(perk => (
                        <button 
                          key={perk.id}
                          onClick={() => setPerksFilter({...perksFilter, [perk.id]: !perksFilter[perk.id as keyof typeof perksFilter]})}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-2 ${perksFilter[perk.id as keyof typeof perksFilter] ? 'bg-orange-500 text-white border-orange-500 shadow-md' : 'bg-white text-slate-600 border-slate-100 hover:border-orange-200'}`}
                        >
                          {perk.icon}
                          {perk.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-50 flex justify-end items-center">
                  <p className="text-[10px] font-black text-slate-300 uppercase">تم العثور على {filteredResults.length} نتائج</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Categories Tab */}
        <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
           {[
             {id: "all", label: "الكل", icon: <Globe size={16}/>}, 
             {id: "client", label: "مشاريع", icon: <Home size={16}/>}, 
             {id: "contractor", label: "مقاولين", icon: <Building2 size={16}/>}, 
             {id: "worker", label: "حرفيين", icon: <HardHat size={16}/>},
             {id: "saved", label: "المحفوظات", icon: <Bookmark size={16}/>}
           ].map(tab => (
              <button key={tab.id} onClick={() => setFilterType(tab.id as any)} className={`flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-black whitespace-nowrap transition-all ${filterType === tab.id ? "bg-slate-900 text-white shadow-lg shadow-slate-200" : "bg-white text-slate-500 border border-slate-100"}`}>
                {tab.icon} {tab.label}
              </button>
           ))}
        </div>

        {/* Results */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {isLoading ? (
            <div className="col-span-full flex flex-col items-center justify-center py-20 gap-4">
              <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="font-black text-slate-400">جاري تحميل الإعلانات...</p>
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-20 bg-white rounded-[3rem] border border-dashed border-slate-200">
               <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center text-slate-300 mb-4">
                 {filterType === "saved" ? <Bookmark size={40}/> : <Search size={40}/>}
               </div>
               <h3 className="text-xl font-black text-slate-900 mb-2">
                 {filterType === "saved" ? "لا توجد إعلانات محفوظة" : "لا توجد نتائج للبحث"}
               </h3>
               <p className="text-slate-400 font-bold text-sm">حاول تغيير معايير البحث أو الفلترة</p>
            </div>
          ) : (
            <AnimatePresence>
              {filteredResults.map((item) => {
                const meta = getCategoryMeta(item.category);
                const isSaved = userProfile?.savedJobIds?.includes(item.id);
                return (
                  <motion.div 
                    layout 
                    initial={{ opacity: 0, y: 20 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    exit={{ opacity: 0, scale: 0.95 }}
                    key={item.id} 
                    onClick={() => setSelectedJob(item)}
                    className="bg-white rounded-[2rem] p-6 border border-slate-100 hover:shadow-xl transition-all cursor-pointer group relative overflow-hidden"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex flex-col gap-1">
                        <span className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-[10px] font-black ${meta.light}`}>
                          {meta.icon} {meta.label}
                        </span>
                        {item.phoneVerified && (
                          <span className="flex items-center gap-1 text-[8px] font-black text-green-600 bg-green-50 px-2 py-0.5 rounded-md w-fit">
                            <CheckCircle2 size={10}/> هاتف محقق
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-400 font-bold">{item.createdAt}</span>
                        <button 
                          onClick={(e) => toggleSaveJob(e, item.id)}
                          className={`p-2 rounded-xl transition-all ${isSaved ? "bg-orange-500 text-white shadow-lg shadow-orange-100" : "bg-slate-50 text-slate-400 hover:bg-slate-100"}`}
                        >
                          {isSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                        </button>
                      </div>
                    </div>
                    <h4 className="text-lg font-black mb-2">{item.title}</h4>
                    
                    {/* عرض الكلمات المفتاحية في البطاقة */}
                    <div className="flex flex-wrap gap-1 mb-3">
                      {item.tags?.map(t => (
                        <span key={t} className="text-[9px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md font-bold">#{t}</span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 text-slate-400 text-[11px] font-bold mb-4">
                      <MapPin size={12} className="text-orange-500"/> {item.location}
                    </div>
                    {item.salary && (
                      <div className="bg-orange-50 p-3 rounded-xl mb-4 border border-orange-100/30 flex items-center justify-between">
                         <span className="text-orange-700 font-black">{item.salary} دج</span>
                         <span className="text-[9px] text-orange-400 font-bold uppercase">{item.payCycle === "daily" ? "يومي" : item.payCycle === "weekly" ? "أسبوعي" : "شهري"}</span>
                      </div>
                    )}
                    <p className="text-slate-500 text-sm mb-6 line-clamp-2 leading-relaxed">{item.description}</p>
                    <div className="flex items-center justify-between border-t pt-5">
                      <div className="flex gap-1">
                        {item.perks?.lodging && <div title="مبيت" className="p-1.5 bg-blue-50 text-blue-500 rounded-lg"><Bed size={14}/></div>}
                        {item.perks?.food && <div title="إطعام" className="p-1.5 bg-orange-50 text-orange-500 rounded-lg"><Coffee size={14}/></div>}
                        {item.perks?.transport && <div title="نقل" className="p-1.5 bg-purple-50 text-purple-500 rounded-lg"><Truck size={14}/></div>}
                      </div>
                      <a href={`tel:${item.phone}`} onClick={(e) => e.stopPropagation()} className={`${meta.color} text-white w-10 h-10 rounded-xl flex items-center justify-center shadow-lg active:scale-90 transition-all`}><Phone size={18}/></a>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
      </main>

      {/* --- MODALS --- */}
      <AnimatePresence>
        {/* MODAL التسجيل وتحديد الهوية */}
        {showRegisterStep && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowRegisterStep(false)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xl" />
            <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 50 }} className="relative bg-white w-full max-w-xl rounded-[3rem] p-8 md:p-12 text-center shadow-2xl">
              {!userRole ? (
                <div className="space-y-8">
                  <div>
                    <h3 className="text-3xl font-black mb-2">مرحباً بك في ورشة</h3>
                    <p className="text-slate-500 font-bold text-sm">أولاً، أخبرنا من أنت لنخصص لك التجربة؟</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      { id: "client", label: "صاحب مشروع", icon: <Home size={28}/>, desc: "أبحث عن محترفين" },
                      { id: "contractor", label: "مقاول", icon: <Building2 size={28}/>, desc: "أملك مؤسسة/فريق" },
                      { id: "worker", label: "عامل حرفي", icon: <HardHat size={28}/>, desc: "أبحث عن عمل" },
                    ].map((role) => (
                      <button key={role.id} onClick={() => setUserRole(role.id as any)} className="p-6 rounded-[2rem] border-2 border-slate-50 hover:border-orange-500 hover:bg-orange-50 transition-all group">
                        <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:bg-white text-slate-400 group-hover:text-orange-500 transition-colors">
                          {role.icon}
                        </div>
                        <h4 className="font-black text-slate-800 text-sm">{role.label}</h4>
                        <p className="text-[10px] text-slate-400 mt-1 font-bold leading-tight">{role.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <button onClick={() => setUserRole(null)} className="text-[10px] font-black text-slate-400 hover:text-orange-500 flex items-center gap-1 mx-auto uppercase">
                    ← تغيير نوع الحساب
                  </button>
                  <div className="text-center">
                    <h3 className="text-2xl font-black">إكمال التسجيل</h3>
                    <p className="text-slate-400 font-bold text-xs mt-1">بصفتك: {getCategoryMeta(userRole).label}</p>
                  </div>
                  <form onSubmit={async (e) => { 
                    e.preventDefault(); 
                    const formData = new FormData(e.currentTarget);
                    const name = formData.get("name") as string;
                    const phone = formData.get("phone") as string;
                    
                    if (currentUser) {
                      const profile = {
                        uid: currentUser.uid,
                        displayName: name,
                        email: currentUser.email,
                        role: userRole,
                        phone: phone,
                        savedJobIds: [],
                        portfolio: [],
                        availability: userRole === "worker" ? "available" : undefined
                      };
                      try {
                        await setDoc(doc(db, "users", currentUser.uid), profile);
                        setUserProfile(profile);
                        setIsRegistered(true); 
                        setShowRegisterStep(false); 
                        setIsPostModalOpen(true); 
                      } catch (error) {
                        handleFirestoreError(error, OperationType.WRITE, `users/${currentUser.uid}`);
                      }
                    }
                  }} className="space-y-4">
                    <input name="name" required type="text" defaultValue={currentUser?.displayName || ""} placeholder={userRole === "contractor" ? "اسم المؤسسة / المقاول" : "الاسم الكامل"} className="w-full bg-slate-50 border-none rounded-2xl p-5 outline-none focus:ring-2 focus:ring-orange-500/20 font-bold" />
                    <div className="relative">
                      <input name="phone" required type="tel" placeholder="رقم الهاتف (مثال: 0550...)" className="w-full bg-slate-50 border-none rounded-2xl p-5 outline-none focus:ring-2 focus:ring-orange-500/20 font-bold text-left" />
                      {!userProfile?.phoneVerified && !confirmationResult && (
                        <button 
                          type="button"
                          onClick={(e) => {
                            const phone = (e.currentTarget.previousSibling as HTMLInputElement).value;
                            if (phone) sendVerificationCode(phone, 'recaptcha-container-register');
                            else toast.error("أدخل رقم الهاتف أولاً");
                          }}
                          className="absolute left-4 top-1/2 -translate-y-1/2 px-4 py-2 bg-orange-500 text-white rounded-xl text-[10px] font-black hover:bg-orange-600 transition-all"
                        >
                          {isVerifying ? "جاري الإرسال..." : "تحقق"}
                        </button>
                      )}
                    </div>

                    {confirmationResult && (
                      <div className="space-y-3 p-4 bg-orange-50 rounded-2xl border border-orange-100">
                        <p className="text-[10px] font-black text-orange-600 text-center">أدخل الرمز المكون من 6 أرقام</p>
                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            maxLength={6} 
                            value={verificationCode}
                            onChange={(e) => setVerificationCode(e.target.value)}
                            placeholder="000000" 
                            className="flex-1 bg-white border-none rounded-xl p-3 outline-none text-center font-black tracking-[0.5em]" 
                          />
                          <button 
                            type="button"
                            onClick={verifyCode}
                            className="px-6 bg-slate-900 text-white rounded-xl font-black text-xs"
                          >
                            {isVerifying ? "..." : "تأكيد"}
                          </button>
                        </div>
                      </div>
                    )}
                    
                    <div id="recaptcha-container-register"></div>
                    
                    {userRole === "worker" && (
                      <div className="space-y-2 text-right">
                        <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">الحالة الحالية</label>
                        <select name="availability" className="w-full bg-slate-50 border-none rounded-2xl p-5 outline-none focus:ring-2 focus:ring-orange-500/20 font-bold">
                          <option value="available">متاح للعمل</option>
                          <option value="busy">مشغول حالياً</option>
                          <option value="away">غير متاح</option>
                        </select>
                      </div>
                    )}
                    
                    <button className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black shadow-xl flex items-center justify-center gap-3 active:scale-95 transition-all">
                      تأكيد وانطلاق <ChevronRight size={20}/>
                    </button>
                  </form>
                </div>
              )}
            </motion.div>
          </div>
        )}

        {/* MODAL الملف الشخصي */}
        {isProfileModalOpen && userProfile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setIsProfileModalOpen(false)} className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="relative bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="p-6 border-b flex justify-between items-center bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-slate-900 text-white rounded-xl flex items-center justify-center">
                    <User size={20}/>
                  </div>
                  <div>
                    <h3 className="font-black text-xl leading-none">الملف الشخصي</h3>
                    <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase">تعديل بياناتك المهنية</p>
                  </div>
                </div>
                <button onClick={() => setIsProfileModalOpen(false)} className="p-2 hover:bg-red-50 text-slate-400 rounded-xl transition-all"><X size={20}/></button>
              </div>

              {/* Tabs Navigation */}
              <div className="flex border-b bg-slate-50/30">
                {[
                  { id: "basic", label: "الأساسية", icon: <Settings size={16}/> },
                  { id: "professional", label: "المهنية", icon: <Briefcase size={16}/> },
                  { id: "portfolio", label: "المعرض", icon: <Image size={16}/> },
                  { id: "notifications", label: "التنبيهات", icon: <Bell size={16}/> },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveProfileTab(tab.id as any)}
                    className={`flex-1 flex items-center justify-center gap-2 py-4 text-xs font-black transition-all border-b-2 ${
                      activeProfileTab === tab.id 
                      ? "border-orange-500 text-orange-600 bg-white" 
                      : "border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {tab.icon} {tab.label}
                  </button>
                ))}
              </div>

              <form onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const preferredWilayas = Array.from(formData.getAll("preferredWilayas")) as string[];
                
                const updatedProfile = {
                  ...userProfile,
                  displayName: formData.get("displayName") as string,
                  phone: formData.get("phone") as string,
                  bio: formData.get("bio") as string,
                  availability: formData.get("availability") as string,
                  portfolio: (formData.get("portfolio") as string).split('\n').filter(i => i.trim() !== ''),
                  resumeUrl: formData.get("resumeUrl") as string,
                  certifications: (formData.get("certifications") as string).split('\n').filter(i => i.trim() !== ''),
                  yearsOfExperience: parseInt(formData.get("yearsOfExperience") as string) || 0,
                  notificationSettings: {
                    newJobs: formData.get("notif_newJobs") === "on",
                    messages: formData.get("notif_interest") === "on",
                    preferredWilayas,
                    preferredCategories: [] // Can be extended later
                  }
                };
                try {
                  await updateDoc(doc(db, "users", currentUser!.uid), updatedProfile);
                  setUserProfile(updatedProfile);
                  toast.success("تم تحديث الملف الشخصي بنجاح");
                  setIsProfileModalOpen(false);
                } catch (error) {
                  handleFirestoreError(error, OperationType.UPDATE, `users/${currentUser!.uid}`);
                }
              }} className="flex-1 overflow-y-auto custom-scrollbar">
                <div className="p-8 space-y-6">
                  {activeProfileTab === "basic" && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">الاسم الكامل</label>
                        <input name="displayName" defaultValue={userProfile.displayName} required className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold focus:ring-2 focus:ring-orange-500/20" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 mr-2 uppercase flex items-center justify-between">
                          رقم الهاتف
                          {userProfile.phoneVerified ? (
                            <span className="text-green-500 flex items-center gap-1"><CheckCircle2 size={12}/> محقق</span>
                          ) : (
                            <span className="text-orange-500">غير محقق</span>
                          )}
                        </label>
                        <div className="relative">
                          <input name="phone" defaultValue={userProfile.phone} required className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold focus:ring-2 focus:ring-orange-500/20 text-left" />
                          {!userProfile.phoneVerified && !confirmationResult && (
                            <button 
                              type="button"
                              onClick={(e) => {
                                const phone = (e.currentTarget.previousSibling as HTMLInputElement).value;
                                if (phone) sendVerificationCode(phone, 'recaptcha-container-profile');
                                else toast.error("أدخل رقم الهاتف أولاً");
                              }}
                              className="absolute left-4 top-1/2 -translate-y-1/2 px-4 py-2 bg-orange-500 text-white rounded-xl text-[10px] font-black hover:bg-orange-600 transition-all"
                            >
                              {isVerifying ? "جاري الإرسال..." : "تحقق"}
                            </button>
                          )}
                        </div>
                        {confirmationResult && (
                          <div className="mt-4 space-y-3 p-4 bg-orange-50 rounded-2xl border border-orange-100">
                            <p className="text-[10px] font-black text-orange-600 text-center">أدخل الرمز المكون من 6 أرقام</p>
                            <div className="flex gap-2">
                              <input 
                                type="text" 
                                maxLength={6} 
                                value={verificationCode}
                                onChange={(e) => setVerificationCode(e.target.value)}
                                placeholder="000000" 
                                className="flex-1 bg-white border-none rounded-xl p-3 outline-none text-center font-black tracking-[0.5em]" 
                              />
                              <button 
                                type="button"
                                onClick={verifyCode}
                                className="px-6 bg-slate-900 text-white rounded-xl font-black text-xs"
                              >
                                {isVerifying ? "..." : "تأكيد"}
                              </button>
                            </div>
                          </div>
                        )}
                        <div id="recaptcha-container-profile"></div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">نبذة تعريفية (Bio)</label>
                        <textarea name="bio" defaultValue={userProfile.bio} rows={3} placeholder="اكتب نبذة قصيرة عنك أو عن مؤسستك..." className="w-full bg-slate-50 border-none rounded-2xl p-5 outline-none font-bold resize-none"></textarea>
                      </div>
                    </motion.div>
                  )}

                  {activeProfileTab === "professional" && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">الحالة الحالية</label>
                        <select name="availability" defaultValue={userProfile.availability} className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold focus:ring-2 focus:ring-orange-500/20">
                          <option value="available">متاح للعمل</option>
                          <option value="busy">مشغول حالياً</option>
                          <option value="away">غير متاح</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">سنوات الخبرة</label>
                          <input name="yearsOfExperience" type="number" defaultValue={userProfile.yearsOfExperience} placeholder="0" className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold focus:ring-2 focus:ring-orange-500/20" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">رابط السيرة الذاتية (CV)</label>
                          <input name="resumeUrl" type="url" defaultValue={userProfile.resumeUrl} placeholder="https://..." className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold focus:ring-2 focus:ring-orange-500/20 text-left" />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">الشهادات المهنية (شهادة في كل سطر)</label>
                        <textarea name="certifications" defaultValue={userProfile.certifications?.join('\n')} rows={4} placeholder="أدخل أسماء الشهادات التي حصلت عليها..." className="w-full bg-slate-50 border-none rounded-2xl p-5 outline-none font-bold resize-none"></textarea>
                      </div>
                    </motion.div>
                  )}

                  {activeProfileTab === "portfolio" && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                      <div className="bg-orange-50 p-6 rounded-3xl border border-orange-100 flex gap-4 items-start">
                        <div className="p-3 bg-white rounded-2xl text-orange-500 shadow-sm">
                          <Info size={24}/>
                        </div>
                        <div>
                          <h4 className="font-black text-orange-900 text-sm">نصيحة للمحترفين</h4>
                          <p className="text-[11px] text-orange-700 font-bold mt-1 leading-relaxed">إضافة روابط لصور أعمالك السابقة تزيد من فرص تواصل الزبائن معك بنسبة 70%. يمكنك استخدام مواقع مثل Google Drive أو Imgur لرفع صورك.</p>
                        </div>
                      </div>
                      <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100 flex gap-4 items-start">
                        <div className="p-3 bg-white rounded-2xl text-blue-500 shadow-sm">
                          <Info size={24}/>
                        </div>
                        <div>
                          <h4 className="font-black text-blue-900 text-sm">اقتراح للتطوير</h4>
                          <p className="text-[11px] text-blue-700 font-bold mt-1 leading-relaxed">يمكنك تحسين قسم معرض الأعمال بالسماح للمستخدمين برفع صور أو فيديوهات متعددة لكل مشروع، وتمكين تصنيف عناصر المعرض حسب نوع المشروع (مثل: 'سكني'، 'تجاري'، 'تصميم داخلي').</p>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">معرض الأعمال (رابط لكل سطر)</label>
                        <textarea name="portfolio" defaultValue={userProfile.portfolio?.join('\n')} rows={8} placeholder="أدخل روابط لصور أعمالك السابقة..." className="w-full bg-slate-50 border-none rounded-2xl p-5 outline-none font-bold resize-none"></textarea>
                      </div>
                    </motion.div>
                  )}

                  {activeProfileTab === "notifications" && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                          <div>
                            <h4 className="text-xs font-black text-slate-900">تنبيهات الوظائف الجديدة</h4>
                            <p className="text-[10px] text-slate-400 font-bold">تلقي إشعارات عند نشر وظائف تناسب تخصصك</p>
                          </div>
                          <input type="checkbox" name="notif_newJobs" defaultChecked={userProfile.notificationSettings?.newJobs !== false} className="w-5 h-5 accent-orange-500" />
                        </div>
                        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                          <div>
                            <h4 className="text-xs font-black text-slate-900">تنبيهات الاهتمام</h4>
                            <p className="text-[10px] text-slate-400 font-bold">تلقي إشعارات عندما يهتم شخص ما بإعلانك</p>
                          </div>
                          <input type="checkbox" name="notif_interest" defaultChecked={userProfile.notificationSettings?.messages !== false} className="w-5 h-5 accent-orange-500" />
                        </div>
                      </div>
                      
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">الولايات المفضلة للتنبيهات</label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-4 bg-slate-50 rounded-2xl max-h-40 overflow-y-auto custom-scrollbar">
                          {wilayas.map(w => (
                            <label key={w} className="flex items-center gap-2 text-[10px] font-bold text-slate-600">
                              <input 
                                type="checkbox" 
                                name="preferredWilayas" 
                                value={w} 
                                defaultChecked={userProfile.notificationSettings?.preferredWilayas?.includes(w)}
                                className="w-3 h-3 accent-orange-500" 
                              />
                              {w}
                            </label>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </form>

              <div className="p-6 border-t bg-slate-50/50">
                <button 
                  onClick={() => (document.querySelector('form') as HTMLFormElement).requestSubmit()}
                  className="w-full bg-slate-900 text-white py-5 rounded-[1.5rem] font-black shadow-xl active:scale-95 transition-all flex items-center justify-center gap-3"
                >
                  حفظ التغييرات <CheckCircle2 size={20}/>
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* MODAL النشر المحدث بالكلمات المفتاحية */}
        {isPostModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => { setIsPostModalOpen(false); setEditingJob(null); setSelectedTags([]); setPerks({ lodging: false, food: false, transport: false, restDays: false, insurance: false }); }} className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="relative bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden">
              <div className="p-6 border-b flex justify-between items-center bg-slate-50/50">
                <h3 className="font-black text-xl">{editingJob ? "تعديل الإعلان" : "نشر إعلان جديد"}</h3>
                <button onClick={() => { setIsPostModalOpen(false); setEditingJob(null); setSelectedTags([]); setPerks({ lodging: false, food: false, transport: false, restDays: false, insurance: false }); }} className="p-2 hover:bg-red-50 text-slate-400 rounded-xl transition-all"><X size={20}/></button>
              </div>
              <form onSubmit={handlePostJob} className="p-8 space-y-6 max-h-[75vh] overflow-y-auto custom-scrollbar">
                
                {/* قسم الكلمات المفتاحية (Tags) */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-400 mr-2 uppercase flex items-center gap-1">
                    <Tag size={12}/> {userRole === "worker" ? "حدد تخصصك (كلمة مفتاحية):" : "اختر التخصصات المطلوبة:"}
                  </label>
                  <div className="flex flex-wrap gap-2 p-4 bg-slate-50 rounded-[2rem] border border-dashed border-slate-200">
                    {(userRole === "client" ? projectCategories : workerProfessions).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleTagToggle(tag)}
                        className={`px-4 py-2 rounded-xl text-[11px] font-black transition-all ${
                          selectedTags.includes(tag) 
                          ? "bg-orange-500 text-white shadow-md scale-105" 
                          : "bg-white text-slate-500 border border-slate-100 hover:border-orange-200"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                   <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">عنوان الإعلان</label>
                   <input 
                     name="title" 
                     required 
                     key={selectedTags.join(',') + (editingJob?.id || 'new')} // لضمان تحديث الحقل عند تغير التاغز أو الإعلان
                     defaultValue={
                       editingJob ? editingJob.title : (
                       selectedTags.length > 0 
                       ? `${userRole === "worker" ? "حرفي" : "مطلوب"} ${selectedTags.join(" و ")}` 
                       : ""
                       )
                     }
                     placeholder="مثال: مطلوب بناء محترف" 
                     className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold focus:ring-2 focus:ring-orange-500/20" 
                   />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">الولاية</label>
                      <select name="location" defaultValue={editingJob?.location || ""} className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold">
                        {wilayas.map(w => <option key={w} value={w}>{w}</option>)}
                      </select>
                   </div>
                   <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">رقم الهاتف</label>
                      <input name="phone" required type="tel" defaultValue={editingJob?.phone || ""} placeholder="05/06/07..." className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold text-left" />
                   </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">مستوى الخبرة</label>
                    <select name="experienceLevel" defaultValue={editingJob?.experienceLevel || ""} className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold focus:ring-2 focus:ring-orange-500/20">
                      <option value="">غير محدد</option>
                      <option value="junior">مبتدئ (0-2 سنوات)</option>
                      <option value="mid">متوسط (2-5 سنوات)</option>
                      <option value="senior">خبير (+5 سنوات)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">نوع العقد</label>
                    <select name="contractType" defaultValue={editingJob?.contractType || ""} className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold focus:ring-2 focus:ring-orange-500/20">
                      <option value="">غير محدد</option>
                      <option value="full-time">دوام كامل</option>
                      <option value="part-time">دوام جزئي</option>
                      <option value="contract">عقد عمل (مشروع)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                   <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">المهارات المطلوبة (فواصل بين الكلمات)</label>
                   <input 
                     name="skills" 
                     defaultValue={editingJob?.skills?.join(', ')} 
                     placeholder="مثال: لياسة، بناء آجر، قراءة مخططات..." 
                     className="w-full bg-slate-50 border-none rounded-2xl p-4 outline-none font-bold focus:ring-2 focus:ring-orange-500/20" 
                   />
                </div>

                {(userRole === "contractor" || userRole === "worker") && (
                  <div className="space-y-4 bg-slate-50 p-6 rounded-[2rem] border border-slate-100">
                    <h4 className="text-[11px] font-black text-slate-900 uppercase">الميزات المتوفرة (اختياري):</h4>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: "lodging", label: "مبيت", icon: <Bed size={14}/> },
                        { id: "food", label: "إطعام", icon: <Coffee size={14}/> },
                        { id: "transport", label: "نقل", icon: <Truck size={14}/> },
                        { id: "insurance", label: "تأمين", icon: <ShieldCheck size={14}/> },
                      ].map((perk) => (
                        <label key={perk.id} className="flex items-center gap-2 p-3 bg-white rounded-xl border border-transparent hover:border-orange-200 cursor-pointer transition-all shadow-sm">
                          <input type="checkbox" checked={perks[perk.id as keyof typeof perks]} className="w-4 h-4 accent-orange-500" onChange={(e) => setPerks({...perks, [perk.id as keyof typeof perks]: e.target.checked})} />
                          <span className="text-[11px] font-black flex items-center gap-1">{perk.icon} {perk.label}</span>
                        </label>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-4 pt-2">
                       <input name="salary" type="number" defaultValue={editingJob?.salary || ""} placeholder="الأجر (دج)" className="w-full bg-white border-none rounded-xl p-4 outline-none font-bold text-sm" />
                       <select name="payCycle" defaultValue={editingJob?.payCycle || "daily"} className="bg-white border-none rounded-xl p-4 outline-none font-bold text-sm">
                          <option value="daily">يومي</option>
                          <option value="weekly">أسبوعي</option>
                          <option value="monthly">شهري</option>
                       </select>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 mr-2 uppercase">وصف دقيق</label>
                    <textarea name="description" required rows={4} defaultValue={editingJob?.description || ""} placeholder="اكتب تفاصيل إعلانك هنا..." className="w-full bg-slate-50 border-none rounded-2xl p-5 outline-none font-bold resize-none"></textarea>
                </div>

                <button className="w-full bg-orange-500 text-white py-5 rounded-[1.5rem] font-black shadow-xl shadow-orange-100 hover:bg-orange-600 transition-all flex items-center justify-center gap-3">
                  <CheckCircle2 size={22}/> {editingJob ? "حفظ التعديلات" : "انشر الآن مجاناً"}
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {/* --- DRAWER تفاصيل الإعلان --- */}
        {selectedJob && (
          <div className="fixed inset-0 z-[60] flex justify-end">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setSelectedJob(null)} 
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ x: "100%" }} 
              animate={{ x: 0 }} 
              exit={{ x: "100%" }} 
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative bg-white w-full max-w-lg h-full shadow-2xl overflow-y-auto custom-scrollbar flex flex-col"
            >
              <div className="p-6 border-b flex justify-between items-center sticky top-0 bg-white/80 backdrop-blur-md z-10">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${getCategoryMeta(selectedJob.category).color}`}>
                    {getCategoryMeta(selectedJob.category).icon}
                  </div>
                  <h3 className="font-black text-lg">تفاصيل الإعلان</h3>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={(e) => toggleSaveJob(e, selectedJob.id)}
                    className={`p-2 rounded-xl transition-all ${userProfile?.savedJobIds?.includes(selectedJob.id) ? "bg-orange-500 text-white shadow-lg shadow-orange-100" : "hover:bg-slate-100 text-slate-400"}`}
                    title={userProfile?.savedJobIds?.includes(selectedJob.id) ? "إزالة من المحفوظات" : "حفظ"}
                  >
                    {userProfile?.savedJobIds?.includes(selectedJob.id) ? <BookmarkCheck size={20}/> : <Bookmark size={20}/>}
                  </button>
                  {selectedJob.userId === currentUser?.uid && (
                    <>
                      <button 
                        onClick={() => {
                          setEditingJob(selectedJob);
                          setSelectedTags(selectedJob.tags);
                          setPerks(selectedJob.perks || { lodging: false, food: false, transport: false, restDays: false, insurance: false });
                          setIsPostModalOpen(true);
                          setSelectedJob(null);
                        }}
                        className="p-2 hover:bg-slate-100 text-slate-400 rounded-xl transition-all"
                        title="تعديل"
                      >
                        <Briefcase size={20}/>
                      </button>
                      <button 
                        onClick={() => {
                          setJobToDeleteId(selectedJob.id);
                          setIsDeleteDialogOpen(true);
                        }}
                        className="p-2 hover:bg-red-50 text-red-400 rounded-xl transition-all"
                        title="حذف"
                      >
                        <Trash2 size={20}/>
                      </button>
                    </>
                  )}
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(window.location.href);
                      toast.success("تم نسخ رابط الإعلان");
                    }}
                    className="p-2 hover:bg-slate-100 text-slate-400 rounded-xl transition-all"
                    title="مشاركة"
                  >
                    <Globe size={20}/>
                  </button>
                  <button onClick={() => setSelectedJob(null)} className="p-2 hover:bg-slate-100 text-slate-400 rounded-xl transition-all">
                    <X size={20}/>
                  </button>
                </div>
              </div>

              <div className="p-8 space-y-8 flex-1">
                {/* معلومات صاحب الإعلان (جديد) */}
                {posterProfile && (
                  <div className="bg-slate-50 p-6 rounded-[2.5rem] border border-slate-100 space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 bg-white rounded-[1.5rem] flex items-center justify-center text-slate-400 shadow-sm border border-slate-100 relative">
                          <User size={32} />
                          {posterProfile.role === "worker" && (
                            <div className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-lg flex items-center justify-center text-white shadow-md ${
                              posterProfile.availability === "available" ? "bg-green-500" :
                              posterProfile.availability === "busy" ? "bg-orange-500" : "bg-red-500"
                            }`}>
                              <CheckCircle2 size={14} />
                            </div>
                          )}
                        </div>
                        <div>
                          <h4 className="font-black text-xl text-slate-900">{posterProfile.displayName}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] font-black text-slate-400 uppercase bg-white px-2 py-0.5 rounded-md border border-slate-100">{getCategoryMeta(posterProfile.role).label}</span>
                            {posterProfile.yearsOfExperience !== undefined && posterProfile.yearsOfExperience > 0 && (
                              <span className="text-[10px] font-black text-blue-500 uppercase bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">خبرة {posterProfile.yearsOfExperience} سنوات</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={async () => {
                            if (!currentUser) {
                              toast.error("يرجى تسجيل الدخول أولاً");
                              return;
                            }
                            try {
                              await addDoc(collection(db, "notifications"), {
                                userId: posterProfile.uid,
                                title: "شخص مهتم بإعلانك!",
                                message: `${currentUser.displayName} مهتم بمشروعك: ${selectedJob.title}`,
                                type: "interest",
                                isRead: false,
                                timestamp: Timestamp.now(),
                                link: selectedJob.id
                              });
                              toast.success("تم إرسال اهتمامك لصاحب الإعلان");
                            } catch (error) {
                              handleFirestoreError(error, OperationType.CREATE, "notifications");
                            }
                          }}
                          className="w-12 h-12 bg-blue-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-100 hover:bg-blue-600 transition-all active:scale-90"
                          title="أنا مهتم"
                        >
                          <Plus size={20} />
                        </button>
                        <a href={`tel:${posterProfile.phone}`} className="w-12 h-12 bg-orange-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-orange-100 hover:bg-orange-600 transition-all active:scale-90">
                          <Phone size={20} />
                        </a>
                      </div>
                    </div>

                    {posterProfile.bio && (
                      <div className="bg-white p-4 rounded-2xl border border-slate-100">
                        <p className="text-xs text-slate-600 font-bold leading-relaxed">{posterProfile.bio}</p>
                      </div>
                    )}

                    {posterProfile.role === "worker" && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {posterProfile.resumeUrl && (
                            <a 
                              href={posterProfile.resumeUrl} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="flex items-center gap-3 p-4 bg-white rounded-2xl border border-slate-100 shadow-sm hover:border-orange-200 transition-all group"
                            >
                              <div className="p-2 bg-orange-50 text-orange-500 rounded-xl group-hover:bg-orange-500 group-hover:text-white transition-colors"><FileText size={18}/></div>
                              <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase leading-none">السيرة الذاتية</p>
                                <p className="text-xs font-black text-slate-700 mt-1">عرض الملف المهني</p>
                              </div>
                            </a>
                          )}
                          {posterProfile.certifications && posterProfile.certifications.length > 0 && (
                            <div className="flex items-center gap-3 p-4 bg-white rounded-2xl border border-slate-100 shadow-sm">
                              <div className="p-2 bg-blue-50 text-blue-500 rounded-xl"><Award size={18}/></div>
                              <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase leading-none">الشهادات</p>
                                <p className="text-xs font-black text-slate-700 mt-1">{posterProfile.certifications.length} شهادات</p>
                              </div>
                            </div>
                          )}
                        </div>

                        {posterProfile.certifications && posterProfile.certifications.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {posterProfile.certifications.map((cert, idx) => (
                              <span key={idx} className="px-3 py-1.5 bg-slate-100 rounded-xl text-[10px] font-bold text-slate-600 border border-slate-200/50">
                                {cert}
                              </span>
                            ))}
                          </div>
                        )}

                        {posterProfile.portfolio && posterProfile.portfolio.length > 0 && (
                          <div className="space-y-3">
                            <h5 className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-2">
                              <Image size={14}/> معرض الأعمال السابقة:
                            </h5>
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                              {posterProfile.portfolio.map((item, idx) => (
                                <div key={idx} className="aspect-square group relative overflow-hidden rounded-2xl border border-slate-100 shadow-sm">
                                  {item.startsWith('http') ? (
                                    <>
                                      <img 
                                        src={item} 
                                        alt={`Portfolio ${idx}`} 
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover transition-transform group-hover:scale-110 cursor-zoom-in"
                                        onClick={() => window.open(item, '_blank')}
                                      />
                                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                        <Search size={16} className="text-white" />
                                      </div>
                                    </>
                                  ) : (
                                    <div className="w-full h-full bg-white flex items-center justify-center p-2 text-center text-[9px] font-bold text-slate-500 leading-tight">
                                      {item}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <span className={`px-3 py-1 rounded-lg text-[10px] font-black ${getCategoryMeta(selectedJob.category).light}`}>
                      {getCategoryMeta(selectedJob.category).label}
                    </span>
                    {selectedJob.phoneVerified && (
                      <span className="flex items-center gap-1 text-[10px] font-black text-green-600 bg-green-50 px-3 py-1 rounded-lg">
                        <CheckCircle2 size={12}/> هاتف محقق
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 font-bold">{selectedJob.createdAt}</span>
                  </div>
                  <h2 className="text-3xl font-black text-slate-900 leading-tight mb-4">{selectedJob.title}</h2>
                  <div className="flex flex-wrap gap-2 mb-6">
                    {selectedJob.tags?.map(t => (
                      <span key={t} className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-lg font-bold">#{t}</span>
                    ))}
                  </div>

                  {(selectedJob.experienceLevel || selectedJob.contractType || (selectedJob.skills && selectedJob.skills.length > 0)) && (
                    <div className="flex flex-wrap gap-3 mb-8">
                      {selectedJob.experienceLevel && (
                        <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
                          <Award size={14} />
                          <span className="text-[11px] font-black uppercase">
                            {selectedJob.experienceLevel === "junior" ? "مبتدئ" : selectedJob.experienceLevel === "mid" ? "متوسط" : "خبير"}
                          </span>
                        </div>
                      )}
                      {selectedJob.contractType && (
                        <div className="flex items-center gap-2 px-4 py-2 bg-purple-50 text-purple-600 rounded-xl border border-purple-100">
                          <FileText size={14} />
                          <span className="text-[11px] font-black uppercase">
                            {selectedJob.contractType === "full-time" ? "دوام كامل" : selectedJob.contractType === "part-time" ? "دوام جزئي" : "عقد عمل"}
                          </span>
                        </div>
                      )}
                      {selectedJob.skills?.map(skill => (
                        <div key={skill} className="flex items-center gap-2 px-4 py-2 bg-slate-50 text-slate-600 rounded-xl border border-slate-100">
                          <span className="text-[11px] font-black uppercase">{skill}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100">
                    <div className="flex items-center gap-2 text-slate-400 text-[10px] font-black uppercase mb-1">
                      <MapPin size={14} className="text-orange-500"/> الموقع
                    </div>
                    <div className="text-lg font-black text-slate-800">{selectedJob.location}</div>
                  </div>
                  {selectedJob.salary && (
                    <div className="bg-orange-50 p-5 rounded-3xl border border-orange-100/30">
                      <div className="flex items-center gap-2 text-orange-400 text-[10px] font-black uppercase mb-1">
                        <Wallet size={14} className="text-orange-500"/> الأجر
                      </div>
                      <div className="text-lg font-black text-orange-700">
                        {selectedJob.salary} دج <span className="text-[10px] opacity-60">/ {selectedJob.payCycle === "daily" ? "يومي" : selectedJob.payCycle === "weekly" ? "أسبوعي" : "شهري"}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-black text-slate-900 uppercase tracking-wider">وصف الإعلان</h4>
                  <div className="text-slate-600 leading-relaxed font-medium whitespace-pre-wrap bg-slate-50 p-6 rounded-3xl border border-slate-100 min-h-[150px]">
                    {selectedJob.description}
                  </div>
                </div>

                {selectedJob.perks && (
                  <div className="space-y-4">
                    <h4 className="text-sm font-black text-slate-900 uppercase tracking-wider">المميزات المتوفرة</h4>
                    <div className="grid grid-cols-2 gap-3">
                      {selectedJob.perks.lodging && (
                        <div className="flex items-center gap-3 p-4 bg-blue-50/50 rounded-2xl border border-blue-100/50">
                          <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center"><Bed size={16}/></div>
                          <span className="text-sm font-black text-blue-700">مبيت متوفر</span>
                        </div>
                      )}
                      {selectedJob.perks.food && (
                        <div className="flex items-center gap-3 p-4 bg-orange-50/50 rounded-2xl border border-orange-100/50">
                          <div className="w-8 h-8 bg-orange-100 text-orange-600 rounded-lg flex items-center justify-center"><Coffee size={16}/></div>
                          <span className="text-sm font-black text-orange-700">إطعام متوفر</span>
                        </div>
                      )}
                      {selectedJob.perks.transport && (
                        <div className="flex items-center gap-3 p-4 bg-purple-50/50 rounded-2xl border border-purple-100/50">
                          <div className="w-8 h-8 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center"><Truck size={16}/></div>
                          <span className="text-sm font-black text-purple-700">نقل متوفر</span>
                        </div>
                      )}
                      {selectedJob.perks.insurance && (
                        <div className="flex items-center gap-3 p-4 bg-green-50/50 rounded-2xl border border-green-100/50">
                          <div className="w-8 h-8 bg-green-100 text-green-600 rounded-lg flex items-center justify-center"><ShieldCheck size={16}/></div>
                          <span className="text-sm font-black text-green-700">تأمين عمل</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="pt-8 border-t">
                  <button 
                    onClick={() => toast.error("سيتم مراجعة الإعلان من قبل الإدارة")}
                    className="text-[10px] font-black text-slate-400 hover:text-red-500 flex items-center gap-1 transition-colors"
                  >
                    <ShieldCheck size={12}/> الإبلاغ عن محتوى غير لائق
                  </button>
                </div>
              </div>

              <div className="p-6 border-t bg-slate-50/50 sticky bottom-0 backdrop-blur-md flex gap-3">
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(selectedJob.phone);
                    toast.success("تم نسخ رقم الهاتف");
                  }}
                  className="bg-white border border-slate-200 text-slate-600 p-5 rounded-2xl hover:bg-slate-50 transition-all active:scale-95"
                  title="نسخ الرقم"
                >
                  <Plus size={24} className="rotate-45" />
                </button>
                <a 
                  href={`tel:${selectedJob.phone}`} 
                  className={`flex-1 py-5 rounded-2xl flex items-center justify-center gap-3 text-white font-black text-lg shadow-xl transition-all active:scale-95 ${getCategoryMeta(selectedJob.category).color}`}
                >
                  <Phone size={24}/> اتصل الآن: {selectedJob.phone}
                </a>
              </div>
            </motion.div>
          </div>
        )}

        {/* MODAL تأكيد الحذف */}
        {isDeleteDialogOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsDeleteDialogOpen(false)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="relative bg-white w-full max-w-sm rounded-[2rem] p-8 text-center shadow-2xl">
              <div className="w-16 h-16 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-black mb-2">هل أنت متأكد؟</h3>
              <p className="text-slate-500 font-bold text-sm mb-8">لا يمكن التراجع عن هذه العملية بعد الحذف.</p>
              <div className="flex gap-3">
                <button onClick={() => setIsDeleteDialogOpen(false)} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-black text-sm hover:bg-slate-200 transition-all">إلغاء</button>
                <button onClick={handleDeleteJob} className="flex-1 py-3 bg-red-500 text-white rounded-xl font-black text-sm hover:bg-red-600 transition-all shadow-lg shadow-red-100">حذف الآن</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}