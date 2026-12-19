<script lang="ts">
	import { parseBookingTimestamp } from '#lib/utils/dashboard-helpers';
	import { fade, slide } from 'svelte/transition';
	import { extractErrorMessage } from '#lib/error';
	import { toast } from 'svelte-sonner';
	import { cancelBookingById, updateBookingFields } from './booking-actions';
	import type { BookingDisplayItem } from './types';

	interface Props {
		booking: BookingDisplayItem | null;
		isAdmin?: boolean;
		userEmail?: string | null;
		onClose: () => void;
	}

	let { booking, isAdmin = false, userEmail = null, onClose }: Props = $props();

	let isEditing = $state(false);
	let editBookerName = $state('');
	let isEditingNotes = $state(false);
	let editNotes = $state('');
	let isSaving = $state(false);
	let isSavingNotes = $state(false);
	let isDeleting = $state(false);

	$effect(() => {
		if (booking) {
			isEditing = false;
			editBookerName = booking.bookerName || '';
			isEditingNotes = false;
			editNotes = booking.detailLabel || '';
		}
	});

	const isSelectedBookingPast = $derived.by(() => {
		if (!booking?.endTime) return false;
		const endEpoch = parseBookingTimestamp(booking.endTime);
		return Number.isFinite(endEpoch) && endEpoch < Date.now();
	});

	const canModify = $derived(
		Boolean(booking && (isAdmin || (userEmail && booking.bookerEmail === userEmail)))
	);

	async function handleSaveNotes() {
		if (!booking) return;
		isSavingNotes = true;
		try {
			await updateBookingFields(booking.id, { detailLabel: editNotes }, 'แก้ไขหมายเหตุไม่สำเร็จ');
			booking.detailLabel = editNotes.trim();
			isEditingNotes = false;
			toast.success('แก้ไขหมายเหตุเรียบร้อยแล้ว');
			window.location.reload();
		} catch (err: any) {
			console.error(err);
			toast.error(extractErrorMessage(err, 'แก้ไขไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'));
		} finally {
			isSavingNotes = false;
		}
	}

	async function handleSaveBookerName() {
		if (!booking) return;
		isSaving = true;
		try {
			await updateBookingFields(
				booking.id,
				{ bookerName: editBookerName },
				'แก้ไขชื่อผู้จองไม่สำเร็จ'
			);
			toast.success('แก้ไขชื่อผู้จองเรียบร้อยแล้ว');
			booking.bookerName = editBookerName;
			isEditing = false;
			window.location.reload();
		} catch (err: any) {
			console.error(err);
			toast.error(extractErrorMessage(err, 'แก้ไขไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'));
		} finally {
			isSaving = false;
		}
	}

	async function handleDeleteBooking() {
		if (!booking) return;
		if (isSelectedBookingPast) {
			toast.error('การจองนี้สิ้นสุดลงแล้ว ไม่สามารถยกเลิกได้');
			return;
		}
		if (!confirm(`คุณต้องการยกเลิกการจอง "${booking.title}" ใช่หรือไม่?`)) return;
		isDeleting = true;
		try {
			await cancelBookingById(booking.id, 'ยกเลิกการจองไม่สำเร็จ');
			toast.success('ยกเลิกการจองเรียบร้อยแล้ว');
			onClose();
			window.location.reload();
		} catch (err: any) {
			console.error(err);
			toast.error(extractErrorMessage(err, 'ยกเลิกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'));
		} finally {
			isDeleting = false;
		}
	}
</script>

{#if booking}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
		onclick={onClose}
		transition:fade={{ duration: 150 }}
	>
		<div
			class="bg-card border border-border rounded-xl shadow-xl w-full max-w-md overflow-hidden flex flex-col"
			onclick={(e) => e.stopPropagation()}
			transition:slide={{ duration: 200 }}
		>
			<div class="px-6 py-4 border-b border-border/85 flex items-center justify-between bg-muted/50">
				<h3 class="font-bold text-foreground text-sm tracking-wide uppercase font-['IBM_Plex_Sans_Thai',sans-serif]">
					รายละเอียดการจองห้อง
				</h3>
				<button
					type="button"
					onclick={onClose}
					class="text-foreground/50 hover:text-foreground cursor-pointer w-6 h-6 flex items-center justify-center rounded-full hover:bg-accent transition-colors"
				>
					✕
				</button>
			</div>

			<div class="p-6 space-y-4 text-xs font-['IBM_Plex_Sans_Thai',sans-serif]">
				<div class="space-y-1">
					<span class="text-[10px] font-bold text-foreground/55">หัวข้อการประชุม</span>
					<p class="text-foreground text-base">{booking.title}</p>
				</div>

				<div class="grid grid-cols-2 gap-4">
					<div class="space-y-1">
						<span class="text-[10px] text-foreground/55">เวลาการใช้งาน</span>
						<p class="text-foreground font-mono font-medium">{booking.time}</p>
					</div>

					<div class="space-y-1">
						<span class="text-[10px] text-foreground/55">สถานที่ / ห้อง</span>
						<p class="text-foreground font-medium">{booking.roomName}</p>
					</div>
				</div>

				<div class="space-y-1.5 border-t border-border/60 pt-4">
					<span class="text-[14px] text-foreground/55 flex items-center justify-between">
						<span>ผู้จองห้อง</span>
						{#if isAdmin && !isEditing}
							<button
								type="button"
								onclick={() => (isEditing = true)}
								class="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer text-[14px]"
							>
								แก้ไขชื่อ
							</button>
						{/if}
					</span>

					{#if isEditing}
						<div class="flex gap-2 items-center mt-1" transition:slide>
							<input
								type="text"
								bind:value={editBookerName}
								placeholder="ระบุชื่อผู้จองใหม่"
								class="flex-1 px-3 py-1.5 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-600 focus:border-indigo-600 font-medium text-xs"
							/>
							<button
								type="button"
								onclick={handleSaveBookerName}
								disabled={isSaving}
								class="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg font-bold text-xs cursor-pointer"
							>
								{isSaving ? 'บันทึก...' : 'บันทึก'}
							</button>
							<button
								type="button"
								onclick={() => {
									isEditing = false;
									editBookerName = booking?.bookerName || '';
								}}
								class="px-3 py-1.5 border border-border text-foreground/70 rounded-lg font-medium text-xs cursor-pointer"
							>
								ยกเลิก
							</button>
						</div>
					{:else}
						<p class="text-foreground font-medium text-xs">
							{booking.bookerName || 'ไม่ได้ระบุ'}
							{#if booking.bookerEmail}
								<span class="font-mono text-[10px] text-foreground/50 font-normal flex-wrap"
									>({booking.bookerEmail})</span
								>
							{/if}
						</p>
					{/if}
				</div>

				{#if booking.advisorName}
					<div class="space-y-1 border-t border-border/60 pt-4">
						<span class="text-xs text-muted-foreground">อาจารย์ที่ปรึกษา</span>
						<p class="break-words font-medium">{booking.advisorName}</p>
					</div>
				{/if}

				<div class="space-y-1.5 border-t border-border/60 pt-4">
					<span class="text-[10px] font-bold uppercase tracking-wider text-foreground/55 flex items-center justify-between">
						<span>รายละเอียดเพิ่มเติม</span>
						{#if canModify && !isEditingNotes}
							<button
								type="button"
								onclick={() => (isEditingNotes = true)}
								class="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer text-[14px] normal-case tracking-normal"
							>
								แก้ไขหมายเหตุ
							</button>
						{/if}
					</span>

					{#if isEditingNotes}
						<div class="space-y-2" transition:slide>
							<textarea
								bind:value={editNotes}
								maxlength="500"
								rows="3"
								placeholder="ระบุหมายเหตุหรือสิ่งที่ต้องการเพิ่มเติม"
								class="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-600 focus:border-indigo-600"
							></textarea>
							<div class="flex justify-end gap-2">
								<button
									type="button"
									onclick={handleSaveNotes}
									disabled={isSavingNotes}
									class="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg font-bold text-xs cursor-pointer"
								>
									{isSavingNotes ? 'กำลังบันทึก...' : 'บันทึก'}
								</button>
								<button
									type="button"
									onclick={() => {
										isEditingNotes = false;
										editNotes = booking?.detailLabel || '';
									}}
									class="px-3 py-1.5 border border-border text-foreground/70 rounded-lg font-medium text-xs cursor-pointer"
								>
									ยกเลิก
								</button>
							</div>
						</div>
					{:else}
						<p class="text-foreground/90 whitespace-pre-wrap font-medium">
							{booking.detailLabel || 'ไม่มีระบุหมายเหตุ'}
						</p>
					{/if}
				</div>
			</div>

			<div class="px-6 py-4 border-t border-border/85 bg-muted/50 flex items-center justify-between">
				<div>
					{#if isSelectedBookingPast}
						<span class="text-xs text-muted-foreground italic">
							การจองนี้สิ้นสุดลงแล้ว ไม่สามารถยกเลิกได้
						</span>
					{:else if canModify}
						<button
							type="button"
							onclick={handleDeleteBooking}
							disabled={isDeleting}
							class="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 rounded-lg text-xs font-bold transition-colors cursor-pointer select-none"
						>
							{isDeleting ? 'กำลังยกเลิก...' : 'ยกเลิกการจองนี้'}
						</button>
					{/if}
				</div>
				<button
					type="button"
					onclick={onClose}
					class="px-4 py-2 border border-border hover:bg-accent transition-colors text-foreground/80 rounded-lg text-xs font-bold cursor-pointer"
				>
					ปิดหน้าต่าง
				</button>
			</div>
		</div>
	</div>
{/if}
