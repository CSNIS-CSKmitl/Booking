import { extractErrorMessage } from '$lib/error';

export async function updateBookingFields(
	bookingId: string,
	updates: { detailLabel?: string; bookerName?: string },
	fallbackError: string
): Promise<void> {
	const res = await fetch(`/api/bookings/${bookingId}`, {
		method: 'PATCH',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(updates)
	});
	if (!res.ok) {
		const data = await res.json().catch(() => null);
		throw new Error(extractErrorMessage(data, fallbackError));
	}
}

export async function cancelBookingById(
	bookingId: string,
	fallbackError: string
): Promise<void> {
	const res = await fetch(`/api/bookings/${bookingId}`, {
		method: 'DELETE'
	});
	if (!res.ok) {
		const data = await res.json().catch(() => null);
		throw new Error(extractErrorMessage(data, fallbackError));
	}
}
