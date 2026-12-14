<script lang="ts">
	import {
		BOOKING_TIME_RANGES,
		type BookingDrilldownFilter,
		type BookingTimeRange,
		type ComputedBookingStats
	} from '$lib/booking-stats';
	import BookingStatsHeader from './BookingStatsHeader.svelte';
	import BookingStatsSkeleton from './BookingStatsSkeleton.svelte';
	import BookingTrendChart from './BookingTrendChart.svelte';
	import { exportStatsToCsv } from './booking-stats-helpers';

	interface Props {
		stats: Partial<ComputedBookingStats> & {
			total: number;
			upcoming: number;
			ongoing?: number;
			completed?: number;
			month: number;
			bookers: number;
			cancelled: number;
			rooms: number;
		};
		selectedRange?: BookingTimeRange;
		activeFilter?: BookingDrilldownFilter;
		loading?: boolean;
		error?: string;
		lastUpdated?: string;
		isRealtime?: boolean;
		onRangeChange?: (range: BookingTimeRange) => void;
		onDrilldown?: (filter: BookingDrilldownFilter) => void;
		onRefresh?: () => void;
	}

	let {
		stats,
		selectedRange = 'all',
		activeFilter = 'all',
		loading = false,
		error = '',
		lastUpdated = '',
		isRealtime = false,
		onRangeChange,
		onDrilldown,
		onRefresh
	}: Props = $props();

	const totalBookings = $derived(stats.totalBookings ?? stats.total + stats.cancelled);
	const totalHours = $derived(stats.totalHours ?? 0);
	const cancellationRate = $derived(
		stats.cancellationRate ??
			(totalBookings > 0 ? Math.round((stats.cancelled / totalBookings) * 1000) / 10 : 0)
	);
	const peakHour = $derived(stats.peakHour ?? null);
	const mostBookedRoom = $derived(stats.mostBookedRoom ?? null);
	const trend = $derived(stats.trend ?? []);

	const rangeLabel = $derived(
		BOOKING_TIME_RANGES.find((r) => r.value === selectedRange)?.label ?? 'ทั้งหมด'
	);
	const totalTrendCount = $derived(trend.reduce((sum, b) => sum + (Number(b.count) || 0), 0));

	function selectRange(range: BookingTimeRange) {
		if (selectedRange === range) return;
		onRangeChange?.(range);
	}

	function toggleFilter(filter: BookingDrilldownFilter) {
		const next = activeFilter === filter && filter !== 'all' ? 'all' : filter;
		onDrilldown?.(next);
	}

	function exportStatsCsv() {
		exportStatsToCsv({
			selectedRange,
			rangeLabel,
			totalBookings,
			totalActive: stats.total || 0,
			upcoming: stats.upcoming || 0,
			cancelled: stats.cancelled || 0,
			cancellationRate,
			totalHours,
			mostBookedRoomName: mostBookedRoom ? mostBookedRoom.name : 'ไม่มี',
			peakHourSlot: peakHour ? peakHour.slot : 'ไม่มี',
			bookers: stats.bookers || 0,
			trend
		});
	}
</script>

<section class="space-y-4" aria-label="สถิติระบบจองห้อง">
	<BookingStatsHeader
		{selectedRange}
		{loading}
		{lastUpdated}
		{isRealtime}
		onSelectRange={selectRange}
		{onRefresh}
		onExportCsv={exportStatsCsv}
	/>

	<!-- Loading & Error States -->
	{#if loading && !lastUpdated}
		<BookingStatsSkeleton />
	{:else if error}
		<div
			class="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200 sm:flex-row sm:items-center"
			role="alert"
		>
			<div>
				<p class="text-sm font-bold">โหลดข้อมูลไม่ได้</p>
				<p class="mt-0.5 text-xs text-rose-700 dark:text-rose-300">{error}</p>
			</div>
			<button
				type="button"
				class="self-start rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800"
				onclick={() => onRefresh?.()}
			>
				ลองใหม่
			</button>
		</div>
	{:else}
		{#if activeFilter !== 'all'}
			<div
				class="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2 text-xs text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200"
			>
				<span>กำลังกรองตารางการจองตามบัตรสถิติที่เลือก · คลิกบัตรเดิมซ้ำเพื่อแสดงทั้งหมด</span>
				<button
					type="button"
					class="font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
					onclick={() => toggleFilter('all')}
				>
					ล้างตัวกรอง
				</button>
			</div>
		{/if}

		<!-- Clickable Status / Drill-down Cards -->
		<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
			<button
				type="button"
				class="rounded-xl border p-4 text-left transition hover:shadow-xs {activeFilter === 'all'
					? 'border-indigo-600 bg-card ring-2 ring-indigo-500/20'
					: 'border-border bg-card hover:border-indigo-300'}"
				onclick={() => toggleFilter('all')}
			>
				<p class="text-xs text-muted-foreground">การจองทั้งหมด ({rangeLabel})</p>
				<p class="mt-2 text-2xl font-bold">{totalBookings.toLocaleString()}</p>
				<p class="mt-1 text-[11px] text-muted-foreground">คลิกแสดงทั้งหมด</p>
			</button>

			<button
				type="button"
				class="rounded-xl border p-4 text-left transition hover:shadow-xs {activeFilter === 'completed'
					? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 ring-2 ring-indigo-500/20'
					: 'border-border bg-card hover:border-indigo-300'}"
				onclick={() => toggleFilter('completed')}
			>
				<p class="text-xs text-muted-foreground">สิ้นสุดแล้ว</p>
				<p class="mt-2 text-2xl font-bold text-indigo-700 dark:text-indigo-400">{(stats.completed ?? 0).toLocaleString()}</p>
				<p class="mt-1 text-[11px] text-muted-foreground">คลิกเพื่อดูรายการที่ผ่านพ้นไปแล้ว</p>
			</button>

			<button
				type="button"
				class="rounded-xl border p-4 text-left transition hover:shadow-xs {activeFilter === 'upcoming'
					? 'border-amber-600 bg-amber-50/50 dark:bg-amber-950/30 ring-2 ring-amber-500/20'
					: 'border-border bg-card hover:border-amber-300'}"
				onclick={() => toggleFilter('upcoming')}
			>
				<p class="text-xs text-muted-foreground">กำลังจะมาถึง</p>
				<p class="mt-2 text-2xl font-bold text-amber-700 dark:text-amber-400">{stats.upcoming.toLocaleString()}</p>
				<p class="mt-1 text-[11px] text-muted-foreground">คลิกเพื่อดูคิวที่กำลังมาถึง</p>
			</button>

			<button
				type="button"
				class="rounded-xl border p-4 text-left transition hover:shadow-xs {activeFilter === 'cancelled'
					? 'border-rose-600 bg-rose-50/50 dark:bg-rose-950/30 ring-2 ring-rose-500/20'
					: 'border-border bg-card hover:border-rose-300'}"
				onclick={() => toggleFilter('cancelled')}
			>
				<p class="text-xs text-muted-foreground">ยกเลิกแล้ว</p>
				<p class="mt-2 text-2xl font-bold text-rose-700 dark:text-rose-400">{stats.cancelled.toLocaleString()}</p>
				<p class="mt-1 text-[11px] text-muted-foreground">อัตรายกเลิก {cancellationRate}%</p>
			</button>

			<article class="rounded-xl border border-border bg-card p-4">
				<p class="text-xs text-muted-foreground">เดือนนี้ (รวม)</p>
				<p class="mt-2 text-2xl font-bold">{stats.month.toLocaleString()}</p>
				<p class="mt-1 text-[11px] text-muted-foreground">รายการที่ใช้งานเดือนปัจจุบัน</p>
			</article>

			<article class="rounded-xl border border-border bg-card p-4">
				<p class="text-xs text-muted-foreground">ห้องทั้งหมด</p>
				<p class="mt-2 text-2xl font-bold">{stats.rooms.toLocaleString()}</p>
				<p class="mt-1 text-[11px] text-muted-foreground">พร้อมเปิดให้จอง</p>
			</article>
		</div>

		<!-- App-specific Metrics + Trend Chart -->
		<div class="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
			<div class="grid gap-3 sm:grid-cols-2">
				<div class="rounded-xl border border-border bg-card p-4">
					<p class="text-xs text-muted-foreground">ชั่วโมงใช้งานห้องรวม ({rangeLabel})</p>
					<p class="mt-2 text-2xl font-bold text-indigo-700 dark:text-indigo-400">
						{totalHours.toLocaleString()} <span class="text-sm font-normal text-muted-foreground">ชม.</span>
					</p>
					<p class="mt-1 text-xs text-muted-foreground">เฉพาะการจองที่ไม่ถูกยกเลิก</p>
				</div>

				<div class="rounded-xl border border-border bg-card p-4">
					<p class="text-xs text-muted-foreground">ช่วงเวลายอดนิยม (Peak Hour)</p>
					{#if peakHour}
						<p class="mt-2 text-lg font-bold">{peakHour.slot}</p>
						<p class="mt-1 text-xs text-indigo-600 dark:text-indigo-400 font-medium">มีการจองทับซ้อน {peakHour.count} ครั้ง</p>
					{:else}
						<p class="mt-2 text-sm font-semibold text-muted-foreground">ยังไม่มีข้อมูล</p>
						<p class="mt-1 text-xs text-muted-foreground">รอข้อมูลการจองในช่วงเวลานี้</p>
					{/if}
				</div>

				<div class="rounded-xl border border-border bg-card p-4">
					<p class="text-xs text-muted-foreground">อัตรายกเลิก (Cancellation Rate)</p>
					<p class="mt-2 text-2xl font-bold {cancellationRate > 25 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'}">
						{cancellationRate}%
					</p>
					<p class="mt-1 text-xs text-muted-foreground">
						ยกเลิก {stats.cancelled} จากทั้งหมด {totalBookings} รายการ
					</p>
				</div>

				<button
					type="button"
					disabled={!mostBookedRoom}
					class="rounded-xl border p-4 text-left transition {mostBookedRoom &&
					activeFilter === `room:${mostBookedRoom.id}`
						? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/30 ring-2 ring-indigo-500/20'
						: 'border-border bg-card hover:border-indigo-300'} disabled:cursor-default"
					onclick={() => mostBookedRoom && toggleFilter(`room:${mostBookedRoom.id}`)}
				>
					<p class="text-xs text-muted-foreground">ห้องที่ถูกจองมากที่สุด</p>
					{#if mostBookedRoom}
						<p class="mt-2 truncate text-lg font-bold" title={mostBookedRoom.name}>
							{mostBookedRoom.name}
						</p>
						<p class="mt-1 text-xs text-indigo-600 dark:text-indigo-400 font-medium">
							{mostBookedRoom.count} ครั้ง ({mostBookedRoom.hours} ชม.) · คลิกเพื่อกรอง
						</p>
					{:else}
						<p class="mt-2 text-sm font-semibold text-muted-foreground">ยังไม่มีข้อมูล</p>
						<p class="mt-1 text-xs text-muted-foreground">ยังไม่มีการจองในช่วงเวลานี้</p>
					{/if}
				</button>
			</div>

			<BookingTrendChart {trend} {rangeLabel} {totalHours} {totalTrendCount} />
		</div>
	{/if}
</section>
