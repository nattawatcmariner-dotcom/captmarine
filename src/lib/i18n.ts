import { Language, ModuleKey } from "@/types/domain";

type Dictionary = {
  appName: string;
  welcome: string;
  subtitle: string;
  createVessel: string;
  tankerType: string;
  vesselName: string;
  imoNumber: string;
  saveDraft: string;
  generateSummary: string;
  exportCSV: string;
  exportExcel: string;
  draftSaved: string;
  noObservation: string;
  observationsTitle: string;
  aiSummaryTitle: string;
  upload: string;
  chooseFiles: string;
  maxFiles: string;
  moduleTitles: Record<ModuleKey, string>;
};

export const dictionaries: Record<Language, Dictionary> = {
  th: {
    appName: "CAPT MARINE",
    welcome: "ยินดีต้อนรับสู่ CAPT MARINE SIRE2.0 Readiness Platform",
    subtitle:
      "ระบบเตรียมความพร้อมการตรวจ SIRE2.0 สำหรับ Oil and Chemical Tanker โดยใช้ AI ช่วยตรวจความสอดคล้องของข้อมูลเพื่อให้ทีมเรือโฟกัสด้านความรู้และสภาพเรือจริง",
    createVessel: "สร้าง Vessel",
    tankerType: "Tanker Type",
    vesselName: "ชื่อเรือ",
    imoNumber: "IMO Number",
    saveDraft: "Save Draft",
    generateSummary: "AI Generate Summary",
    exportCSV: "Export CSV",
    exportExcel: "Export Excel",
    draftSaved: "บันทึก Draft สำเร็จ",
    noObservation: "ยังไม่พบ observation",
    observationsTitle: "Observation Draft",
    aiSummaryTitle: "AI Summary พร้อม Copy",
    upload: "อัปโหลดไฟล์",
    chooseFiles: "เลือกไฟล์",
    maxFiles: "รองรับสูงสุด",
    moduleTitles: {
      hvpq: "HVPQ Analysis",
      certificate: "Vessel Certificate Check",
      crew: "Crew Matrix",
      piq: "PIQ",
      photo: "Vessel Photograph",
      q88: "Q88 Version 6",
      "pre-sire": "Pre-SIRE2.0",
    },
  },
  en: {
    appName: "CAPT MARINE",
    welcome: "Welcome to CAPT MARINE SIRE2.0 Readiness Platform",
    subtitle:
      "An AI-assisted preparation system for SIRE2.0 inspections on Oil and Chemical Tankers, accelerating cross-check tasks so onboard teams can focus on competence and vessel condition.",
    createVessel: "Create Vessel",
    tankerType: "Tanker Type",
    vesselName: "Vessel Name",
    imoNumber: "IMO Number",
    saveDraft: "Save Draft",
    generateSummary: "AI Generate Summary",
    exportCSV: "Export CSV",
    exportExcel: "Export Excel",
    draftSaved: "Draft saved",
    noObservation: "No observations yet",
    observationsTitle: "Observation Draft",
    aiSummaryTitle: "AI Summary (Copy-ready)",
    upload: "Upload",
    chooseFiles: "Choose files",
    maxFiles: "Maximum",
    moduleTitles: {
      hvpq: "HVPQ Analysis",
      certificate: "Vessel Certificate Check",
      crew: "Crew Matrix",
      piq: "PIQ",
      photo: "Vessel Photograph",
      q88: "Q88 Version 6",
      "pre-sire": "Pre-SIRE2.0",
    },
  },
};
