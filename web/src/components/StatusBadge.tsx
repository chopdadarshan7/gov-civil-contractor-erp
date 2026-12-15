export function StatusBadge({ value }: { value: string }) {
  const upper = value.toUpperCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';

  if (['GREEN', 'WON', 'COMPLETED', 'PAID', 'PRESENT', 'ISSUED', 'QUALIFIED', 'L1_LOWEST', 'REFUNDED'].includes(upper)) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (['RED', 'DELAYED', 'REJECTED', 'ABSENT', 'FORFEITED', 'DISQUALIFIED', 'NOT_L1'].includes(upper)) {
    cls = 'bg-red-50 text-red-700 border-red-200';
  } else if (['PENDING', 'REFUND_REQUESTED', 'HALF_DAY', 'DRAFT', 'SUBMITTED', 'GENERATED'].includes(upper)) {
    cls = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (['ACTIVE', 'APPROVED', 'TECHNICAL_OPENED', 'FINANCIAL_OPENED', 'IN_PROGRESS'].includes(upper)) {
    cls = 'bg-orange-50 text-orange-700 border-orange-200';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {value.replace(/_/g, ' ')}
    </span>
  );
}
