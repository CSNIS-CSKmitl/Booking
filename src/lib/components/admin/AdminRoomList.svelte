<script lang="ts">
	import { Pencil, Trash2 } from '@lucide/svelte';
	import type { BookingDrilldownFilter } from '#lib/booking-stats';

	interface Props {
		rooms: any[];
		activeFilter: BookingDrilldownFilter;
		onSelectFilter: (filter: BookingDrilldownFilter) => void;
		onEditRoom: (room: any) => void;
		onDeleteRoom: (id: string, name: string) => void;
	}

	let { rooms, activeFilter, onSelectFilter, onEditRoom, onDeleteRoom }: Props = $props();

	let loadedRoomImages = $state<Record<string, boolean>>({});
	let failedRoomImages = $state<Record<string, boolean>>({});
</script>

<div class="rounded-xl border border-border bg-card p-4">
	<div class="flex items-center justify-between mb-3">
		<div>
			<h2 class="font-semibold">ห้องทั้งหมด ({rooms.length})</h2>
			<p class="text-xs text-muted-foreground">
				คลิกที่ห้องเพื่อกรองตารางการจอง หรือกดไอคอนถังขยะเพื่อลบห้อง
			</p>
		</div>
	</div>
	<div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
		{#each rooms as room (room.id)}
			{@const roomFilter = `room:${room.id}` as const}
			<div
				class="group relative flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-colors {activeFilter ===
				roomFilter
					? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/30 ring-2 ring-indigo-500/20'
					: 'border-border/70 hover:border-indigo-300 bg-card'}"
			>
				<button
					type="button"
					class="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
					onclick={() => onSelectFilter(activeFilter === roomFilter ? 'all' : roomFilter)}
				>
					{#if room.image_url && !failedRoomImages[room.id]}
						<div
							class="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
						>
							{#if !loadedRoomImages[room.id]}
								<div class="absolute inset-0 animate-pulse bg-muted"></div>
							{/if}
							<img
								src={room.image_url}
								alt={room.name}
								loading="lazy"
								decoding="async"
								onload={() => (loadedRoomImages[room.id] = true)}
								onerror={() => (failedRoomImages[room.id] = true)}
								class="h-full w-full object-cover transition-opacity duration-300 {loadedRoomImages[
									room.id
								]
									? 'opacity-100'
									: 'opacity-0'}"
							/>
						</div>
					{/if}
					<div class="min-w-0 flex-1">
						<p class="font-semibold text-sm truncate">{room.name}</p>
						<p class="text-xs text-muted-foreground truncate">
							{room.location || 'ไม่ระบุสถานที่'}
							{#if room.seats}
								• {room.seats} ที่นั่ง
							{/if}
						</p>
					</div>
				</button>
				<div class="flex items-center gap-1 shrink-0">
					<button
						type="button"
						class="h-8 w-8 flex items-center justify-center rounded-lg text-muted-foreground/60 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
						title="แก้ไขห้องและจำนวนที่นั่ง {room.name}"
						onclick={(e) => {
							e.stopPropagation();
							onEditRoom(room);
						}}
					>
						<Pencil class="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						class="h-8 w-8 flex items-center justify-center rounded-lg text-muted-foreground/60 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
						title="ลบห้อง {room.name}"
						onclick={(e) => {
							e.stopPropagation();
							onDeleteRoom(room.id, room.name);
						}}
					>
						<Trash2 class="h-3.5 w-3.5" />
					</button>
				</div>
			</div>
		{:else}
			<p class="text-sm text-muted-foreground col-span-full py-4 text-center">ยังไม่มีห้องในระบบ</p>
		{/each}
	</div>
</div>
