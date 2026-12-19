import type { BookingTrendBucket } from '#lib/booking-stats';

export function formatUpdatedTimestamp(val: string): string {
	if (!val) return 'ยังไม่อัปเดต';
	const d = new Date(val.replace(' ', 'T'));
	if (Number.isNaN(d.getTime())) return val;
	return d.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
}

export function exportStatsToCsv(input: {
	selectedRange: string;
	rangeLabel: string;
	totalBookings: number;
	totalActive: number;
	upcoming: number;
	cancelled: number;
	cancellationRate: number;
	totalHours: number;
	mostBookedRoomName: string;
	peakHourSlot: string;
	bookers: number;
	trend: BookingTrendBucket[];
}): void {
	const nowStr = new Date().toLocaleString('th-TH');
	let csv = '\uFEFF';
	csv += `รายงานสถิติระบบจองห้อง (Room Booking Statistics)\n`;
	csv += `ช่วงเวลาที่เลือก: ${input.rangeLabel}\n`;
	csv += `ส่งออกข้อมูลเมื่อ: ${nowStr}\n\n`;

	csv += `ภาพรวมสถิติ\n`;
	csv += `รายการ,ค่า\n`;
	csv += `การจองทั้งหมด,${input.totalBookings}\n`;
	csv += `กำลังใช้งาน,${input.totalActive}\n`;
	csv += `กำลังจะมาถึง,${input.upcoming}\n`;
	csv += `ยกเลิกแล้ว,${input.cancelled}\n`;
	csv += `อัตราการยกเลิก (%),${input.cancellationRate}%\n`;
	csv += `ชั่วโมงการใช้งานรวม,${input.totalHours} ชม.\n`;
	csv += `ห้องที่มีการจองมากที่สุด,${input.mostBookedRoomName || 'ไม่มี'}\n`;
	csv += `ช่วงเวลาที่จองหนาแน่นที่สุด,${input.peakHourSlot || 'ไม่มี'}\n`;
	csv += `ผู้จองทั้งหมด,${input.bookers} คน\n\n`;

	if (input.trend && input.trend.length > 0) {
		csv += `แนวโน้มการจองตามช่วงเวลา\n`;
		csv += `ช่วง,จำนวนครั้ง,จำนวนชั่วโมง\n`;
		input.trend.forEach((t) => {
			csv += `"${t.label}",${t.count || 0},${t.hours || 0}\n`;
		});
		csv += '\n';
	}

	const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.setAttribute(
		'download',
		`booking_stats_${input.selectedRange}_${new Date().toISOString().slice(0, 10)}.csv`
	);
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
}
