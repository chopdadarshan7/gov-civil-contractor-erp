export type AttendanceStatus = 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'LEAVE';

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { symbol: string; label: string; cellCls: string; calCls: string }
> = {
  PRESENT: {
    symbol: '✓',
    label: 'Present',
    cellCls: 'bg-[#16a34a] text-white border-[#15803d]',
    calCls: 'bg-[#16a34a] text-white border-[#15803d]',
  },
  HALF_DAY: {
    symbol: '½',
    label: 'Half Day',
    cellCls: 'bg-[#d97706] text-white border-[#b45309]',
    calCls: 'bg-[#d97706] text-white border-[#b45309]',
  },
  ABSENT: {
    symbol: '✕',
    label: 'Absent',
    cellCls: 'bg-[#dc2626] text-white border-[#b91c1c]',
    calCls: 'bg-[#dc2626] text-white border-[#b91c1c]',
  },
  LEAVE: {
    symbol: 'L',
    label: 'Leave',
    cellCls: 'bg-[#64748b] text-white border-[#475569]',
    calCls: 'bg-[#64748b] text-white border-[#475569]',
  },
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface CalendarDayItem {
  day: number;
  iso: string;
  weekdayShort: string;
  isToday: boolean;
}

interface EmployeeOption {
  id: string;
  employee_code: string;
  full_name: string;
  work_order_number: string | null;
}

interface AttendanceCalendarBoxProps {
  monthTitle: string;
  daysInMonth: number;
  firstWeekday: number;
  days: CalendarDayItem[];
  todayIso: string;
  employeeId?: string;
  employees?: EmployeeOption[];
  onSelectEmployee?: (id: string) => void;
  recordMap: Map<string, AttendanceStatus>;
  title?: string;
  subtitleNote?: string;
}

/** Shared view-only monthly attendance calendar box with symbol & color indicators. */
export function AttendanceCalendarBox({
  monthTitle,
  daysInMonth,
  firstWeekday,
  days,
  todayIso,
  employeeId,
  employees,
  onSelectEmployee,
  recordMap,
  title = 'Attendance Calendar Box',
  subtitleNote = 'View only — attendance is taken by Site Manager in Site Attendance. Only status symbols & colors appear here.',
}: AttendanceCalendarBoxProps) {
  const todayStatus = employeeId ? recordMap.get(`${employeeId}_${todayIso}`) : undefined;
  const counts = { PRESENT: 0, HALF_DAY: 0, ABSENT: 0, LEAVE: 0 };
  if (employeeId) {
    days.forEach((d) => {
      const st = recordMap.get(`${employeeId}_${d.iso}`);
      if (st) counts[st] += 1;
    });
  }

  return (
    <div className="scandi-card p-4 space-y-3 tabular-nums">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[#141a16] truncate">{title}</h3>
          <p className="text-[11px] text-[#71716d]">
            {monthTitle} ({daysInMonth} days) · View Only
          </p>
        </div>
        {todayStatus ? (
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap ${ATTENDANCE_STATUS_META[todayStatus].calCls}`}
          >
            {ATTENDANCE_STATUS_META[todayStatus].symbol} {ATTENDANCE_STATUS_META[todayStatus].label} Today
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-full bg-[#f4f3ef] text-[#71716d] text-[10px] font-bold shrink-0 whitespace-nowrap">
            Not Marked Today
          </span>
        )}
      </div>

      {employees && employees.length > 0 && onSelectEmployee && (
        <div>
          <label className="block text-[11px] font-bold text-[#71716d] mb-1">Selected Employee</label>
          <select
            value={employeeId || ''}
            onChange={(e) => onSelectEmployee(e.target.value)}
            className="w-full px-3 py-2 text-xs font-semibold rounded-2xl bg-[#f4f3ef] border border-[#e7e6e1] text-[#141a16] truncate"
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.full_name} ({emp.employee_code} · {emp.work_order_number || 'No Site'})
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-[#71716d] mb-1.5">
          {WEEKDAYS.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {Array.from({ length: firstWeekday }, (_, i) => (
            <div key={`blank-${i}`} className="h-10" />
          ))}
          {days.map((d) => {
            const st = employeeId ? recordMap.get(`${employeeId}_${d.iso}`) : undefined;
            const meta = st ? ATTENDANCE_STATUS_META[st] : null;
            return (
              <div
                key={d.iso}
                title={`${d.iso}: ${meta ? meta.label : 'Unmarked'}`}
                className={`h-10 rounded-xl border text-xs sm:text-sm font-bold flex flex-col items-center justify-center select-none ${
                  meta ? meta.calCls : 'bg-[#f4f3ef] text-[#52524e] border-[#e7e6e1]'
                } ${d.isToday ? 'ring-2 ring-[#141a16] ring-offset-1' : ''}`}
              >
                <span className="leading-none">{d.day}</span>
                {meta ? (
                  <span className="text-[11px] leading-none mt-0.5 font-extrabold">{meta.symbol}</span>
                ) : d.isToday ? (
                  <span className="text-[9px] leading-none mt-0.5 uppercase tracking-wider opacity-80">
                    Today
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <div className="pt-3 border-t border-[#f0efe9] space-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[#141a16] font-semibold">
            <span className="w-5 h-5 rounded-md bg-[#16a34a] text-white text-xs font-bold inline-flex items-center justify-center">
              ✓
            </span>
            Present ({counts.PRESENT})
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#141a16] font-semibold">
            <span className="w-5 h-5 rounded-md bg-[#dc2626] text-white text-xs font-bold inline-flex items-center justify-center">
              ✕
            </span>
            Absent ({counts.ABSENT})
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#141a16] font-semibold">
            <span className="w-5 h-5 rounded-md bg-[#d97706] text-white text-xs font-bold inline-flex items-center justify-center">
              ½
            </span>
            Half ({counts.HALF_DAY})
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#141a16] font-semibold">
            <span className="w-5 h-5 rounded-md bg-[#64748b] text-white text-xs font-bold inline-flex items-center justify-center">
              L
            </span>
            Leave ({counts.LEAVE})
          </span>
        </div>
        <p className="text-xs text-[#71716d]">{subtitleNote}</p>
      </div>
    </div>
  );
}
