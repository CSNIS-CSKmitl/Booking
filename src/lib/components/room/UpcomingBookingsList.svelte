<script lang="ts">
	import { Users, CalendarDays, Clock, MapPin } from "@lucide/svelte";
	import * as Card from "$lib/components/ui/card";
	import { Badge } from "$lib/components/ui/badge";
	import type { BookingItem } from "$lib/types";

	interface Props {
		upcomingBookings?: BookingItem[];
		roomLocation?: string;
	}

	let { upcomingBookings = [], roomLocation = "" }: Props = $props();
</script>

<Card.Root
	class="border-border bg-card p-4 rounded-xl flex flex-col gap-3 shadow-xs flex-1 min-h-0"
>
	<Card.Header class="p-0 flex flex-row items-center justify-between">
		<h3
			class="text-foreground/85 text-base font-bold tracking-wider uppercase flex items-center gap-2 font-['IBM_Plex_Sans_Thai',sans-serif]"
		>
			<CalendarDays class="h-5 w-5 text-foreground/85" />
			คิวถัดไปในวันนี้
		</h3>
		{#if upcomingBookings.length > 0}
			<Badge
				variant="secondary"
				class="bg-muted text-foreground border border-border text-sm font-bold px-2.5 py-0.5"
			>
				{upcomingBookings.length} คิว
			</Badge>
		{/if}
	</Card.Header>

	<Card.Content
		class="flex min-h-0 flex-1 flex-col gap-2.5 overflow-auto p-0 pr-1"
	>
		{#if upcomingBookings.length > 0}
			<div class="space-y-3">
				{#each upcomingBookings as booking (booking.id)}
					<div
						class="bg-muted/40 border border-border hover:bg-accent/40 transition-colors duration-200 flex items-center justify-between gap-4 rounded-lg px-4 py-3"
					>
						<div class="min-w-0 flex-1 space-y-1.5">
							<p
								class="truncate text-lg font-bold text-foreground font-['IBM_Plex_Sans_Thai',sans-serif] tracking-tight"
							>
								{booking.title}
							</p>
							<div
								class="flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-0.5 text-base text-foreground/85"
							>
								<!-- {#if roomLocation}
									<div class="flex items-center gap-1.5">
										<MapPin class="h-4 w-4 text-foreground/85" />
										<span class="truncate"
											>{roomLocation}</span
										>
									</div>
								{/if} -->
								{#if booking.bookerName || booking.bookerEmail || booking.booker_email}
									<div class="flex items-center gap-1.5">
										<Users class="h-4 w-4 text-foreground/85" />
										<span class="truncate">
											{booking.bookerName ||
												booking.bookerEmail ||
												booking.booker_email}
										</span>
									</div>
								{/if}
							</div>
						</div>
						<div class="flex flex-col items-end">
							<Badge
								variant="outline"
								class="border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300 font-mono text-base font-bold px-3 py-1.5 rounded flex items-center gap-2"
							>
								<Clock class="h-5 w-5" />
								{booking.startTime} - {booking.endTime}
							</Badge>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div
				class="border-border border-dashed bg-muted/50 rounded-lg border-2 px-4 py-10 text-center text-foreground/85 text-base flex flex-col items-center justify-center space-y-1.5"
			>
				<CalendarDays class="h-6 w-6 text-foreground/85" />
				<p class="font-semibold text-foreground">
					ไม่มีรายการจองถัดไปในวันนี้
				</p>
				<p class="text-foreground/80">
					ห้องว่างสำหรับช่วงเวลาที่เหลือ
				</p>
			</div>
		{/if}
	</Card.Content>
</Card.Root>
