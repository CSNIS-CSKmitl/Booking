<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog';
	import { formatBookingDateTimeRange } from '#lib/booking-stats';
	import { CalendarDays, DoorOpen, FileText, GraduationCap, User } from '@lucide/svelte';
	import {
		STATUS_CLASS,
		STATUS_TEXT,
		displayAdminDate,
		isBookingPast
	} from './admin-helpers';

	interface Props {
		open: boolean;
		booking: any | null;
		onCancelBooking: (id: string, isPast: boolean) => void;
	}

	let { open = $bindable(false), booking, onCancelBooking }: Props = $props();
</script>

<Dialog.Root bind:open>
	<Dialog.Content
		class="sm:max-w-[560px] bg-card border border-border rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
	>
		{#if booking}
			{@const isPast = isBookingPast(booking)}
			{@const mdt = formatBookingDateTimeRange(booking.start_time, booking.end_time)}
			<Dialog.Header class="space-y-2 pb-3 border-b border-border">
				<div class="flex items-center justify-between gap-2">
					<span
						class={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[booking.status ?? ''] ?? 'bg-muted text-muted-foreground'}`}
					>
						{STATUS_TEXT[booking.status ?? ''] ?? booking.status ?? '-'}
					</span>
					{#if isPast}
						<span
							class="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground font-medium"
						>
							ช่วงเวลาสิ้นสุดแล้ว
						</span>
					{:else}
						<span
							class="rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 text-xs font-medium border border-emerald-500/20"
						>
							กำลังจะมาถึง
						</span>
					{/if}
				</div>
				<Dialog.Title class="text-xl font-bold text-foreground">
					{booking.title}
				</Dialog.Title>
				<Dialog.Description class="text-xs text-muted-foreground">
					รหัสการจอง: <code class="font-mono text-[11px]">{booking.id}</code>
				</Dialog.Description>
			</Dialog.Header>

			<div class="space-y-4 py-4">
				<!-- หมายเหตุ ชัดๆ เด่นๆ -->
				<div class="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 shadow-2xs">
					<div class="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300 mb-2">
						<FileText class="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
						<span class="tracking-wide">หมายเหตุ / สิ่งที่ต้องการเพิ่มเติม</span>
					</div>
					{#if booking.detailLabel}
						<div
							class="text-sm font-medium text-foreground whitespace-pre-wrap leading-relaxed bg-background/90 rounded-lg p-3 border border-amber-500/20"
						>
							{booking.detailLabel}
						</div>
					{:else}
						<p class="text-xs italic text-muted-foreground py-1">ไม่มีระบุหมายเหตุ</p>
					{/if}
				</div>

				<!-- Grid ข้อมูลการจอง -->
				<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
					<div class="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
						<span class="text-muted-foreground font-medium flex items-center gap-1.5">
							<DoorOpen class="size-3.5 text-indigo-600" /> ห้องที่จอง
						</span>
						<p class="text-sm font-semibold text-foreground">
							{booking.roomName}{booking.location ? ` (${booking.location})` : ''}
						</p>
					</div>

					<div class="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
						<span class="text-muted-foreground font-medium flex items-center gap-1.5">
							<CalendarDays class="size-3.5 text-indigo-600" /> วันและเวลา
						</span>
						<p class="text-xs font-semibold text-foreground leading-snug">
							{mdt.fullStr}
						</p>
					</div>

					<div class="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
						<span class="text-muted-foreground font-medium flex items-center gap-1.5">
							<User class="size-3.5 text-indigo-600" /> ผู้จอง
						</span>
						<p class="text-sm font-semibold text-foreground">{booking.bookerName || '-'}</p>
						<p class="text-muted-foreground font-mono text-[11px]">{booking.bookerEmail || '-'}</p>
					</div>

					<div class="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
						<span class="text-muted-foreground font-medium flex items-center gap-1.5">
							<GraduationCap class="size-3.5 text-indigo-600" /> อาจารย์ที่ปรึกษา
						</span>
						<p class="text-sm font-semibold text-foreground">
							{booking.advisorName || 'ไม่ระบุ'}{booking.advisorEmail
								? ` (${booking.advisorEmail})`
								: ''}
						</p>
					</div>
				</div>

				<!-- Audit Info -->
				<div
					class="rounded-lg border border-border/60 bg-muted/10 p-3 text-[11px] text-muted-foreground space-y-1 font-mono"
				>
					<p>เพิ่มโดย: {booking.createdBy || '-'}</p>
					<p>แก้ไขโดย: {booking.updatedBy || '-'}</p>
					{#if booking.approvedBy || booking.approvedAt}
						<p>
							อนุมัติโดย: {booking.approvedBy || 'ระบบ'}{booking.approvedAt
								? ` · ${displayAdminDate(booking.approvedAt)}`
								: ''}
						</p>
					{/if}
				</div>
			</div>

			<Dialog.Footer class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
				<div>
					{#if booking.status !== 'cancelled' && !isPast}
						<button
							type="button"
							class="rounded-lg border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
							onclick={() => onCancelBooking(booking.id, false)}
						>
							ยกเลิกการจองนี้
						</button>
					{:else if isPast}
						<span class="text-xs text-muted-foreground italic">
							การจองนี้สิ้นสุดลงแล้ว ไม่สามารถยกเลิกได้
						</span>
					{/if}
				</div>
				<button
					type="button"
					class="rounded-lg border border-border px-4 py-2 text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
					onclick={() => (open = false)}
				>
					ปิด
				</button>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
