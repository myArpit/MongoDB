export interface Student {
  id: string;
  name: string;
  grade: string;
  contact: string;
  address: string;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // ISO Date string YYYY-MM-DD
  status: 'present' | 'absent';
  grade: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'teacher';
}

export interface DashboardStats {
  totalStudents: number;
  presentPercentage: number;
  absentPercentage: number;
  dailyStats: { name: string; present: number; absent: number }[];
  monthlyDistribution: { name: string; value: number; fill: string }[];
}
