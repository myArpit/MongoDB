import { Student, AttendanceRecord, DashboardStats } from '../types';
import { v4 as uuidv4 } from 'uuid'; // We will simulate uuid

// Helper for ID generation since we don't have uuid package in this env
const generateId = () => Math.random().toString(36).substr(2, 9);

const STORAGE_KEYS = {
  STUDENTS: 'edutrack_students',
  ATTENDANCE: 'edutrack_attendance',
  USER: 'edutrack_user'
};

// Seed Data
const seedData = () => {
  if (!localStorage.getItem(STORAGE_KEYS.STUDENTS)) {
    const students: Student[] = Array.from({ length: 15 }).map((_, i) => ({
      id: generateId(),
      name: `Student ${i + 1}`,
      grade: i < 5 ? '10' : i < 10 ? '11' : '12',
      contact: `555-010${i}`,
      address: `${i + 1} Main St, City`,
      createdAt: new Date().toISOString()
    }));
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
  }
  
  if (!localStorage.getItem(STORAGE_KEYS.ATTENDANCE)) {
    // Generate some fake attendance for the last 7 days
    const students = JSON.parse(localStorage.getItem(STORAGE_KEYS.STUDENTS) || '[]');
    const attendance: AttendanceRecord[] = [];
    const today = new Date();
    
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      students.forEach((s: Student) => {
        // Randomly assign present/absent
        if (Math.random() > 0.15) {
          attendance.push({
            id: generateId(),
            studentId: s.id,
            date: dateStr,
            status: 'present',
            grade: s.grade
          });
        }
      });
    }
    localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(attendance));
  }
};

// Initialize
seedData();

export const db = {
  students: {
    getAll: (): Student[] => {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.STUDENTS) || '[]');
    },
    add: (student: Omit<Student, 'id' | 'createdAt'>): Student => {
      const students = db.students.getAll();
      const newStudent = { ...student, id: generateId(), createdAt: new Date().toISOString() };
      students.push(newStudent);
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
      return newStudent;
    },
    update: (id: string, updates: Partial<Student>): Student | null => {
      const students = db.students.getAll();
      const index = students.findIndex(s => s.id === id);
      if (index === -1) return null;
      const updated = { ...students[index], ...updates };
      students[index] = updated;
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
      return updated;
    },
    delete: (id: string) => {
      const students = db.students.getAll().filter(s => s.id !== id);
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
      // Also cleanup attendance
      const attendance = db.attendance.getAll().filter(a => a.studentId !== id);
      localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(attendance));
    }
  },
  attendance: {
    getAll: (): AttendanceRecord[] => {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.ATTENDANCE) || '[]');
    },
    getByGradeAndMonth: (grade: string, monthStr: string): AttendanceRecord[] => {
      // monthStr is YYYY-MM
      const all = db.attendance.getAll();
      return all.filter(r => r.grade === grade && r.date.startsWith(monthStr));
    },
    mark: (studentId: string, date: string, grade: string, status: 'present' | 'absent') => {
      const all = db.attendance.getAll();
      const existingIndex = all.findIndex(r => r.studentId === studentId && r.date === date);
      
      if (existingIndex !== -1) {
        // Toggle/Update logic
        if (status === 'absent') {
          // If marking absent, we actually remove the 'present' record in this simplified logic, 
          // OR we can explicitly store 'absent'. Let's explicitly store absent for better tracking.
          // However, commonly "not present" implies absent. 
          // Let's implement: Record exists = Present. Record doesn't exist = Absent.
          // Wait, user requirement says "store a record (present) or delete (absent)".
          // BUT for stats we need to know they were absent. 
          // Let's stick to the prompt: "Clicking checkbox marks Present (store) or Absent (delete)".
          // NOTE: This implies default is Absent.
          all.splice(existingIndex, 1);
        } else {
          // It was there, but maybe we are just confirming presence?
          // If it exists and we act, we might be toggling off.
        }
      } else {
        if (status === 'present') {
           all.push({
            id: generateId(),
            studentId,
            date,
            status: 'present',
            grade
          });
        }
      }
      localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(all));
    },
    // Better toggle implementation for the grid
    toggle: (studentId: string, date: string, grade: string): boolean => {
      const all = db.attendance.getAll();
      const existingIndex = all.findIndex(r => r.studentId === studentId && r.date === date);
      let isPresent = false;

      if (existingIndex !== -1) {
        // Remove it (make absent)
        all.splice(existingIndex, 1);
        isPresent = false;
      } else {
        // Add it (make present)
        all.push({
          id: generateId(),
          studentId,
          date,
          status: 'present',
          grade
        });
        isPresent = true;
      }
      localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(all));
      return isPresent;
    }
  },
  stats: {
    getDashboardStats: (grade?: string): DashboardStats => {
      const students = db.students.getAll().filter(s => grade ? s.grade === grade : true);
      const totalStudents = students.length;
      
      // Get attendance for last 30 days
      const allAttendance = db.attendance.getAll();
      // Filter attendance by grade if selected
      const relevantAttendance = grade ? allAttendance.filter(a => a.grade === grade) : allAttendance;

      // Simple calculation based on total potential attendance days recorded in system
      // For a more accurate "Absent %", we need to know the total school days.
      // We'll estimate based on unique dates found in attendance records.
      const uniqueDates = Array.from(new Set(relevantAttendance.map(a => a.date)));
      const totalPossibleAttendance = uniqueDates.length * totalStudents;
      const totalPresent = relevantAttendance.length;
      
      const presentPercentage = totalPossibleAttendance > 0 
        ? Math.round((totalPresent / totalPossibleAttendance) * 100) 
        : 0;
      
      // Prepare Chart Data (Last 7 active days)
      const sortedDates = uniqueDates.sort().slice(-7);
      const dailyStats = sortedDates.map(date => {
        const presentCount = relevantAttendance.filter(a => a.date === date).length;
        return {
          name: date.split('-').slice(1).join('/'), // MM/DD
          present: presentCount,
          absent: totalStudents - presentCount
        };
      });

      return {
        totalStudents,
        presentPercentage,
        absentPercentage: 100 - presentPercentage,
        dailyStats,
        monthlyDistribution: [
          { name: 'Present', value: totalPresent, fill: '#16a34a' },
          { name: 'Absent', value: totalPossibleAttendance - totalPresent, fill: '#ef4444' }
        ]
      };
    }
  }
};
