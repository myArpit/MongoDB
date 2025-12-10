import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { db } from '../services/db';
import { Student, AttendanceRecord } from '../types';

const Attendance = () => {
  const [selectedGrade, setSelectedGrade] = useState('10');
  // Initialize with current month
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceData, setAttendanceData] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  // Derive days in month
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });

  useEffect(() => {
    fetchData();
  }, [selectedGrade, currentDate]);

  const fetchData = () => {
    setLoading(true);
    // 1. Get Students for grade
    const allStudents = db.students.getAll();
    const gradeStudents = allStudents.filter(s => s.grade === selectedGrade);
    setStudents(gradeStudents);

    // 2. Get Attendance for Month
    const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
    const records = db.attendance.getByGradeAndMonth(selectedGrade, monthStr);
    
    // Create a Set for O(1) lookup: "studentId-date"
    const attendanceSet = new Set<string>();
    records.forEach(r => {
      attendanceSet.add(`${r.studentId}-${r.date}`);
    });
    setAttendanceData(attendanceSet);
    setLoading(false);
  };

  const toggleAttendance = (studentId: string, day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    // Optimistic UI Update
    const key = `${studentId}-${dateStr}`;
    const newSet = new Set(attendanceData);
    
    // Call DB
    const isPresent = db.attendance.toggle(studentId, dateStr, selectedGrade);
    
    if (isPresent) {
      newSet.add(key);
    } else {
      newSet.delete(key);
    }
    setAttendanceData(newSet);
  };

  const changeMonth = (delta: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + delta);
    setCurrentDate(newDate);
  };

  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="space-y-6 flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Attendance Tracker</h1>
          <p className="text-slate-500">Log daily attendance for each class.</p>
        </div>

        <div className="flex items-center gap-4 bg-white p-2 rounded-lg shadow-sm border border-slate-200">
          <select 
            className="px-3 py-2 border-r border-slate-200 bg-transparent font-medium text-slate-700 outline-none"
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
          >
            <option value="10">Grade 10</option>
            <option value="11">Grade 11</option>
            <option value="12">Grade 12</option>
          </select>
          
          <div className="flex items-center gap-2">
            <button onClick={() => changeMonth(-1)} className="p-1 hover:bg-slate-100 rounded">
              <ChevronLeft className="h-5 w-5 text-slate-600" />
            </button>
            <span className="min-w-[140px] text-center font-medium text-slate-800">{monthName}</span>
            <button onClick={() => changeMonth(1)} className="p-1 hover:bg-slate-100 rounded">
              <ChevronRight className="h-5 w-5 text-slate-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Grid Container */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col relative">
        {loading ? (
          <div className="flex items-center justify-center h-full">Loading...</div>
        ) : (
          <div className="overflow-auto flex-1 scrollbar-hide">
            <table className="w-full border-collapse">
              <thead className="bg-slate-50 sticky top-0 z-20">
                <tr>
                  <th className="sticky left-0 z-30 bg-slate-50 px-4 py-3 text-left font-semibold text-slate-600 border-b border-r border-slate-200 min-w-[200px] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                    Student Name
                  </th>
                  {daysArray.map(day => {
                    const dateObj = new Date(year, month, day);
                    const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
                    return (
                      <th 
                        key={day} 
                        className={`px-2 py-3 text-center min-w-[40px] border-b border-slate-100 text-sm ${isWeekend ? 'bg-slate-100 text-slate-400' : 'text-slate-600'}`}
                      >
                        {day}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map(student => (
                  <tr key={student.id} className="hover:bg-slate-50">
                    <td className="sticky left-0 z-10 bg-white px-4 py-3 font-medium text-slate-800 border-r border-slate-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                      {student.name}
                    </td>
                    {daysArray.map(day => {
                      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                      const isPresent = attendanceData.has(`${student.id}-${dateStr}`);
                      const dateObj = new Date(year, month, day);
                      const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;

                      return (
                        <td 
                          key={day} 
                          className={`text-center border-r border-slate-50 last:border-r-0 p-0 ${isWeekend ? 'bg-slate-50' : ''}`}
                        >
                          <button
                            onClick={() => toggleAttendance(student.id, day)}
                            className={`w-full h-10 flex items-center justify-center transition-all duration-200 ${
                              isPresent 
                                ? 'bg-green-500 text-white' 
                                : 'hover:bg-slate-100'
                            }`}
                            title={`Mark ${student.name} as ${isPresent ? 'Absent' : 'Present'} on ${day}`}
                          >
                            {isPresent && <Check className="h-4 w-4" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {students.length === 0 && (
                  <tr>
                    <td colSpan={daysInMonth + 1} className="p-8 text-center text-slate-500">
                      No students found for this grade. Please add students first.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Attendance;
