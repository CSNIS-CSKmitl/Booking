<script lang="ts">
	import { page } from '$app/state';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { cn } from '$lib/utils';
	import BookingDetailModal from './BookingDetailModal.svelte';
	import type { BookingDisplayItem, CalendarDay } from './types';

	interface Props {
		calendarDays?: CalendarDay[];
		isAdmin?: boolean;
		loading?: boolean;
	}

	let { calendarDays = [], isAdmin = false, loading = false }: Props = $props();
	const user = $derived(page.data.user);

	const daysOfWeek = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

	let selectedBooking = $state<BookingDisplayItem | null>(null);
</script>

<Card.Root class="gap-0 overflow-hidden p-0 border border-border bg-card shadow-xs rounded-xl">
	<div class="overflow-x-auto overscroll-x-contain">
		<div class="min-w-[840px]">
			<!-- Day-of-week header -->
			<div class="border-border bg-muted/40 grid grid-cols-7 border-b">
				{#each daysOfWeek as day}
					<div
						class="text-foreground/80 py-4.5 text-center text-sm font-bold tracking-wider font-['IBM_Plex_Sans_Thai',sans-serif]"
					>
						{day}
					</div>
				{/each}
			</div>

			<!-- Calendar Grid of Cells -->
			{#if loading && calendarDays.length === 0}
				<div
					class="grid grid-cols-7 divide-x divide-y divide-border/50 border-t border-l border-border/50"
					aria-busy="true"
					aria-label="กำลังโหลดตารางการใช้งาน"
				>
					{#each Array(35) as _, idx (idx)}
						<div class="flex min-h-[160px] md:min-h-[185px] flex-col gap-2.5 p-4 bg-card animate-pulse">
							<div class="h-6 w-6 rounded-lg bg-muted"></div>
							<div class="h-10 w-full rounded bg-muted/70"></div>
							<div class="h-8 w-4/5 rounded bg-muted/50"></div>
						</div>
					{/each}
				</div>
			{:else}
				<div class="grid grid-cols-7 divide-x divide-y divide-border/50 border-t border-l border-border/50">
					{#each calendarDays as day (day.dateKey)}
						<div
							class={cn(
								'group flex min-h-[160px] md:min-h-[185px] flex-col gap-2 p-4 transition-colors duration-250 relative',
								day.isCurrentMonth ? 'bg-card' : 'bg-muted/30',
								day.isToday &&
									'bg-indigo-50/20 dark:bg-indigo-950/10 ring-1 ring-indigo-600/20 z-10',
								'hover:bg-accent/40'
							)}
						>
							<!-- Day Header inside cell -->
							<div class="flex items-center justify-between mb-0.5">
								{#if day.isToday}
									<Badge
										class="h-7 min-w-7 text-xs font-bold justify-center rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white tabular-nums px-1.5 shadow-sm shadow-indigo-500/20"
									>
										{day.dayNumber}
									</Badge>
								{:else}
									<span
										class={cn(
											'inline-flex h-7 min-w-7 items-center justify-center rounded-lg text-sm font-bold tabular-nums',
											day.isCurrentMonth ? 'text-foreground' : 'text-foreground/20'
										)}
									>
										{day.dayNumber}
									</span>
								{/if}

								<!-- Small point when there is any booking in cell -->
								{#if day.bookings.length > 0}
									<span
										class={cn(
											'h-2 w-2 rounded-full bg-indigo-600 dark:bg-indigo-400',
											!day.isCurrentMonth && 'opacity-50'
										)}
										title="{day.bookings.length} รายการจอง"
									></span>
								{/if}
							</div>

							<!-- Bookings Schedule List -->
							<div class="flex flex-1 flex-col gap-1.5 overflow-hidden">
								{#if day.bookings.length > 0}
									{#each day.bookings.slice(0, 3) as booking (booking.id)}
										<button
											type="button"
											onclick={() => (selectedBooking = booking)}
											class={cn(
												'w-full bg-muted hover:bg-muted/80 dark:bg-muted dark:hover:bg-accent border border-border/50 rounded px-2.5 py-1.5 text-left transition-all duration-150 cursor-pointer select-none',
												!day.isCurrentMonth && 'opacity-65 hover:opacity-100'
											)}
										>
											<p
												class="truncate text-sm leading-normal text-foreground font-['IBM_Plex_Sans_Thai',sans-serif]"
											>
												{booking.title}
											</p>
											<p
												class="text-foreground/70 mt-0.5 truncate font-mono text-sm font-medium leading-tight"
											>
												{booking.time}
											</p>
											{#if booking.bookerName}
												<p
													class="text-foreground/60 mt-0.5 truncate text-xs leading-tight font-['IBM_Plex_Sans_Thai',sans-serif]"
												>
													{booking.bookerName}
												</p>
											{/if}
										</button>
									{/each}
									{#if day.bookings.length > 3}
										<div
											class="text-foreground/60 text-[9px] font-bold pl-1 mt-0.5 tracking-wider uppercase"
										>
											+ {day.bookings.length - 3} คิวเพิ่มเติม
										</div>
									{/if}
								{:else if day.isCurrentMonth}
									<div
										class="text-foreground/20 hidden flex-1 items-center justify-center text-[10px] font-bold tracking-wider uppercase md:flex"
									>
										ว่าง
									</div>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</Card.Root>

<BookingDetailModal
	booking={selectedBooking}
	{isAdmin}
	userEmail={user?.email ?? null}
	onClose={() => (selectedBooking = null)}
/>
