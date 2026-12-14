<script lang="ts">
	import type { BookingTrendBucket } from '$lib/booking-stats';

	interface Props {
		trend: BookingTrendBucket[];
		rangeLabel: string;
		totalHours: number;
		totalTrendCount: number;
	}

	let { trend, rangeLabel, totalHours, totalTrendCount }: Props = $props();
	let trendMetric = $state<'count' | 'hours'>('count');

	const maxTrendValue = $derived(
		Math.max(
			1,
			...trend.map((b) => (trendMetric === 'hours' ? Number(b.hours) || 0 : Number(b.count) || 0))
		)
	);
</script>

<div class="flex flex-col justify-between rounded-xl border border-border bg-card p-4">
	<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
		<div>
			<h3 class="text-sm font-semibold">แนวโน้มการจองห้อง ({rangeLabel})</h3>
			<p class="text-xs text-muted-foreground">
				รวม {totalTrendCount} รายการ · ใช้งานจริง {totalHours} ชม.
			</p>
		</div>
		<div class="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
			<button
				type="button"
				class="rounded-md px-2.5 py-1 font-medium transition {trendMetric === 'count'
					? 'bg-background text-foreground shadow-2xs'
					: 'text-muted-foreground'}"
				onclick={() => (trendMetric = 'count')}
			>
				จำนวนครั้ง
			</button>
			<button
				type="button"
				class="rounded-md px-2.5 py-1 font-medium transition {trendMetric === 'hours'
					? 'bg-background text-foreground shadow-2xs'
					: 'text-muted-foreground'}"
				onclick={() => (trendMetric = 'hours')}
			>
				ชั่วโมงใช้งาน
			</button>
		</div>
	</div>

	{#if trend.length === 0 || totalTrendCount === 0}
		<div
			class="flex h-40 items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 text-xs text-muted-foreground"
		>
			ไม่มีข้อมูลการจองในช่วงเวลาที่เลือก
		</div>
	{:else}
		<div class="flex h-44 items-end gap-1.5 overflow-x-auto pt-6 pb-1">
			{#each trend as bucket (bucket.key)}
				{@const value = trendMetric === 'hours' ? bucket.hours : bucket.count}
				{@const heightPct = Math.max(
					value > 0 ? 12 : 4,
					Math.round((value / maxTrendValue) * 100)
				)}
				<div class="group flex min-w-[24px] flex-1 flex-col items-center gap-1">
					<span class="text-[10px] font-semibold text-muted-foreground">
						{value > 0 ? value : ''}
					</span>
					<div class="flex h-28 w-full items-end justify-center rounded-t-md bg-muted/40 px-0.5">
						<div
							class="w-full rounded-t-sm transition-colors {value > 0
								? 'bg-indigo-600 group-hover:bg-indigo-700'
								: 'bg-border'}"
							style="height: {heightPct}%"
							title="{bucket.label}: {bucket.count} รายการ ({bucket.hours} ชม.)"
						></div>
					</div>
					<span class="max-w-full truncate text-[10px] text-muted-foreground" title={bucket.label}>
						{bucket.label}
					</span>
				</div>
			{/each}
		</div>
	{/if}
</div>
