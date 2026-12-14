<script lang="ts">
	import { Download, Eye } from '@lucide/svelte';
	import {
		formatBookingDateTimeRange,
		type BookingDrilldownFilter,
		type ComputedBookingStats
	} from '$lib/booking-stats';
	import {
		STATUS_CLASS,
		STATUS_TEXT,
		displayAdminDate,
		isBookingPast
	} from './admin-helpers';

	interface Props {
		rangeBookingsCount: number;
		filteredBookings: any[];
		computedStats: ComputedBookingStats;
		activeFilter: BookingDrilldownFilter;
		refreshing: boolean;
		onFilterChange: (filter: BookingDrilldownFilter) => void;
		onExportCsv: () => void;
		onOpenDetail: (booking: any) => void;
		onCancelBooking: (id: string, isPast: boolean) => void;
	}

	let {
		rangeBookingsCount,
		filteredBookings,
		computedStats,
		activeFilter,
		refreshing,
		onFilterChange,
		onExportCsv,
		onOpenDetail,
		onCancelBooking
	}: Props = $props();
</script>

<div class="overflow-hidden rounded-xl border border-border bg-card">
	<div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
		<div class="flex flex-wrap items-center gap-1.5">
			<button
				type="button"
				class="rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer {activeFilter ===
				'all'
					? 'bg-foreground text-background'
					: 'bg-muted/60 text-muted-foreground hover:bg-muted'}"
				onclick={() => onFilterChange('all')}
			>
				ทั้งหมด ({rangeBookingsCount})
			</button>
			<button
				type="button"
				class="rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer {activeFilter ===
				'upcoming'
					? 'bg-amber-600 text-white ring-2 ring-amber-500/20'
					: 'bg-muted/60 text-muted-foreground hover:bg-muted'}"
				onclick={() => onFilterChange('upcoming')}
			>
				กำลังจะมาถึง ({computedStats.upcoming})
			</button>
			{#if computedStats.ongoing > 0}
				<button
					type="button"
					class="rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer {activeFilter ===
					'ongoing'
						? 'bg-emerald-600 text-white ring-2 ring-emerald-500/20'
						: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'}"
					onclick={() => onFilterChange('ongoing')}
				>
					กำลังใช้งาน ({computedStats.ongoing})
				</button>
			{/if}
			<button
				type="button"
				class="rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer {activeFilter ===
				'completed'
					? 'bg-indigo-600 text-white ring-2 ring-indigo-500/20'
					: 'bg-muted/60 text-muted-foreground hover:bg-muted'}"
				onclick={() => onFilterChange('completed')}
			>
				สิ้นสุดแล้ว ({computedStats.completed})
			</button>
			<button
				type="button"
				class="rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer {activeFilter ===
				'cancelled'
					? 'bg-rose-600 text-white ring-2 ring-rose-500/20'
					: 'bg-muted/60 text-muted-foreground hover:bg-muted'}"
				onclick={() => onFilterChange('cancelled')}
			>
				ยกเลิกแล้ว ({computedStats.cancelled})
			</button>
		</div>
		<div class="flex items-center gap-2">
			<span class="text-xs text-muted-foreground">แสดง {filteredBookings.length} รายการ</span>
			<button
				type="button"
				class="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1 text-xs font-semibold hover:bg-muted/60 transition-colors cursor-pointer"
				onclick={onExportCsv}
			>
				<Download class="size-3.5" />
				<span>Export CSV</span>
			</button>
		</div>
	</div>

	<div class="overflow-x-auto">
		<table class="w-full min-w-[980px] text-left text-sm">
			<thead class="border-b border-border bg-muted/40 text-xs text-muted-foreground">
				<tr>
					<th class="px-4 py-3">หัวข้อ</th>
					<th class="px-4 py-3">ห้อง</th>
					<th class="px-4 py-3">วันเวลา</th>
					<th class="px-4 py-3">ผู้จอง</th>
					<th class="px-4 py-3">สถานะ</th>
					<th class="px-4 py-3 text-right">จัดการ</th>
				</tr>
			</thead>
			<tbody class={refreshing ? 'opacity-60 transition-opacity' : ''}>
				{#if refreshing && filteredBookings.length === 0}
					{#each Array(4) as _, idx (idx)}
						<tr class="border-b border-border/60 animate-pulse">
							<td class="px-4 py-3"><div class="h-4 w-40 rounded bg-muted"></div></td>
							<td class="px-4 py-3"><div class="h-4 w-24 rounded bg-muted"></div></td>
							<td class="px-4 py-3"><div class="h-4 w-32 rounded bg-muted"></div></td>
							<td class="px-4 py-3"><div class="h-4 w-28 rounded bg-muted"></div></td>
							<td class="px-4 py-3"><div class="h-5 w-20 rounded-full bg-muted"></div></td>
							<td class="px-4 py-3 text-right"
								><div class="ml-auto h-7 w-16 rounded-lg bg-muted"></div></td
							>
						</tr>
					{/each}
				{:else}
					{#each filteredBookings as booking (booking.id)}
						{@const isPast = isBookingPast(booking)}
						{@const dt = formatBookingDateTimeRange(booking.start_time, booking.end_time)}
						<tr
							class="border-b border-border/60 last:border-0 hover:bg-muted/30 cursor-pointer transition-colors"
							onclick={() => onOpenDetail(booking)}
							title="คลิกเพื่อดูรายละเอียดการจอง"
						>
							<td class="px-4 py-3 font-medium">
								<div class="flex items-center gap-1.5">
									<span class="text-foreground font-semibold hover:underline">{booking.title}</span>
									<Eye class="size-3 text-muted-foreground/60 shrink-0" />
								</div>
								{#if booking.advisorName}
									<p class="mt-1 text-xs font-normal text-muted-foreground">
										อาจารย์ที่ปรึกษา: {booking.advisorName}{booking.advisorEmail
											? ` (${booking.advisorEmail})`
											: ''}
									</p>
								{/if}
								{#if booking.detailLabel}
									<p
										class="mt-1 whitespace-pre-wrap break-words text-xs font-normal text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 max-w-md"
									>
										หมายเหตุ: {booking.detailLabel}
									</p>
								{/if}
							</td>
							<td class="px-4 py-3">
								{booking.roomName}{booking.location ? ` (${booking.location})` : ''}
							</td>
							<td class="px-4 py-3 whitespace-nowrap">
								<span class="font-medium text-foreground">{dt.dateStr}</span>
								<br />
								<span class="text-xs text-muted-foreground">{dt.timeStr}</span>
							</td>
							<td class="px-4 py-3">
								{booking.bookerName || '-'}<br />
								<span class="text-xs text-muted-foreground">{booking.bookerEmail}</span>
							</td>
							<td class="px-4 py-3">
								<span
									class={`rounded-full px-2 py-1 text-xs font-medium ${STATUS_CLASS[booking.status ?? ''] ?? 'bg-muted text-muted-foreground'}`}
								>
									{STATUS_TEXT[booking.status ?? ''] ?? booking.status ?? '-'}
								</span>
								<p class="mt-2 text-xs text-muted-foreground">
									เพิ่มโดย: {booking.createdBy || '-'}<br />แก้ไขโดย: {booking.updatedBy || '-'}
								</p>
								{#if booking.approvedBy || booking.approvedAt}
									<p class="text-xs text-muted-foreground">
										อนุมัติโดย: {booking.approvedBy || 'ระบบ'}{booking.approvedAt
											? ` · ${displayAdminDate(booking.approvedAt)}`
											: ''}
									</p>
								{/if}
							</td>
							<td class="px-4 py-3 text-right">
								{#if booking.status !== 'cancelled' && !isPast}
									<button
										type="button"
										class="rounded-lg border border-rose-200 dark:border-rose-900/60 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
										onclick={(e) => {
											e.stopPropagation();
											booking.id && onCancelBooking(booking.id, false);
										}}
									>
										ยกเลิก
									</button>
								{:else if isPast}
									<span
										class="inline-flex rounded-md bg-muted/60 px-2 py-1 text-xs text-muted-foreground font-medium"
									>
										สิ้นสุดแล้ว
									</span>
								{:else}
									<span class="text-xs text-muted-foreground">-</span>
								{/if}
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="6" class="px-4 py-12 text-center text-muted-foreground">
								ไม่มีข้อมูลการจองในตัวกรองที่เลือก
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>
</div>
