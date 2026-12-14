export interface BookingDisplayItem {
	id: string;
	title: string;
	time: string;
	startTime?: string;
	endTime?: string;
	roomName: string;
	bookerName?: string;
	bookerEmail?: string;
	detailLabel?: string;
	advisorName?: string;
}

export interface CalendarDay {
	dateKey: string;
	dayNumber: number;
	isCurrentMonth: boolean;
	isToday: boolean;
	bookings: BookingDisplayItem[];
}
