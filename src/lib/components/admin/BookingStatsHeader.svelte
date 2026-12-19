<script lang="ts">
	import { BOOKING_TIME_RANGES, type BookingTimeRange } from '#lib/booking-stats';
	import { formatUpdatedTimestamp } from './booking-stats-helpers';

	interface Props {
		selectedRange: BookingTimeRange;
		loading: boolean;
		lastUpdated: string;
		isRealtime: boolean;
		onSelectRange: (range: BookingTimeRange) => void;
		onRefresh?: () => void;
		onExportCsv: () => void;
	}

	let {
		selectedRange,
		loading,
		lastUpdated,
		isRealtime,
		onSelectRange,
		onRefresh,
		onExportCsv
	}: Props = $props();
</script>

<div
	class="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 lg:flex-row lg:items-center"
>
	<div class="flex flex-wrap items-center gap-2.5">
		<span class="text-sm font-semibold">ภาพรวมสถิติการจองห้อง</span>

		<span
			class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold {isRealtime
				? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
				: 'border-border bg-muted text-muted-foreground'}"
		>
			<span
				class="h-1.5 w-1.5 rounded-full {isRealtime
					? ' bg-emerald-500'
					: 'bg-muted-foreground'}"
			></span>
			{isRealtime ? 'Realtime' : 'Snapshot'}
		</span>

		<span class="text-xs text-muted-foreground">
			อัปเดตล่าสุด: <b class="text-foreground">{formatUpdatedTimestamp(lastUpdated)}</b>
		</span>

		<button
			type="button"
			class="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1 text-xs font-semibold hover:bg-muted/60 disabled:opacity-50 transition-colors"
			onclick={() => onRefresh?.()}
			disabled={loading}
		>
			<span class={loading ? ' inline-block animate-spin' : ''}>↻</span>
			<span>{loading ? 'กำลังรีเฟรช...' : 'รีเฟรช'}</span>
		</button>

		<button
			type="button"
			class="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1 text-xs font-semibold hover:bg-muted/60 transition-colors"
			onclick={onExportCsv}
			title="ส่งออกข้อมูลสถิติเป็นไฟล์ CSV"
		>
			<span>Export Stat (CSV)</span>
		</button>
	</div>

	<div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="ตัวเลือกช่วงเวลาสถิติ">
		{#each BOOKING_TIME_RANGES as item (item.value)}
			<button
				type="button"
				class="rounded-lg px-3 py-1.5 text-xs font-semibold transition {selectedRange === item.value
					? 'bg-indigo-600 text-white shadow-xs'
					: 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'}"
				aria-pressed={selectedRange === item.value}
				onclick={() => onSelectRange(item.value)}
			>
				{item.label}
			</button>
		{/each}
	</div>
</div>
