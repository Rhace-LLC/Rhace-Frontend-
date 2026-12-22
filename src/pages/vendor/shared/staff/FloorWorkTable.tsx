import { ClipboardCheck } from 'lucide-react';
import type { StaffAttendanceRow, StaffFloorWorkRow } from '@/services/staff.service';

import { formatPrice } from '@/utils/money';
const hours = (minutes: number) =>
  minutes ? `${Math.floor(minutes / 60)}h ${Math.round(minutes % 60)}m` : '—';

/** Attendance and floor work per person — filled even when a venue takes no orders. */
export function FloorWorkTable({
  attendance,
  floorWork,
  unitWord,
  nameOf,
}: {
  attendance: StaffAttendanceRow[];
  floorWork: StaffFloorWorkRow[];
  unitWord: 'Rooms' | 'Tables';
  nameOf: (id: string) => string;
}) {
  const shiftsBy = new Map(attendance.map((row) => [row._id, row]));
  const workBy = new Map(floorWork.map((row) => [row._id, row]));
  const ids = [...new Set([...shiftsBy.keys(), ...workBy.keys()])].sort((a, b) =>
    nameOf(a).localeCompare(nameOf(b))
  );
  const headings = [
    'Shifts',
    'Hours',
    'Check-ins',
    'Check-outs',
    `${unitWord} made ready`,
    'Status changes',
    'Payments taken',
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-teal-100/80 bg-white shadow-xs">
      <div className="flex items-center gap-3 border-b border-teal-50 p-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700">
          <ClipboardCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Attendance and floor work</h2>
          <p className="text-xs font-medium text-slate-500">Hours count finished shifts only</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-teal-100/60">
              <th className="py-3.5 pr-4 pl-6 text-xs font-bold tracking-wider text-slate-500 uppercase">
                Staff Member
              </th>
              {headings.map((heading) => (
                <th
                  key={heading}
                  className="px-4 py-3.5 text-right text-xs font-bold tracking-wider text-slate-500 uppercase"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-teal-50">
            {ids.map((id) => {
              const shift = shiftsBy.get(id);
              const work = workBy.get(id);
              const cells = [
                shift?.shifts ?? 0,
                hours(shift?.minutesWorked ?? 0),
                work?.checkIns ?? 0,
                work?.checkOuts ?? 0,
                work?.madeReady ?? 0,
                work?.statusChanges ?? 0,
                work?.paymentCount
                  ? `${work.paymentCount} (${formatPrice(work.paymentAmount)})`
                  : '—',
              ];
              return (
                <tr key={id} className="transition-colors hover:bg-teal-50/30">
                  <td className="py-4 pr-4 pl-6 text-sm font-semibold text-slate-800">
                    {nameOf(id)}
                  </td>
                  {cells.map((value, i) => (
                    <td
                      key={headings[i]}
                      className="px-4 py-4 text-right text-sm font-medium text-slate-600 tabular-nums"
                    >
                      {value}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
