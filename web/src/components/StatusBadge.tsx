export function StatusBadge({ value }: { value: string }) {
  const upper = value.toUpperCase();
  let cls = 'bg-[#f4f3ef] text-[#52524e] border-[#e7e6e1]';

  if (['GREEN', 'WON', 'COMPLETED', 'PAID', 'PRESENT', 'ISSUED', 'QUALIFIED', 'L1_LOWEST', 'REFUNDED'].includes(upper)) {
    cls = 'bg-[#e8f5ee] text-[#1a4d3e] border-[#bbf7d0]';
  } else if (['RED', 'DELAYED', 'REJECTED', 'ABSENT', 'FORFEITED', 'DISQUALIFIED', 'NOT_L1'].includes(upper)) {
    cls = 'bg-[#fee2e2] text-[#991b1b] border-[#fecaca]';
  } else if (['PENDING', 'REFUND_REQUESTED', 'HALF_DAY', 'DRAFT', 'ASSIGNED', 'SUBMITTED', 'GENERATED'].includes(upper)) {
    cls = 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]';
  } else if (['ACTIVE', 'APPROVED', 'TECHNICAL_OPENED', 'FINANCIAL_OPENED', 'OPENED', 'IN_PROGRESS'].includes(upper)) {
    cls = 'bg-[#141a16] text-white border-[#141a16]';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cls}`}>
      {value.replace(/_/g, ' ')}
    </span>
  );
}
