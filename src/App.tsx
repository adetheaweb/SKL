/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { 
  Printer, 
  User, 
  School, 
  LayoutDashboard, 
  FileEdit, 
  Database, 
  Settings, 
  Search,
  BookOpen,
  Plus,
  Trash2,
  ChevronRight,
  Save,
  LogIn,
  LogOut,
  RefreshCw,
  Download,
  Upload,
  FileText
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { auth, db, signInWithGoogle } from "./lib/firebase";
import { onAuthStateChanged, signOut, User as FirebaseUser } from "firebase/auth";
import { collection, addDoc, getDocs, query, where, serverTimestamp, orderBy, Timestamp, doc, updateDoc, deleteDoc } from "firebase/firestore";

interface Subject {
  id: string;
  name: string;
  score: number;
}

interface StudentData {
  ministryName: string;
  provinceName: string;
  schoolName: string;
  schoolAddress: string;
  studentName: string;
  studentId: string;
  nisn: string;
  birthPlace: string;
  birthDate: string;
  parentName: string;
  principalName: string;
  principalNip: string;
  letterDate: string;
  letterNumber: string;
  photo?: string;
  schoolLogo?: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"preview" | "input" | "database" | "settings">("preview");
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [graduates, setGraduates] = useState<any[]>([]);
  const [isLoadingDB, setIsLoadingDB] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateStart, setDateStart] = useState("");
  const [dateEnd, setDateEnd] = useState("");
  const [data, setData] = useState<StudentData>({
    ministryName: "KEMENTERIAN PENDIDIKAN, KEBUDAYAAN, RISET, DAN TEKNOLOGI",
    provinceName: "PROVINSI DKI JAKARTA",
    schoolName: "SMA NEGERI 01 JAKARTA PUSAT",
    schoolAddress: "Jl. Budi Utomo No.7, Sawah Besar, Kota Jakarta Pusat, DKI Jakarta 10710",
    studentName: "ANDHIKA PRATAMA PUTRA",
    studentId: "192004052",
    nisn: "0056782341",
    birthPlace: "Jakarta",
    birthDate: "2005-05-14",
    parentName: "Suparman Santoso",
    principalName: "Dr. H. Mulyadi, M.Pd",
    principalNip: "19720814 199803 1 002",
    letterDate: "2024-05-06",
    letterNumber: "421.3/001/SMAN1/2024",
    schoolLogo: "",
  });

  const [subjects, setSubjects] = useState<Subject[]>([
    { id: "1", name: "Pendidikan Agama & Budi Pekerti", score: 90 },
    { id: "2", name: "Pendidikan Pancasila & Kewarganegaraan", score: 88 },
    { id: "3", name: "Bahasa Indonesia", score: 92 },
    { id: "4", name: "Matematika (Wajib)", score: 85 },
    { id: "5", name: "Sejarah Indonesia", score: 87 },
    { id: "6", name: "Bahasa Inggris", score: 89 },
    { id: "7", name: "Fisika / Kimia / Biologi (Peminatan)", score: 94 },
  ]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setData(prev => ({ ...prev, [name]: value }));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500000) { // 500KB limit for base64 storage
        alert("Ukuran foto terlalu besar. Gunakan foto di bawah 500KB.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setData(prev => ({ ...prev, photo: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500000) {
        alert("Ukuran logo terlalu besar. Gunakan di bawah 500KB.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setData(prev => ({ ...prev, schoolLogo: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubjectChange = (id: string, field: keyof Subject, value: string | number) => {
    setSubjects(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const addSubject = () => {
    const newId = Math.random().toString(36).substr(2, 9);
    setSubjects(prev => [...prev, { id: newId, name: "Mata Pelajaran Baru", score: 0 }]);
  };

  const removeSubject = (id: string) => {
    setSubjects(prev => prev.filter(s => s.id !== id));
  };

  const averageScore = Math.round(subjects.reduce((sum, s) => sum + Number(s.score), 0) / (subjects.length || 1) * 100) / 100;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error(error);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const saveToDatabase = async () => {
    if (!user) {
      alert("Silakan login terlebih dahulu untuk menyimpan ke database.");
      return;
    }

    // Validation
    const requiredFields: (keyof StudentData)[] = [
      "studentName", "studentId", "nisn", "birthPlace", "birthDate", 
      "parentName", "schoolName", "principalName", "letterDate", "letterNumber"
    ];
    
    const missingFields = requiredFields.filter(f => !data[f]);
    if (missingFields.length > 0) {
      alert(`Mohon isi field berikut: ${missingFields.join(", ")}`);
      return;
    }

    if (subjects.length === 0) {
      alert("Mohon tambahkan setidaknya satu mata pelajaran.");
      return;
    }

    setIsSaving(true);
    try {
      const graduateData = {
        ...data,
        subjects,
        averageScore,
        status: "LULUS",
        createdBy: user.uid,
        userEmail: user.email,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, "graduates", editingId), graduateData);
        alert("Data berhasil diperbarui!");
      } else {
        await addDoc(collection(db, "graduates"), {
          ...graduateData,
          createdAt: serverTimestamp(),
        });
        alert("Data berhasil disimpan ke database!");
      }
      
      setEditingId(null);
      fetchGraduates();
    } catch (error) {
      console.error("Error saving to database:", error);
      alert("Gagal menyimpan data.");
    } finally {
      setIsSaving(false);
    }
  };

  const deleteRecord = async (id: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus data ini?")) return;
    try {
      await deleteDoc(doc(db, "graduates", id));
      fetchGraduates();
    } catch (error) {
      console.error("Error deleting:", error);
      alert("Gagal menghapus data.");
    }
  };

  const fetchGraduates = async () => {
    if (!user) return;
    setIsLoadingDB(true);
    try {
      const q = query(
        collection(db, "graduates"),
        where("createdBy", "==", user.uid),
        orderBy("createdAt", "desc")
      );
      const querySnapshot = await getDocs(q);
      const records = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setGraduates(records);
    } catch (error) {
      console.error("Error fetching graduates:", error);
    } finally {
      setIsLoadingDB(false);
    }
  };

  useEffect(() => {
    if (activeTab === "database") {
      fetchGraduates();
    }
  }, [activeTab, user]);

  const loadFromRecord = (record: any) => {
    const { subjects: s, createdAt, updatedAt, id, createdBy, userEmail, averageScore: avg, status, ...rest } = record;
    setData(rest);
    setSubjects(s);
    setEditingId(null); 
    setActiveTab("preview");
  };

  const handlePrintRecord = (record: any) => {
    const { subjects: s, createdAt, updatedAt, id, createdBy, userEmail, averageScore: avg, status, ...rest } = record;
    setData(rest);
    setSubjects(s);
    setEditingId(null);
    setActiveTab("preview");
    // Wait for state to update and render before printing
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const handleEdit = (record: any) => {
    const { subjects: s, createdAt, updatedAt, id, createdBy, userEmail, averageScore: avg, status, ...rest } = record;
    setData(rest);
    setSubjects(s);
    setEditingId(id);
    setActiveTab("input");
  };

  const filteredGraduates = graduates.filter(g => {
    const matchesSearch = g.studentName.toLowerCase().includes(searchTerm.toLowerCase()) || g.nisn.includes(searchTerm);
    if (!matchesSearch) return false;

    if (dateStart || dateEnd) {
      const createdAt = g.createdAt instanceof Timestamp ? g.createdAt.toDate() : new Date();
      if (dateStart && createdAt < new Date(dateStart)) return false;
      if (dateEnd && createdAt > new Date(dateEnd)) {
        // Add 23:59:59 to dateEnd to include the whole day
        const end = new Date(dateEnd);
        end.setHours(23, 59, 59);
        if (createdAt > end) return false;
      }
    }
    return true;
  });

  const downloadCSVTemplate = () => {
    const headers = [
      "Nama Siswa", "Nomor Induk", "NISN", "Tempat Lahir", "Tanggal Lahir (YYYY-MM-DD)", 
      "Nama Orang Tua", "Nomor Surat", "Tanggal Surat (YYYY-MM-DD)", "NIP Kepala Sekolah", "Nama Kepala Sekolah"
    ];
    const sampleData = [
      ["BUDI SANTOSO", "12345/001", "0061234567", "Jakarta", "2006-05-20", "Slamet Santoso", "421/001/SMAN1/2024", "2024-05-06", data.principalNip, data.principalName],
      ["SITI AMINAH", "12345/002", "0067654321", "Bandung", "2006-06-15", "Ahmad", "421/002/SMAN1/2024", "2024-05-06", data.principalNip, data.principalName]
    ];
    const csvContent = [headers.join(","), ...sampleData.map(row => row.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "template_data_siswa.csv");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split("\n");
      // Skip header
      if (lines.length > 1) {
        const firstEntry = lines[1].split(",");
        if (firstEntry.length >= 8) {
          setData(prev => ({
            ...prev,
            studentName: firstEntry[0]?.trim() || prev.studentName,
            studentId: firstEntry[1]?.trim() || prev.studentId,
            nisn: firstEntry[2]?.trim() || prev.nisn,
            birthPlace: firstEntry[3]?.trim() || prev.birthPlace,
            birthDate: firstEntry[4]?.trim() || prev.birthDate,
            parentName: firstEntry[5]?.trim() || prev.parentName,
            letterNumber: firstEntry[6]?.trim() || prev.letterNumber,
            letterDate: firstEntry[7]?.trim() || prev.letterDate,
            principalNip: firstEntry[8]?.trim() || prev.principalNip,
            principalName: firstEntry[9]?.trim() || prev.principalName,
          }));
          setActiveTab("input");
          alert("Data berhasil diimpor ke form! Silakan periksa kembali.");
        }
      }
    };
    reader.readAsText(file);
  };

  const applySubjectTemplate = (type: 'IPA' | 'IPS') => {
    const templates = {
      IPA: [
        { id: '1', name: 'Pendidikan Agama dan Budi Pekerti', score: '85' },
        { id: '2', name: 'Pendidikan Pancasila dan Kewarganegaraan', score: '88' },
        { id: '3', name: 'Bahasa Indonesia', score: '82' },
        { id: '4', name: 'Matematika (Umum)', score: '80' },
        { id: '5', name: 'Sejarah Indonesia', score: '84' },
        { id: '6', name: 'Bahasa Inggris', score: '86' },
        { id: '7', name: 'Seni Budaya', score: '90' },
        { id: '8', name: 'Matematika (Peminatan)', score: '78' },
        { id: '9', name: 'Biologi', score: '82' },
        { id: '10', name: 'Fisika', score: '80' },
        { id: '11', name: 'Kimia', score: '81' },
      ],
      IPS: [
        { id: '1', name: 'Pendidikan Agama dan Budi Pekerti', score: '85' },
        { id: '2', name: 'Pendidikan Pancasila dan Kewarganegaraan', score: '88' },
        { id: '3', name: 'Bahasa Indonesia', score: '82' },
        { id: '4', name: 'Matematika (Umum)', score: '80' },
        { id: '5', name: 'Sejarah Indonesia', score: '90' },
        { id: '6', name: 'Bahasa Inggris', score: '86' },
        { id: '7', name: 'Seni Budaya', score: '90' },
        { id: '8', name: 'Geografi', score: '84' },
        { id: '9', name: 'Sejarah (Peminatan)', score: '88' },
        { id: '10', name: 'Ekonomi', score: '85' },
        { id: '11', name: 'Sosiologi', score: '83' },
      ]
    };
    setSubjects(templates[type]);
  };

  const handlePrint = () => {
    setActiveTab("preview");
    setIsPrinting(true);
    // Ensure the document is ready for printing and show feedback
    setTimeout(() => {
      window.print();
      setIsPrinting(false);
    }, 1000);
  };

  return (
    <div className="flex h-screen bg-[#E2E8F0] font-sans text-[#1E293B] overflow-hidden print:block print:h-auto print:bg-white print:overflow-visible">
      
      {/* Sidebar - Hidden on print */}
      <aside className="w-[280px] bg-[#1E293B] text-[#F8FAFC] p-6 flex flex-col border-r border-[#0F172A] print:hidden shrink-0">
        <div className="text-2xl font-bold mb-10 flex items-center gap-2">
          Adethea<span className="text-[#60A5FA]">_SKL</span>
        </div>

        <nav className="flex flex-col gap-2 flex-grow">
          <button 
            onClick={() => setActiveTab("preview")}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all duration-200 ${activeTab === "preview" ? "bg-[#2563EB]" : "bg-[#334155] hover:bg-slate-700"}`}
          >
            <LayoutDashboard size={18} />
            Pratinjau Dokumen
          </button>
          <button 
            onClick={() => setActiveTab("input")}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all duration-200 ${activeTab === "input" ? "bg-[#2563EB]" : "bg-[#334155] hover:bg-slate-700"}`}
          >
            <FileEdit size={18} />
            Input Nilai Siswa
          </button>
          <button 
            onClick={() => setActiveTab("database")}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all duration-200 ${activeTab === "database" ? "bg-[#2563EB]" : "bg-[#334155] hover:bg-slate-700"}`}
          >
            <Database size={18} />
            Database Kelulusan
          </button>
          <button 
            onClick={() => setActiveTab("settings")}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all duration-200 ${activeTab === "settings" ? "bg-[#2563EB]" : "bg-[#334155] hover:bg-slate-700"}`}
          >
            <Settings size={18} />
            Pengaturan Blangko
          </button>

          <div className="mt-8">
            <p className="text-[11px] text-[#94A3B8] uppercase tracking-[1px] mb-2 font-bold">Pencarian Cepat</p>
            <div className="bg-[#0F172A] p-2 rounded flex items-center gap-2">
              <Search size={14} className="text-[#475569]" />
              <input 
                type="text" 
                placeholder="Ketik Nama / NISN..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent border-none text-xs focus:ring-0 w-full placeholder:text-[#475569]"
              />
            </div>
          </div>
        </nav>

        <div className="mt-6">
          <p className="text-[11px] text-[#94A3B8] uppercase tracking-[1px] mb-2 font-bold">Aksi Cepat Data</p>
          <div className="flex flex-col gap-2">
            <button 
              onClick={downloadCSVTemplate}
              className="flex items-center gap-2 text-[10px] font-bold text-emerald-400 hover:text-emerald-300 transition-all px-2 py-1 bg-[#0F172A] rounded border border-emerald-900/50"
            >
              <Download size={14} />
              Unduh Template CSV
            </button>
            <label className="flex items-center gap-2 text-[10px] font-bold text-blue-400 hover:text-blue-300 transition-all px-2 py-1 bg-[#0F172A] rounded border border-blue-900/50 cursor-pointer">
              <Upload size={14} />
              Impor Data Siswa
              <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        <div className="mt-auto flex flex-col gap-2">
          {user ? (
            <div className="bg-[#0F172A] p-3 rounded-lg">
              <div className="flex items-center gap-3 mb-3">
                <img src={user.photoURL || ""} alt={user.displayName || ""} className="w-8 h-8 rounded-full border border-[#334155]" />
                <div className="flex-grow min-w-0">
                  <p className="text-xs font-bold truncate">{user.displayName}</p>
                  <p className="text-[10px] text-[#94A3B8] truncate">{user.email}</p>
                </div>
              </div>
              <button 
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 bg-[#334155] hover:bg-red-900 text-white text-[10px] py-1.5 rounded transition-all"
              >
                <LogOut size={12} />
                Keluar
              </button>
            </div>
          ) : (
            <button 
              onClick={handleLogin}
              className="w-full flex items-center justify-center gap-2 bg-[#334155] hover:bg-slate-700 text-white text-xs py-3 rounded-lg transition-all"
            >
              <LogIn size={16} />
              Masuk dengan Google
            </button>
          )}

          <button 
            disabled={!user || isSaving}
            onClick={saveToDatabase}
            className={`w-full flex items-center justify-center gap-2 py-3 rounded-lg font-bold transition-all ${!user || isSaving ? "bg-[#334155] text-slate-500 cursor-not-allowed" : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg"}`}
          >
            <Save size={18} />
            {isSaving ? "Menyimpan..." : editingId ? "Perbarui Data" : "Simpan ke DB"}
          </button>

          {editingId && (
            <button 
              onClick={() => {
                setEditingId(null);
                setData({
                  ...data,
                  studentName: "",
                  studentId: "",
                  nisn: "",
                  birthPlace: "",
                  birthDate: "",
                  parentName: "",
                  photo: undefined
                });
                setSubjects([]);
              }}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all"
            >
              <Trash2 size={14} />
              Batal Edit (Baru)
            </button>
          )}
          
          <button 
            onClick={handlePrint}
            disabled={isPrinting}
            className={`w-full py-3 rounded-lg font-bold transition-all shadow-lg flex items-center justify-center gap-2 ${isPrinting ? "bg-slate-500 cursor-wait" : "bg-[#2563EB] hover:bg-[#1D4ED8] text-white"}`}
          >
            {isPrinting ? (
              <>
                <RefreshCw size={18} className="animate-spin" />
                MENYIAPKAN...
              </>
            ) : (
              "CETAK DOKUMEN (PDF)"
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-grow overflow-y-auto print:overflow-visible print:p-0 custom-scrollbar flex justify-center items-start p-10 print:p-0">
        
        <div className="flex flex-col gap-4 max-w-full print:block print:w-full">
          {/* Print Button (Screen Only) */}
          {activeTab === "preview" && (
            <div className="flex justify-end print:hidden">
              <button 
                onClick={handlePrint}
                disabled={isPrinting}
                className={`flex items-center gap-2 px-6 py-2 rounded-lg shadow-lg font-bold text-sm transition-all ${isPrinting ? "bg-slate-500 cursor-wait text-white" : "bg-emerald-600 hover:bg-emerald-700 text-white"}`}
              >
                {isPrinting ? (
                  <>
                    <RefreshCw size={18} className="animate-spin" />
                    MEMPROSES...
                  </>
                ) : (
                  <>
                    <Printer size={18} />
                    CETAK SKL SEKARANG
                  </>
                )}
              </button>
            </div>
          )}

          {/* Certificate Paper */}
          {activeTab !== "database" && activeTab !== "settings" && (
            <div 
              className="certificate-paper w-[595px] h-fit bg-white shadow-[0_25px_50px_-12px_rgba(0,0,0,0.15)] p-10 flex flex-col box-border border border-[#CBD5E1] relative print:shadow-none print:border-none print:m-0 print:p-8 print:w-full"
            >
              {/* Header School */}
              <div className="flex items-center gap-4 border-b-[3px] border-double border-[#1E293B] pb-3 mb-5">
                {data.schoolLogo && (
                  <div className="w-[80px] h-[80px] flex-shrink-0">
                    <img src={data.schoolLogo} alt="School Logo" className="w-full h-full object-contain" />
                  </div>
                )}
                <div className={`flex-grow text-center ${!data.schoolLogo ? 'w-full' : ''}`}>
                  <h2 className="text-[14px] font-bold uppercase leading-tight">{data.ministryName}</h2>
                  <h2 className="text-[13px] font-bold uppercase leading-tight">{data.provinceName}</h2>
                  <h1 className="text-[18px] font-bold uppercase leading-tight mt-1">{data.schoolName}</h1>
                  <p className="text-[10px] mt-1 text-[#475569] leading-tight">{data.schoolAddress}</p>
                </div>
                {/* Space for symmetry if logo exists */}
                {data.schoolLogo && <div className="w-[80px] h-[80px] invisible"></div>}
              </div>

              {/* Document Title */}
              <h2 className="text-center text-[18px] font-bold underline uppercase mb-6 tracking-wide">Surat Keterangan Lulus</h2>

              {/* Student Info */}
              <div className="mb-5 text-[13px] leading-[1.6]">
                <p className="mb-3">Yang bertanda tangan di bawah ini, Kepala {data.schoolName} menerangkan bahwa:</p>
                
                <div className="space-y-1">
                  <div className="flex">
                    <span className="w-40 font-medium">Nama Lengkap</span>
                    <span className="mr-2">:</span>
                    <span className="flex-grow uppercase font-bold">{data.studentName}</span>
                  </div>
                  <div className="flex">
                    <span className="w-40 font-medium">Tempat, Tgl Lahir</span>
                    <span className="mr-2">:</span>
                    <span className="flex-grow">{data.birthPlace}, {new Date(data.birthDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                  </div>
                  <div className="flex">
                    <span className="w-40 font-medium">Nama Orang Tua</span>
                    <span className="mr-2">:</span>
                    <span className="flex-grow">{data.parentName}</span>
                  </div>
                  <div className="flex">
                    <span className="w-40 font-medium">Nomor Induk Siswa</span>
                    <span className="mr-2">:</span>
                    <span className="flex-grow">{data.studentId}</span>
                  </div>
                  <div className="flex">
                    <span className="w-40 font-medium">NISN</span>
                    <span className="mr-2">:</span>
                    <span className="flex-grow">{data.nisn}</span>
                  </div>
                </div>

                <p className="mt-3">Berdasarkan hasil Rapat Pleno Dewan Guru tertanggal 4 Mei 2024, yang bersangkutan dinyatakan <span className="font-bold">LULUS</span> dengan rincian nilai sebagai berikut:</p>
              </div>

              {/* Grade Table */}
              <table className="w-full border-collapse border border-[#1E293B] text-[12px] mb-5">
                <thead>
                  <tr className="bg-[#F1F5F9]">
                    <th className="border border-[#1E293B] p-2 text-center font-bold">Mata Pelajaran</th>
                    <th className="border border-[#1E293B] p-2 text-center w-20 font-bold">Nilai Angka</th>
                    <th className="border border-[#1E293B] p-2 text-center w-20 font-bold">Predikat</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((s) => (
                    <tr key={s.id}>
                      <td className="border border-[#1E293B] px-3 py-2">{s.name}</td>
                      <td className="border border-[#1E293B] px-3 py-2 text-center font-bold">{s.score}</td>
                      <td className="border border-[#1E293B] px-3 py-2 text-center">
                        {s.score >= 90 ? "A" : s.score >= 80 ? "B" : s.score >= 70 ? "C" : "D"}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-[#F8FAFC]">
                    <td className="border border-[#1E293B] px-3 py-2 text-right pr-4 uppercase tracking-tighter">Rata-rata</td>
                    <td className="border border-[#1E293B] px-3 py-2 text-center">{averageScore}</td>
                    <td className="border border-[#1E293B] px-3 py-2 text-center">
                      {averageScore >= 90 ? "A" : averageScore >= 80 ? "B" : averageScore >= 70 ? "C" : "D"}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Signature & Photo Block */}
              <div className="mt-auto flex justify-between items-end text-[13px] text-center">
                {/* Photo Area (Bottom Left) */}
                <div className="w-[80px] h-[100px] border border-slate-300 rounded-[2px] flex items-center justify-center text-slate-300 text-[9px] font-bold uppercase print:border-slate-800 print:text-slate-800 overflow-hidden bg-slate-50 ml-4 mb-2">
                  {data.photo ? (
                    <img src={data.photo} alt="Student" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center leading-tight">
                      <span>PAS FOTO</span>
                      <span>3 x 4</span>
                    </div>
                  )}
                </div>

                {/* Signature Area (Bottom Right) */}
                <div className="w-[200px]">
                  <p>Jakarta, {data.letterDate ? new Date(data.letterDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : "(Tanggal)"}</p>
                  <p className="mb-14">Kepala Sekolah,</p>
                  <p className="font-bold underline uppercase">{data.principalName}</p>
                  <p className="">NIP. {data.principalNip}</p>
                </div>
              </div>
            </div>
          )}

          {/* Database Tab */}
          <AnimatePresence>
            {activeTab === "database" && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="w-[800px] bg-white rounded-lg border border-[#CBD5E1] shadow-sm p-8 print:hidden"
              >
                <div className="flex flex-col gap-4 mb-8 border-b border-[#E2E8F0] pb-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold flex items-center gap-3">
                      <Database className="text-[#2563EB]" /> Database Kelulusan
                    </h2>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={downloadCSVTemplate}
                        className="flex items-center gap-2 text-xs font-bold text-emerald-600 hover:bg-emerald-50 px-3 py-1.5 rounded border border-emerald-200 transition-all"
                      >
                        <Download size={14} />
                        Unduh Template CSV
                      </button>
                      <label className="flex items-center gap-2 text-xs font-bold text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded border border-blue-200 transition-all cursor-pointer">
                        <Upload size={14} />
                        Impor CSV
                        <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
                      </label>
                      <button 
                        onClick={fetchGraduates}
                        className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:bg-slate-50 px-3 py-1.5 rounded border border-slate-200 transition-all"
                      >
                        <RefreshCw size={14} className={isLoadingDB ? "animate-spin" : ""} />
                        Muat Ulang
                      </button>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Cari Nama/NISN</label>
                      <div className="relative">
                        <Search className="absolute left-2 top-1.5 text-slate-400" size={14} />
                        <input 
                          type="text" 
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          placeholder="Ketik disini..."
                          className="w-full pl-8 pr-2 py-1.5 bg-white border border-slate-200 rounded text-xs outline-none focus:border-blue-400"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Mulai Tanggal</label>
                      <input 
                        type="date" 
                        value={dateStart}
                        onChange={(e) => setDateStart(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-xs outline-none focus:border-blue-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Sampai Tanggal</label>
                      <input 
                        type="date" 
                        value={dateEnd}
                        onChange={(e) => setDateEnd(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-xs outline-none focus:border-blue-400"
                      />
                    </div>
                  </div>
                </div>

                {!user ? (
                  <div className="text-center py-20 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    <LogIn size={48} className="mx-auto text-slate-300 mb-4" />
                    <p className="text-slate-500 font-medium">Silakan masuk untuk mengakses database Anda</p>
                    <button 
                      onClick={handleLogin}
                      className="mt-4 bg-[#2563EB] text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 transition-all"
                    >
                      Masuk dengan Google
                    </button>
                  </div>
                ) : isLoadingDB ? (
                  <div className="flex items-center justify-center py-40">
                    <RefreshCw size={40} className="animate-spin text-[#2563EB]" />
                  </div>
                ) : filteredGraduates.length === 0 ? (
                  <div className="text-center py-20 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    <Search size={48} className="mx-auto text-slate-300 mb-4" />
                    <p className="text-slate-500 font-medium">Tidak ada data ditemukan</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left border-b border-[#E2E8F0]">
                          <th className="pb-3 font-bold text-[#475569]">Nama Siswa</th>
                          <th className="pb-3 font-bold text-[#475569]">NISN</th>
                          <th className="pb-3 font-bold text-[#475569]">Rata-rata</th>
                          <th className="pb-3 font-bold text-[#475569]">Tanggal Simpan</th>
                          <th className="pb-3 font-bold text-[#475569] text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredGraduates.map((g) => (
                          <tr key={g.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                            <td className="py-4 font-bold">{g.studentName}</td>
                            <td className="py-4 text-[#475569]">{g.nisn}</td>
                            <td className="py-4">
                              <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-black border border-emerald-100">
                                {g.averageScore}
                              </span>
                            </td>
                            <td className="py-4 text-[#94A3B8] text-xs">
                              {g.createdAt instanceof Timestamp ? g.createdAt.toDate().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Baru saja'}
                            </td>
                            <td className="py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button 
                                  onClick={() => handleEdit(g)}
                                  className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-700 text-[10px] font-bold px-3 py-1.5 rounded hover:bg-slate-200 transition-all border border-slate-200"
                                >
                                  Edit
                                </button>
                                <button 
                                  onClick={() => loadFromRecord(g)}
                                  className="inline-flex items-center gap-1.5 bg-slate-100 text-[#2563EB] text-[10px] font-bold px-3 py-1.5 rounded hover:bg-blue-50 transition-all border border-blue-100"
                                >
                                  Lihat
                                </button>
                                <button 
                                  onClick={() => handlePrintRecord(g)}
                                  className="inline-flex items-center gap-1.5 bg-[#2563EB] text-white text-[10px] font-bold px-3 py-1.5 rounded hover:bg-blue-700 transition-all shadow-sm"
                                >
                                  <Printer size={12} />
                                  Cetak
                                </button>
                                <button 
                                  onClick={() => deleteRecord(g.id)}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded bg-red-50 text-red-600 hover:bg-red-100 transition-all border border-red-100"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Settings Tab */}
          <AnimatePresence>
            {activeTab === "settings" && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="w-[600px] bg-white rounded-lg border border-[#CBD5E1] shadow-sm p-8 print:hidden"
              >
                <div className="flex items-center justify-between mb-8 border-b border-[#E2E8F0] pb-4">
                  <h2 className="text-xl font-bold flex items-center gap-3">
                    <Settings className="text-[#2563EB]" /> Pengaturan Blangko
                  </h2>
                </div>

                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4">
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 mb-2">
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-3">Logo Instansi / Sekolah</label>
                      <div className="flex items-center gap-4">
                        <div className="w-20 h-20 border-2 border-dashed border-slate-300 rounded flex items-center justify-center bg-white overflow-hidden">
                          {data.schoolLogo ? (
                            <img src={data.schoolLogo} alt="Preview" className="w-full h-full object-contain" />
                          ) : (
                            <School className="text-slate-200" size={32} />
                          )}
                        </div>
                        <div className="flex-grow">
                          <input 
                            type="file" 
                            accept="image/*"
                            onChange={handleLogoUpload}
                            className="text-xs file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700"
                          />
                          <p className="text-[10px] text-slate-400 mt-2">Gunakan format PNG/JPG transparan untuk hasil terbaik.</p>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Nama Kementerian</label>
                      <input 
                        type="text" 
                        name="ministryName"
                        value={data.ministryName}
                        onChange={handleInputChange}
                        placeholder="Contoh: KEMENTERIAN PENDIDIKAN, KEBUDAYAAN..."
                        className="w-full p-2 border border-[#CBD5E1] rounded text-sm focus:ring-1 focus:ring-[#2563EB] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Nama Provinsi / Wilayah</label>
                      <input 
                        type="text" 
                        name="provinceName"
                        value={data.provinceName}
                        onChange={handleInputChange}
                        placeholder="Contoh: PROVINSI DKI JAKARTA"
                        className="w-full p-2 border border-[#CBD5E1] rounded text-sm focus:ring-1 focus:ring-[#2563EB] outline-none"
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-6">
                    <h3 className="text-sm font-bold mb-4 text-slate-800">Identitas Kepala Sekolah & Satuan Pendidikan</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nama Sekolah</label>
                        <input 
                          type="text" 
                          name="schoolName"
                          value={data.schoolName}
                          onChange={handleInputChange}
                          className="w-full p-2 border border-[#CBD5E1] rounded text-sm outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nama Kepala Sekolah</label>
                        <input 
                          type="text" 
                          name="principalName"
                          value={data.principalName}
                          onChange={handleInputChange}
                          className="w-full p-2 border border-[#CBD5E1] rounded text-sm outline-none"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">NIP Kepala Sekolah</label>
                        <input 
                          type="text" 
                          name="principalNip"
                          value={data.principalNip}
                          onChange={handleInputChange}
                          className="w-full p-2 border border-[#CBD5E1] rounded text-sm outline-none"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Alamat Lengkap Sekolah</label>
                        <textarea 
                          name="schoolAddress"
                          value={data.schoolAddress}
                          onChange={handleInputChange}
                          rows={3}
                          className="w-full p-2 border border-[#CBD5E1] rounded text-sm outline-none resize-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex gap-3">
                    <div className="bg-blue-500 text-white p-2 rounded-full h-fit">
                      <LayoutDashboard size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-blue-900">Konfigurasi Berhasil</p>
                      <p className="text-xs text-blue-700 mt-1">Data di atas akan menjadi data default untuk setiap SKL yang Anda buat. Pastikan data sudah benar.</p>
                      <button 
                        onClick={() => setActiveTab("preview")}
                        className="mt-3 bg-blue-600 text-white px-4 py-1.5 rounded text-xs font-bold hover:bg-blue-700 transition-all"
                      >
                        Kembali ke Pratinjau
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form Panel - Only visible on "input" tab */}
          <AnimatePresence>
            {activeTab === "input" && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="w-[400px] flex flex-col gap-6 print:hidden"
              >
                <div className="bg-white p-6 rounded-lg border border-[#CBD5E1] shadow-sm">
                  <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
                    <h2 className="text-sm font-bold flex items-center gap-2 text-slate-800">
                      <FileText size={16} className="text-[#2563EB]" /> {editingId ? "Edit Data" : "Input Baru"}
                    </h2>
                    <div className="flex gap-1">
                      <button 
                        onClick={() => applySubjectTemplate('IPA')}
                        className="text-[9px] font-bold bg-blue-50 text-blue-600 px-2 py-1 rounded hover:bg-blue-100 border border-blue-200 uppercase"
                      >
                        IPA
                      </button>
                      <button 
                        onClick={() => applySubjectTemplate('IPS')}
                        className="text-[9px] font-bold bg-orange-50 text-orange-600 px-2 py-1 rounded hover:bg-orange-100 border border-orange-200 uppercase"
                      >
                        IPS
                      </button>
                    </div>
                  </div>

                  <h3 className="text-xs font-bold uppercase text-[#2563EB] mb-4 flex items-center gap-2">
                    <School size={14} /> Data Sekolah
                  </h3>
                  <div className="space-y-3">
                    <input 
                      type="text" 
                      name="schoolName"
                      value={data.schoolName}
                      onChange={handleInputChange}
                      placeholder="Nama Sekolah"
                      className="w-full text-xs p-2 border border-[#CBD5E1] rounded focus:ring-1 focus:ring-[#2563EB] outline-none"
                    />
                    <textarea 
                      name="schoolAddress"
                      value={data.schoolAddress}
                      onChange={handleInputChange}
                      placeholder="Alamat Sekolah"
                      rows={2}
                      className="w-full text-xs p-2 border border-[#CBD5E1] rounded focus:ring-1 focus:ring-[#2563EB] outline-none resize-none"
                    />
                  </div>
                </div>

                {/* Student Data */}
                <div className="bg-white p-6 rounded-lg border border-[#CBD5E1] shadow-sm">
                  <h3 className="text-xs font-bold uppercase text-[#2563EB] mb-4 flex items-center gap-2">
                    <User size={14} /> Data Siswa
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <input 
                      type="text" 
                      name="studentName"
                      value={data.studentName}
                      onChange={handleInputChange}
                      placeholder="Nama Lengkap"
                      className="col-span-2 w-full text-xs p-2 border border-[#CBD5E1] rounded focus:ring-1 focus:ring-[#2563EB] outline-none"
                    />
                    <input 
                      type="text" 
                      name="birthPlace"
                      value={data.birthPlace}
                      onChange={handleInputChange}
                      placeholder="Tempat Lahir"
                      className="w-full text-xs p-2 border border-[#CBD5E1] rounded focus:ring-1 focus:ring-[#2563EB] outline-none"
                    />
                    <input 
                      type="date" 
                      name="birthDate"
                      value={data.birthDate}
                      onChange={handleInputChange}
                      className="w-full text-xs p-2 border border-[#CBD5E1] rounded focus:ring-1 focus:ring-[#2563EB] outline-none"
                    />
                    <input 
                      type="text" 
                      name="studentId"
                      value={data.studentId}
                      onChange={handleInputChange}
                      placeholder="NIS"
                      className="w-full text-xs p-2 border border-[#CBD5E1] rounded focus:ring-1 focus:ring-[#2563EB] outline-none"
                    />
                    <input 
                      type="text" 
                      name="nisn"
                      value={data.nisn}
                      onChange={handleInputChange}
                      placeholder="NISN"
                      className="w-full text-xs p-2 border border-[#CBD5E1] rounded focus:ring-1 focus:ring-[#2563EB] outline-none"
                    />
                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Unggah Foto Siswa (3x4)</label>
                      <input 
                        type="file" 
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="w-full text-[10px] p-1 border border-[#CBD5E1] rounded outline-none file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-[10px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Grades */}
                <div className="bg-white p-6 rounded-lg border border-[#CBD5E1] shadow-sm flex flex-col max-h-[400px]">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xs font-bold uppercase text-[#2563EB] flex items-center gap-2">
                      <BookOpen size={14} /> Daftar Nilai
                    </h3>
                    <button onClick={addSubject} className="text-blue-600 hover:text-blue-800"><Plus size={16}/></button>
                  </div>
                  <div className="space-y-2 overflow-y-auto pr-1 custom-scrollbar">
                    {subjects.map((s) => (
                      <div key={s.id} className="flex gap-2 items-center group">
                        <input 
                          type="text" 
                          value={s.name}
                          onChange={(e) => handleSubjectChange(s.id, 'name', e.target.value)}
                          className="flex-grow text-[11px] p-1.5 border border-[#CBD5E1] rounded outline-none focus:border-blue-400"
                        />
                        <input 
                          type="number" 
                          value={s.score}
                          onChange={(e) => handleSubjectChange(s.id, 'score', Number(e.target.value))}
                          className="w-12 text-[11px] p-1.5 border border-[#CBD5E1] rounded outline-none text-center focus:border-blue-400"
                        />
                        <button onClick={() => removeSubject(s.id)} className="text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <style>{`
        @media print {
          aside, nav, button, .motion-div, .print\\:hidden { display: none !important; }
          body { background: white !important; }
          main { background: white !important; overflow: visible !important; width: 100% !important; p: 0 !important; }
          .flex { display: block !important; }
          .certificate-paper { 
            box-shadow: none !important; 
            border: none !important; 
            margin: 0 auto !important; 
            padding: 0 !important;
            width: 100% !important;
          }
          @page { margin: 1cm; size: A4; }
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #CBD5E1;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94A3B8;
        }
      `}</style>
    </div>
  );
}
