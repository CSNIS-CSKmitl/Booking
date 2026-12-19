<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog';
	import { Pencil } from '@lucide/svelte';
	import type { EditableRoom } from './admin-helpers';

	interface Props {
		open: boolean;
		editingRoom: EditableRoom | null;
		editSaving: boolean;
		onSubmit: (e: Event) => void;
	}

	let {
		open = $bindable(false),
		editingRoom = $bindable(null),
		editSaving,
		onSubmit
	}: Props = $props();

	let previewImageLoaded = $state(false);
	let previewImageFailed = $state(false);

	$effect(() => {
		if (editingRoom?.id) {
			previewImageLoaded = false;
			previewImageFailed = false;
		}
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-[480px] bg-card border border-border rounded-2xl p-6 shadow-xl">
		<Dialog.Header class="space-y-1">
			<Dialog.Title class="text-lg font-bold flex items-center gap-2">
				<div
					class="h-8 w-8 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center"
				>
					<Pencil class="h-4 w-4" />
				</div>
				แก้ไขข้อมูลห้อง / ที่นั่ง
			</Dialog.Title>
			<Dialog.Description class="text-xs text-muted-foreground">
				ปรับปรุงชื่อห้อง สถานที่ จำนวนที่นั่ง หรือ URL รูปภาพ
			</Dialog.Description>
		</Dialog.Header>

		{#if editingRoom}
			<form onsubmit={onSubmit} class="mt-4 space-y-4">
				<label class="grid gap-1.5 text-sm font-medium">
					<span>ชื่อห้อง <span class="text-rose-600">*</span></span>
					<input
						bind:value={editingRoom.name}
						required
						maxlength="120"
						class="h-10 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/20 focus-visible:border-indigo-600"
						placeholder="เช่น Lab3"
					/>
				</label>

				<label class="grid gap-1.5 text-sm font-medium">
					<span>สถานที่</span>
					<input
						bind:value={editingRoom.location}
						maxlength="160"
						class="h-10 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/20 focus-visible:border-indigo-600"
						placeholder="เช่น อาคารวิศวกรรม ชั้น 7"
					/>
				</label>

				<label class="grid gap-1.5 text-sm font-medium">
					<span>จำนวนที่นั่ง (ที่นั่ง) <span class="text-indigo-600 font-bold">*</span></span>
					<input
						type="number"
						min="0"
						bind:value={editingRoom.seats}
						class="h-10 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/20 focus-visible:border-indigo-600"
						placeholder="เช่น 40"
					/>
				</label>

				<label class="grid gap-1.5 text-sm font-medium">
					<span>URL รูปภาพห้อง</span>
					<input
						type="url"
						bind:value={editingRoom.image_url}
						oninput={() => {
							previewImageLoaded = false;
							previewImageFailed = false;
						}}
						class="h-10 rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/20 focus-visible:border-indigo-600"
						placeholder="https://..."
					/>
				</label>

				{#if editingRoom.image_url && !previewImageFailed}
					<div class="rounded-lg border border-border p-2 bg-muted/30 flex items-center gap-3">
						<div class="relative h-12 w-16 shrink-0 overflow-hidden rounded border border-border bg-muted">
							{#if !previewImageLoaded}
								<div class="absolute inset-0 animate-pulse bg-muted"></div>
							{/if}
							<img
								src={editingRoom.image_url}
								alt="Room preview"
								loading="lazy"
								decoding="async"
								onload={() => (previewImageLoaded = true)}
								onerror={() => (previewImageFailed = true)}
								class="h-full w-full object-cover transition-opacity duration-300 {previewImageLoaded
									? 'opacity-100'
									: 'opacity-0'}"
							/>
						</div>
						<span class="text-xs text-muted-foreground truncate flex-1">ภาพตัวอย่างห้อง</span>
					</div>
				{/if}

				<div class="mt-6 flex justify-end gap-2 pt-3 border-t border-border">
					<button
						type="button"
						class="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted cursor-pointer"
						onclick={() => (open = false)}
						disabled={editSaving}
					>
						ยกเลิก
					</button>
					<button
						type="submit"
						class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
						disabled={editSaving}
					>
						{editSaving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
					</button>
				</div>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
