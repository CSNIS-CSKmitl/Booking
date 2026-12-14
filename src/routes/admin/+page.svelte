<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { deserialize } from '$app/forms';
	import { extractErrorMessage } from '$lib/error';
	import { toast } from 'svelte-sonner';
	import {
		AdminBookingDetailDialog,
		AdminBookingsTable,
		AdminCreateRoomForm,
		AdminEditRoomDialog,
		AdminRoomList,
		BookingStats,
		exportBookingsToCsv,
		type EditableRoom
	} from '$lib/components/admin';
	import {
		computeBookingStats,
		filterBookingsByDrilldown,
		filterBookingsByTimeRange,
		type BookingDrilldownFilter,
		type BookingTimeRange
	} from '$lib/booking-stats';

	let { data, form }: { data: any; form: any } = $props();
	let selectedRange = $state<BookingTimeRange>('all');
	let activeFilter = $state<BookingDrilldownFilter>('all');
	let refreshing = $state(false);
	let refreshedAt = $state('');

	let editingRoom = $state<EditableRoom | null>(null);
	let editDialogOpen = $state(false);
	let editSaving = $state(false);

	let selectedBooking = $state<any | null>(null);
	let detailDialogOpen = $state(false);

	const computedStats = $derived(
		computeBookingStats({
			rooms: data.rooms ?? [],
			bookings: data.bookings ?? [],
			range: selectedRange
		})
	);

	const rangeBookings = $derived(filterBookingsByTimeRange(data.bookings ?? [], selectedRange));
	const filteredBookings = $derived(filterBookingsByDrilldown(rangeBookings, activeFilter));
	const effectiveLastUpdated = $derived(refreshedAt || data.lastUpdated || computedStats.generatedAt);

	async function handleRefresh(showToast = false) {
		refreshing = true;
		try {
			await invalidateAll();
			refreshedAt = new Date().toISOString();
			if (showToast) toast.success('รีเฟรชข้อมูลเรียบร้อยแล้ว');
		} catch (err) {
			console.error('[admin] refresh failed:', err);
			if (showToast) toast.error('รีเฟรชข้อมูลไม่สำเร็จ');
		} finally {
			refreshing = false;
		}
	}

	function openEditRoom(room: any) {
		editingRoom = {
			id: room.id,
			name: room.name ?? '',
			location: room.location ?? '',
			seats: room.seats ?? null,
			image_url: room.image_url ?? ''
		};
		editDialogOpen = true;
	}

	async function handleSaveRoom(e: Event) {
		e.preventDefault();
		if (!editingRoom) return;
		editSaving = true;
		try {
			const body = new FormData();
			body.set('roomId', editingRoom.id);
			body.set('name', editingRoom.name);
			body.set('location', editingRoom.location);
			if (
				editingRoom.seats !== null &&
				editingRoom.seats !== undefined &&
				!isNaN(Number(editingRoom.seats))
			) {
				body.set('seats', String(editingRoom.seats));
			} else {
				body.set('seats', '');
			}
			body.set('image_url', editingRoom.image_url);

			const res = await fetch('?/updateRoom', { method: 'POST', body });
			const result = deserialize(await res.text());
			if (result.type === 'success') {
				const msg =
					(result.data as any)?.message || `แก้ไขข้อมูลห้อง "${editingRoom.name}" เรียบร้อยแล้ว`;
				toast.success(msg);
				editDialogOpen = false;
				editingRoom = null;
				await handleRefresh(false);
			} else if (result.type === 'failure') {
				toast.error(extractErrorMessage(result.data, 'บันทึกข้อมูลห้องไม่สำเร็จ'));
			} else if (result.type === 'error') {
				toast.error(
					extractErrorMessage(result.error, 'บันทึกข้อมูลห้องไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
				);
			} else {
				toast.error('บันทึกข้อมูลห้องไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
			}
		} catch (err) {
			console.error('[admin] updateRoom failed:', err);
			toast.error('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
		} finally {
			editSaving = false;
		}
	}

	async function handleDeleteRoom(id: string, name: string) {
		if (
			!confirm(
				`คุณแน่ใจหรือไม่ว่าต้องการลบห้อง "${name}"?\nการกระทำนี้จะลบห้องออกจากระบบและไม่สามารถย้อนกลับได้`
			)
		)
			return;
		try {
			const body = new FormData();
			body.set('roomId', id);
			const res = await fetch('?/deleteRoom', { method: 'POST', body });
			const result = deserialize(await res.text());
			if (result.type === 'success') {
				const msg = (result.data as any)?.message || `ลบห้อง "${name}" เรียบร้อยแล้ว`;
				toast.success(msg);
				if (activeFilter === `room:${id}`) {
					activeFilter = 'all';
				}
				await handleRefresh(false);
			} else if (result.type === 'failure') {
				toast.error(extractErrorMessage(result.data, 'ลบห้องไม่สำเร็จ'));
			} else if (result.type === 'error') {
				toast.error(extractErrorMessage(result.error, 'ลบห้องไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'));
			} else {
				toast.error('ลบห้องไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
			}
		} catch (err) {
			console.error('[admin] deleteRoom failed:', err);
			toast.error('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
		}
	}

	function openBookingDetail(booking: any) {
		selectedBooking = booking;
		detailDialogOpen = true;
	}

	async function cancel(id: string, isPast = false) {
		if (isPast) {
			toast.error('ไม่สามารถยกเลิกการจองที่ผ่านมาแล้วได้');
			return;
		}
		if (!confirm('ยืนยันยกเลิกการจองนี้หรือไม่')) return;
		try {
			const body = new FormData();
			body.set('bookingId', id);
			const res = await fetch('?/cancel', { method: 'POST', body });
			const result = deserialize(await res.text());
			if (result.type === 'success') {
				toast.success('ยกเลิกการจองเรียบร้อยแล้ว');
				if (detailDialogOpen && selectedBooking?.id === id) {
					detailDialogOpen = false;
				}
				await handleRefresh(false);
			} else if (result.type === 'failure') {
				toast.error(extractErrorMessage(result.data, 'ยกเลิกการจองไม่สำเร็จ'));
			} else if (result.type === 'error') {
				toast.error(
					extractErrorMessage(result.error, 'ยกเลิกการจองไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
				);
			} else {
				toast.error('ยกเลิกการจองไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
			}
		} catch (err) {
			console.error('[admin] cancel booking failed:', err);
			toast.error('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
		}
	}

	function handleGlobalKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			detailDialogOpen = false;
			editDialogOpen = false;
		}
	}

	function handleExportBookingsCsv() {
		exportBookingsToCsv(filteredBookings);
		toast.success('ส่งออกไฟล์ CSV เรียบร้อยแล้ว');
	}
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<svelte:head><title>จัดการการจอง | Booking Admin</title></svelte:head>
<div class="min-h-screen bg-background px-4 py-6 text-foreground md:px-8">
	<div class="mx-auto max-w-7xl space-y-6">
		<div class="flex flex-wrap items-end justify-between gap-3">
			<div>
				<p class="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
					Booking Admin
				</p>
				<h1 class="mt-1 text-2xl font-bold">จัดการการจองห้อง</h1>
			</div>
			<a
				class="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted transition-colors"
				href="/">กลับหน้าหลัก</a
			>
		</div>

		{#if form?.message && !form?.ok}
			<div class="rounded-lg bg-rose-50 dark:bg-rose-950/30 p-3 text-sm text-rose-700 dark:text-rose-300">
				{form.message}
			</div>
		{/if}

		<AdminCreateRoomForm />

		<AdminRoomList
			rooms={data.rooms}
			{activeFilter}
			onSelectFilter={(filter) => (activeFilter = filter)}
			onEditRoom={openEditRoom}
			onDeleteRoom={handleDeleteRoom}
		/>

		<AdminBookingsTable
			rangeBookingsCount={rangeBookings.length}
			{filteredBookings}
			{computedStats}
			{activeFilter}
			{refreshing}
			onFilterChange={(filter) => (activeFilter = filter)}
			onExportCsv={handleExportBookingsCsv}
			onOpenDetail={openBookingDetail}
			onCancelBooking={cancel}
		/>

		<BookingStats
			stats={computedStats}
			{selectedRange}
			{activeFilter}
			loading={refreshing}
			error={data.statsError ?? ''}
			lastUpdated={effectiveLastUpdated}
			isRealtime={false}
			onRangeChange={(range) => (selectedRange = range)}
			onDrilldown={(filter) => (activeFilter = filter)}
			onRefresh={() => handleRefresh(true)}
		/>
	</div>

	<AdminEditRoomDialog
		bind:open={editDialogOpen}
		bind:editingRoom
		{editSaving}
		onSubmit={handleSaveRoom}
	/>

	<AdminBookingDetailDialog
		bind:open={detailDialogOpen}
		booking={selectedBooking}
		onCancelBooking={cancel}
	/>
</div>
