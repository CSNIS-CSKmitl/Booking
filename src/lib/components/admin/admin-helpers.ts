import { parseBookingDate } from '#lib/booking-stats';

export const STATUS_TEXT: Record<string, string> = {
	approved: 'อนุมัติแล้ว',
	confirmed: 'ยืนยันแล้ว',
	pending: 'รอดำเนินการ',
	cancelled: 'ยกเลิกแล้ว'
};

export const STATUS_CLASS: Record<string, string> = {
	approved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
	confirmed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
	pending: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
	cancelled: 'bg-muted text-muted-foreground'
};

export interface EditableRoom {
	id: string;
	name: string;
	location: string;
	seats: number | null;
	image_url: string;
}

export function displayAdminDate(value?: string): string {
	return value
		? new Date(String(value).replace(' ', 'T')).toLocaleString('th-TH', {
				dateStyle: 'medium',
				timeStyle: 'short'
			})
		: '-';
}

export function isBookingPast(booking: any): boolean {
	const end = parseBookingDate(booking?.end_time);
	return end ? end.getTime() < Date.now() : false;
}

export function exportBookingsToCsv(filteredBookings: any[]): void {
	const headers = [
		'หัวข้อ',
		'ห้อง',
		'สถานที่',
		'วันเวลาเริ่มต้น',
		'วันเวลาสิ้นสุด',
		'ผู้จอง',
		'อีเมลผู้จอง',
		'อาจารย์ที่ปรึกษา',
		'อีเมลอาจารย์ที่ปรึกษา',
		'สถานะ',
		'หมายเหตุ',
		'เพิ่มโดย',
		'แก้ไขโดย',
		'อนุมัติโดย',
		'วันที่อนุมัติ'
	];

	const escapeCsv = (val: unknown) => {
		if (val === null || val === undefined) return '""';
		let raw = String(val);
		if (/^[=+\-@\t\r]/.test(raw)) {
			raw = `'${raw}`;
		}
		const s = raw.replace(/"/g, '""');
		return `"${s}"`;
	};

	const rows = filteredBookings.map((b) => [
		escapeCsv(b.title || ''),
		escapeCsv(b.roomName || ''),
		escapeCsv(b.location || ''),
		escapeCsv(displayAdminDate(b.start_time)),
		escapeCsv(displayAdminDate(b.end_time)),
		escapeCsv(b.bookerName || ''),
		escapeCsv(b.bookerEmail || ''),
		escapeCsv(b.advisorName || ''),
		escapeCsv(b.advisorEmail || ''),
		escapeCsv(STATUS_TEXT[b.status ?? ''] ?? b.status ?? ''),
		escapeCsv(b.detailLabel || ''),
		escapeCsv(b.createdBy || ''),
		escapeCsv(b.updatedBy || ''),
		escapeCsv(b.approvedBy || ''),
		escapeCsv(b.approvedAt ? displayAdminDate(b.approvedAt) : '')
	]);

	const csvContent =
		'\uFEFF' + [headers.map(escapeCsv).join(','), ...rows.map((r) => r.join(','))].join('\n');
	const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.setAttribute('download', `bookings_export_${new Date().toISOString().slice(0, 10)}.csv`);
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
}
